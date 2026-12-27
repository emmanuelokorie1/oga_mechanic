import { router } from 'expo-router';

const DOUBLE_TAP_WINDOW_MS = 1000;

let isInstalled = false;
let lastKey = '';
let lastTimestamp = 0;

function serializeHref(href: any): string {
  if (typeof href === 'string') return href;
  if (href && typeof href === 'object') {
    const pathname = typeof href.pathname === 'string' ? href.pathname : '';
    let paramsStr = '';
    if (href.params && typeof href.params === 'object') {
      try {
        const sortedKeys = Object.keys(href.params).sort();
        const sorted: Record<string, any> = {};
        for (const k of sortedKeys) {
          sorted[k] = href.params[k];
        }
        paramsStr = JSON.stringify(sorted);
      } catch {
        paramsStr = '';
      }
    }
    return `${pathname}?${paramsStr}`;
  }
  return String(href ?? '');
}

/**
 * Pure helper to determine whether a navigation push is a duplicate double-tap.
 */
export function shouldAllowNavigation(
  href: any,
  now: number = Date.now(),
  windowMs: number = DOUBLE_TAP_WINDOW_MS
): boolean {
  const key = serializeHref(href);
  if (key && key === lastKey && now - lastTimestamp < windowMs) {
    return false;
  }
  lastKey = key;
  lastTimestamp = now;
  return true;
}

export function resetNavigationGuardForTests(): void {
  lastKey = '';
  lastTimestamp = 0;
}

/**
 * Installs a global double-tap guard on expo-router's singleton `router.push` and `router.navigate`
 * (shared by both `router.*()` and `useRouter().*()`).
 * Prevents accidental double-taps from pushing the same screen onto the stack twice.
 */
export function installNavigationDoubleTapGuard(): void {
  if (isInstalled) return;
  isInstalled = true;

  if (typeof router.push === 'function') {
    const originalPush = router.push.bind(router);
    (router as any).push = (href: any, options?: any) => {
      if (!shouldAllowNavigation(href)) {
        return;
      }
      return originalPush(href, options);
    };
  }

  if (typeof router.navigate === 'function') {
    const originalNavigate = router.navigate.bind(router);
    (router as any).navigate = (href: any, options?: any) => {
      if (!shouldAllowNavigation(href)) {
        return;
      }
      return originalNavigate(href, options);
    };
  }
}
