import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  Modal,
  ScrollView,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Pressable,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import CustomButton from '@/components/CustomButton';
import InputField from '@/components/InputField';
import {
  CheckCircleIcon,
  XMarkIcon,
  InformationCircleIcon,
  ExclamationTriangleIcon,
  PlusCircleIcon,
} from 'react-native-heroicons/outline';

interface JobCompletionFormModalProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (actualCost: number) => void;
  isLoading?: boolean;
  currentEstimatedCost?: string | number | null;
  maxAllowedCost?: string | number | null;
  onOpenAddResolution?: () => void;
}

const JobCompletionFormModal: React.FC<JobCompletionFormModalProps> = ({
  visible,
  onClose,
  onSubmit,
  isLoading = false,
  currentEstimatedCost,
  maxAllowedCost,
  onOpenAddResolution,
}) => {
  const [actualCostString, setActualCostString] = useState('');
  const [error, setError] = useState<string | null>(null);

  const numericEstimate = currentEstimatedCost ? parseFloat(String(currentEstimatedCost)) : 0;
  const numericMaxAllowed = maxAllowedCost ? parseFloat(String(maxAllowedCost)) : numericEstimate * 1.3;

  const formatAmountInput = (text: string): string => {
    const cleaned = text.replace(/[^0-9.]/g, '');
    if (!cleaned) return '';
    const parts = cleaned.split('.');
    if (parts.length > 2) return actualCostString;
    const intPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return parts.length === 2 ? `${intPart}.${parts[1].slice(0, 2)}` : intPart;
  };

  useEffect(() => {
    if (visible) {
      if (currentEstimatedCost && !isNaN(numericEstimate) && numericEstimate > 0) {
        setActualCostString(Math.round(numericEstimate).toLocaleString());
      } else {
        setActualCostString('');
      }
      setError(null);
    }
  }, [visible, currentEstimatedCost]);

  const currentEnteredNum = parseFloat(actualCostString.replace(/[^\d.]/g, '')) || 0;
  const isOverVariance = numericMaxAllowed > 0 && currentEnteredNum > numericMaxAllowed;

  const handleSubmit = () => {
    const cleaned = actualCostString.replace(/[^\d.]/g, '');
    const num = parseFloat(cleaned);

    if (isNaN(num) || num <= 0) {
      setError('Please enter a valid final repair cost (₦).');
      return;
    }

    setError(null);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    onSubmit(num);
  };

  return (
    <Modal
      animationType="slide"
      transparent={true}
      visible={visible}
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View className="flex-1 bg-black/60 justify-end">
        <Pressable className="flex-1" onPress={onClose} />

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View className="bg-white rounded-t-[36px] shadow-2xl pb-8">
            {/* Drag Handle */}
            <View className="items-center py-3">
              <View className="w-12 h-1.5 bg-gray-200 rounded-full" />
            </View>

            <View className="px-6">
              {/* Header */}
              <View className="flex-row justify-between items-center mb-4">
                <View className="flex-row items-center flex-1 pr-3">
                  <View className="w-10 h-10 rounded-2xl bg-emerald-50 border border-emerald-200 items-center justify-center mr-3">
                    <CheckCircleIcon size={22} color="#059669" />
                  </View>
                  <View className="flex-1">
                    <Text className="text-xl font-NunitoExtraBold text-gray-900">
                      Complete Repair Job
                    </Text>
                    <Text className="text-xs font-NunitoMedium text-gray-500">
                      Provide final actual repair cost
                    </Text>
                  </View>
                </View>
                <TouchableOpacity
                  onPress={onClose}
                  disabled={isLoading}
                  className="bg-gray-100 p-2 rounded-full"
                >
                  <XMarkIcon size={20} color="#6B7280" />
                </TouchableOpacity>
              </View>

              <ScrollView showsVerticalScrollIndicator={false}>
                {/* Cost Reference Card — shows approved estimate only */}
                <View className="bg-gray-50 border border-gray-200 rounded-2xl p-4 mb-4">
                  <View className="pb-3 border-b border-gray-200/80">
                    <Text className="text-[10px] font-NunitoBold text-gray-400 uppercase tracking-wider">
                      Approved Estimate
                    </Text>
                    <Text className="text-lg font-NunitoExtraBold text-gray-800 mt-0.5">
                      ₦{numericEstimate > 0 ? numericEstimate.toLocaleString() : '---'}
                    </Text>
                  </View>

                  <Text className="text-[11px] font-NunitoMedium text-gray-500 mt-2 leading-4">
                    Enter the final cost based on work carried out. Significant deviations may require customer approval.
                  </Text>
                </View>

                {/* Actual Cost Input */}
                <View className="mb-4">
                  <Text className="text-xs font-NunitoBold text-gray-800 mb-1.5">
                    Final Actual Repair Cost (₦) *
                  </Text>
                  <View className="flex-row items-center bg-gray-50 border border-gray-200 rounded-xl px-4 h-14">
                    <Text className="font-NunitoExtraBold text-gray-500 text-base mr-2">₦</Text>
                    <TextInput
                      placeholder="e.g. 25,000"
                      placeholderTextColor="#9CA3AF"
                      value={actualCostString}
                      onChangeText={(val) => {
                        setActualCostString(formatAmountInput(val));
                        if (error) setError(null);
                      }}
                      keyboardType="numeric"
                      className="flex-1 text-xl font-NunitoExtraBold text-gray-900"
                      editable={!isLoading}
                    />
                  </View>
                </View>

                {/* Over-limit warning — generic, no ceiling revealed */}
                {isOverVariance && (
                  <View className="bg-red-50 border border-red-200 rounded-2xl p-3 mb-4">
                    <View className="flex-row items-start">
                      <ExclamationTriangleIcon size={20} color="#DC2626" />
                      <View className="ml-2.5 flex-1">
                        <Text className="text-xs font-NunitoBold text-red-900 mb-1">
                          Amount Exceeds Approved Limit
                        </Text>
                        <Text className="text-[11px] font-NunitoMedium text-red-800 leading-4 mb-2">
                          This amount is above what was approved for this job. Please submit an add-on request for the customer to review the extra cost first.
                        </Text>
                        {onOpenAddResolution && (
                          <TouchableOpacity
                            onPress={() => {
                              onClose();
                              setTimeout(() => {
                                onOpenAddResolution();
                              }, 300);
                            }}
                            className="flex-row items-center bg-red-600 self-start px-3 py-1.5 rounded-lg"
                          >
                            <PlusCircleIcon size={14} color="#FFFFFF" />
                            <Text className="text-white font-NunitoBold text-xs ml-1.5">
                              Submit Add-on for Approval
                            </Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    </View>
                  </View>
                )}

                {/* Error message */}
                {error && (
                  <View className="bg-red-50 border border-red-200 rounded-xl p-3 mb-4">
                    <Text className="text-xs font-NunitoBold text-red-600">
                      {error}
                    </Text>
                  </View>
                )}

                {/* Info Notice */}
                <View className="bg-emerald-50/60 border border-emerald-100 rounded-xl p-3 mb-5 flex-row items-center">
                  <InformationCircleIcon size={18} color="#059669" />
                  <Text className="text-[11px] font-NunitoMedium text-emerald-800 ml-2 flex-1">
                    Once submitted, the customer is prompted to inspect the vehicle and complete payment.
                  </Text>
                </View>

                {/* Submit & Cancel Buttons */}
                <View className="space-y-3 pb-2">
                  <CustomButton
                    title={
                      isLoading
                        ? 'Completing Repair...'
                        : currentEnteredNum > 0
                        ? `Complete Job (₦${currentEnteredNum.toLocaleString()})`
                        : 'Complete Job'
                    }
                    onPress={handleSubmit}
                    loading={isLoading}
                    disabled={isLoading || currentEnteredNum <= 0}
                    bgVariant="primary"
                    textVariant="default"
                  />
                  <CustomButton
                    title="Cancel"
                    onPress={onClose}
                    disabled={isLoading}
                    bgVariant="outline"
                    textVariant="outline"
                    className="mt-2.5"
                  />
                </View>
              </ScrollView>
            </View>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
};

export default JobCompletionFormModal;
