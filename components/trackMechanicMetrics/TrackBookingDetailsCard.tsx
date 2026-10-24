import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import {
  TruckIcon,
  WrenchScrewdriverIcon,
  CalendarIcon,
  DocumentDuplicateIcon,
  ArrowTopRightOnSquareIcon,
} from 'react-native-heroicons/outline';
import { MapPinIcon as MapPinIconSolid } from 'react-native-heroicons/solid';
import { TrackOrderData } from './types';

interface TrackBookingDetailsCardProps {
  order: TrackOrderData;
  isAddressCopied: boolean;
  onCopyAddress: (address: string) => void;
  onOpenMaps: (address: string) => void;
}

export const TrackBookingDetailsCard: React.FC<TrackBookingDetailsCardProps> = ({
  order,
  isAddressCopied,
  onCopyAddress,
  onOpenMaps,
}) => {
  return (
    <View className="mx-4 mt-4 bg-white rounded-3xl p-5 border border-gray-100 shadow-xs">
      <Text className="text-sm font-NunitoExtraBold text-gray-900 mb-3.5">
        Booking & Vehicle Details
      </Text>

      {/* Vehicle Row */}
      <View className="flex-row items-center p-3.5 bg-slate-50/80 rounded-2xl border border-gray-100 mb-3">
        <View className="w-10 h-10 rounded-xl bg-gray-900 items-center justify-center mr-3">
          <TruckIcon size={20} color="#FFFFFF" />
        </View>
        <View className="flex-1">
          <Text className="text-[10px] font-NunitoBold text-gray-400 uppercase tracking-wider">
            Vehicle
          </Text>
          <Text className="text-base font-NunitoBold text-gray-900">
            {order.vehicle_year > 0 ? `${order.vehicle_year} ` : ''}
            {order.vehicle_make || 'Vehicle'} {order.vehicle_model || ''}
          </Text>
        </View>
      </View>

      {/* Service & Budget Row */}
      <View className="p-3.5 bg-slate-50/80 rounded-2xl border border-gray-100 mb-3">
        <View className="flex-row items-center justify-between mb-1.5">
          <View className="flex-row items-center">
            <WrenchScrewdriverIcon size={16} color="#4B5563" />
            <Text className="text-xs font-NunitoBold text-gray-700 ml-1.5">
              {order.service_type}
            </Text>
          </View>
          {order.estimated_cost != null && !Number.isNaN(Number(order.estimated_cost)) && (
            <View className="px-2.5 py-0.5 rounded-full bg-emerald-100 border border-emerald-200">
              <Text className="text-[11px] font-NunitoBold text-emerald-800">
                Budget: ₦{Number(order.estimated_cost).toLocaleString()}
              </Text>
            </View>
          )}
        </View>

        {order.problem_description ? (
          <View className="mt-2 p-2.5 bg-white rounded-xl border border-gray-100">
            <Text className="text-xs font-NunitoMedium text-gray-600 leading-relaxed italic">
              "{order.problem_description}"
            </Text>
          </View>
        ) : null}

        {order.notes ? (
          <View className="mt-2 pt-2 border-t border-gray-200/60">
            <Text className="text-[10px] font-NunitoBold text-gray-400 uppercase">Notes</Text>
            <Text className="text-xs font-NunitoMedium text-gray-600 mt-0.5">{order.notes}</Text>
          </View>
        ) : null}
      </View>

      {/* Schedule Row */}
      {order.schedule && (
        <View className="flex-row items-center p-3.5 bg-slate-50/80 rounded-2xl border border-gray-100 mb-3">
          <View className="w-9 h-9 rounded-xl bg-blue-100 items-center justify-center mr-3 border border-blue-200">
            <CalendarIcon size={18} color="#2563EB" />
          </View>
          <View className="flex-1">
            <Text className="text-[10px] font-NunitoBold text-gray-400 uppercase tracking-wider">
              Scheduled Appointment
            </Text>
            <Text className="text-xs font-NunitoBold text-gray-900 mt-0.5">
              {new Date(order.preferred_date).toLocaleDateString('en-US', {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              })}
              {order.preferred_time_slot ? ` • ${order.preferred_time_slot}` : ''}
            </Text>
          </View>
        </View>
      )}

      {/* Service Location Row */}
      <View className="p-3.5 bg-slate-50/80 rounded-2xl border border-gray-100">
        <View className="flex-row items-center justify-between mb-2">
          <View className="flex-row items-center">
            <MapPinIconSolid size={16} color="#D30309" />
            <Text className="text-xs font-NunitoBold text-gray-700 ml-1.5">Service Location</Text>
          </View>

          <View className="flex-row space-x-1.5 gap-1.5">
            <TouchableOpacity
              onPress={() => onCopyAddress(order.service_address || '')}
              className="px-2.5 py-1 rounded-lg bg-white border border-gray-200 flex-row items-center active:scale-95"
            >
              <DocumentDuplicateIcon size={12} color="#4B5563" />
              <Text className="text-[11px] font-NunitoBold text-gray-700 ml-1">
                {isAddressCopied ? 'Copied' : 'Copy'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => onOpenMaps(order.service_address || '')}
              className="px-2.5 py-1 rounded-lg bg-gray-900 flex-row items-center active:scale-95"
            >
              <ArrowTopRightOnSquareIcon size={12} color="#FFFFFF" />
              <Text className="text-[11px] font-NunitoBold text-white ml-1">Maps</Text>
            </TouchableOpacity>
          </View>
        </View>
        <Text className="text-xs font-NunitoMedium text-gray-800 leading-5">
          {order.service_address || 'Address not specified'}
        </Text>
      </View>
    </View>
  );
};

export default TrackBookingDetailsCard;
