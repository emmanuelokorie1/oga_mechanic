import React from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import {
  CheckCircleIcon,
  XCircleIcon,
  TruckIcon,
  MapPinIcon,
  ShieldCheckIcon,
  WrenchScrewdriverIcon,
  PlusCircleIcon,
} from 'react-native-heroicons/outline';

interface BottomActionButtonsProps {
  status: string;
  request: any;
  openActionConfirmation: (action: any) => void;
  setCancelModalVisible: (visible: boolean) => void;
  setOtpModalVisible: (visible: boolean) => void;
  acceptRequestMutation: any;
  declineRequestMutation: any;
  updateStatusMutation: any;
  cancelRequestMutation: any;
  onOpenAddResolution?: () => void;
  onVerifyPayment?: () => void;
  isVerifyingPayment?: boolean;
}

const BottomActionButtons: React.FC<BottomActionButtonsProps> = ({
  status,
  request,
  openActionConfirmation,
  setCancelModalVisible,
  setOtpModalVisible,
  acceptRequestMutation,
  declineRequestMutation,
  updateStatusMutation,
  cancelRequestMutation,
  onOpenAddResolution,
  onVerifyPayment,
  isVerifyingPayment = false,
}) => {
  const insets = useSafeAreaInsets();

  if (
    status === 'verify_completed' ||
    status === 'cancelled' ||
    status === 'declined' ||
    request?.verify_completed_at ||
    (status === 'completed' && !onVerifyPayment)
  ) {
    return null;
  }

  const isAccepting = acceptRequestMutation.isPending;
  const isDeclining = declineRequestMutation.isPending;
  const isUpdating = updateStatusMutation.isPending;
  const isCancelling = cancelRequestMutation.isPending;
  const isAnyLoading = isAccepting || isDeclining || isUpdating || isCancelling;

  return (
    <View className="absolute bottom-0 left-0 right-0 pointer-events-box-none">
      {/* Soft gradient glass fade above the dock */}
      <LinearGradient
        colors={['rgba(249,250,251,0)', 'rgba(249,250,251,0.92)', '#F9FAFB']}
        className="h-6 w-full"
        pointerEvents="none"
      />

      <View
        style={{ paddingBottom: Math.max(insets.bottom, 16) }}
        className="bg-[#F9FAFB] px-5 pt-1 border-t border-gray-100/60"
      >
        <View className="flex-row items-center justify-between gap-3">
          {/* Pending: Accept and Decline */}
          {status === 'pending' && (
            <>
              <TouchableOpacity
                onPress={() => openActionConfirmation('accept')}
                disabled={isAnyLoading}
                activeOpacity={0.8}
                className={`flex-1 flex-row items-center justify-center bg-emerald-600 rounded-2xl py-3.5 shadow-sm shadow-emerald-600/30 ${
                  isAnyLoading ? 'opacity-60' : ''
                }`}
              >
                {isAccepting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <CheckCircleIcon size={20} color="#FFFFFF" />
                    <Text className="text-white font-NunitoExtraBold text-sm ml-2">
                      Accept Request
                    </Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => openActionConfirmation('decline')}
                disabled={isAnyLoading}
                activeOpacity={0.7}
                className={`flex-1 flex-row items-center justify-center bg-white border border-red-200 rounded-2xl py-3.5 shadow-xs ${
                  isAnyLoading ? 'opacity-60' : ''
                }`}
              >
                {isDeclining ? (
                  <ActivityIndicator size="small" color="#DC2626" />
                ) : (
                  <>
                    <XCircleIcon size={20} color="#DC2626" />
                    <Text className="text-red-600 font-NunitoBold text-sm ml-2">
                      Decline
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </>
          )}

          {/* Accepted: Start Transit and Cancel */}
          {status === 'accepted' && (
            <>
              <TouchableOpacity
                onPress={() => openActionConfirmation('in_transit')}
                disabled={isAnyLoading}
                activeOpacity={0.8}
                className={`flex-1 flex-row items-center justify-center bg-blue-600 rounded-2xl py-3.5 shadow-sm shadow-blue-600/30 ${
                  isAnyLoading ? 'opacity-60' : ''
                }`}
              >
                {isUpdating ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <TruckIcon size={20} color="#FFFFFF" />
                    <Text className="text-white font-NunitoExtraBold text-sm ml-2">
                      Start Transit
                    </Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setCancelModalVisible(true)}
                disabled={isAnyLoading}
                activeOpacity={0.7}
                className={`px-4 flex-row items-center justify-center bg-white border border-red-200 rounded-2xl py-3.5 shadow-xs ${
                  isAnyLoading ? 'opacity-60' : ''
                }`}
              >
                <XCircleIcon size={18} color="#DC2626" />
                <Text className="text-red-600 font-NunitoBold text-xs ml-1.5">
                  Cancel
                </Text>
              </TouchableOpacity>
            </>
          )}

          {/* In Transit: Confirm Arrival and Cancel */}
          {status === 'in_transit' && (
            <>
              <TouchableOpacity
                onPress={() => openActionConfirmation('arrived')}
                disabled={isAnyLoading}
                activeOpacity={0.8}
                className={`flex-1 flex-row items-center justify-center bg-purple-600 rounded-2xl py-3.5 shadow-sm shadow-purple-600/30 ${
                  isAnyLoading ? 'opacity-60' : ''
                }`}
              >
                {isUpdating ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <MapPinIcon size={20} color="#FFFFFF" />
                    <Text className="text-white font-NunitoExtraBold text-sm ml-2">
                      Confirm Arrival
                    </Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setCancelModalVisible(true)}
                disabled={isAnyLoading}
                activeOpacity={0.7}
                className={`px-4 flex-row items-center justify-center bg-white border border-red-200 rounded-2xl py-3.5 shadow-xs ${
                  isAnyLoading ? 'opacity-60' : ''
                }`}
              >
                <XCircleIcon size={18} color="#DC2626" />
                <Text className="text-red-600 font-NunitoBold text-xs ml-1.5">
                  Cancel
                </Text>
              </TouchableOpacity>
            </>
          )}

          {/* Arrived: Verify OTP or Start Work */}
          {status === 'arrived' && (
            <>
              {!request?.is_otp_verified ? (
                <TouchableOpacity
                  onPress={() => setOtpModalVisible(true)}
                  disabled={isAnyLoading}
                  activeOpacity={0.8}
                  className={`flex-1 flex-row items-center justify-center bg-emerald-600 rounded-2xl py-3.5 shadow-sm shadow-emerald-600/30 ${
                    isAnyLoading ? 'opacity-60' : ''
                  }`}
                >
                  <ShieldCheckIcon size={20} color="#FFFFFF" />
                  <Text className="text-white font-NunitoExtraBold text-sm ml-2">
                    Enter Customer OTP
                  </Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  onPress={() => openActionConfirmation('in_progress')}
                  disabled={isAnyLoading}
                  activeOpacity={0.8}
                  className={`flex-1 flex-row items-center justify-center bg-emerald-600 rounded-2xl py-3.5 shadow-sm shadow-emerald-600/30 ${
                    isAnyLoading ? 'opacity-60' : ''
                  }`}
                >
                  {isUpdating ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <WrenchScrewdriverIcon size={20} color="#FFFFFF" />
                      <Text className="text-white font-NunitoExtraBold text-sm ml-2">
                        Start Repair Work
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              )}

              <TouchableOpacity
                onPress={() => setCancelModalVisible(true)}
                disabled={isAnyLoading}
                activeOpacity={0.7}
                className={`px-4 flex-row items-center justify-center bg-white border border-red-200 rounded-2xl py-3.5 shadow-xs ${
                  isAnyLoading ? 'opacity-60' : ''
                }`}
              >
                <XCircleIcon size={18} color="#DC2626" />
                <Text className="text-red-600 font-NunitoBold text-xs ml-1.5">
                  Cancel
                </Text>
              </TouchableOpacity>
            </>
          )}

          {/* In Progress: Add Fault + Complete Job, with Cancel as secondary action */}
          {status === 'in_progress' && (
            <View className="flex-1">
              <View className="flex-row items-center justify-between gap-3">
                {/* Add Fault — 42% */}
                <TouchableOpacity
                  onPress={onOpenAddResolution}
                  disabled={isAnyLoading || !onOpenAddResolution}
                  activeOpacity={0.8}
                  style={{ flex: 0.42 }}
                  className={`flex-row items-center justify-center bg-amber-500 rounded-2xl py-3.5 shadow-sm shadow-amber-500/30 ${
                    isAnyLoading ? 'opacity-60' : ''
                  }`}
                >
                  <PlusCircleIcon size={18} color="#FFFFFF" />
                  <Text className="text-white font-NunitoExtraBold text-sm ml-1.5">
                    Add Fault
                  </Text>
                </TouchableOpacity>

                {/* Complete Repair Job — 58% */}
                <TouchableOpacity
                  onPress={() => openActionConfirmation('completed')}
                  disabled={isUpdating}
                  activeOpacity={0.8}
                  style={{ flex: 0.58 }}
                  className={`flex-row items-center justify-center bg-emerald-600 rounded-2xl py-3.5 shadow-sm shadow-emerald-600/30 ${
                    isUpdating ? 'opacity-60' : ''
                  }`}
                >
                  {isUpdating ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <CheckCircleIcon size={20} color="#FFFFFF" />
                      <Text className="text-white font-NunitoExtraBold text-sm ml-1.5">
                        Complete Job
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>

              {/* Cancel option if unable to complete repair on-site */}
              <TouchableOpacity
                onPress={() => setCancelModalVisible(true)}
                disabled={isAnyLoading}
                activeOpacity={0.7}
                className="items-center justify-center pt-2 pb-0.5"
              >
                <Text className="text-xs font-NunitoSemiBold text-red-600">
                  Unable to complete repair on-site? Cancel Request
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Completed: Verify Customer Online Payment */}
          {status === 'completed' && onVerifyPayment && (
            <TouchableOpacity
              onPress={onVerifyPayment}
              disabled={isVerifyingPayment}
              activeOpacity={0.8}
              className={`flex-1 flex-row items-center justify-center bg-emerald-600 rounded-2xl py-3.5 shadow-sm shadow-emerald-600/30 ${
                isVerifyingPayment ? 'opacity-60' : ''
              }`}
            >
              {isVerifyingPayment ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <ShieldCheckIcon size={20} color="#FFFFFF" />
                  <Text className="text-white font-NunitoExtraBold text-sm ml-2">
                    Verify Customer Payment
                  </Text>
                </>
              )}
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );
};

export default BottomActionButtons;

