import React from 'react';
import { View, Text, TouchableOpacity, Image, ActivityIndicator } from 'react-native';
import OgaMapView, { Marker } from '@/components/OgaMapView';
import {
  UserIcon,
  TruckIcon,
  ArrowTopRightOnSquareIcon,
  PhoneIcon,
  ChatBubbleLeftRightIcon,
} from 'react-native-heroicons/outline';
import {
  MapPinIcon as MapPinIconSolid,
  StarIcon,
  CheckBadgeIcon as CheckBadgeIconSolid,
} from 'react-native-heroicons/solid';
import { TrackOrderData } from './types';

interface TrackLiveMapHeroProps {
  serviceLat: number;
  serviceLng: number;
  mechanicLocation: { latitude: number; longitude: number } | null;
  currentStatus: string;
  order: TrackOrderData;
  orderData: any;
  isStartingChat: boolean;
  onOpenMaps: (address: string) => void;
  onCall: () => void;
  onChat: () => void;
  onMechanicProfile: () => void;
}

export const TrackLiveMapHero: React.FC<TrackLiveMapHeroProps> = ({
  serviceLat,
  serviceLng,
  mechanicLocation,
  currentStatus,
  order,
  orderData,
  isStartingChat,
  onOpenMaps,
  onCall,
  onChat,
  onMechanicProfile,
}) => {
  return (
    <View className="mb-4">
      {/* Map Viewport */}
      <View className="h-[290px] w-full relative bg-slate-200 overflow-hidden shadow-inner">
        <OgaMapView
          initialRegion={{
            latitude: serviceLat,
            longitude: serviceLng,
            latitudeDelta: 0.045,
            longitudeDelta: 0.045,
          }}
          style={{ flex: 1 }}
        >
          {/* User/Destination Marker */}
          <Marker type="user" coordinate={{ latitude: serviceLat, longitude: serviceLng }}>
            <View className="bg-primary-500 p-2.5 rounded-full border-2 border-white shadow-lg">
              <UserIcon size={18} color="#FFFFFF" />
            </View>
          </Marker>

          {/* Mechanic Marker */}
          {mechanicLocation && (
            <Marker type="van" coordinate={mechanicLocation}>
              <View className="bg-gray-900 p-2.5 rounded-full border-2 border-white shadow-lg">
                <TruckIcon size={18} color="#FFFFFF" />
              </View>
            </Marker>
          )}
        </OgaMapView>

        {/* Top Floating Map Controls */}
        <View className="absolute top-3 left-4 right-4 flex-row items-center justify-between">
          <View className="bg-white/95 px-3 py-1.5 rounded-full border border-gray-100 flex-row items-center shadow-md">
            <View className="w-2 h-2 rounded-full bg-emerald-500 mr-2 animate-pulse" />
            <Text className="text-[11px] font-NunitoBold text-gray-800 tracking-wide">
              {currentStatus === 'in_transit'
                ? 'SPECIALIST EN ROUTE'
                : currentStatus === 'arrived'
                ? 'SPECIALIST AT LOCATION'
                : 'DISPATCH CONFIRMED'}
            </Text>
          </View>

          {order.service_address ? (
            <TouchableOpacity
              onPress={() => onOpenMaps(order.service_address)}
              className="bg-gray-900/90 px-3 py-1.5 rounded-full flex-row items-center shadow-md active:scale-95"
              activeOpacity={0.8}
            >
              <ArrowTopRightOnSquareIcon size={13} color="#FFFFFF" />
              <Text className="text-[11px] font-NunitoBold text-white ml-1.5">Open Maps</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Bottom Address Chip inside Map */}
        <View className="absolute bottom-3 left-4 right-4 bg-white/95 px-3.5 py-2 rounded-xl border border-gray-100/90 flex-row items-center shadow-sm">
          <MapPinIconSolid size={16} color="#D30309" />
          <Text className="text-xs font-NunitoSemiBold text-gray-700 ml-2 flex-1" numberOfLines={1}>
            {order.service_address || 'Service Destination'}
          </Text>
        </View>
      </View>

      {/* Specialist Profile Card Docked under Map */}
      {order.mechanic_name && order.mechanic_name !== 'Unknown Mechanic' && (
        <View className="mx-4 -mt-3 bg-white rounded-3xl p-4.5 border border-gray-100 shadow-md">
          <View className="flex-row items-center justify-between">
            <TouchableOpacity
              className="flex-row items-center flex-1 pr-2"
              activeOpacity={0.85}
              onPress={onMechanicProfile}
            >
              <View className="w-14 h-14 rounded-2xl bg-gray-50 items-center justify-center border border-gray-100 overflow-hidden relative">
                {order.mechanic_image || orderData?.data?.mechanic?.selfie ? (
                  <Image
                    source={{ uri: order.mechanic_image || orderData?.data?.mechanic?.selfie }}
                    className="w-full h-full"
                    resizeMode="cover"
                  />
                ) : (
                  <UserIcon size={28} color="#9CA3AF" />
                )}
                <View className="absolute bottom-0 right-0 bg-emerald-500 rounded-tl-lg p-0.5">
                  <CheckBadgeIconSolid size={12} color="#FFFFFF" />
                </View>
              </View>

              <View className="ml-3.5 flex-1">
                <View className="flex-row items-center">
                  <Text className="text-[10px] font-NunitoBold text-primary-600 uppercase tracking-wider">
                    Assigned Specialist
                  </Text>
                </View>
                <Text className="text-base font-NunitoExtraBold text-gray-900 leading-tight" numberOfLines={1}>
                  {order.mechanic_name}
                </Text>
                <View className="flex-row items-center mt-0.5">
                  <StarIcon size={13} color="#F59E0B" />
                  <Text className="text-xs font-NunitoBold text-gray-700 ml-1">4.9</Text>
                  <Text className="text-[11px] font-NunitoMedium text-gray-400 ml-1.5">• Certified Oga Pro</Text>
                </View>
              </View>
            </TouchableOpacity>

            {/* Action Buttons: Call & Chat */}
            <View className="flex-row items-center space-x-2 gap-2">
              <TouchableOpacity
                onPress={onCall}
                className="w-11 h-11 rounded-2xl bg-slate-900 items-center justify-center shadow-xs active:scale-95"
                activeOpacity={0.7}
              >
                <PhoneIcon size={18} color="#FFFFFF" />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={onChat}
                disabled={isStartingChat}
                className="w-11 h-11 rounded-2xl bg-primary-500 items-center justify-center shadow-xs active:scale-95"
                activeOpacity={0.7}
              >
                {isStartingChat ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <ChatBubbleLeftRightIcon size={18} color="#FFFFFF" />
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}
    </View>
  );
};

export default TrackLiveMapHero;
