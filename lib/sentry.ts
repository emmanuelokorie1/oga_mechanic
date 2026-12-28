import Constants from 'expo-constants';

const SENTRY_DSN =
  process.env.EXPO_PUBLIC_SENTRY_DSN ||
  'https://6952180387d18e339809354a76c21f96@o4512681205366784.ingest.us.sentry.io/4512681218670592';

let SentryModule: typeof import('@sentry/react-native') | null = null;
try {
  SentryModule = require('@sentry/react-native');
} catch {
  SentryModule = null;
}

let isInitialized = false;

/**
 * Initializes Sentry for Oga Mechanic Mobile with errors, tracing, and logs.
 * Automatically scrubs sensitive auth/API headers before sending events.
 */
export const initSentry = () => {
  if (isInitialized || !SentryModule || !SENTRY_DSN) return;

  try {
    const appVersion = Constants.expoConfig?.version || '1.0.1';
    const environment =
      process.env.EXPO_PUBLIC_ENV || (__DEV__ ? 'development' : 'production');

    SentryModule.init({
      dsn: SENTRY_DSN,
      environment,
      release: `com.ogamechanic.app@${appVersion}`,
      tracesSampleRate: __DEV__ ? 1.0 : 0.2,
      enableLogs: true,
      sendDefaultPii: false,
      beforeSend(event) {
        // Strip Authorization / API key headers if present on request context
        if (event.request?.headers) {
          const headers = { ...event.request.headers };
          delete headers.Authorization;
          delete headers.authorization;
          delete headers['X-Api-Key'];
          delete headers['x-api-key'];
          event.request.headers = headers;
        }
        return event;
      },
    });
    isInitialized = true;
  } catch (err) {
    if (__DEV__) {
      console.warn('[Sentry] Skipped init (native module unavailable in current dev client):', err);
    }
  }
};

/**
 * Safely wraps the root component with Sentry's touch/error instrumentation.
 */
export const wrapWithSentry = <P extends Record<string, any>>(
  Component: React.ComponentType<P>
): React.ComponentType<P> => {
  if (SentryModule && isInitialized && typeof SentryModule.wrap === 'function') {
    try {
      return SentryModule.wrap(Component);
    } catch {
      return Component;
    }
  }
  return Component;
};

/**
 * Captures an exception with optional structured context.
 */
export const captureException = (error: unknown, extras?: Record<string, any>) => {
  if (!SentryModule || !isInitialized) return;
  try {
    SentryModule.captureException(error, extras ? { extra: extras } : undefined);
  } catch {}
};

export { SentryModule as Sentry };
