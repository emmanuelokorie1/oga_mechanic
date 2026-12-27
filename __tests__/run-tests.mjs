import module from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { test, describe } from 'node:test';
import ts from 'typescript';

const ROOT = process.cwd();

// In-memory mock storage for AsyncStorage & SecureStore
const asyncStore = new Map();
const secureStore = new Map();
const mockApiCalls = [];
let mockRefreshImpl = async () => ({ data: { access: 'new_access_token', refresh: 'new_refresh_token' } });

// Global RN flags
globalThis.__DEV__ = false;

// Register lightweight Node 22 module hooks so we can import real TS/TSX app modules directly
module.registerHooks({
  resolve(specifier, context, nextResolve) {
    // Handle @/ path alias
    if (specifier.startsWith('@/')) {
      const base = path.join(ROOT, specifier.slice(2));
      for (const ext of ['', '.ts', '.tsx', '.js', '.jsx', '/index.ts', '/index.tsx']) {
        const candidate = base + ext;
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          return { url: 'file://' + candidate, shortCircuit: true };
        }
      }
    }
    // Handle extensionless relative TS imports inside the repo
    if ((specifier.startsWith('./') || specifier.startsWith('../')) && context.parentURL?.startsWith('file://' + ROOT)) {
      const parentDir = path.dirname(new URL(context.parentURL).pathname);
      const base = path.resolve(parentDir, specifier);
      for (const ext of ['', '.ts', '.tsx', '.js', '/index.ts', '/index.tsx']) {
        const candidate = base + ext;
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          return { url: 'file://' + candidate, shortCircuit: true };
        }
      }
    }
    // Mock React Native & Expo native modules
    const mocked = new Set([
      'react-native',
      '@react-native-async-storage/async-storage',
      'expo-secure-store',
      'expo-constants',
      'expo-image-picker',
      'expo-local-authentication',
      'expo-device',
      'expo-notifications',
      'react-native-toast-message',
      'expo-router',
    ]);
    if (mocked.has(specifier)) {
      return { url: `mock://${specifier}`, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url === 'mock://react-native') {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          export const Platform = { OS: 'ios', select: (o) => o.ios ?? o.default };
          export const AppState = { currentState: 'active', addEventListener: () => ({ remove() {} }) };
          export const Alert = { alert: () => {} };
          export const Text = () => null;
          export const View = () => null;
          export default { Platform, AppState, Alert, Text, View };
        `,
      };
    }
    if (url === 'mock://@react-native-async-storage/async-storage') {
      globalThis.__TEST_ASYNC_STORE__ = asyncStore;
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          const store = globalThis.__TEST_ASYNC_STORE__;
          const AsyncStorage = {
            getItem: async (k) => (store.has(k) ? store.get(k) : null),
            setItem: async (k, v) => { store.set(k, String(v)); },
            removeItem: async (k) => { store.delete(k); },
            multiGet: async (keys) => keys.map((k) => [k, store.has(k) ? store.get(k) : null]),
            multiSet: async (pairs) => { for (const [k, v] of pairs) store.set(k, String(v)); },
            multiRemove: async (keys) => { for (const k of keys) store.delete(k); },
            clear: async () => { store.clear(); },
          };
          export default AsyncStorage;
        `,
      };
    }
    if (url === 'mock://expo-secure-store') {
      globalThis.__TEST_SECURE_STORE__ = secureStore;
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          const store = globalThis.__TEST_SECURE_STORE__;
          export const setItemAsync = async (k, v) => { store.set(k, String(v)); };
          export const getItemAsync = async (k) => (store.has(k) ? store.get(k) : null);
          export const deleteItemAsync = async (k) => { store.delete(k); };
        `,
      };
    }
    if (url === 'mock://expo-constants') {
      return {
        format: 'module',
        shortCircuit: true,
        source: `export default { expoConfig: { extra: {} }, appOwnership: 'standalone' };`,
      };
    }
    if (url === 'mock://react-native-toast-message') {
      return {
        format: 'module',
        shortCircuit: true,
        source: `export default { show: () => {}, hide: () => {} };`,
      };
    }
    if (url === 'mock://expo-router') {
      return {
        format: 'module',
        shortCircuit: true,
        source: `export const router = { push: () => {}, replace: () => {}, back: () => {} };`,
      };
    }
    if (url === 'mock://expo-image-picker' || url === 'mock://expo-local-authentication' || url === 'mock://expo-device' || url === 'mock://expo-notifications') {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          export const AuthenticationType = { FINGERPRINT: 1, FACIAL_RECOGNITION: 2, IRIS: 3 };
          export const hasHardwareAsync = async () => true;
          export const isEnrolledAsync = async () => true;
          export const supportedAuthenticationTypesAsync = async () => [1, 2];
          export const authenticateAsync = async () => ({ success: true });
          export default {};
        `,
      };
    }
    // Transpile repo TypeScript/TSX files cleanly (handles enums, JSX, and type-only imports)
    if (url.startsWith('file://' + ROOT) && !url.includes('/node_modules/') && (url.endsWith('.ts') || url.endsWith('.tsx'))) {
      const filePath = new URL(url).pathname;
      const raw = fs.readFileSync(filePath, 'utf8');
      const transpiled = ts.transpileModule(raw, {
        fileName: filePath,
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
          jsx: ts.JsxEmit.ReactJSX,
          esModuleInterop: true,
        },
      });
      return {
        format: 'module',
        shortCircuit: true,
        source: transpiled.outputText,
      };
    }
    return nextLoad(url, context);
  },
});

// ============================================================================
// 1. UNIT TESTS (Direct imports of real production modules)
// ============================================================================

describe('UNIT: urlSecurity.ts (Payment WebView URL allowlist)', async () => {
  const { isAllowedPaymentUrl } = await import('@/utils/urlSecurity');

  test('allows valid Paystack & Oga Mechanic HTTPS URLs', () => {
    assert.equal(isAllowedPaymentUrl('https://checkout.paystack.com/xyz123'), true);
    assert.equal(isAllowedPaymentUrl('https://standard.paystack.co/pay/abc'), true);
    assert.equal(isAllowedPaymentUrl('https://api.ogamechanic.org/callback'), true);
  });

  test('blocks HTTP, phishing lookalikes, javascript:, and empty URLs', () => {
    assert.equal(isAllowedPaymentUrl('http://checkout.paystack.com/xyz123'), false);
    assert.equal(isAllowedPaymentUrl('https://evil-paystack.com/checkout'), false);
    assert.equal(isAllowedPaymentUrl('https://paystack.com.evil.org/pay'), false);
    assert.equal(isAllowedPaymentUrl('javascript:alert(1)'), false);
    assert.equal(isAllowedPaymentUrl(''), false);
    assert.equal(isAllowedPaymentUrl(null), false);
    assert.equal(isAllowedPaymentUrl(undefined), false);
  });
});

describe('UNIT: vinHistoryService.ts (VIN validation, barcode, paid report normalization)', async () => {
  const {
    validateVIN,
    cleanVIN,
    extractVINFromBarcode,
    normalizeBackendPaidReport,
  } = await import('@/utils/vinHistoryService');

  test('validates ISO 3779 17-char VINs and rejects I, O, Q', () => {
    assert.equal(validateVIN('4T1B11HK5JU123456').valid, true);
    assert.equal(validateVIN('4t1b11hk5ju123456').clean, '4T1B11HK5JU123456');
    assert.equal(validateVIN('4T1B11HK5JU12345I').valid, false);
    assert.equal(validateVIN('SHORT123').valid, false);
  });

  test('extracts VIN from 18-char GM/Toyota barcode with leading I', () => {
    assert.equal(extractVINFromBarcode('I4T1B11HK5JU123456'), '4T1B11HK5JU123456');
    assert.equal(cleanVIN(' 4t1-b11hk5 ju123456 '), '4T1B11HK5JU123456');
  });

  test('normalizeBackendPaidReport returns null for null/undefined (no fake Clean Title)', () => {
    assert.equal(normalizeBackendPaidReport(null), null);
    assert.equal(normalizeBackendPaidReport(undefined), null);
  });

  test('normalizeBackendPaidReport flags salvage, accidents, theft, and odometer rollback accurately', () => {
    const report = normalizeBackendPaidReport({
      title_check: {
        title_brands: ['Salvage Title'],
        accidents: [{ date: '2024-05-10', severity: 'Severe', location: 'Houston, TX' }],
        odometer: [{ date: '2024-06-01', mileage: '45000', status: 'Possible Rollback' }],
      },
      stolen_check: { theft_records: [{ status: 'Stolen', location: 'NJ' }] },
      auction: {
        auctions: [
          {
            auction_name: 'Copart',
            primary_damage: 'Front End',
            images: ['https://img.example.com/1.jpg', 'http://insecure.example.com/2.jpg'],
          },
        ],
      },
    });
    assert.ok(report);
    assert.equal(report.hasSalvageOrFlood, true);
    assert.equal(report.hasAccidentRecord, true);
    assert.equal(report.hasTheftRecord, true);
    assert.equal(report.hasOdometerIssue, true);
    // Only https:// photos kept
    assert.deepEqual(report.auctionRecords[0].photos, ['https://img.example.com/1.jpg']);
  });
});

describe('UNIT: authUtils.ts (Role normalization & home route mapping)', async () => {
  const { normalizeRoleName, getRoleHomeRoute } = await import('@/utils/authUtils');

  test('normalizes role aliases and routes each role to its correct home tab', () => {
    assert.equal(normalizeRoleName('Mechanic'), 'mechanic');
    assert.equal(normalizeRoleName('seller'), 'seller');
    assert.equal(normalizeRoleName('merchant'), 'merchant');
    assert.equal(normalizeRoleName('vehicle_rental'), 'vehicle_rental');
    assert.ok(getRoleHomeRoute('primary_user').includes('(user)'));
    assert.ok(getRoleHomeRoute('mechanic').includes('(mechanic)'));
    assert.ok(getRoleHomeRoute('merchant').includes('(sellers)'));
  });
});

describe('UNIT: useCurrencyFormatter.tsx (₦NaN & comma string safety)', async () => {
  const { formatCurrency } = await import('@/utils/useCurrencyFormatter');

  test('formats numbers, comma strings, and safely handles NaN/null/undefined', () => {
    assert.equal(formatCurrency(15000), '₦15,000.00');
    assert.equal(formatCurrency('15,000'), '₦15,000.00');
    assert.equal(formatCurrency(NaN), '₦0.00');
    assert.equal(formatCurrency(Infinity), '₦0.00');
    assert.equal(formatCurrency(null), '₦0.00');
    assert.equal(formatCurrency(undefined), '₦0.00');
    assert.equal(formatCurrency('bad-input'), '₦0.00');
    assert.equal(formatCurrency(3000, 'NGN'), 'NGN 3,000.00');
  });
});

describe('UNIT: chatUtils.ts (Zero-backend product reference encoding & preview)', async () => {
  const { encodeProductRefMessage, parseProductRefMessage, formatMessagePreview } = await import('@/utils/chatUtils');

  test('encodes, parses, and formats clickable product references cleanly', () => {
    const encoded = encodeProductRefMessage(
      { id: 'prod-123', name: '2023 Audi A6', price: '30000000', image: 'https://img.example.com/a6.jpg', category: 'Car' },
      'Is this still available?'
    );
    const { productRef, cleanText } = parseProductRefMessage(encoded);
    assert.ok(productRef);
    assert.equal(productRef.id, 'prod-123');
    assert.equal(productRef.name, '2023 Audi A6');
    assert.equal(productRef.price, '30000000');
    assert.equal(cleanText, 'Is this still available?');
    assert.equal(formatMessagePreview(encoded), '🚗 2023 Audi A6: Is this still available?');
    // Also handles server-truncated notification bodies cleanly
    assert.equal(
      formatMessagePreview('[[OGA PRODUCT:{"id":"44188fd4-b6d8-4ca0-9a21-a31bbad27a93","n":"2023 Audi Audi A6","...'),
      '🏷️ Inquiry about 2023 Audi Audi A6'
    );
  });
});

describe('UNIT: navigationGuard.ts (Global double-tap navigation dedupe)', async () => {
  const { shouldAllowNavigation, resetNavigationGuardForTests } = await import('@/utils/navigationGuard');

  test('blocks duplicate push to same route within 1000ms and allows after window or different route', () => {
    resetNavigationGuardForTests();
    assert.equal(shouldAllowNavigation({ pathname: '/product-detail', params: { id: '123' } }, 1000), true);
    assert.equal(shouldAllowNavigation({ pathname: '/product-detail', params: { id: '123' } }, 1800), false);
    // Different params allowed immediately
    assert.equal(shouldAllowNavigation({ pathname: '/product-detail', params: { id: '456' } }, 1850), true);
    // Same route allowed again after 1000ms
    assert.equal(shouldAllowNavigation({ pathname: '/product-detail', params: { id: '456' } }, 2900), true);
  });
});

describe('UNIT: Date & Currency safety (Nigeria UTC+1 & NaN guards)', () => {
  test('local YYYY-MM-DD formatting does not shift midnight WAT back by 1 day', () => {
    // 2026-12-28 00:15 in UTC+1 (2026-12-27 23:15 UTC)
    const localDate = new Date(2026, 11, 28, 0, 15, 0);
    const formatted = `${localDate.getFullYear()}-${String(localDate.getMonth() + 1).padStart(2, '0')}-${String(localDate.getDate()).padStart(2, '0')}`;
    assert.equal(formatted, '2026-12-28');
  });

  test('Base64URL JWT decoder handles - and _ without padding', () => {
    const payload = JSON.stringify({ exp: 1999999999, note: 'a-b_c?d>e' });
    const b64url = Buffer.from(payload).toString('base64url');
    let b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4 !== 0) b64 += '=';
    const parsed = JSON.parse(atob(b64));
    assert.equal(parsed.exp, 1999999999);
  });
});

// ============================================================================
// 2. INTEGRATION TESTS (Stores, Session Resets, Security & Flow Contracts)
// ============================================================================

describe('INTEGRATION: Zustand stores + resetSessionStores + Secure token persistence', async () => {
  const { useUserStore } = await import('@/stores/userStore');
  const { useArrivalCodeStore } = await import('@/stores/arrivalCodeStore');
  const { useIncomingOrderStore } = await import('@/stores/incomingOrderStore');
  const { useNotificationStore } = await import('@/stores/notificationStore');
  const { resetRoleStores, resetAllSessionStores } = await import('@/stores/resetSessionStores');

  test('userStore does NOT persist accessToken or refreshToken to plaintext AsyncStorage', async () => {
    asyncStore.clear();
    useUserStore.getState().setTokens('secret_access_jwt', 'secret_refresh_jwt');
    useUserStore.getState().setActiveRole('merchant');

    // Allow Zustand persist microtask to flush
    await new Promise((r) => setTimeout(r, 20));
    const persistedRaw = asyncStore.get('user-storage') || '{}';
    assert.equal(persistedRaw.includes('secret_access_jwt'), false, 'accessToken leaked to AsyncStorage!');
    assert.equal(persistedRaw.includes('secret_refresh_jwt'), false, 'refreshToken leaked to AsyncStorage!');
    assert.equal(useUserStore.getState().activeRole, 'merchant');
  });

  test('resetRoleStores & resetAllSessionStores wipe role/session data cleanly', () => {
    useArrivalCodeStore.getState().showArrivalModal({
      orderId: 'ord-1',
      otpCode: '123456',
      mechanicName: 'Mike',
    });
    useIncomingOrderStore.getState().dismissOrder('ord-99');
    useNotificationStore.getState().showNotification({
      title: 'Test',
      message: 'Hello',
      type: 'info',
    });

    resetRoleStores();
    assert.equal(useArrivalCodeStore.getState().isVisible, false);
    assert.equal(useArrivalCodeStore.getState().otpCode, null);
    assert.deepEqual(useIncomingOrderStore.getState().dismissedOrderIds, []);

    resetAllSessionStores();
    assert.equal(useNotificationStore.getState().isVisible, false);
    assert.deepEqual(useNotificationStore.getState().recentNotifications, []);
  });
});

describe('INTEGRATION: BiometricAuth uses SecureStore instead of plaintext AsyncStorage', async () => {
  const { biometricAuth } = await import('@/utils/biometricAuth');

  test('saveCredentials writes to SecureStore and removes legacy AsyncStorage key', async () => {
    asyncStore.clear();
    secureStore.clear();
    asyncStore.set('biometric_credentials', JSON.stringify({ password: 'old' }));

    await biometricAuth.saveCredentials({ email: 'test@example.com', password: 'secret' });
    assert.equal(asyncStore.has('biometric_credentials'), false, 'Legacy plaintext key must be removed');
    assert.equal(secureStore.has('biometric_credentials'), true, 'Credentials must be in SecureStore');

    const loaded = await biometricAuth.getCredentials();
    assert.equal(loaded.email, 'test@example.com');
  });
});

describe('INTEGRATION: Static Security & Flow Regression Contracts', () => {
  test('sign_in.tsx has zero plaintext password console.log calls', () => {
    const src = fs.readFileSync(path.join(ROOT, 'app/(auth)/(login)/sign_in.tsx'), 'utf8');
    assert.equal(/console\.log\([^)]*(Formik values|Saving biometric credentials|loginCredentials|preloadedCreds)/i.test(src), false);
  });

  test('subscription-payment.tsx supports Vehicle Rental & has no false-positive patterns', () => {
    const src = fs.readFileSync(path.join(ROOT, 'app/(root)/(screens)/(seller)/subscription-payment.tsx'), 'utf8');
    assert.equal(src.includes('subscribeVehicleRental'), true);
    const patternsMatch = src.match(/const successPatterns\s*=\s*\[([^\]]+)\]/);
    assert.ok(patternsMatch, 'successPatterns array should exist');
    assert.equal(patternsMatch[1].includes("'reference='"), false);
    assert.equal(patternsMatch[1].includes("'paystack.com/close'"), false);
    assert.equal(src.includes('isAllowedPaymentUrl'), true);
  });

  test('app.json and AndroidManifest.xml have no NSAllowsArbitraryLoads or ACCESS_BACKGROUND_LOCATION', () => {
    const appJson = fs.readFileSync(path.join(ROOT, 'app.json'), 'utf8');
    const manifest = fs.readFileSync(path.join(ROOT, 'android/app/src/main/AndroidManifest.xml'), 'utf8');
    assert.equal(appJson.includes('"NSAllowsArbitraryLoads": true'), false);
    assert.equal(appJson.includes('ACCESS_BACKGROUND_LOCATION'), false);
    assert.equal(manifest.includes('ACCESS_BACKGROUND_LOCATION'), false);
    assert.equal(manifest.includes('SYSTEM_ALERT_WINDOW'), false);
  });

  test('app/_layout.tsx hides splash on font error and gates overlays on auth', () => {
    const layout = fs.readFileSync(path.join(ROOT, 'app/_layout.tsx'), 'utf8');
    assert.equal(layout.includes('if (loaded || error)'), true);
    assert.equal(layout.includes('AuthenticatedSessionOverlays'), true);
    assert.equal(layout.includes('RouteAwareChrome'), true);
  });
});
