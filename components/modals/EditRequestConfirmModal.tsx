import React from 'react';
import { View, Text, Modal, TouchableOpacity } from 'react-native';
import { PencilSquareIcon } from 'react-native-heroicons/outline';

interface EditRequestConfirmModalProps {
  visible: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title?: string;
  message?: string;
}

const EditRequestConfirmModal: React.FC<EditRequestConfirmModalProps> = ({
  visible,
  onClose,
  onConfirm,
  title = 'Edit Request',
  message = 'Are you sure you want to edit this request? You can update the service details, schedule, or location.',
}) => {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View className="flex-1 bg-black/50 justify-center items-center px-6">
        <View className="bg-white rounded-2xl w-full max-w-sm overflow-hidden">
          {/* Header with Icon */}
          <View className="items-center pt-6 pb-4">
            <View className="w-16 h-16 rounded-full bg-blue-100 items-center justify-center mb-4">
              <PencilSquareIcon size={32} color="#2563EB" />
            </View>
            <Text className="text-xl font-NunitoBold text-gray-900 text-center">
              {title}
            </Text>
          </View>

          {/* Body */}
          <View className="px-6 pb-4">
            <Text className="text-base font-NunitoMedium text-gray-600 text-center leading-6">
              {message}
            </Text>
          </View>

          {/* Buttons */}
          <View className="flex-row border-t border-gray-200">
            <TouchableOpacity
              onPress={onClose}
              className="flex-1 py-4 items-center border-r border-gray-200"
              activeOpacity={0.7}
            >
              <Text className="text-base font-NunitoBold text-gray-600">
                Cancel
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={onConfirm}
              className="flex-1 py-4 items-center"
              activeOpacity={0.7}
            >
              <Text className="text-base font-NunitoBold text-primary-600">
                Yes, Edit
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

export default EditRequestConfirmModal;
