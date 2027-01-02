import React from 'react';
import { View, Text } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ClockIcon,
  CheckCircleIcon,
  TruckIcon,
  MapPinIcon,
  WrenchScrewdriverIcon,
  XCircleIcon,
} from 'react-native-heroicons/outline';
import { CheckCircleIcon as CheckCircleSolidIcon } from 'react-native-heroicons/solid';

interface StatusBannerProps {
  status: string;
  request: any;
  getStatusLabel: (status: string) => string;
}

const StatusBanner: React.FC<StatusBannerProps> = ({ status, request, getStatusLabel }) => {
  const isVerified = status === 'verify_completed' || !!request?.verify_completed_at;
  const isAssignedByAdmin =
    Boolean(request?.assigned_by_admin) ||
    /\[Admin Dispatch by [^\]]+\]/i.test(request?.notes || '');
  const adminDispatchNote = (() => {
    if (request?.admin_dispatch_note) return request.admin_dispatch_note;
    const match = (request?.notes || '').match(/\[Admin Dispatch by [^\]]+\]:\s*(.+)/i);
    return match ? match[1].trim() : null;
  })();

  const getGradientColors = (): [string, string] => {
    if (status === 'pending') return ['#FFFBEB', '#FEF3C7'];
    if (status === 'accepted') return ['#EFF6FF', '#DBEAFE'];
    if (status === 'in_transit') return ['#EEF2FF', '#E0E7FF'];
    if (status === 'arrived') return ['#F5F3FF', '#EDE9FE'];
    if (status === 'in_progress') return ['#FFF7ED', '#FFEDD5'];
    if (status === 'completed' || status === 'verify_completed') {
      return isVerified ? ['#ECFDF5', '#D1FAE5'] : ['#EFF6FF', '#DBEAFE'];
    }
    if (status === 'cancelled' || status === 'declined') return ['#FEF2F2', '#FEE2E2'];
    return ['#F9FAFB', '#F3F4F6'];
  };

  const getBorderColor = (): string => {
    if (status === 'pending') return 'border-amber-200';
    if (status === 'accepted') return 'border-blue-200';
    if (status === 'in_transit') return 'border-indigo-200';
    if (status === 'arrived') return 'border-purple-200';
    if (status === 'in_progress') return 'border-orange-200';
    if (status === 'completed' || status === 'verify_completed') {
      return isVerified ? 'border-emerald-200' : 'border-blue-200';
    }
    if (status === 'cancelled' || status === 'declined') return 'border-red-200';
    return 'border-gray-200';
  };

  const getIconWrapperColor = (): string => {
    if (status === 'pending') return 'bg-amber-100/90 text-amber-700';
    if (status === 'accepted') return 'bg-blue-100/90 text-blue-700';
    if (status === 'in_transit') return 'bg-indigo-100/90 text-indigo-700';
    if (status === 'arrived') return 'bg-purple-100/90 text-purple-700';
    if (status === 'in_progress') return 'bg-orange-100/90 text-orange-700';
    if (status === 'completed' || status === 'verify_completed') {
      return isVerified ? 'bg-emerald-100/90 text-emerald-700' : 'bg-blue-100/90 text-blue-700';
    }
    if (status === 'cancelled' || status === 'declined') return 'bg-red-100/90 text-red-700';
    return 'bg-gray-100 text-gray-700';
  };

  const getTitleColor = (): string => {
    if (status === 'pending') return 'text-amber-900';
    if (status === 'accepted') return 'text-blue-900';
    if (status === 'in_transit') return 'text-indigo-900';
    if (status === 'arrived') return 'text-purple-900';
    if (status === 'in_progress') return 'text-orange-900';
    if (status === 'completed' || status === 'verify_completed') {
      return isVerified ? 'text-emerald-900' : 'text-blue-900';
    }
    if (status === 'cancelled' || status === 'declined') return 'text-red-900';
    return 'text-gray-900';
  };

  const getSubtextColor = (): string => {
    if (status === 'pending') return 'text-amber-700';
    if (status === 'accepted') return 'text-blue-700';
    if (status === 'in_transit') return 'text-indigo-700';
    if (status === 'arrived') return 'text-purple-700';
    if (status === 'in_progress') return 'text-orange-700';
    if (status === 'completed' || status === 'verify_completed') {
      return isVerified ? 'text-emerald-700' : 'text-blue-700';
    }
    if (status === 'cancelled' || status === 'declined') return 'text-red-700';
    return 'text-gray-600';
  };

  return (
    <View className={`rounded-2xl overflow-hidden mb-4 border ${getBorderColor()} shadow-sm`}>
      <LinearGradient colors={getGradientColors()} className="p-4">
        <View className="flex-row items-center">
          <View className={`w-12 h-12 rounded-2xl items-center justify-center mr-3.5 shadow-xs ${getIconWrapperColor().split(' ')[0]}`}>
            {status === 'pending' && <ClockIcon size={24} color="#D97706" />}
            {status === 'accepted' && <CheckCircleIcon size={24} color="#2563EB" />}
            {status === 'in_transit' && <TruckIcon size={24} color="#4F46E5" />}
            {status === 'arrived' && <MapPinIcon size={24} color="#7C3AED" />}
            {status === 'in_progress' && <WrenchScrewdriverIcon size={22} color="#EA580C" />}
            {(status === 'completed' || status === 'verify_completed') && (
              isVerified ? (
                <CheckCircleSolidIcon size={24} color="#059669" />
              ) : (
                <ClockIcon size={24} color="#2563EB" />
              )
            )}
            {(status === 'cancelled' || status === 'declined') && <XCircleIcon size={24} color="#DC2626" />}
          </View>

          <View className="flex-1">
            <View className="flex-row items-center justify-between">
              <Text className={`text-base font-NunitoExtraBold ${getTitleColor()}`}>
                {getStatusLabel(status)}
              </Text>
              {isVerified && (
                <View className="bg-emerald-600/10 px-2 py-0.5 rounded-full border border-emerald-600/20">
                  <Text className="text-[10px] font-NunitoBold text-emerald-700">SETTLED</Text>
                </View>
              )}
            </View>

            <Text className={`text-xs font-NunitoMedium mt-0.5 leading-4 ${getSubtextColor()}`}>
              {status === 'pending' && 'Waiting for your acceptance or decline response.'}
              {status === 'accepted' && 'Job accepted. Prepare and navigate to customer.'}
              {status === 'in_transit' && 'En route to customer location. Location broadcasting active.'}
              {status === 'arrived' && 'You have arrived. Verify arrival OTP with customer.'}
              {status === 'in_progress' && 'Repair is underway. Keep work area safe and focused.'}
              {(status === 'completed' || status === 'verify_completed') &&
                (isVerified
                  ? (request?.payment_method === 'cash'
                      ? 'Verified & Paid in Cash. Platform commission debited from your wallet.'
                      : 'Verified & Paid Online. Net earnings credited to your wallet.')
                  : 'Work submitted. Awaiting customer review and payment confirmation.')}
              {status === 'cancelled' && 'This repair request was cancelled.'}
              {status === 'declined' && 'You declined this request.'}
            </Text>
          </View>
        </View>

        {isAssignedByAdmin && (
          <View className="mt-3 pt-2.5 border-t border-black/10 flex-row items-center justify-between flex-wrap gap-1.5">
            <View className="bg-indigo-600/10 px-2.5 py-1 rounded-full border border-indigo-600/25">
              <Text className="text-[11px] font-NunitoBold text-indigo-800">
                Assigned by Oga Mechanic Admin
              </Text>
            </View>
            {adminDispatchNote ? (
              <Text className="text-[11px] font-NunitoMedium text-gray-700 flex-1 ml-1" numberOfLines={2}>
                Note: {adminDispatchNote}
              </Text>
            ) : null}
          </View>
        )}
      </LinearGradient>
    </View>
  );
};

export default StatusBanner;

