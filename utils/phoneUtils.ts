import { Details } from '@/constants/data';

/**
 * Official Oga Mechanic admin/support phone number used whenever a seller,
 * mechanic, or customer phone number is missing or invalid.
 * Centralized in constants/data.ts (`Details.phone`) for easy updates.
 */
export const OGA_MECHANIC_ADMIN_PHONE = Details.phone;

const PLACEHOLDER_PHONE_DIGITS = new Set([
  '08000000000',
  '2348000000000',
  '2340000000000',
  '0000000000',
  '00000000000',
]);

/**
 * Resolves a raw phone number into E.164 format, falling back to the official
 * Oga Mechanic admin number (+2347067556753) if the input is empty, "N/A",
 * too short, or a placeholder value.
 */
export const resolvePhoneWithAdminFallback = (phone?: string | null): string => {
  if (!phone) return OGA_MECHANIC_ADMIN_PHONE;
  const digitsOnly = phone.replace(/\D/g, '');
  if (digitsOnly.length < 7 || PLACEHOLDER_PHONE_DIGITS.has(digitsOnly) || /^0+$/.test(digitsOnly)) {
    return OGA_MECHANIC_ADMIN_PHONE;
  }
  return formatPhoneNumber(phone) || OGA_MECHANIC_ADMIN_PHONE;
};

/**
 * Normalizes a phone number into E.164 format (e.g. "+2347084844214") for tel: links & APIs.
 * Handles:
 * - "2347084844214"   -> "+2347084844214"
 * - "+23407084844214" -> "+2347084844214" (strips stray trunk 0 after 234)
 * - "23407084844214"  -> "+2347084844214"
 * - "002347084844214" -> "+2347084844214"
 * - "07084844214"     -> "+2347084844214"
 * - "7084844214"      -> "+2347084844214"
 * - "+447700900123"   -> "+447700900123" (preserves valid non-NG international numbers)
 */
export const formatPhoneNumber = (phone: string): string => {
  if (!phone) return '';

  let formatted = phone.trim().replace(/[^\d+]/g, '');
  if (!formatted) return '';

  // Convert 00 international dialing prefix to +
  if (formatted.startsWith('00')) {
    formatted = '+' + formatted.slice(2);
  }

  // Strip stray leading 0 after +234 (e.g. +234070... -> +23470...)
  if (/^\+2340\d{10}$/.test(formatted)) {
    return '+234' + formatted.slice(5);
  }

  // Already has a valid + prefix
  if (formatted.startsWith('+')) {
    return formatted;
  }

  // Strip stray leading 0 after 234 (e.g. 234070... -> +23470...)
  if (/^2340\d{10}$/.test(formatted)) {
    return '+234' + formatted.slice(4);
  }

  // Starts with Nigerian country code 234 without + (e.g. 2347084844214)
  if (formatted.startsWith('234') && formatted.length >= 13) {
    return '+' + formatted;
  }

  // Local Nigerian number starting with 0 (e.g. 07084844214)
  if (formatted.startsWith('0')) {
    return '+234' + formatted.slice(1);
  }

  // 10-digit Nigerian number without leading 0 (e.g. 7084844214)
  if (formatted.length === 10) {
    return '+234' + formatted;
  }

  // Fallback: prepend +234
  return '+234' + formatted;
};

/**
 * Returns a digits-only international number for WhatsApp https://wa.me/<digits> links.
 * e.g. "07084844214" or "+234 708 484 4214" -> "2347084844214"
 */
export const formatWhatsAppNumber = (phone: string): string => {
  const e164 = formatPhoneNumber(phone);
  return e164.replace(/\D/g, '');
};

/**
 * Returns a clean, readable international phone number for UI display.
 * e.g. "2347084844214" -> "+234 708 484 4214"
 */
export const formatDisplayPhoneNumber = (phone: string): string => {
  const e164 = formatPhoneNumber(phone);
  if (!e164) return '';

  // Format standard Nigerian 13-digit numbers: +234 XXX XXX XXXX
  if (/^\+234\d{10}$/.test(e164)) {
    const local = e164.slice(4);
    return `+234 ${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}`;
  }

  return e164;
};
