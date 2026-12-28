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
  Alert,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import CustomButton from '@/components/CustomButton';
import InputField from '@/components/InputField';
import {
  WrenchScrewdriverIcon,
  XMarkIcon,
  SparklesIcon,
  CurrencyDollarIcon,
  InformationCircleIcon,
} from 'react-native-heroicons/outline';

interface AddProblemResolutionModalProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (description: string, additionalCost: number) => void;
  isLoading?: boolean;
  currentEstimatedCost?: string | number | null;
  maxAllowedCost?: string | number | null;
}

const FAULT_SUGGESTIONS = [
  'Cracked alternator pulley and belt replacement',
  'Damaged brake disc rotor replacement',
  'Severe engine oil leakage gasket fix',
  'Worn suspension arm & bushing replacement',
  'Radiator hose leak & coolant flush',
  'Faulty starter motor solenoid fix',
];

export const AddProblemResolutionModal: React.FC<AddProblemResolutionModalProps> = ({
  visible,
  onClose,
  onSubmit,
  isLoading = false,
  currentEstimatedCost,
  maxAllowedCost,
}) => {
  const [description, setDescription] = useState('');
  const [costString, setCostString] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setDescription('');
      setCostString('');
      setError(null);
    }
  }, [visible]);

  const formatAmountInput = (text: string): string => {
    const cleaned = text.replace(/[^0-9.]/g, '');
    if (!cleaned) return '';
    const parts = cleaned.split('.');
    if (parts.length > 2) return costString;
    const intPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return parts.length === 2 ? `${intPart}.${parts[1].slice(0, 2)}` : intPart;
  };

  const handleApplySuggestion = (suggestion: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setDescription(suggestion);
  };

  const handleSubmit = () => {
    const trimmedDesc = description.trim();
    if (!trimmedDesc) {
      setError('Please provide a description of the extra fault or repair.');
      return;
    }

    const cleanedCost = costString.replace(/[^\d.]/g, '');
    const numCost = parseFloat(cleanedCost);
    if (isNaN(numCost) || numCost <= 0) {
      setError('Please enter a valid additional cost (₦).');
      return;
    }

    setError(null);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    onSubmit(trimmedDesc, numCost);
  };

  return (
    <Modal
      animationType="slide"
      transparent={true}
      visible={visible}
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1 justify-end bg-black/50"
      >
        <View className="bg-white rounded-t-3xl max-h-[88%] w-full shadow-2xl">
          {/* Header */}
          <View className="px-5 pt-4 pb-3 border-b border-gray-100 flex-row items-center justify-between">
            <View className="flex-row items-center flex-1">
              <View className="w-9 h-9 bg-amber-50 rounded-xl items-center justify-center mr-3 border border-amber-200">
                <WrenchScrewdriverIcon size={20} color="#D97706" />
              </View>
              <View className="flex-1">
                <Text className="text-base font-NunitoExtraBold text-gray-900">
                  Add Extra Fault / Resolution
                </Text>
                <Text className="text-xs font-NunitoMedium text-gray-400">
                  Itemized add-on requiring customer approval
                </Text>
              </View>
            </View>
            <TouchableOpacity
              onPress={onClose}
              disabled={isLoading}
              className="w-8 h-8 rounded-full bg-gray-100 items-center justify-center"
            >
              <XMarkIcon size={18} color="#6B7280" />
            </TouchableOpacity>
          </View>

          <ScrollView
            className="px-5 py-4"
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Info notice */}
            <View className="bg-blue-50 border border-blue-100 rounded-2xl p-3 mb-4 flex-row items-start">
              <InformationCircleIcon size={20} color="#2563EB" />
              <View className="ml-2.5 flex-1">
                <Text className="text-xs font-NunitoBold text-blue-900 mb-0.5">
                  Real-time Customer Approval
                </Text>
                <Text className="text-[11px] font-NunitoMedium text-blue-700 leading-4">
                  Once submitted, the customer will receive a notification to approve or decline this add-on. When approved, the estimated budget will increase automatically.
                </Text>
              </View>
            </View>

            {/* Current budget reference */}
            {currentEstimatedCost ? (
              <View className="bg-gray-50 border border-gray-200 rounded-2xl p-3 mb-4">
                <Text className="text-[10px] font-NunitoBold text-gray-400 uppercase tracking-wider">
                  Current Estimate
                </Text>
                <Text className="text-base font-NunitoExtraBold text-gray-800 mt-0.5">
                  ₦{parseFloat(String(currentEstimatedCost)).toLocaleString()}
                </Text>
                <Text className="text-[11px] font-NunitoMedium text-gray-500 mt-1.5 leading-4">
                  Enter the additional cost for this extra work. Customer must approve before it applies.
                </Text>
              </View>
            ) : null}

            {/* Fault Description */}
            <View className="mb-4">
              <Text className="text-xs font-NunitoBold text-gray-700 mb-1.5">
                Fault / Part Replacement Description *
              </Text>
              <InputField
                placeholder="e.g. Cracked alternator pulley and belt replacement"
                value={description}
                onChangeText={(text) => {
                  setDescription(text);
                  if (error) setError(null);
                }}
                multiline
                numberOfLines={3}
                inputStyle="text-sm font-NunitoRegular min-h-[70px] text-gray-900"
              />
            </View>

            {/* Quick suggestions */}
            <View className="mb-4">
              <View className="flex-row items-center mb-2">
                <SparklesIcon size={14} color="#6B7280" />
                <Text className="text-[11px] font-NunitoBold text-gray-500 ml-1">
                  Common Add-ons
                </Text>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-row">
                {FAULT_SUGGESTIONS.map((item, idx) => (
                  <TouchableOpacity
                    key={idx}
                    onPress={() => handleApplySuggestion(item)}
                    activeOpacity={0.7}
                    className="bg-gray-100 border border-gray-200 rounded-full px-3 py-1.5 mr-2"
                  >
                    <Text className="text-[11px] font-NunitoMedium text-gray-700">
                      + {item}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>

            {/* Additional Cost */}
            <View className="mb-4">
              <Text className="text-xs font-NunitoBold text-gray-700 mb-1.5">
                Additional Cost (₦) *
              </Text>
              <View className="flex-row items-center bg-gray-50 border border-gray-200 rounded-xl px-4 h-14">
                <Text className="font-NunitoExtraBold text-gray-500 text-base mr-2">₦</Text>
                <TextInput
                  placeholder="e.g. 25,000"
                  placeholderTextColor="#9CA3AF"
                  value={costString}
                  onChangeText={(text) => {
                    setCostString(formatAmountInput(text));
                    if (error) setError(null);
                  }}
                  keyboardType="numeric"
                  className="flex-1 text-base font-NunitoBold text-gray-900"
                  editable={!isLoading}
                />
              </View>
            </View>

            {/* Error banner */}
            {error ? (
              <View className="bg-red-50 border border-red-200 rounded-xl p-3 mb-4">
                <Text className="text-xs font-NunitoBold text-red-600">
                  {error}
                </Text>
              </View>
            ) : null}

            {/* Submit / Cancel Buttons */}
            <View className="pt-2 pb-6 space-y-3">
              <CustomButton
                title={isLoading ? 'Submitting Add-on...' : 'Submit for Customer Approval'}
                onPress={handleSubmit}
                bgVariant="primary"
                textVariant="default"
                disabled={isLoading}
              />
              <CustomButton
                title="Cancel"
                onPress={onClose}
                bgVariant="outline"
                textVariant="outline"
                disabled={isLoading}
                className="mt-2.5"
              />
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

export default AddProblemResolutionModal;
