import React from 'react';
import { View, Text, Modal, TouchableOpacity, ActivityIndicator } from 'react-native';

interface CashPaymentConfirmModalProps {
  visible: boolean;
  onClose: () => void;
  onConfirm: () => void;
  amount: number | string;
  mechanicName?: string;
  isLoading?: boolean;
}

const CashPaymentConfirmModal: React.FC<CashPaymentConfirmModalProps> = ({
  visible,
  onClose,
  onConfirm,
  amount,
  mechanicName,
  isLoading = false,
}) => {
  const numericAmount = typeof amount === 'number' ? amount : parseFloat(String(amount || '0')) || 0;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View className="flex-1 bg-black/60 items-center justify-center px-6">
        <View className="bg-white w-full max-w-sm rounded-3xl p-6 shadow-2xl">
          <View className="w-14 h-14 rounded-2xl bg-amber-100 items-center justify-center mb-4 self-center">
            <Text className="text-3xl">💵</Text>
          </View>
          <Text className="text-xl font-NunitoExtraBold text-gray-900 text-center mb-2">
            Pay with Cash
          </Text>
          <Text className="text-sm font-NunitoMedium text-gray-600 text-center leading-5 mb-5">
            Please hand over{' '}
            <Text className="font-NunitoBold text-gray-900">
              ₦{numericAmount > 0 ? numericAmount.toLocaleString() : '0'}
            </Text>{' '}
            directly to{' '}
            <Text className="font-NunitoBold text-gray-900">
              {mechanicName || 'the mechanic'}
            </Text>{' '}
            in cash to complete this service.
          </Text>

          <View className="flex-row items-center gap-3">
            <TouchableOpacity
              onPress={onClose}
              disabled={isLoading}
              className="flex-1 py-3.5 bg-gray-100 rounded-xl items-center"
              activeOpacity={0.7}
            >
              <Text className="text-sm font-NunitoBold text-gray-700">Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={onConfirm}
              disabled={isLoading}
              className="flex-1 py-3.5 bg-emerald-600 rounded-xl items-center"
              activeOpacity={0.7}
            >
              {isLoading ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text className="text-sm font-NunitoBold text-white">Confirm Cash</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

export default CashPaymentConfirmModal;
