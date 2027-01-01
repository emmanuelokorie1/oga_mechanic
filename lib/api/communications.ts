import api from '../axios';
import { SERVICE_ENDPOINTS } from '../endpoints';

export type ChatRole = 'user' | 'merchant' | 'vehicle_rental' | 'mechanic';

export const normalizeChatRole = (rawRole?: string | null): ChatRole | undefined => {
  if (!rawRole) return undefined;
  const r = String(rawRole).toLowerCase().trim();
  if (r === 'merchant' || r === 'seller') return 'merchant';
  if (r === 'vehicle_rental' || r === 'rental' || r === 'vehicle_rental_owner') return 'vehicle_rental';
  if (r === 'mechanic') return 'mechanic';
  if (r === 'user' || r === 'primary_user' || r === 'customer') return 'user';
  return undefined;
};

export const formatChatRoleLabel = (rawRole?: string | null): string | null => {
  const role = normalizeChatRole(rawRole);
  if (role === 'merchant') return 'Merchant';
  if (role === 'vehicle_rental') return 'Rental Host';
  if (role === 'mechanic') return 'Mechanic';
  if (role === 'user') return 'Customer';
  return null;
};

/**
 * Resolves the display name, avatar, phone, and raw object for the other participant in a ChatRoom.
 * Handles `other_participant`, `participants` arrays, business/store names, and self-role testing rooms.
 */
export const resolveRoomParticipant = (
  room: any,
  currentUserId?: string | number | null
): { name: string; avatar: string; phone: string; raw: any } => {
  const participantsList: any[] = Array.isArray(room?.participants) ? room.participants : [];
  const otherFromList =
    participantsList.find(
      (p: any) =>
        p &&
        currentUserId != null &&
        String(p.id ?? p.user_id ?? '') !== String(currentUserId)
    ) || participantsList[0];

  const raw =
    room?.other_participant ||
    otherFromList ||
    room?.participant ||
    room?.recipient ||
    room?.merchant ||
    room?.seller ||
    {};

  const firstLast = [raw?.first_name, raw?.last_name].filter(Boolean).join(' ').trim();
  const emailHandle =
    typeof raw?.email === 'string' && raw.email.includes('@')
      ? raw.email.split('@')[0]
      : '';

  const name =
    raw?.business_name ||
    raw?.store_name ||
    raw?.full_name ||
    firstLast ||
    raw?.name ||
    raw?.username ||
    emailHandle ||
    'User';

  const avatar =
    raw?.avatar ||
    raw?.profile_picture ||
    raw?.logo ||
    raw?.selfie ||
    raw?.image ||
    '';

  const phone = raw?.phone_number || raw?.phone || '';

  return { name: String(name).trim() || 'User', avatar, phone, raw };
};

export interface ChatParticipant {
  id: string;
  email: string;
  first_name: string;
  last_name?: string;
  avatar?: string;
}

export interface ChatMessage {
  id: string;
  content: string;
  sender: string;
  created_at: string;
  message_type: 'text' | 'image' | 'file';
}

export interface ChatRoom {
  id: string;
  other_participant: ChatParticipant;
  my_role?: ChatRole | null;
  other_participant_role?: ChatRole | null;
  unread_count: number;
  last_message: ChatMessage | null;
  created_at: string;
  updated_at: string;
}

export interface ChatRoomsResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: {
    status: boolean;
    message: string;
    data: ChatRoom[];
  };
}

/**
 * Helper to safely extract chat room array regardless of backend wrapper structure.
 * Handles { data: { results: [...] } }, { results: { data: [...] } }, { data: [...] }, { results: [...] }, and raw arrays.
 */
export const extractChatRooms = (response: any): ChatRoom[] => {
  if (!response) return [];
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.data?.results)) return response.data.results;
  if (Array.isArray(response?.results?.data)) return response.results.data;
  if (Array.isArray(response?.data)) return response.data;
  if (Array.isArray(response?.results)) return response.results;
  return [];
};

/**
 * Helper to safely extract chat message array regardless of backend wrapper structure.
 */
export const extractMessages = (response: any): any[] => {
  if (!response) return [];
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.data?.results)) return response.data.results;
  if (Array.isArray(response?.results?.data)) return response.results.data;
  if (Array.isArray(response?.data?.data)) return response.data.data;
  if (Array.isArray(response?.data)) return response.data;
  if (Array.isArray(response?.results)) return response.results;
  return [];
};

const inFlightCommPromises = new Map<string, Promise<any>>();

const dedupeInFlight = <T>(key: string, fetcher: () => Promise<T>): Promise<T> => {
  const existing = inFlightCommPromises.get(key);
  if (existing) {
    return existing;
  }
  const promise = fetcher().finally(() => {
    inFlightCommPromises.delete(key);
  });
  inFlightCommPromises.set(key, promise);
  return promise;
};

export const communicationsAPI = {
  /**
   * Retrieves chat rooms for the authenticated user, optionally filtered by active role.
   */
  getChatRooms: async (role?: ChatRole | string | null): Promise<ChatRoomsResponse> => {
    const normalizedRole = normalizeChatRole(role);
    const dedupeKey = `chat-rooms:${normalizedRole || 'default'}`;
    const url = normalizedRole
      ? `${SERVICE_ENDPOINTS.COMMUNICATIONS_CHAT_ROOMS}?role=${encodeURIComponent(normalizedRole)}`
      : SERVICE_ENDPOINTS.COMMUNICATIONS_CHAT_ROOMS;

    return dedupeInFlight(dedupeKey, async () => {
      const response = await api.get(url);
      return response.data;
    });
  },

  /**
   * Retrieves messages for a specific chat room.
   * Requests a large page size and follows DRF pagination `next` links so the
   * newest messages are never cut off on page 2+ when re-opening a chat room.
   */
  getRoomMessages: async (roomId: string): Promise<any> => {
    const cleanRoomId = roomId.replace(/^\/|\/$/g, '');
    const firstUrl = `${SERVICE_ENDPOINTS.COMMUNICATIONS_CHAT_ROOMS}${cleanRoomId}/messages/?limit=100&page_size=100`;
    const firstRes = await api.get(firstUrl);
    const firstData = firstRes.data;

    const getResults = (payload: any): any[] | null => {
      if (Array.isArray(payload?.data?.results)) return payload.data.results;
      if (Array.isArray(payload?.results?.data)) return payload.results.data;
      if (Array.isArray(payload?.results)) return payload.results;
      return null;
    };
    const getNextUrl = (payload: any): string | null =>
      payload?.data?.next || payload?.next || null;

    const firstResults = getResults(firstData);
    let nextUrl = getNextUrl(firstData);

    if (!firstResults || !nextUrl) {
      return firstData;
    }

    const merged = [...firstResults];
    let safetyPages = 0;
    while (nextUrl && safetyPages < 5) {
      safetyPages += 1;
      try {
        const nextRes = await api.get(nextUrl);
        const nextData = nextRes.data;
        const pageItems = getResults(nextData);
        if (pageItems && pageItems.length > 0) {
          merged.push(...pageItems);
        }
        nextUrl = getNextUrl(nextData);
      } catch {
        break;
      }
    }

    if (Array.isArray(firstData?.data?.results)) {
      return { ...firstData, data: { ...firstData.data, results: merged, next: null } };
    }
    if (Array.isArray(firstData?.results?.data)) {
      return { ...firstData, results: { ...firstData.results, data: merged }, next: null };
    }
    return { ...firstData, results: merged, next: null };
  },

  /**
   * Initializes a role-scoped conversation with another user.
   * Returns existing room if one already exists for the same participants and roles.
   */
  createChatRoom: async (
    participantIds: string[],
    options?: {
      initiator_role?: ChatRole | string | null;
      recipient_role?: ChatRole | string | null;
    }
  ): Promise<any> => {
    const payload: Record<string, any> = {
      participant_ids: participantIds,
    };
    const initiatorRole = normalizeChatRole(options?.initiator_role);
    const recipientRole = normalizeChatRole(options?.recipient_role);
    if (initiatorRole) payload.initiator_role = initiatorRole;
    if (recipientRole) payload.recipient_role = recipientRole;

    const response = await api.post(SERVICE_ENDPOINTS.COMMUNICATIONS_CHAT_ROOMS, payload);
    return response.data;
  },

  /**
   * Sends a message via REST (Fallback method).
   */
  sendMessage: async (roomId: string, content: string, messageType: string = 'text'): Promise<any> => {
    const cleanRoomId = roomId.replace(/^\/|\/$/g, '');
    const response = await api.post(`${SERVICE_ENDPOINTS.COMMUNICATIONS_CHAT_ROOMS}${cleanRoomId}/messages/`, {
      content,
      message_type: messageType
    });
    return response.data;
  },

  /**
   * Marks specific messages as read.
   */
  markMessagesAsRead: async (roomId: string, messageIds: string[] = []): Promise<any> => {
    const cleanRoomId = roomId.replace(/^\/|\/$/g, '');
    const payload = {
      message_ids: (messageIds || []).map(String)
    };
    console.log(`🌐 [communicationsAPI.markMessagesAsRead] POST to ${cleanRoomId}:`, payload);
    const response = await api.post(`${SERVICE_ENDPOINTS.COMMUNICATIONS_CHAT_ROOMS}${cleanRoomId}/mark-read/`, payload);
    return response.data;
  },

  /**
   * Lists unread chat notifications for the authenticated user.
   */
  getChatNotifications: async (): Promise<any> => {
    const response = await api.get(SERVICE_ENDPOINTS.COMMUNICATIONS_NOTIFICATIONS);
    return response.data;
  },

  /**
   * Marks chat notifications as read.
   * Pass notification_ids or leave empty to mark all as read.
   */
  markChatNotificationsAsRead: async (notificationIds: string[] = []): Promise<any> => {
    const response = await api.patch(SERVICE_ENDPOINTS.COMMUNICATIONS_NOTIFICATIONS, {
      notification_ids: notificationIds
    });
    return response.data;
  },
};

