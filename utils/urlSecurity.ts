const ALLOWED_PAYMENT_HOST_SUFFIXES = [
  'paystack.com',
  'paystack.co',
  'ogamechanic.org',
];

/**
 * Validates that a payment WebView initial URL uses HTTPS and points to a trusted payment gateway
 * or Oga Mechanic domain, preventing open-redirect / phishing URLs via deep-link params.
 */
export function isAllowedPaymentUrl(rawUrl?: string | null): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_PAYMENT_HOST_SUFFIXES.some(
      (suffix) => host === suffix || host.endsWith(`.${suffix}`)
    );
  } catch {
    return false;
  }
}
