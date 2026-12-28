import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Image,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { PhotoIcon, XMarkIcon } from 'react-native-heroicons/outline';
import BackArrowBtn from '@/components/BackArrowBtn';
import CustomButton from '@/components/CustomButton';
import InputField from '@/components/InputField';
import SelectField from '@/components/forms/SelectField';
import { getStatesByCountry } from '@/constants/locationData';
import { useCategories } from '@/hooks/useProducts';
import { useVehicleMakes } from '@/hooks/useVehicleMakes';
import { useVehicleOptions } from '@/hooks/mechanic/useVehicleOptions';
import { routes } from '@/constants/routes';
import {
  ProductRequestCondition,
  productRequestsAPI,
} from '@/lib/api/productRequests';
import { showToast } from '@/utils/toastUtils';
import { usePreventLeaveWhileSubmitting } from '@/hooks/usePreventLeaveWhileSubmitting';
import SubmittingOverlay from '@/components/SubmittingOverlay';
import { getApiErrorMessage } from '@/utils/errorMessages';
import { pickImageWithPermission } from '@/utils/imagePickerHelper';

const CONDITIONS: Array<{ key: ProductRequestCondition; label: string }> = [
  { key: 'any', label: 'Any' },
  { key: 'new', label: 'Brand New' },
  { key: 'tokunbo', label: 'Tokunbo' },
  { key: 'used', label: 'Nigerian Used' },
];

const formatThousands = (raw: string): string => {
  const digits = raw.replace(/[^0-9]/g, '');
  if (!digits) return '';
  return Number(digits).toLocaleString('en-US');
};

const CreateProductRequest = () => {
  const params = useLocalSearchParams<{ initialTitle?: string; categoryId?: string }>();
  const { data: categories } = useCategories();

  const [title, setTitle] = useState(
    typeof params.initialTitle === 'string' ? params.initialTitle : ''
  );
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState<number | undefined>(
    params.categoryId ? Number(params.categoryId) : undefined
  );
  const [condition, setCondition] = useState<ProductRequestCondition>('any');
  const [vehicleMakeId, setVehicleMakeId] = useState('');
  const [vehicleModelId, setVehicleModelId] = useState('');
  const [vehicleYear, setVehicleYear] = useState('');
  const [budgetMin, setBudgetMin] = useState('');
  const [budgetMax, setBudgetMax] = useState('');
  const [locationState, setLocationState] = useState('');
  const [imageUris, setImageUris] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { allowLeave } = usePreventLeaveWhileSubmitting(isSubmitting, {
    title: 'Submitting Request',
    message: 'Please wait while we post your product request.',
  });

  const { data: vehicleMakes, loading: vehicleMakesLoading } = useVehicleMakes();
  const { vehicleMakeOptions, vehicleModelOptions, vehicleYearOptions } =
    useVehicleOptions(vehicleMakeId);

  const stateOptions = useMemo(
    () =>
      getStatesByCountry('NG').map((s) => ({
        label: s.name,
        value: s.name,
      })),
    []
  );

  const handleTakePhoto = async () => {
    const result = await pickImageWithPermission('camera', {
      allowsEditing: false,
      quality: 0.45,
    });
    if (result && !result.canceled && result.assets?.length) {
      const picked = result.assets.map((a) => a.uri).filter(Boolean);
      setImageUris((prev) => [...prev, ...picked].slice(0, 3));
    }
  };

  const handleChooseFromGallery = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        'Photo Library Permission Required',
        'Please allow photo library access in your device settings to select images.'
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: 3 - imageUris.length,
      quality: 0.45,
    });

    if (!result.canceled && result.assets?.length) {
      const picked = result.assets.map((a) => a.uri).filter(Boolean);
      setImageUris((prev) => [...prev, ...picked].slice(0, 3));
    }
  };

  const handlePickImage = () => {
    if (imageUris.length >= 3) {
      Alert.alert('Limit Reached', 'You can attach up to 3 reference photos.');
      return;
    }

    Alert.alert('Add Reference Photo', 'Choose how you want to add a photo', [
      { text: 'Take Photo (Camera)', onPress: handleTakePhoto },
      { text: 'Choose from Gallery', onPress: handleChooseFromGallery },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const minBudgetNum = budgetMin ? Number(budgetMin.replace(/[^0-9]/g, '')) : null;
  const maxBudgetNum = budgetMax ? Number(budgetMax.replace(/[^0-9]/g, '')) : null;
  const budgetRangeError =
    minBudgetNum !== null && maxBudgetNum !== null && maxBudgetNum <= minBudgetNum
      ? 'Max budget must be greater than min budget'
      : null;

  const handleSubmit = async () => {
    if (!title.trim()) {
      showToast.error('Please enter what product or part you are looking for.');
      return;
    }

    if (budgetRangeError) {
      showToast.error(budgetRangeError);
      return;
    }

    setIsSubmitting(true);
    try {
      const yearNum = vehicleYear.trim() ? parseInt(vehicleYear.trim(), 10) : undefined;
      const matchedMake = vehicleMakes?.find((m) => String(m.id) === vehicleMakeId);
      const matchedModel = matchedMake?.models?.find(
        (m) => String(m.id) === vehicleModelId
      );

      const created = await productRequestsAPI.createRequest({
        title: title.trim(),
        description: description.trim() || undefined,
        category_id: categoryId,
        condition,
        vehicle_make: matchedMake?.name || undefined,
        vehicle_model: matchedModel?.name || undefined,
        vehicle_year: yearNum && !Number.isNaN(yearNum) ? yearNum : undefined,
        budget_min: budgetMin.replace(/[^0-9.]/g, '') || undefined,
        budget_max: budgetMax.replace(/[^0-9.]/g, '') || undefined,
        location_state: locationState.trim() || undefined,
        imageUris,
      });

      showToast.success('Request posted! Sellers have been notified.');
      allowLeave();
      router.replace({
        pathname: routes.productRequestDetail as any,
        params: { id: created.id },
      });
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'products'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F8F9FA]" edges={['top']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        {/* Header */}
        <View className="flex-row items-center px-5 py-3.5 bg-white border-b border-gray-100">
          <BackArrowBtn />
          <View className="ml-3">
            <Text className="text-base font-NunitoExtraBold text-gray-900">
              Request a Product
            </Text>
            <Text className="text-[11px] text-gray-500 font-NunitoMedium">
              Sellers will reply with matching items in stock
            </Text>
          </View>
        </View>

        <ScrollView
          className="flex-1"
          contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Main Request Details */}
          <View className="bg-white rounded-2xl p-4 border border-gray-200/80 mb-4">
            <Text className="text-xs font-NunitoExtraBold text-gray-400 uppercase tracking-wider mb-3">
              What do you need?
            </Text>

            <InputField
              label="Product / Part Name"
              required
              value={title}
              onChangeText={setTitle}
              placeholder="e.g. 2017 Honda Accord Front Brake Pads"
              maxLength={150}
            />

            {Array.isArray(categories) && categories.length > 0 && (
              <View className="mb-3">
                <SelectField
                  name="category_id"
                  label="Category"
                  placeholder="Select product category"
                  options={categories.map((cat) => ({
                    label: cat.name,
                    value: String(cat.id),
                  }))}
                  value={categoryId ? String(categoryId) : ''}
                  onValueChange={(val) => setCategoryId(val ? Number(val) : undefined)}
                />
              </View>
            )}

            <Text className="text-base font-NunitoSemiBold text-gray-700 mb-2 ml-1">
              Preferred Condition
            </Text>
            <View className="flex-row flex-wrap gap-2 mb-3">
              {CONDITIONS.map((c) => {
                const active = condition === c.key;
                return (
                  <TouchableOpacity
                    key={c.key}
                    onPress={() => setCondition(c.key)}
                    className={`px-3.5 py-2 rounded-xl border ${
                      active
                        ? 'bg-[#D30309] border-[#D30309]'
                        : 'bg-[#F8F9FA] border-gray-200'
                    }`}
                  >
                    <Text
                      className={`text-xs font-NunitoBold ${
                        active ? 'text-white' : 'text-gray-700'
                      }`}
                    >
                      {c.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <InputField
              label="Description & Notes"
              value={description}
              onChangeText={setDescription}
              placeholder="Add brand preference, part number, delivery location, or extra details..."
              multiline
              numberOfLines={3}
              textAlignVertical="top"
              inputStyle="min-h-[84px]"
              noMargin
            />
          </View>

          {/* Optional Vehicle Details */}
          <View className="bg-white rounded-2xl p-4 border border-gray-200/80 mb-4">
            <Text className="text-xs font-NunitoExtraBold text-gray-400 uppercase tracking-wider mb-3">
              Vehicle Details (Optional)
            </Text>

            <View className="mb-3">
              <SelectField
                name="vehicleMake"
                label="Make (Brand)"
                placeholder={
                  vehicleMakesLoading ? 'Loading brands...' : 'Select vehicle brand'
                }
                options={vehicleMakeOptions}
                value={vehicleMakeId}
                onValueChange={(val) => {
                  setVehicleMakeId(val);
                  setVehicleModelId('');
                }}
              />
            </View>

            <View className="mb-3">
              <SelectField
                name="vehicleModel"
                label="Model"
                placeholder={
                  vehicleMakeId ? 'Select vehicle model' : 'Select brand first'
                }
                options={vehicleModelOptions}
                value={vehicleModelId}
                onValueChange={setVehicleModelId}
                disabled={!vehicleMakeId}
              />
            </View>

            <SelectField
              name="vehicleYear"
              label="Year"
              placeholder="Select year"
              options={vehicleYearOptions}
              value={vehicleYear}
              onValueChange={setVehicleYear}
            />
          </View>

          {/* Budget & Location */}
          <View className="bg-white rounded-2xl p-4 border border-gray-200/80 mb-4">
            <Text className="text-xs font-NunitoExtraBold text-gray-400 uppercase tracking-wider mb-3">
              Budget & Location (Optional)
            </Text>
            <View className="flex-row gap-2.5 mb-2">
              <View className="flex-1">
                <InputField
                  label="Min Budget (₦)"
                  value={budgetMin}
                  onChangeText={(t) => setBudgetMin(formatThousands(t))}
                  placeholder="25,000"
                  keyboardType="numeric"
                />
              </View>
              <View className="flex-1">
                <InputField
                  label="Max Budget (₦)"
                  value={budgetMax}
                  onChangeText={(t) => setBudgetMax(formatThousands(t))}
                  placeholder="45,000"
                  keyboardType="numeric"
                  error={budgetRangeError}
                  touched={Boolean(budgetRangeError)}
                />
              </View>
            </View>

            <SelectField
              name="location_state"
              label="State / Location"
              placeholder="Select state"
              options={stateOptions}
              value={locationState}
              onValueChange={setLocationState}
            />
          </View>

          {/* Reference Photos */}
          <View className="bg-white rounded-2xl p-4 border border-gray-200/80 mb-6">
            <View className="flex-row items-center justify-between mb-2.5">
              <Text className="text-xs font-NunitoExtraBold text-gray-400 uppercase tracking-wider">
                Reference Photos ({imageUris.length}/3)
              </Text>
            </View>
            <View className="flex-row flex-wrap gap-2.5">
              {imageUris.map((uri, idx) => (
                <View key={uri + idx} className="relative">
                  <Image
                    source={{ uri }}
                    className="w-20 h-20 rounded-xl bg-gray-100"
                    resizeMode="cover"
                  />
                  <TouchableOpacity
                    onPress={() =>
                      setImageUris((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-gray-900 items-center justify-center"
                  >
                    <XMarkIcon size={13} color="#FFFFFF" />
                  </TouchableOpacity>
                </View>
              ))}
              {imageUris.length < 3 && (
                <TouchableOpacity
                  onPress={handlePickImage}
                  className="w-20 h-20 rounded-xl border border-dashed border-gray-300 bg-[#F8F9FA] items-center justify-center"
                >
                  <PhotoIcon size={22} color="#6B7280" />
                  <Text className="text-[10px] font-NunitoBold text-gray-500 mt-1">
                    Add Photo
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          <CustomButton
            title={isSubmitting ? 'Submitting Request...' : 'Submit Product Request'}
            onPress={handleSubmit}
            disabled={isSubmitting || !title.trim() || Boolean(budgetRangeError)}
          />
        </ScrollView>
      </KeyboardAvoidingView>
      <SubmittingOverlay
        visible={isSubmitting}
        title="Posting Request..."
        subtitle="Please wait while we upload your request and notify sellers"
      />
    </SafeAreaView>
  );
};

export default CreateProductRequest;
