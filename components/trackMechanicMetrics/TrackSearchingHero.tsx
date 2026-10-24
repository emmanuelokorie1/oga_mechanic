import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { ClockIcon } from 'react-native-heroicons/outline';

interface TrackSearchingHeroProps {
  elapsedSeconds: number;
  onFindAnotherSpecialist: () => void;
}

export const TrackSearchingHero: React.FC<TrackSearchingHeroProps> = ({
  elapsedSeconds,
  onFindAnotherSpecialist,
}) => {
  return (
    <View className="mx-4 mt-4 bg-gradient-to-br from-amber-500/10 via-amber-500/5 to-white rounded-3xl p-5 border border-amber-200/80 shadow-xs">
      <View className="items-center text-center py-2">
        <View className="relative w-18 h-18 items-center justify-center mb-3">
          <View className="w-16 h-16 rounded-full bg-amber-500/20 items-center justify-center">
            <View className="w-12 h-12 rounded-full bg-amber-500/30 items-center justify-center">
              <ClockIcon size={26} color="#D97706" />
            </View>
          </View>
        </View>

        <Text className="text-lg font-NunitoExtraBold text-gray-900 mb-1">
          Finding Nearby Specialist...
        </Text>
        <Text className="text-xs font-NunitoMedium text-gray-500 text-center max-w-xs mb-3.5 leading-5">
          We're dispatching your service request to verified mechanics near your vehicle location.
        </Text>

        {/* Matching Status Pill */}
        <View className="flex-row items-center bg-white px-3.5 py-1.5 rounded-full border border-amber-200 shadow-2xs">
          <View className="w-2 h-2 rounded-full bg-amber-500 mr-2" />
          <Text className="text-xs font-NunitoBold text-amber-900">
            {elapsedSeconds < 180 ? 'Expected response: ~3 mins' : 'Still searching for available specialists...'}
          </Text>
        </View>
      </View>

      {/* If wait exceeds 3 minutes, provide helpful options */}
      {elapsedSeconds >= 180 && (
        <View className="mt-4 pt-3.5 border-t border-amber-200/70 bg-white/90 p-3.5 rounded-2xl border">
          <Text className="text-xs font-NunitoBold text-amber-950 mb-1">
            Taking longer than expected?
          </Text>
          <Text className="text-[11px] font-NunitoMedium text-gray-600 mb-3">
            Nearby specialists may be completing previous repairs. You can cancel and browse other available pros.
          </Text>
          <TouchableOpacity
            onPress={onFindAnotherSpecialist}
            className="bg-amber-600 py-2.5 px-4 rounded-xl self-start active:opacity-90"
            activeOpacity={0.8}
          >
            <Text className="text-white font-NunitoBold text-xs">
              Find Another Specialist
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

export default TrackSearchingHero;
