import React from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator } from 'react-native';
import { WrenchScrewdriverIcon, PhoneIcon, ChatBubbleLeftRightIcon } from 'react-native-heroicons/outline';
import { TrackOrderData } from './types';

interface TrackActiveRepairHeroProps {
  order: TrackOrderData;
  onCall: () => void;
  onChat: () => void;
  isStartingChat: boolean;
}

export const TrackActiveRepairHero: React.FC<TrackActiveRepairHeroProps> = ({
  order,
  onCall,
  onChat,
  isStartingChat,
}) => {
  return (
    <View className="mx-4 mt-4 bg-gradient-to-br from-purple-50 via-white to-slate-50 rounded-3xl p-5 border border-purple-200 shadow-xs mb-3">
      <View className="flex-row items-center justify-between pb-3.5 border-b border-purple-100">
        <View className="flex-row items-center flex-1">
          <View className="w-12 h-12 rounded-2xl bg-purple-100 items-center justify-center mr-3 border border-purple-200">
            <WrenchScrewdriverIcon size={24} color="#7C3AED" />
          </View>
          <View className="flex-1">
            <Text className="text-[11px] font-NunitoBold text-purple-600 uppercase tracking-wider">
              Service Active
            </Text>
            <Text className="text-lg font-NunitoExtraBold text-gray-900 leading-tight">
              Repair In Progress
            </Text>
          </View>
        </View>

        <View className="px-2.5 py-1 bg-purple-100 rounded-full">
          <Text className="text-[11px] font-NunitoBold text-purple-700">Code Verified ✓</Text>
        </View>
      </View>

      <Text className="text-xs font-NunitoMedium text-gray-600 mt-3 leading-relaxed">
        {order.mechanic_name} is actively working on your {order.vehicle_make} {order.vehicle_model}. You will be notified once work is marked complete.
      </Text>

      {/* Quick Contact Specialist */}
      <View className="flex-row mt-3.5 pt-3 border-t border-gray-100 space-x-2 gap-2">
        <TouchableOpacity
          onPress={onCall}
          className="flex-1 py-2.5 bg-slate-900 rounded-xl flex-row items-center justify-center"
          activeOpacity={0.8}
        >
          <PhoneIcon size={16} color="#FFFFFF" />
          <Text className="text-xs font-NunitoBold text-white ml-2">Call Specialist</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={onChat}
          disabled={isStartingChat}
          className="flex-1 py-2.5 bg-primary-500 rounded-xl flex-row items-center justify-center"
          activeOpacity={0.8}
        >
          {isStartingChat ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <>
              <ChatBubbleLeftRightIcon size={16} color="#FFFFFF" />
              <Text className="text-xs font-NunitoBold text-white ml-2">Message</Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
};

export default TrackActiveRepairHero;
