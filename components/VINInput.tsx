import React, { useState, useEffect } from 'react'
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, Animated } from 'react-native'
import { useFormikContext } from 'formik'
import CustomAlert from './CustomAlert'
import { useCustomAlert } from '@/hooks/useCustomAlert'
import { IdentificationIcon, CheckCircleIcon, InformationCircleIcon } from 'react-native-heroicons/outline'
import * as Haptics from 'expo-haptics'

interface VINInputProps {
  name?: string
  label?: string
  placeholder?: string
  required?: boolean
  value?: string
  onValueChange?: (value: string) => void
  onChangeText?: (text: string) => void
  onVINLookup?: (vin: string, setFieldValue: (field: string, value: any) => void) => void
  showLookupButton?: boolean
}

interface VINInputBaseProps extends VINInputProps {
  formikContext?: any
}

const VINInputBase: React.FC<VINInputBaseProps> = ({
  name,
  label = "Chassis Number (VIN)",
  placeholder = "Enter 17-character VIN",
  required = false,
  value: controlledValue,
  onValueChange,
  onChangeText,
  onVINLookup,
  showLookupButton = false,
  formikContext
}) => {
  const values = formikContext?.values || {};
  const setFieldValue = formikContext?.setFieldValue;
  const errors = formikContext?.errors || {};
  const touched = formikContext?.touched || {};
  const setFieldTouched = formikContext?.setFieldTouched;

  const hasUserTyped = React.useRef(false);
  const lastCheckedVinRef = React.useRef<string | null>(null);
  const isLookingUpRef = React.useRef(false);

  const [localValue, setLocalValue] = useState(
    controlledValue !== undefined 
      ? controlledValue 
      : (name ? (values as Record<string, any>)[name] : '') || ''
  );
  const [isLoading, setIsLoading] = useState(false)
  const [hasLookedUp, setHasLookedUp] = useState(false)
  const [isSuccess, setIsSuccess] = useState(false)
  const [showQuickTip, setShowQuickTip] = useState(false)
  const { visible, alertConfig, hideAlert, showSuccess, showError } = useCustomAlert()

  // Strict VIN validation according to ISO 3779 standard
  const isValidVIN = (vin: string): boolean => {
    if (!vin || vin.length !== 17) return false;
    
    // Check against ISO 3779: alphanumeric only, excluding I, O, Q
    if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(vin)) return false;
    
    // Check for all same characters (likely invalid test data e.g. 17 zeroes or 17 'A's)
    if (/^(.)\1{16}$/.test(vin)) return false;
    
    return true;
  };

  // Sync with controlled value
  useEffect(() => {
    if (controlledValue !== undefined) {
      setLocalValue(controlledValue);
    }
  }, [controlledValue]);

  // Sync with Formik value if name is provided
  useEffect(() => {
    if (name && values && (values as Record<string, any>)[name] !== undefined) {
      setLocalValue((values as Record<string, any>)[name] || '');
    }
  }, [name, values]);

  const handleAutoVINLookup = async (vinCandidate?: string) => {
    const rawVin = vinCandidate ?? localValue ?? '';
    const cleanVin = rawVin.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();

    if (!cleanVin || !isValidVIN(cleanVin)) return;
    if (!onVINLookup) return;
    if (isLookingUpRef.current) return;
    if (lastCheckedVinRef.current === cleanVin && isSuccess) return;

    isLookingUpRef.current = true;
    lastCheckedVinRef.current = cleanVin;
    setIsLoading(true);
    setHasLookedUp(true);
    setIsSuccess(false);

    try {
      await onVINLookup(cleanVin, setFieldValue || ((field: string, val: any) => {
        if (name && field === name && onValueChange) {
          onValueChange(val);
        }
      }));
      setIsSuccess(true);
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {}
    } catch (error) {
      console.error('VIN lookup error:', error);
      setIsSuccess(false);
    } finally {
      setIsLoading(false);
      isLookingUpRef.current = false;
    }
  };

  const handleChange = (text: string) => {
    hasUserTyped.current = true;
    // Strip all non-alphanumeric characters and uppercase
    const cleanText = text.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    setLocalValue(cleanText);
    
    if (name && setFieldValue) {
      setFieldValue(name, cleanText);
    }

    if (onValueChange) {
      onValueChange(cleanText);
    }
    
    // Call the parent onChangeText if provided
    if (onChangeText) {
      onChangeText(cleanText);
    }

    // Reset lookup flags if user modified the VIN away from previously verified VIN
    if (cleanText !== lastCheckedVinRef.current) {
      setHasLookedUp(false);
      setIsSuccess(false);
    }

    // IMMEDIATELY when 17 valid characters are reached, execute the check ASAP!
    if (cleanText.length === 17 && onVINLookup && isValidVIN(cleanText)) {
      if (lastCheckedVinRef.current !== cleanText && !isLookingUpRef.current) {
        try {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        } catch {}
        handleAutoVINLookup(cleanText);
      }
    }
  };

  // Auto-trigger VIN lookup immediately when 17 valid characters are loaded/pasted/filled
  useEffect(() => {
    const clean = (localValue || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    if (clean.length === 17 && onVINLookup && isValidVIN(clean)) {
      if (lastCheckedVinRef.current !== clean && !isLookingUpRef.current && !hasLookedUp) {
        handleAutoVINLookup(clean);
      }
    }
  }, [localValue, hasLookedUp, onVINLookup]);

  const animatedValue = React.useRef(new Animated.Value(0)).current;
  const [isFocused, setIsFocused] = useState(false);

  const hasError = name ? Boolean((errors as Record<string, any>)[name] && (touched as Record<string, any>)[name]) : false;

  const borderColors = React.useMemo(
    () => ({
      default: hasError ? "#EF4444" : "#E5E7EB",
      focused: hasError ? "#EF4444" : "#F87171",
      success: "#10B981"
    }),
    [hasError]
  );

  const handleFocus = () => {
    if (!isFocused) {
      setIsFocused(true);
      Animated.timing(animatedValue, {
        toValue: 1,
        duration: 150,
        useNativeDriver: false,
      }).start();
    }
  };

  const handleBlur = () => {
    if (isFocused) {
      setIsFocused(false);
      Animated.timing(animatedValue, {
        toValue: 0,
        duration: 150,
        useNativeDriver: false,
      }).start();
    }
    if (name && setFieldTouched) {
      setFieldTouched(name, true);
    }
  };

  const borderColor = animatedValue.interpolate({
    inputRange: [0, 1],
    outputRange: [isSuccess ? borderColors.success : borderColors.default, isSuccess ? borderColors.success : borderColors.focused],
    extrapolate: "clamp",
  });

  return (
    <View>
      <View className="flex-row items-center justify-between mb-2">
        <Text className="text-base font-NunitoSemiBold text-gray-700 ml-1">
          {label} {required && <Text className="text-red-500">*</Text>}
        </Text>

        <TouchableOpacity 
          onPress={() => setShowQuickTip(!showQuickTip)}
          className="w-6 h-6 items-center justify-center"
        >
          <InformationCircleIcon size={18} color={showQuickTip ? "#111827" : "#9CA3AF"} />
        </TouchableOpacity>
      </View>
      
      <Animated.View 
        className={`flex flex-row items-center rounded-xl px-4 py-1 ${isSuccess ? 'bg-green-50/10' : 'bg-gray-50'}`}
        style={{
          borderWidth: 1,
          borderColor: borderColor,
        }}
      >
        <TextInput
          value={localValue}
          onChangeText={handleChange}
          onFocus={handleFocus}
          onBlur={handleBlur}
          placeholder={placeholder}
          placeholderTextColor="#9CA3AF"
          className="flex-1 py-3 text-[14px] font-NunitoMedium text-gray-900"
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={17}
        />
        <View className="pl-2">
          {isLoading && <ActivityIndicator size="small" color="#111827" />}
          {isSuccess && !isLoading && <CheckCircleIcon size={22} color="#10B981" />}
        </View>
      </Animated.View>

      {name && (errors as Record<string, any>)[name] && (touched as Record<string, any>)[name] && (
        <Text className="text-red-500 text-[10px] font-NunitoBold mt-1.5 ml-1">{(errors as Record<string, any>)[name]}</Text>
      )}

      {showQuickTip && (
        <View className="mt-3 p-4 bg-gray-900 rounded-2xl shadow-lg border border-gray-800">
          <View className="flex-row items-start mb-2">
            <InformationCircleIcon size={16} color="#FFFFFF" className="mt-0.5" />
            <Text className="text-[11px] text-white font-NunitoExtraBold uppercase tracking-wider ml-2">
              Automated Lookup
            </Text>
          </View>
          <Text className="text-[11px] text-gray-400 font-NunitoMedium leading-4">
            Enter your 17-character VIN to automatically load details. You can find it on your dashboard or insurance docs.
          </Text>
        </View>
      )}

      {alertConfig && (
        <CustomAlert
          visible={visible}
          title={alertConfig.title}
          message={alertConfig.message}
          onClose={hideAlert}
          type={alertConfig.type}
          autoDismiss={alertConfig.autoDismiss}
          autoDismissDelay={alertConfig.autoDismissDelay}
        />
      )}
    </View>
  )
}

const FormikVINInput: React.FC<VINInputProps> = (props) => {
  const formikContext = useFormikContext<Record<string, any>>()
  return <VINInputBase {...props} formikContext={formikContext} />
}

const VINInput: React.FC<VINInputProps> = (props) => {
  // If name is provided and we are not explicitly in controlled mode, use Formik
  if (props.name && props.value === undefined) {
    return <FormikVINInput {...props} />
  }
  return <VINInputBase {...props} />
}

export default VINInput