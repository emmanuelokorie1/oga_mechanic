import React from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator } from 'react-native';
import { UserIcon, PhoneIcon, ChatBubbleLeftRightIcon } from 'react-native-heroicons/outline';
import { CheckBadgeIcon } from 'react-native-heroicons/solid';

interface CustomerInfoCardProps {
  customer: any;
  status?: string;
  onCall?: () => void;
  onChat?: () => void;
  isStartingChat?: boolean;
}

const CustomerInfoCard: React.FC<CustomerInfoCardProps> = ({
  customer,
  status,
  onCall,
  onChat,
  isStartingChat = false,
}) => {
  const firstName = customer?.first_name || '';
  const lastName = customer?.last_name || '';
  const fullName = `${firstName} ${lastName}`.trim() || 'Customer';
  const initials = `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase() || 'C';
  const showContactActions = !!(onCall || onChat);

  return (
    <View className="bg-white rounded-2xl p-4 mb-4 border border-gray-200">
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center flex-1 mr-3">
          {/* Avatar with Initials */}
          <View className="w-12 h-12 rounded-full bg-gradient-to-br bg-red-50 border border-red-100 items-center justify-center mr-3">
            <Text className="text-base font-NunitoExtraBold text-red-600">
              {initials}
            </Text>
          </View>

          <View className="flex-1">
            <View className="flex-row items-center">
              <Text className="text-base font-NunitoBold text-gray-900" numberOfLines={1}>
                {fullName}
              </Text>
              <CheckBadgeIcon size={16} color="#059669" className="ml-1" />
            </View>
            <Text className="text-xs font-NunitoMedium text-gray-400 mt-0.5">
              Verified Vehicle Owner
            </Text>
          </View>
        </View>

        {/* Quick Contact Actions */}
        {showContactActions && (
          <View className="flex-row items-center gap-2">
            {onCall && (
              <TouchableOpacity
                onPress={onCall}
                activeOpacity={0.7}
                className="w-10 h-10 rounded-full bg-gray-100 items-center justify-center border border-gray-200"
                accessibilityLabel="Call Customer"
              >
                <PhoneIcon size={18} color="#1F2937" />
              </TouchableOpacity>
            )}

            {onChat && (
              <TouchableOpacity
                onPress={onChat}
                disabled={isStartingChat}
                activeOpacity={0.7}
                className="w-10 h-10 rounded-full bg-red-600 items-center justify-center shadow-sm"
                accessibilityLabel="Chat Customer"
              >
                {isStartingChat ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <ChatBubbleLeftRightIcon size={18} color="#FFFFFF" />
                )}
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>
    </View>
  );
};

export default CustomerInfoCard;

