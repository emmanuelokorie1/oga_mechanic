import React from 'react';
import { View, Text, Modal } from 'react-native';
import { router } from 'expo-router';
import CustomButton from '@/components/CustomButton';
import { CheckCircleIcon } from 'react-native-heroicons/outline';
import { mechanicRoutes } from '@/constants/routes';

interface JobCompletedModalProps {
  visible: boolean;
  onClose: () => void;
  showHomeButton?: boolean;
  amount?: string | number | null;
  orderNumber?: string;
  vehicleSummary?: string;
}

const JobCompletedModal: React.FC<JobCompletedModalProps> = ({
  visible,
  onClose,
  showHomeButton = true,
  amount,
  orderNumber,
  vehicleSummary,
}) => {
  const handleGoHome = () => {
    onClose();
    router.replace(mechanicRoutes.home);
  };

  const formattedAmount =
    amount != null && !isNaN(Number(amount))
      ? `₦${Number(amount).toLocaleString()}`
      : null;

  return (
    <Modal
      animationType="fade"
      transparent={true}
      visible={visible}
      onRequestClose={onClose}
    >
      <View className="flex-1 justify-center items-center bg-black/50 px-6">
        <View className="bg-white rounded-3xl p-6 w-full max-w-sm items-center shadow-2xl">
          {/* Success Icon */}
          <View className="w-16 h-16 rounded-full bg-emerald-100 items-center justify-center mb-3">
            <CheckCircleIcon size={38} color="#059669" />
          </View>

          {/* Title */}
          <Text className="text-2xl font-NunitoExtraBold text-center text-gray-900 mb-1">
            Job Completed!
          </Text>

          {orderNumber ? (
            <Text className="text-xs font-NunitoBold text-gray-400 mb-3">
              Order {orderNumber}
            </Text>
          ) : (
            <View className="mb-2" />
          )}

          {/* Message */}
          <Text className="text-gray-600 text-center mb-4 font-NunitoRegular leading-5 px-1 text-xs">
            Congratulations! Please ask the customer to verify this completion on their app to finalize the repair and receive your earnings.
          </Text>

          {/* Expected Earnings Card */}
          {formattedAmount ? (
            <View className="w-full bg-emerald-50 border border-emerald-200/80 rounded-2xl p-3.5 mb-5 items-center">
              <Text className="text-[11px] font-NunitoBold text-emerald-700 uppercase tracking-wider mb-0.5">
                Expected Earnings
              </Text>
              <Text className="text-2xl font-NunitoExtraBold text-emerald-800">
                {formattedAmount}
              </Text>
              <Text className="text-[11px] font-NunitoMedium text-emerald-600 mt-1">
                Credited to your wallet upon verification
              </Text>
            </View>
          ) : null}

          {/* Buttons */}
          <View className="w-full space-y-3">
            {showHomeButton && (
              <CustomButton
                onPress={handleGoHome}
                title="Go to Home"
                bgVariant="primary"
                textVariant="default"
              />
            )}

            <CustomButton
              onPress={onClose}
              title="Close"
              bgVariant="outline"
              textVariant="outline"
              className={showHomeButton ? "mt-3" : ""}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
};

export default JobCompletedModal;

