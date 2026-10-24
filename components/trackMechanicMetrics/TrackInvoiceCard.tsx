import React from 'react';
import { View, Text } from 'react-native';
import CustomButton from '@/components/CustomButton';
import { CheckCircleIcon as CheckCircleIconSolid } from 'react-native-heroicons/solid';
import { TrackOrderData } from './types';

interface TrackInvoiceCardProps {
  order: TrackOrderData;
  orderAmount: number;
  isPending: boolean;
  onPay: () => void;
}

export const TrackInvoiceCard: React.FC<TrackInvoiceCardProps> = ({
  order,
  orderAmount,
  isPending,
  onPay,
}) => {
  return (
    <View className="mx-4 mt-4 bg-white rounded-3xl p-5 border border-emerald-300 shadow-md">
      {/* Header */}
      <View className="flex-row items-center justify-between pb-3.5 border-b border-gray-100 mb-3.5">
        <View className="flex-row items-center flex-1 pr-2">
          <View className="w-10 h-10 rounded-2xl bg-emerald-50 items-center justify-center mr-3 border border-emerald-100">
            <CheckCircleIconSolid size={22} color="#059669" />
          </View>
          <View className="flex-1">
            <Text className="text-base font-NunitoExtraBold text-gray-900">Repair Invoice</Text>
            <Text className="text-xs font-NunitoMedium text-gray-500 mt-0.5">
              Review fixes performed & settle bill
            </Text>
          </View>
        </View>
        <View className="px-2.5 py-1 bg-amber-50 rounded-full border border-amber-200">
          <Text className="text-[10px] font-NunitoBold text-amber-700">Payment Due</Text>
        </View>
      </View>

      {/* Mechanic Resolutions */}
      {Array.isArray(order.problem_resolutions) && order.problem_resolutions.length > 0 && (
        <View className="mb-4 bg-gray-50/90 rounded-2xl p-3.5 border border-gray-100">
          <Text className="text-xs font-NunitoBold text-gray-500 uppercase tracking-wider mb-2.5">
            Work Done Summary
          </Text>
          {order.problem_resolutions.map((res: any, idx: number) => {
            const text = typeof res === 'string' ? res : res?.description;
            if (!text) return null;
            return (
              <View key={idx} className="flex-row items-start mb-2 last:mb-0">
                <CheckCircleIconSolid size={15} color="#059669" />
                <Text className="text-xs font-NunitoMedium text-gray-700 flex-1 ml-2 leading-5">
                  {text}
                </Text>
              </View>
            );
          })}
        </View>
      )}

      {/* Bill Amount Display */}
      <View className="flex-row items-center justify-between py-3.5 px-4 bg-emerald-50/80 rounded-2xl mb-4 border border-emerald-100">
        <View>
          <Text className="text-xs font-NunitoBold text-emerald-900 uppercase tracking-wider">
            Total Amount Due
          </Text>
          <Text className="text-[11px] font-NunitoMedium text-emerald-700 mt-0.5">
            Agreed service cost
          </Text>
        </View>
        <Text className="text-2xl font-NunitoExtraBold text-emerald-700">
          ₦{orderAmount > 0 ? orderAmount.toLocaleString() : '0'}
        </Text>
      </View>

      {/* Inline Payment Button */}
      <CustomButton
        title={orderAmount > 0 ? `Pay ₦${orderAmount.toLocaleString()} & Complete` : 'Verify Completion'}
        onPress={onPay}
        bgVariant="success"
        className="py-3.5 shadow-sm"
        disabled={isPending}
        loading={isPending}
      />
    </View>
  );
};

export default TrackInvoiceCard;
