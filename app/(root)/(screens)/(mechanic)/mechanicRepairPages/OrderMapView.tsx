import React from 'react';
import { View, Text } from 'react-native';
import { UserIcon, MapPinIcon } from 'react-native-heroicons/outline';
import { Ionicons } from '@expo/vector-icons';
import OgaMapView, { Marker } from '@/components/OgaMapView';

interface OrderMapViewProps {
  status: string;
  request: any;
  mechanicLocation: { latitude: number, longitude: number } | null;
}

const OrderMapView: React.FC<OrderMapViewProps> = ({ status, request, mechanicLocation }) => {
  if (!(status === 'accepted' || status === 'in_transit' || status === 'arrived') || !request.service_latitude || !request.service_longitude) {
    return null;
  }

  return (
    <View className="rounded-2xl overflow-hidden h-64 mb-4 border border-gray-200 relative">
      <OgaMapView
        initialRegion={{
          latitude: request.service_latitude,
          longitude: request.service_longitude,
          latitudeDelta: 0.05,
          longitudeDelta: 0.05,
        }}
        style={{ flex: 1 }}
      >
        {/* Destination Marker (User) */}
        <Marker 
          type="user"
          coordinate={{ latitude: request.service_latitude, longitude: request.service_longitude }}
        >
          <View className="bg-red-600 p-2 rounded-full border-2 border-white shadow-md">
            <UserIcon size={18} color="#FFFFFF" />
          </View>
        </Marker>

        {/* Current Position Marker (Mechanic) */}
        {mechanicLocation && (
          <Marker type="van" coordinate={mechanicLocation}>
            <View className="bg-gray-900 p-2 rounded-full border-2 border-white shadow-md">
              <Ionicons name="car-sport" size={18} color="#FFFFFF" />
            </View>
          </Marker>
        )}
      </OgaMapView>

      {/* Live tracking badge */}
      <View className="absolute top-3 left-3 bg-gray-900/90 backdrop-blur-md px-3 py-1.5 rounded-full flex-row items-center shadow-sm">
        <View className="w-2 h-2 rounded-full bg-emerald-400 mr-2" />
        <Text className="text-[10px] font-NunitoExtraBold text-white uppercase tracking-wider">
          {status === 'in_transit' ? 'En Route Live' : 'Destination Pin'}
        </Text>
      </View>

      {/* Destination address bar */}
      <View className="absolute bottom-3 left-3 right-3 bg-white/95 backdrop-blur-md px-3.5 py-2.5 rounded-xl border border-gray-100 flex-row items-center shadow-xs">
        <MapPinIcon size={16} color="#DC2626" />
        <Text className="text-xs font-NunitoSemiBold text-gray-800 ml-2 flex-1" numberOfLines={1}>
          {request.service_address || 'Customer Location'}
        </Text>
      </View>
    </View>
  );
};

export default OrderMapView;

