import React, { useCallback, useMemo, useEffect, useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { useQueryClient, useQuery } from '@tanstack/react-query';
import ChatScreen from '@/components/templates/ChatScreen';
import { useP2PChatSocket } from '@/hooks/useP2PChatSocket';
import { useUserStore } from '@/stores/userStore';
import { usePrimaryUserProfile } from '@/hooks/useUserProfile';
import {
  communicationsAPI,
  extractChatRooms,
  normalizeChatRole,
  resolveRoomParticipant,
} from '@/lib/api/communications';
import { ChatProductReference, encodeProductRefMessage } from '@/utils/chatUtils';

const ChatRoomScreen = () => {
  const params = useLocalSearchParams();
  const roomId = params.roomId as string;
  const participantName = params.participantName as string;
  const participantAvatar = params.participantAvatar as string;
  const headerSubtitle = (params.subtitle as string) || "Direct Chat";

  const [pendingProductRef, setPendingProductRef] = useState<ChatProductReference | null>(() => {
    const pid = typeof params.productId === 'string' ? params.productId.trim() : '';
    if (!pid) return null;
    return {
      id: pid,
      name: (typeof params.productName === 'string' && params.productName) || 'Product Listing',
      price: typeof params.productPrice === 'string' ? params.productPrice : '',
      image: typeof params.productImage === 'string' ? params.productImage : '',
      category: typeof params.productCategory === 'string' ? params.productCategory : '',
    };
  });
  
  const currentUser = useUserStore(state => state.user);
  const userEmail = (currentUser?.email || '').toLowerCase();
  const userId = currentUser?.id;

  const { data: profileResponse } = usePrimaryUserProfile();
  const currentRole = (profileResponse?.data?.current_role || (currentUser as any)?.current_role || '').toLowerCase();

  // Initialize the real-time socket hook
  const {
    messages,
    isTyping,
    isLoadingHistory,
    isConnected,
    sendMessage,
    retryMessage,
    sendTypingStatus,
    markMessagesAsRead,
    reconnect,
  } = useP2PChatSocket(roomId);

  // Map backend messages to UI format
  const mappedMessages = useMemo(() => {
    return messages.map(m => {
      const msgRole = (m.senderRole || m.active_role || '').toLowerCase();
      const rawSenderEmail = m.sender_email || (typeof m.sender === 'string' && m.sender.includes('@') ? m.sender : '');
      const msgEmail = rawSenderEmail ? rawSenderEmail.toLowerCase() : '';
      const senderObj = typeof m.sender === 'object' && m.sender !== null ? m.sender : null;
      const msgSenderId = senderObj?.id || m.sender_id || (typeof m.sender === 'string' && !m.sender.includes('@') ? m.sender : null);

      // Check if message was sent by current user
      const isSent = m.isSent === true || 
                    m.sender === 'me' || 
                    (userId && msgSenderId && String(msgSenderId) === String(userId) && (!msgRole || !currentRole || msgRole === currentRole)) ||
                    (userEmail && msgEmail && msgEmail === userEmail && (!msgRole || !currentRole || msgRole === currentRole));
      
      const rawText = m.text ?? m.content ?? (typeof m.message === 'string' ? m.message : (m.message?.content || m.message?.text)) ?? '';
      const text = typeof rawText === 'string' ? rawText : (rawText && typeof rawText === 'object' ? String(rawText.content || rawText.text || '') : String(rawText || ''));

      return {
        ...m,
        isSent,
        text,
      };
    });
  }, [messages, userEmail, userId, currentRole]);

  const queryClient = useQueryClient();

  // When leaving the chat screen, ensure chatRooms cache is refreshed
  useEffect(() => {
    return () => {
      queryClient.invalidateQueries({ queryKey: ['chatRooms'] });
    };
  }, [queryClient]);

  const storeActiveRole = useUserStore((state) => state.activeRole);
  const activeChatRole = normalizeChatRole(storeActiveRole || currentRole);

  const { data: roomsData } = useQuery({
    queryKey: ['chatRooms', activeChatRole || 'default'],
    queryFn: () => communicationsAPI.getChatRooms(activeChatRole),
    staleTime: 60 * 1000,
  });

  const participant = useMemo(() => {
    const rooms = extractChatRooms(roomsData);
    const currentRoom = rooms.find((r: any) => String(r.id) === String(roomId));
    const resolved = currentRoom
      ? resolveRoomParticipant(currentRoom, userId)
      : { name: 'User', avatar: '', phone: '', raw: {} };

    const isGeneric =
      !participantName ||
      participantName === 'User' ||
      participantName === 'Participant' ||
      participantName === 'Seller';

    const name = !isGeneric
      ? participantName
      : resolved.name !== 'User'
      ? resolved.name
      : participantName || 'User';

    const avatar = participantAvatar || resolved.avatar || undefined;

    return {
      name,
      avatar,
      phone: (params.participantPhone as string) || resolved.phone || "",
      isOnline: isConnected,
    };
  }, [roomsData, roomId, userId, participantName, participantAvatar, params.participantPhone, isConnected]);

  const handleSendMessage = useCallback((text: string) => {
    if (pendingProductRef) {
      const encoded = encodeProductRefMessage(pendingProductRef, text);
      sendMessage(encoded);
      setPendingProductRef(null);
    } else {
      sendMessage(text);
    }
  }, [sendMessage, pendingProductRef]);

  const handleTyping = useCallback((typing: boolean) => {
    sendTypingStatus(typing);
  }, [sendTypingStatus]);

  return (
    <ChatScreen
      participant={participant}
      messages={mappedMessages}
      onSendMessage={handleSendMessage}
      onRetryMessage={retryMessage}
      onTyping={handleTyping}
      onReconnect={reconnect}
      isConnected={isConnected}
      isTyping={isTyping}
      isLoadingHistory={isLoadingHistory}
      headerSubtitle={headerSubtitle}
      showAttachmentButton={false}
      attachedProduct={pendingProductRef}
      onDismissAttachedProduct={() => setPendingProductRef(null)}
    />
  );
};

export default ChatRoomScreen;
