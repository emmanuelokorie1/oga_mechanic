import React from 'react';
import { View, Text } from 'react-native';
import {
  ClockIcon,
  XCircleIcon,
  TruckIcon,
  MapPinIcon,
  WrenchScrewdriverIcon,
  CheckCircleIcon,
} from 'react-native-heroicons/outline';
import { CheckCircleIcon as CheckCircleSolidIcon } from 'react-native-heroicons/solid';

interface OrderTimelineProps {
  request: any;
  status: string;
  formatDateTime: (date: string | null | undefined) => string;
}

const OrderTimeline: React.FC<OrderTimelineProps> = ({ request, status, formatDateTime }) => {
  const isDeclined = status === 'declined';
  const isCancelled = !!request.cancelled_at || status === 'cancelled';

  return (
    <View className="bg-white rounded-2xl p-4 mb-4 border border-gray-200">
      <View className="flex-row items-center justify-between mb-4 pb-3 border-b border-gray-100">
        <View className="flex-row items-center">
          <View className="w-9 h-9 bg-gray-100 rounded-xl items-center justify-center mr-2.5">
            <ClockIcon size={18} color="#1F2937" />
          </View>
          <Text className="text-base font-NunitoExtraBold text-gray-900">
            Job Timeline
          </Text>
        </View>
        <View className="bg-gray-100 px-2.5 py-0.5 rounded-full">
          <Text className="text-[10px] font-NunitoBold text-gray-600 uppercase">
            Live Updates
          </Text>
        </View>
      </View>

      {/* Timeline Steps */}
      <View className="pl-1 pr-1">
        {/* Step 1: Request Received */}
        <View className="flex-row">
          <View className="items-center mr-3.5">
            <View className={`w-7 h-7 rounded-full items-center justify-center ${
              request.requested_at ? 'bg-emerald-600 shadow-xs' : 'bg-gray-200'
            }`}>
              {request.requested_at ? (
                <CheckCircleSolidIcon size={16} color="#FFFFFF" />
              ) : (
                <View className="w-2 h-2 rounded-full bg-gray-400" />
              )}
            </View>
            <View className={`w-0.5 h-10 ${
              request.accepted_at || isDeclined ? 'bg-emerald-500' : 'bg-gray-200'
            }`} />
          </View>
          <View className="flex-1 pb-3">
            <Text className={`text-sm font-NunitoBold ${
              request.requested_at ? 'text-gray-900' : 'text-gray-400'
            }`}>
              Request Received
            </Text>
            <Text className="text-[11px] font-NunitoMedium text-gray-400 mt-0.5">
              {request.requested_at ? formatDateTime(request.requested_at) : 'Pending'}
            </Text>
          </View>
        </View>

        {/* Step 2: Job Accepted */}
        <View className="flex-row">
          <View className="items-center mr-3.5">
            <View className={`w-7 h-7 rounded-full items-center justify-center ${
              request.accepted_at ? 'bg-emerald-600 shadow-xs' :
              isDeclined ? 'bg-red-500' : 'bg-gray-200'
            }`}>
              {request.accepted_at ? (
                <CheckCircleSolidIcon size={16} color="#FFFFFF" />
              ) : isDeclined ? (
                <XCircleIcon size={16} color="#FFFFFF" />
              ) : (
                <View className="w-2 h-2 rounded-full bg-gray-400" />
              )}
            </View>
            <View className={`w-0.5 h-10 ${
              request.in_transit_at ? 'bg-emerald-500' : 'bg-gray-200'
            }`} />
          </View>
          <View className="flex-1 pb-3">
            <Text className={`text-sm font-NunitoBold ${
              request.accepted_at || isDeclined ? 'text-gray-900' : 'text-gray-400'
            }`}>
              {isDeclined ? 'Request Declined' : 'Job Accepted'}
            </Text>
            <Text className="text-[11px] font-NunitoMedium text-gray-400 mt-0.5">
              {request.accepted_at ? formatDateTime(request.accepted_at) :
               isDeclined ? 'Declined by mechanic' : 'Waiting for response'}
            </Text>
          </View>
        </View>

        {/* Step 3: In Transit */}
        <View className="flex-row">
          <View className="items-center mr-3.5">
            <View className={`w-7 h-7 rounded-full items-center justify-center ${
              request.in_transit_at ? 'bg-emerald-600 shadow-xs' :
              status === 'in_transit' ? 'bg-indigo-600' : 'bg-gray-200'
            }`}>
              {request.in_transit_at ? (
                <CheckCircleSolidIcon size={16} color="#FFFFFF" />
              ) : status === 'in_transit' ? (
                <TruckIcon size={14} color="#FFFFFF" />
              ) : (
                <View className="w-2 h-2 rounded-full bg-gray-400" />
              )}
            </View>
            <View className={`w-0.5 h-10 ${
              request.arrived_at ? 'bg-emerald-500' : 'bg-gray-200'
            }`} />
          </View>
          <View className="flex-1 pb-3">
            <Text className={`text-sm font-NunitoBold ${
              request.in_transit_at || status === 'in_transit' ? 'text-gray-900' : 'text-gray-400'
            }`}>
              On The Way
            </Text>
            <Text className="text-[11px] font-NunitoMedium text-gray-400 mt-0.5">
              {request.in_transit_at ? formatDateTime(request.in_transit_at) :
               status === 'in_transit' ? 'En route now' : 'Pending'}
            </Text>
          </View>
        </View>

        {/* Step 4: Arrived */}
        <View className="flex-row">
          <View className="items-center mr-3.5">
            <View className={`w-7 h-7 rounded-full items-center justify-center ${
              request.arrived_at ? 'bg-emerald-600 shadow-xs' :
              status === 'arrived' ? 'bg-purple-600' : 'bg-gray-200'
            }`}>
              {request.arrived_at ? (
                <CheckCircleSolidIcon size={16} color="#FFFFFF" />
              ) : status === 'arrived' ? (
                <MapPinIcon size={14} color="#FFFFFF" />
              ) : (
                <View className="w-2 h-2 rounded-full bg-gray-400" />
              )}
            </View>
            <View className={`w-0.5 h-10 ${
              request.in_progress_at ? 'bg-emerald-500' : 'bg-gray-200'
            }`} />
          </View>
          <View className="flex-1 pb-3">
            <Text className={`text-sm font-NunitoBold ${
              request.arrived_at || status === 'arrived' ? 'text-gray-900' : 'text-gray-400'
            }`}>
              Arrived At Location
            </Text>
            <Text className="text-[11px] font-NunitoMedium text-gray-400 mt-0.5">
              {request.arrived_at ? formatDateTime(request.arrived_at) :
               status === 'arrived' ? 'At customer premises' : 'Pending'}
            </Text>
          </View>
        </View>

        {/* Step 5: Work Started */}
        <View className="flex-row">
          <View className="items-center mr-3.5">
            <View className={`w-7 h-7 rounded-full items-center justify-center ${
              request.in_progress_at ? 'bg-emerald-600 shadow-xs' :
              status === 'in_progress' ? 'bg-orange-500' : 'bg-gray-200'
            }`}>
              {request.in_progress_at && (status === 'completed' || status === 'verify_completed') ? (
                <CheckCircleSolidIcon size={16} color="#FFFFFF" />
              ) : status === 'in_progress' ? (
                <WrenchScrewdriverIcon size={14} color="#FFFFFF" />
              ) : (
                <View className="w-2 h-2 rounded-full bg-gray-400" />
              )}
            </View>
            <View className={`w-0.5 h-10 ${
              request.completed_at ? 'bg-emerald-500' : 'bg-gray-200'
            }`} />
          </View>
          <View className="flex-1 pb-3">
            <Text className={`text-sm font-NunitoBold ${
              request.in_progress_at || status === 'in_progress' ? 'text-gray-900' : 'text-gray-400'
            }`}>
              Repair In Progress
            </Text>
            <Text className="text-[11px] font-NunitoMedium text-gray-400 mt-0.5">
              {request.in_progress_at ? formatDateTime(request.in_progress_at) :
               status === 'in_progress' ? 'Active repair underway' : 'Pending'}
            </Text>
          </View>
        </View>

        {/* Step 6: Completed or Cancelled */}
        <View className="flex-row">
          <View className="items-center mr-3.5">
            <View className={`w-7 h-7 rounded-full items-center justify-center ${
              (request.completed_at || status === 'verify_completed') ? 'bg-emerald-600 shadow-xs' :
              isCancelled ? 'bg-red-500' : 'bg-gray-200'
            }`}>
              {(request.completed_at || status === 'verify_completed') ? (
                <CheckCircleSolidIcon size={16} color="#FFFFFF" />
              ) : isCancelled ? (
                <XCircleIcon size={16} color="#FFFFFF" />
              ) : (
                <View className="w-2 h-2 rounded-full bg-gray-400" />
              )}
            </View>
            {!isCancelled && (
              <View className={`w-0.5 h-10 ${
                (request.verify_completed_at || status === 'verify_completed') ? 'bg-emerald-500' : 'bg-gray-200'
              }`} />
            )}
          </View>
          <View className="flex-1 pb-3">
            <Text className={`text-sm font-NunitoBold ${
              (request.completed_at || status === 'verify_completed') ? 'text-emerald-700' :
              isCancelled ? 'text-red-700' : 'text-gray-400'
            }`}>
              {isCancelled ? 'Job Cancelled' : 'Job Completed'}
            </Text>
            <Text className="text-[11px] font-NunitoMedium text-gray-400 mt-0.5">
              {(request.completed_at || status === 'verify_completed') ? formatDateTime(request.completed_at || request.verify_completed_at) :
               isCancelled ? formatDateTime(request.cancelled_at) : 'Pending completion'}
            </Text>
          </View>
        </View>

        {/* Step 7: User Verified */}
        {!isCancelled && (
          <View className="flex-row">
            <View className="items-center mr-3.5">
              <View className={`w-7 h-7 rounded-full items-center justify-center ${
                (request.verify_completed_at || status === 'verify_completed') ? 'bg-emerald-600 shadow-xs' : 'bg-gray-200'
              }`}>
                {(request.verify_completed_at || status === 'verify_completed') ? (
                  <CheckCircleSolidIcon size={16} color="#FFFFFF" />
                ) : (
                  <View className="w-2 h-2 rounded-full bg-gray-400" />
                )}
              </View>
            </View>
            <View className="flex-1">
              <Text className={`text-sm font-NunitoBold ${
                (request.verify_completed_at || status === 'verify_completed') ? 'text-emerald-700' : 'text-gray-400'
              }`}>
                Customer Verified Completion
              </Text>
              <Text className="text-[11px] font-NunitoMedium text-gray-400 mt-0.5">
                {(request.verify_completed_at || status === 'verify_completed') ? formatDateTime(request.verify_completed_at) : 'Awaiting customer confirmation'}
              </Text>
            </View>
          </View>
        )}
      </View>
    </View>
  );
};

export default OrderTimeline;

