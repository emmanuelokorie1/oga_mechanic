import React from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { router } from 'expo-router';
import { routes } from '@/constants/routes';
import { useArrivalCodeStore } from '@/stores/arrivalCodeStore';
import {
  CheckCircleIcon as CheckCircleIconSolid,
  MapPinIcon as MapPinIconSolid,
} from 'react-native-heroicons/solid';
import {
  ClockIcon,
  TruckIcon,
  WrenchScrewdriverIcon,
  XCircleIcon,
  PhoneIcon,
  ChatBubbleLeftRightIcon,
} from 'react-native-heroicons/outline';

export interface CustomerOrderStatusBannerProps {
  currentStatus: string;
  getStatusLabel?: (status: string) => string;
  orderId?: string | number;
  order: {
    mechanic_name?: string;
    mechanic_phone?: string;
    vehicle_year?: number | string;
    vehicle_make?: string;
    vehicle_model?: string;
    service_address?: string;
  };
  orderData?: any;
  elapsedSeconds?: number;
  onCancelRequest?: (reason: string) => void;
  onCall?: () => void;
  onChat?: () => void;
  isStartingChat?: boolean;
  getOtpDisplayValue?: (otp: string | number | undefined) => string;
  className?: string;
}

const defaultGetStatusLabel = (status: string) => {
  switch (status) {
    case 'pending':
      return 'Pending';
    case 'accepted':
      return 'Accepted';
    case 'in_transit':
      return 'On The Way';
    case 'arrived':
      return 'Arrived';
    case 'in_progress':
      return 'In Progress';
    case 'completed':
      return 'Completed';
    case 'verified':
    case 'verify_completed':
      return 'Verified';
    case 'cancelled':
      return 'Cancelled';
    case 'declined':
      return 'Declined';
    default:
      return status;
  }
};

const defaultGetOtpDisplayValue = (otp: string | number | undefined): string => {
  if (!otp) return '------';
  const otpStr = otp.toString();
  return otpStr.length >= 6 ? otpStr : otpStr.padStart(6, '0');
};

const CustomerOrderStatusBanner: React.FC<CustomerOrderStatusBannerProps> = ({
  currentStatus,
  getStatusLabel = defaultGetStatusLabel,
  orderId,
  order,
  orderData,
  elapsedSeconds = 0,
  onCancelRequest,
  onCall,
  onChat,
  isStartingChat = false,
  getOtpDisplayValue = defaultGetOtpDisplayValue,
  className = '',
}) => {
  const isOtpVerified = !!orderData?.data?.is_otp_verified;
  const otpCode = orderData?.data?.otp_code;

  const handleFindAnotherSpecialist = () => {
    Alert.alert(
      'Find Another Specialist?',
      'This will cancel your current request and allow you to search for another mechanic.',
      [
        { text: 'Keep Waiting', style: 'cancel' },
        {
          text: 'Find Another',
          style: 'destructive',
          onPress: () => {
            if (onCancelRequest) {
              onCancelRequest('Specialist took too long to respond');
            } else {
              router.replace(routes.findMechanic as any);
            }
          },
        },
      ]
    );
  };

  const handleOpenArrivalModal = () => {
    if (otpCode && orderId) {
      useArrivalCodeStore.getState().showArrivalModal({
        orderId: String(orderId),
        otpCode: String(otpCode),
        mechanicName: order.mechanic_name || 'Specialist Mechanic',
        mechanicPhone: order.mechanic_phone,
        vehicleSummary: [order.vehicle_year, order.vehicle_make, order.vehicle_model].filter(Boolean).join(' '),
        serviceAddress: order.service_address,
      });
    }
  };

  return (
    <View
      className={`mx-5 mt-4 p-4 rounded-xl ${
        currentStatus === 'pending'
          ? 'bg-amber-50 border border-amber-200'
          : currentStatus === 'accepted'
          ? 'bg-blue-50 border border-blue-200'
          : currentStatus === 'in_transit'
          ? 'bg-blue-50 border border-blue-200'
          : currentStatus === 'arrived'
          ? 'bg-indigo-50 border border-indigo-200'
          : currentStatus === 'in_progress'
          ? 'bg-purple-50 border border-purple-200'
          : currentStatus === 'completed'
          ? 'bg-green-50 border border-green-200'
          : currentStatus === 'verified' || currentStatus === 'verify_completed'
          ? 'bg-green-50 border border-green-200'
          : currentStatus === 'cancelled' || currentStatus === 'declined'
          ? 'bg-red-50 border border-red-200'
          : 'bg-gray-50 border border-gray-200'
      } ${className}`}
    >
      {/* Status Header */}
      <View className="flex-row items-center">
        <View
          className={`w-10 h-10 rounded-full items-center justify-center mr-3 ${
            currentStatus === 'pending'
              ? 'bg-amber-100'
              : currentStatus === 'accepted'
              ? 'bg-blue-100'
              : currentStatus === 'in_transit'
              ? 'bg-blue-100'
              : currentStatus === 'arrived'
              ? 'bg-indigo-100'
              : currentStatus === 'in_progress'
              ? 'bg-purple-100'
              : currentStatus === 'completed'
              ? 'bg-green-100'
              : currentStatus === 'verified' || currentStatus === 'verify_completed'
              ? 'bg-green-100'
              : currentStatus === 'cancelled' || currentStatus === 'declined'
              ? 'bg-red-100'
              : 'bg-gray-100'
          }`}
        >
          {currentStatus === 'pending' && <ClockIcon size={20} color="#D97706" />}
          {currentStatus === 'accepted' && <CheckCircleIconSolid size={20} color="#2563EB" />}
          {currentStatus === 'in_transit' && <TruckIcon size={20} color="#2563EB" />}
          {currentStatus === 'arrived' && <MapPinIconSolid size={20} color="#4F46E5" />}
          {currentStatus === 'in_progress' && <WrenchScrewdriverIcon size={20} color="#7C3AED" />}
          {(currentStatus === 'completed' || currentStatus === 'verified' || currentStatus === 'verify_completed') && (
            <CheckCircleIconSolid size={20} color="#10B981" />
          )}
          {(currentStatus === 'cancelled' || currentStatus === 'declined') && <XCircleIcon size={20} color="#DC2626" />}
        </View>

        <View className="flex-1">
          <Text
            className={`text-lg font-NunitoBold ${
              currentStatus === 'pending'
                ? 'text-amber-800'
                : currentStatus === 'accepted'
                ? 'text-blue-800'
                : currentStatus === 'in_transit'
                ? 'text-blue-800'
                : currentStatus === 'arrived'
                ? 'text-indigo-800'
                : currentStatus === 'in_progress'
                ? 'text-purple-800'
                : currentStatus === 'completed'
                ? 'text-green-800'
                : currentStatus === 'verified' || currentStatus === 'verify_completed'
                ? 'text-green-800'
                : currentStatus === 'cancelled' || currentStatus === 'declined'
                ? 'text-red-800'
                : 'text-gray-800'
            }`}
          >
            {getStatusLabel(currentStatus)}
          </Text>
          <Text className="text-sm font-NunitoMedium text-gray-600">
            {currentStatus === 'pending' && 'Waiting for mechanic to accept'}
            {currentStatus === 'accepted' && 'Mechanic will arrive soon'}
            {currentStatus === 'in_transit' && 'Mechanic is on the way to you'}
            {currentStatus === 'arrived' && 'Mechanic has reached your location'}
            {currentStatus === 'in_progress' && 'Your vehicle is being repaired'}
            {currentStatus === 'completed' && 'Your service is complete'}
            {(currentStatus === 'verified' || currentStatus === 'verify_completed') && 'You have confirmed the service completion'}
            {(currentStatus === 'cancelled' || currentStatus === 'declined') && 'This request was cancelled'}
          </Text>
        </View>
      </View>

      {/* Pending Response Timer & Alternative Escape Hatch */}
      {currentStatus === 'pending' && (
        <View className="mt-4 pt-3 border-t border-amber-200/80">
          <View className="flex-row items-center justify-between mb-2">
            <View className="flex-row items-center">
              <View className="w-2.5 h-2.5 rounded-full bg-amber-500 mr-2" />
              <Text className="text-xs font-NunitoBold text-amber-900">
                Awaiting Specialist Response
              </Text>
            </View>
            <View className="bg-amber-100 px-2.5 py-1 rounded-full border border-amber-300/60">
              <Text className="text-xs font-NunitoExtraBold text-amber-900">
                {Math.floor(elapsedSeconds / 60)}:{(elapsedSeconds % 60).toString().padStart(2, '0')}
              </Text>
            </View>
          </View>
          <Text className="text-xs font-NunitoMedium text-amber-800 leading-relaxed mb-2.5">
            Specialists usually respond within 3–5 minutes. You'll receive a notification as soon as one accepts.
          </Text>

          {elapsedSeconds >= 180 && (
            <View className="bg-white/80 p-3 rounded-lg border border-amber-200 mt-1">
              <Text className="text-xs font-NunitoBold text-amber-900 mb-1">
                Taking longer than expected?
              </Text>
              <Text className="text-[11px] font-NunitoMedium text-gray-600 mb-2.5">
                The specialist might be busy on another job. You can cancel and try finding another nearby mechanic.
              </Text>
              <TouchableOpacity
                onPress={handleFindAnotherSpecialist}
                className="bg-amber-600 py-2 px-3 rounded-md self-start flex-row items-center"
                activeOpacity={0.8}
              >
                <Text className="text-white font-NunitoBold text-xs">
                  Find Another Specialist
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      )}

      {/* Interactive Contact Actions (accepted, in_transit, arrived) */}
      {(currentStatus === 'accepted' || currentStatus === 'in_transit' || currentStatus === 'arrived') && (
        <View className="flex-row mt-4 pt-4 border-t border-gray-100/50 space-x-3 gap-3">
          <TouchableOpacity
            onPress={onCall}
            className="flex-1 flex-row items-center justify-center bg-gray-900/10 py-2.5 rounded-lg border border-gray-900/20"
            activeOpacity={0.7}
          >
            <PhoneIcon size={18} color="#111827" />
            <Text className="text-sm font-NunitoBold text-gray-900 ml-2">Call Mechanic</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={onChat}
            disabled={isStartingChat}
            className="flex-1 flex-row items-center justify-center bg-blue-600 py-2.5 rounded-lg"
            activeOpacity={0.8}
          >
            {isStartingChat ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <ChatBubbleLeftRightIcon size={18} color="#FFFFFF" />
                <Text className="text-sm font-NunitoBold text-white ml-2">Chat Mechanic</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      )}

      {/* Arrival Verification OTP */}
      {(currentStatus === 'accepted' || currentStatus === 'in_transit' || currentStatus === 'arrived') && (
        <View className="mt-4 pt-4 border-t border-gray-100/50 items-center">
          <View className="flex-row items-center justify-center w-full mb-2">
            <Text className="text-xs font-NunitoBold text-gray-500 uppercase tracking-widest">
              Arrival Verification Code
            </Text>
          </View>

          {isOtpVerified && (
            <View className="flex-row items-center mb-3 bg-green-50 px-3 py-1 rounded-full border border-green-100">
              <CheckCircleIconSolid size={14} color="#10B981" />
              <Text className="text-[10px] font-NunitoBold text-green-700 ml-1">VERIFIED</Text>
            </View>
          )}

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={handleOpenArrivalModal}
            className="items-center"
          >
            <View className="flex-row space-x-2 gap-2">
              {getOtpDisplayValue(otpCode).split('').map((digit, i) => (
                <View
                  key={i}
                  className={`w-10 h-12 ${
                    isOtpVerified ? 'bg-green-50 border-green-200' : 'bg-white border-gray-200'
                  } border rounded-lg items-center justify-center shadow-sm`}
                >
                  <Text
                    className={`text-xl font-NunitoExtraBold ${
                      isOtpVerified ? 'text-green-700' : 'text-gray-900'
                    }`}
                  >
                    {digit}
                  </Text>
                </View>
              ))}
            </View>

            {!isOtpVerified && (
              <View className="mt-2.5 bg-slate-100 px-3 py-1 rounded-full border border-slate-200 flex-row items-center">
                <Text className="text-[10px] font-NunitoBold text-slate-600">
                  Tap to enlarge for mechanic
                </Text>
              </View>
            )}
          </TouchableOpacity>

          <Text className="text-[10px] font-NunitoMedium text-gray-400 mt-2 text-center px-4">
            {isOtpVerified
              ? 'This code has been verified. The repair is now in progress.'
              : 'Share this code with the mechanic once they arrive to start the repair.'}
          </Text>
        </View>
      )}
    </View>
  );
};

export default CustomerOrderStatusBanner;
