import { ENV_CONFIG } from '@/config/env';

// Shared types and helpers for chat screens

export interface ChatProductReference {
  id: string;
  name: string;
  price?: string | number;
  image?: string;
  category?: string;
}

const PRODUCT_REF_REGEX = /^\[\[OGA[_ ]PRODUCT:(\{[\s\S]*?\})\]\]\s*/;
const TRUNCATED_PRODUCT_REF_REGEX = /^\[\[OGA[_ ]PRODUCT:/;

/**
 * Extracts a clean display string even when a backend notification truncates the marker mid-JSON.
 */
export function formatTruncatedProductRefPreview(rawText?: string | null): string | null {
  if (!rawText || typeof rawText !== 'string') return null;
  if (!TRUNCATED_PRODUCT_REF_REGEX.test(rawText.trim())) return null;

  const { productRef, cleanText } = parseProductRefMessage(rawText);
  if (productRef) {
    const icon = (productRef.category || '').toLowerCase().includes('car') ? '🚗' : '🏷️';
    return cleanText ? `${icon} ${productRef.name}: ${cleanText}` : `${icon} ${productRef.name}`;
  }

  // Fallback for server-truncated notification previews (missing closing ']]')
  const nameMatch = rawText.match(/"n"\s*:\s*"([^"]+)"/);
  const catMatch = rawText.match(/"c"\s*:\s*"([^"]+)"/);
  const name = nameMatch?.[1] || 'Product Listing';
  const icon = (catMatch?.[1] || '').toLowerCase().includes('car') ? '🚗' : '🏷️';
  return `${icon} Inquiry about ${name}`;
}

/**
 * Encodes a product reference into a plain-text chat message so both buyer and seller
 * receive a clickable product card with zero backend changes.
 */
export function encodeProductRefMessage(ref: ChatProductReference, text: string): string {
  const compact = {
    id: String(ref.id),
    n: String(ref.name || 'Product').slice(0, 80),
    p: ref.price !== undefined && ref.price !== null ? String(ref.price) : '',
    i: ref.image && /^https?:\/\//i.test(ref.image) ? ref.image : '',
    c: ref.category ? String(ref.category).slice(0, 40) : '',
  };
  const body = text.trim();
  return body
    ? `[[OGA_PRODUCT:${JSON.stringify(compact)}]]\n${body}`
    : `[[OGA_PRODUCT:${JSON.stringify(compact)}]]`;
}

/**
 * Extracts an embedded product reference card (if present) and clean display text.
 */
export function parseProductRefMessage(rawText?: string | null): {
  productRef: ChatProductReference | null;
  cleanText: string;
} {
  if (!rawText || typeof rawText !== 'string') {
    return { productRef: null, cleanText: '' };
  }
  const match = rawText.match(PRODUCT_REF_REGEX);
  if (!match) {
    return { productRef: null, cleanText: rawText };
  }
  try {
    const parsed = JSON.parse(match[1]);
    if (!parsed?.id) {
      return { productRef: null, cleanText: rawText };
    }
    const productRef: ChatProductReference = {
      id: String(parsed.id),
      name: String(parsed.n || parsed.name || 'Product'),
      price: parsed.p ?? parsed.price ?? '',
      image: parsed.i || parsed.image || '',
      category: parsed.c || parsed.category || '',
    };
    const cleanText = rawText.slice(match[0].length).trim();
    return { productRef, cleanText };
  } catch {
    return { productRef: null, cleanText: rawText };
  }
}

export interface Message {
  id: string | number;
  text: string;
  isSent: boolean;
  timestamp: string;
  status: 'sending' | 'sent' | 'delivered' | 'read' | 'failed';
  is_read?: boolean;
  read?: boolean;
  isTyping?: boolean;
  isVoiceMessage?: boolean;
  voiceDuration?: number;
  voiceUri?: string;
  fileUrl?: string;
  messageType?: string;
}

export function formatTime(seconds: number) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

/**
 * Formats raw ISO timestamp strings (e.g. 2026-10-12T13:08:52.992481+01:00)
 * into a clean, human-readable time format (e.g. 1:08 PM).
 */
export function formatMessageTimestamp(timestamp?: string | number): string {
  if (!timestamp) return '';

  const raw = String(timestamp).trim();
  // If already formatted like "1:08 PM" or "13:08", return as is
  if (/^\d{1,2}:\d{2}\s*(?:AM|PM)?$/i.test(raw)) {
    return raw;
  }

  try {
    const date = new Date(raw);
    if (!isNaN(date.getTime())) {
      return date.toLocaleTimeString([], {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      });
    }
  } catch (_) {}

  return raw;
}

/**
 * Formats a timestamp into a clean date-divider label ("Today", "Yesterday", or "Dec 25, 2026").
 */
export function formatChatDateDivider(timestamp?: string | number): string {
  if (!timestamp) return '';
  const date = new Date(timestamp);
  if (isNaN(date.getTime())) return '';

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const dateStart = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diffDays = Math.round((todayStart - dateStart) / (24 * 60 * 60 * 1000));

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(date.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}),
  });
}

/**
 * Formats a timestamp for the Inbox conversation list ("11:41 AM", "Yesterday", "Mon", or "Dec 25").
 */
export function formatInboxTimestamp(timestamp?: string | number): string {
  if (!timestamp) return '';
  const date = new Date(timestamp);
  if (isNaN(date.getTime())) return '';

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const dateStart = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diffDays = Math.round((todayStart - dateStart) / (24 * 60 * 60 * 1000));

  if (diffDays === 0) {
    return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true });
  }
  if (diffDays === 1) return 'Yesterday';
  if (diffDays > 1 && diffDays < 7) {
    return date.toLocaleDateString('en-US', { weekday: 'short' });
  }
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/**
 * Checks if a string looks like an HTTP/HTTPS or media path URL (without spaces).
 */
export function isUrl(text?: string | null): boolean {
  if (!text || typeof text !== 'string') return false;
  const trimmed = text.trim();
  if (/\s/.test(trimmed)) return false;
  return /^(https?:\/\/|\/media\/)/i.test(trimmed);
}

/**
 * Checks if a string is a valid absolute URI that can be safely loaded by React Native's Image component.
 */
export function isValidImageUri(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (/\s/.test(trimmed)) return false;
  return /^https?:\/\/.+/i.test(trimmed) || /^data:image\/.+/i.test(trimmed) || /^file:\/\/.+/i.test(trimmed);
}

/**
 * Checks if a URL or path represents an image.
 */
export function isImageUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const clean = url.trim();
  if (/\s/.test(clean)) return false;
  const lower = clean.toLowerCase();
  const hasImageExt = /\.(jpe?g|png|gif|webp|bmp|heic|svg)(\?.*)?$/i.test(lower);
  const isMediaSupportPath =
    lower.includes('/media/support_attachments/') ||
    lower.includes('/media/attachments/') ||
    lower.includes('/media/chat/');
  return (isUrl(clean) || clean.startsWith('/')) && (hasImageExt || isMediaSupportPath);
}

/**
 * Parses and normalizes media fields from backend messages (REST or WebSocket)
 * Handles cases where:
 * - The backend returns `file_attachment_url` or `file_attachment`
 * - The backend sets `message_type: "image"` and places the URL directly in `content`
 * - The backend returns a relative URL (`/media/...`)
 * - The message contains an image URL in text
 */
export function parseMessageMedia(m: any): {
  fileUrl?: string;
  messageType: 'text' | 'image' | 'file';
  text: string;
} {
  const baseOrigin = (ENV_CONFIG.API_URL || 'https://api.ogamechanic.org/api/v1').replace(/\/api\/v1\/?$/, '');

  let rawUrl: string | null =
    m?.file_attachment_url ||
    m?.file_attachment ||
    m?.file_url ||
    m?.fileUrl ||
    m?.attachment_url ||
    m?.attachment ||
    null;

  if (typeof rawUrl !== 'string' || /\s/.test(rawUrl.trim())) {
    rawUrl = null;
  }

  const rawContent = (
    typeof m?.content === 'string' ? m.content :
    typeof m?.message === 'string' ? m.message :
    typeof m?.text === 'string' ? m.text : ''
  ).trim();

  const rawType = (m?.message_type || m?.messageType || '').toLowerCase();

  // If no explicit file attachment URL, check if content itself is a media URL (no spaces)
  if (!rawUrl && isUrl(rawContent) && !/\s/.test(rawContent)) {
    if (rawType === 'image' || isImageUrl(rawContent)) {
      rawUrl = rawContent;
    } else if (rawType === 'file') {
      rawUrl = rawContent;
    }
  }

  // Normalize relative URL into an absolute URL
  let fileUrl: string | undefined = undefined;
  if (rawUrl) {
    const trimmed = rawUrl.trim();
    if (/^https?:\/\//i.test(trimmed) || /^data:image\//i.test(trimmed) || /^file:\/\//i.test(trimmed)) {
      fileUrl = trimmed;
    } else if (trimmed.startsWith('/')) {
      fileUrl = `${baseOrigin}${trimmed}`;
    }
  }

  // Ensure fileUrl is a valid URI
  if (fileUrl && !isValidImageUri(fileUrl)) {
    fileUrl = undefined;
  }

  // Determine messageType
  let messageType: 'text' | 'image' | 'file' = 'text';
  if (fileUrl) {
    if (rawType === 'image' || isImageUrl(fileUrl)) {
      messageType = 'image';
    } else {
      messageType = 'file';
    }
  } else if (rawType === 'image') {
    messageType = 'image';
  } else if (rawType === 'file' || rawType === 'document') {
    messageType = 'file';
  }

  // Determine clean display text: suppress raw URLs or system placeholders when an image is shown
  let text = rawContent;
  if (fileUrl) {
    const isUrlText = rawContent === fileUrl || rawContent === rawUrl || isUrl(rawContent);
    const isPlaceholderText =
      /^sent a(n)? image:/i.test(rawContent) ||
      /^attachment:/i.test(rawContent) ||
      /^image:/i.test(rawContent);

    if (isUrlText || isPlaceholderText) {
      text = '';
    }
  }

  return {
    fileUrl,
    messageType,
    text,
  };
}

/**
 * Formats a message or last_message object into a clean, human-readable preview string
 * for conversation / ticket lists (e.g. "📷 Photo", "📎 Attachment", or plain text).
 */
export function formatMessagePreview(message?: any): string {
  if (!message) return "No messages yet";

  const rawObj = typeof message === 'string' ? { content: message } : message;
  const media = parseMessageMedia(rawObj);

  // If it's an image
  if (media.messageType === 'image' || isImageUrl(media.fileUrl) || isImageUrl(rawObj.content)) {
    if (media.text && media.text.trim()) {
      return `📷 ${media.text.trim()}`;
    }
    return "📷 Photo";
  }

  // If it's a file / document
  if (media.messageType === 'file' || media.fileUrl) {
    if (media.text && media.text.trim()) {
      return `📎 ${media.text.trim()}`;
    }
    return "📎 Attachment";
  }

  const rawContent = (
    typeof rawObj.content === 'string' ? rawObj.content :
    typeof rawObj.message === 'string' ? rawObj.message :
    typeof rawObj.text === 'string' ? rawObj.text : ''
  ).trim();

  if (!rawContent) {
    return "No messages yet";
  }

  // Render embedded product references cleanly in inbox/notification previews (including truncated server previews)
  const productPreview = formatTruncatedProductRefPreview(rawContent);
  if (productPreview) {
    return productPreview;
  }

  if (isImageUrl(rawContent)) {
    return "📷 Photo";
  }
  if (isUrl(rawContent)) {
    return "📎 Attachment";
  }

  return rawContent;
}
