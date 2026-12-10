import React from "react";
import { View, Text, TouchableOpacity, Platform } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import {
  ShieldCheckIcon,
  ArrowRightIcon,
} from "react-native-heroicons/outline";

interface VINCheckCardProps {
  vin?: string | null;
  title?: string;
  subtitle?: string;
  actionLabel?: string;
  badgeText?: string;
  onPress: () => void;
  className?: string;
}

const VINCheckCard: React.FC<VINCheckCardProps> = ({
  vin,
  title,
  subtitle,
  actionLabel,
  badgeText = "VIN INTELLIGENCE",
  onPress,
  className = "mb-4",
}) => {
  const cleanVin = vin && vin !== "N/A" ? vin.trim() : "";

  const resolvedTitle =
    title || (cleanVin ? "Verify Vehicle History" : "Check Vehicle VIN History");
  const resolvedSubtitle =
    subtitle || "Factory specs, Oga Mechanic repairs, recalls & accidents";
  const resolvedAction =
    actionLabel || (cleanVin ? "Check VIN" : "Search VIN");

  const handlePress = () => {
    if (Platform.OS === "ios") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    onPress();
  };

  return (
    <TouchableOpacity
      onPress={handlePress}
      activeOpacity={0.85}
      className={className}
      style={{
        shadowColor: "#D30309",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.08,
        shadowRadius: 12,
        elevation: 3,
      }}
    >
      <LinearGradient
        colors={["#FFF6F6", "#FFFFFF", "#F8FAFC"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          borderRadius: 22,
          borderWidth: 1,
          borderColor: "#F6D5D6",
          overflow: "hidden",
        }}
      >
        <View className="p-4">
          {/* Top Micro-Header */}
          <View className="flex-row items-center justify-between mb-2.5">
            <View className="flex-row items-center">
              <View className="w-2 h-2 rounded-full bg-[#D30309] mr-2" />
              <Text className="text-[10px] font-NunitoExtraBold text-[#B91C1C] tracking-widest uppercase">
                {badgeText}
              </Text>
            </View>
            <View className="bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full flex-row items-center">
              <ShieldCheckIcon size={11} color="#059669" />
              <Text className="text-[10px] font-NunitoBold text-emerald-700 ml-1">
                Instant Report
              </Text>
            </View>
          </View>

          {/* Main Content Row */}
          <View className="flex-row items-center justify-between">
            <View className="flex-1 pr-3">
              <Text className="text-[15px] font-NunitoExtraBold text-gray-900">
                {resolvedTitle}
              </Text>

              {cleanVin ? (
                <View className="self-start mt-1.5 bg-gray-900/5 border border-gray-200/80 px-2.5 py-1 rounded-lg">
                  <Text
                    className="text-[11px] font-NunitoExtraBold text-gray-800 tracking-widest"
                    numberOfLines={1}
                  >
                    {cleanVin}
                  </Text>
                </View>
              ) : (
                <Text
                  className="text-xs text-gray-500 font-NunitoMedium mt-1 leading-4"
                  numberOfLines={2}
                >
                  {resolvedSubtitle}
                </Text>
              )}
            </View>

            {/* Sleek Action Pill */}
            <View className="bg-[#D30309] px-3.5 py-2.5 rounded-xl flex-row items-center">
              <Text className="text-white text-xs font-NunitoExtraBold mr-1.5">
                {resolvedAction}
              </Text>
              <ArrowRightIcon size={13} color="#FFFFFF" />
            </View>
          </View>
        </View>
      </LinearGradient>
    </TouchableOpacity>
  );
};

export default VINCheckCard;
