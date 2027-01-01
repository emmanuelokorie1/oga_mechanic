import React, { useState, useMemo, useCallback, useRef } from 'react';
import { View, Text, FlatList, TouchableOpacity, Image, RefreshControl, TextInput, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import {
  communicationsAPI,
  extractChatRooms,
  normalizeChatRole,
  formatChatRoleLabel,
  resolveRoomParticipant,
} from '@/lib/api/communications';
import { usePrimaryUserProfile } from '@/hooks/useUserProfile';
import { useUserStore } from '@/stores/userStore';
import { router, useFocusEffect } from 'expo-router';
import BackArrowBtn from '@/components/BackArrowBtn';
import { ChatBubbleLeftRightIcon, UserIcon, MagnifyingGlassIcon, XMarkIcon } from 'react-native-heroicons/outline';
import { formatMessagePreview, formatInboxTimestamp } from '@/utils/chatUtils';

const InboxScreen = () => {
  const [refreshing, setRefreshing] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const { data: profileResponse } = usePrimaryUserProfile();
  const storeActiveRole = useUserStore((state) => state.activeRole);

  const activeChatRole = useMemo(() => {
    const rawRole =
      storeActiveRole ||
      profileResponse?.data?.current_role ||
      (profileResponse as any)?.current_role;
    return normalizeChatRole(rawRole);
  }, [storeActiveRole, profileResponse]);

  const isSeller = activeChatRole === 'merchant' || activeChatRole === 'vehicle_rental';

  // Fetch role-scoped chat rooms (Conversations)
  const { data: roomsData, isLoading, refetch } = useQuery({
    queryKey: ['chatRooms', activeChatRole || 'default'],
    queryFn: () => communicationsAPI.getChatRooms(activeChatRole),
  });

  const isInitialLoadRef = useRef(true);

  // Automatically "trigger the get chat" whenever this screen comes into focus (skip initial mount to avoid duplicate calls)
  useFocusEffect(
    useCallback(() => {
      if (isInitialLoadRef.current) {
        isInitialLoadRef.current = false;
        return;
      }
      refetch();
    }, [refetch])
  );

  const rooms = useMemo(() => extractChatRooms(roomsData), [roomsData]);

  const filteredRooms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rooms;
    const currentUserId = profileResponse?.data?.user_id || (profileResponse as any)?.id;
    return rooms.filter((item: any) => {
      const participant =
        item.other_participant ||
        item.participants?.find((p: any) => p?.id !== currentUserId) ||
        item.participant ||
        {};
      const name = `${participant.first_name || ''} ${participant.last_name || ''} ${participant.email || ''} ${participant.name || ''}`.toLowerCase();
      const preview = item.last_message ? formatMessagePreview(item.last_message).toLowerCase() : '';
      return name.includes(q) || preview.includes(q);
    });
  }, [rooms, searchQuery, profileResponse]);

  const onRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  const renderRoomItem = ({ item }: { item: any }) => {
    const currentUserId = profileResponse?.data?.user_id || (profileResponse as any)?.id;
    const {
      name: participantName,
      avatar: participantAvatar,
      phone: participantPhone,
    } = resolveRoomParticipant(item, currentUserId);
    const lastMessage = item.last_message;
    const unreadCount = item.unread_count || 0;
    const otherRoleLabel = formatChatRoleLabel(item.other_participant_role);

    return (
      <TouchableOpacity
        onPress={() => router.push({
          pathname: "/(root)/(screens)/(user)/chat-room",
          params: {
            roomId: item.id,
            participantName: participantName,
            participantAvatar: participantAvatar,
            participantPhone: participantPhone,
            subtitle: otherRoleLabel || undefined,
          }
        })}
        className="flex-row items-center px-4 py-4 border-b border-gray-50 bg-white active:bg-gray-50"
      >
        {/* Avatar */}
        <View className="relative">
          <View className="w-14 h-14 bg-gray-100 rounded-full overflow-hidden items-center justify-center border border-gray-100">
            {participantAvatar ? (
              <Image source={{ uri: participantAvatar }} className="w-full h-full" />
            ) : (
              <UserIcon size={30} color="#94a3b8" />
            )}
          </View>
          {item.is_active && (
            <View className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-emerald-500 rounded-full border-2 border-white" />
          )}
        </View>

        {/* Content */}
        <View className="flex-1 ml-4">
          <View className="flex-row justify-between items-center mb-1">
            <View className="flex-row items-center flex-1 mr-2">
              <Text className="text-base font-NunitoBold text-gray-900 shrink" numberOfLines={1}>
                {participantName}
              </Text>
              {otherRoleLabel && (
                <View className="ml-2 px-2 py-0.5 rounded-full bg-gray-100">
                  <Text className="text-[10px] font-NunitoBold text-gray-600">
                    {otherRoleLabel}
                  </Text>
                </View>
              )}
            </View>
            {lastMessage?.created_at && (
              <Text className="text-[11px] text-gray-400 font-NunitoMedium">
                {formatInboxTimestamp(lastMessage.created_at)}
              </Text>
            )}
          </View>
          
          <View className="flex-row justify-between items-center">
            <Text 
              className={`text-sm flex-1 mr-2 ${unreadCount > 0 ? 'font-NunitoBold text-gray-900' : 'font-NunitoMedium text-gray-500'}`}
              numberOfLines={1}
            >
              {lastMessage ? formatMessagePreview(lastMessage) : "Start a conversation..."}
            </Text>
            
            {unreadCount > 0 && (
              <View className="bg-red-500 rounded-full px-2 py-0.5 min-w-[20px] items-center justify-center">
                <Text className="text-white text-[10px] font-NunitoBold">{unreadCount}</Text>
              </View>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-white" edges={['top']}>
      {/* Header */}
      <View className="px-4 py-3 flex-row items-center justify-between border-b border-gray-100">
        <View className="flex-row items-center">
          <BackArrowBtn />
          <Text className="text-xl font-NunitoExtraBold text-gray-900 ml-2">Messages</Text>
        </View>
        <TouchableOpacity
          onPress={() => {
            if (isSearchOpen) setSearchQuery('');
            setIsSearchOpen((prev) => !prev);
          }}
          className="p-2 bg-gray-50 rounded-full active:bg-gray-100"
        >
          {isSearchOpen ? (
            <XMarkIcon size={20} color="#64748b" />
          ) : (
            <MagnifyingGlassIcon size={20} color="#64748b" />
          )}
        </TouchableOpacity>
      </View>

      {/* Expandable Conversation Search */}
      {isSearchOpen && (
        <View className="px-4 py-2.5 bg-white border-b border-gray-100">
          <View className="flex-row items-center bg-gray-100 rounded-xl px-3 py-2">
            <MagnifyingGlassIcon size={17} color="#94a3b8" />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search conversations..."
              placeholderTextColor="#94a3b8"
              autoFocus
              className="flex-1 ml-2 text-sm font-NunitoMedium text-gray-900"
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <XMarkIcon size={16} color="#94a3b8" />
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}

      {/* List */}
      <FlatList
        data={filteredRooms}
        keyExtractor={(item) => item.id}
        renderItem={renderRoomItem}
        contentContainerStyle={{ flexGrow: 1 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#D30309" />
        }
        ListEmptyComponent={
          isLoading ? (
            <View className="flex-1 items-center justify-center">
              <ActivityIndicator size="large" color="#D30309" />
            </View>
          ) : (
            <View className="flex-1 items-center justify-center px-8">
              <View className="w-20 h-20 bg-gray-50 rounded-full items-center justify-center mb-4">
                <ChatBubbleLeftRightIcon size={40} color="#cbd5e1" />
              </View>
              <Text className="text-lg font-NunitoBold text-gray-900 text-center">
                {searchQuery.trim() ? 'No matching chats' : 'No messages yet'}
              </Text>
              <Text className="text-gray-500 text-center mt-2 font-NunitoMedium px-4">
                {searchQuery.trim()
                  ? `No conversations found matching "${searchQuery.trim()}".`
                  : isSeller
                  ? "When customers inquire about your products or services, their messages will appear here."
                  : "When you message sellers about spare parts or products, their replies will appear here."}
              </Text>
            </View>
          )
        }
      />
    </SafeAreaView>
  );
};

export default InboxScreen;