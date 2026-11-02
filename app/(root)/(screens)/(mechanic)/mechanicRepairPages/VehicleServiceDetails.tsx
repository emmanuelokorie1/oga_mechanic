import React, { useMemo } from 'react';
import { View, Text } from 'react-native';
import { WrenchScrewdriverIcon, DocumentTextIcon, ExclamationTriangleIcon } from 'react-native-heroicons/outline';
import { Ionicons } from '@expo/vector-icons';
import { useServiceTypes } from '@/hooks/useServiceTypes';
import { resolveServiceDisplayName, isIdLike } from '@/utils/serviceUtils';

interface VehicleServiceDetailsProps {
  request: any;
  makeName: string;
  modelName: string;
}

const VehicleServiceDetails: React.FC<VehicleServiceDetailsProps> = ({ request, makeName, modelName }) => {
  const { serviceTypes } = useServiceTypes();

  // Parse comma-separated or single service type into individual human-readable items
  const serviceItems = useMemo(() => {
    const rawServiceType = request.service_type;
    if (!rawServiceType) return ['General Repair'];

    const items = rawServiceType
      .split(',')
      .map((s: string) => s.trim())
      .filter(Boolean);

    return items.map((item: string) => {
      if (isIdLike(item)) {
        return (
          resolveServiceDisplayName(item, serviceTypes) ||
          resolveServiceDisplayName(request, serviceTypes) ||
          (request.problem_description ? 'General Diagnostic' : 'Vehicle Repair')
        );
      }
      return item.replace(/_/g, ' ');
    });
  }, [request, serviceTypes]);

  return (
    <View className="bg-white rounded-2xl p-4 mb-4 border border-gray-200">
      {/* Vehicle Header */}
      <View className="flex-row items-center justify-between pb-3.5 border-b border-gray-100">
        <View className="flex-row items-center flex-1">
          <View className="w-10 h-10 rounded-xl bg-gray-900 items-center justify-center mr-3 shadow-sm">
            <Ionicons name="car-sport" size={20} color="#FFFFFF" />
          </View>
          <View className="flex-1">
            <Text className="text-base font-NunitoExtraBold text-gray-900" numberOfLines={1}>
              {makeName} {modelName}
            </Text>
            <View className="flex-row items-center mt-0.5 flex-wrap gap-1">
              {request.vehicle_year && (
                <View className="bg-gray-100 px-2 py-0.5 rounded-md">
                  <Text className="text-[11px] font-NunitoBold text-gray-700">
                    {request.vehicle_year}
                  </Text>
                </View>
              )}
              {request.vehicle_registration && (
                <View className="bg-gray-100 px-2 py-0.5 rounded-md">
                  <Text className="text-[11px] font-NunitoBold text-gray-700">
                    {request.vehicle_registration}
                  </Text>
                </View>
              )}
            </View>
          </View>
        </View>
      </View>

      {/* Services Requested */}
      <View className="pt-3.5 pb-3">
        <View className="flex-row items-center mb-2">
          <WrenchScrewdriverIcon size={14} color="#D30309" />
          <Text className="text-[11px] font-NunitoBold text-gray-400 uppercase tracking-wider ml-1.5">
            Services Requested
          </Text>
        </View>
        <View className="flex-row flex-wrap gap-1">
          {serviceItems.map((item: string, index: number) => (
            <View
              key={index}
              className="bg-red-50 border border-red-100/80 px-2.5 py-1 rounded-lg flex-row items-center"
            >
              <View className="w-1.5 h-1.5 rounded-full bg-red-600 mr-1.5" />
              <Text className="text-xs font-NunitoBold text-red-900 capitalize">
                {item}
              </Text>
            </View>
          ))}
        </View>
      </View>

      {/* Problem Description */}
      <View className="mt-1">
        <View className="bg-gray-50/90 border-l-4 border-red-500 rounded-r-xl p-3 border-y border-r border-gray-100">
          <View className="flex-row items-center mb-1">
            <ExclamationTriangleIcon size={13} color="#D30309" />
            <Text className="text-[10px] font-NunitoBold text-gray-500 uppercase tracking-wider ml-1">
              Customer Complaint / Problem
            </Text>
          </View>
          <Text className="text-sm font-NunitoSemiBold text-gray-800 leading-5">
            {request.problem_description || 'No detailed problem description provided.'}
          </Text>
        </View>
      </View>

      {/* Mechanic Notes (if any) */}
      {request.notes && (
        <View className="bg-amber-50/80 border border-amber-200/60 rounded-xl p-3 mt-3">
          <View className="flex-row items-center mb-1">
            <DocumentTextIcon size={14} color="#D97706" />
            <Text className="text-[11px] font-NunitoBold text-amber-900 uppercase ml-1">
              Special Instructions
            </Text>
          </View>
          <Text className="text-xs font-NunitoMedium text-amber-950 leading-4">
            {request.notes}
          </Text>
        </View>
      )}
    </View>
  );
};

export default VehicleServiceDetails;

