
import {
  View,
  Text,
  Alert,
  Platform,
  TouchableOpacity,
  Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Formik } from "formik";
import { StatusBar } from "expo-status-bar";
import { useState, useMemo, useCallback, useEffect } from "react";
import * as ImagePicker from "expo-image-picker";
import * as Device from "expo-device";
import FormikInput from "@/components/forms/FormikInput";
import FormikButton from "@/components/forms/FormikButton";
import SelectField from "@/components/forms/SelectField";
import VINInput from "@/components/VINInput";
import { router, useLocalSearchParams } from "expo-router";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";
import { decodeVIN } from "@/utils/vinDecoder";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { userAPI, type AddVehiclePayload } from "@/lib/api/user";
import BackArrowBtn from "@/components/BackArrowBtn";
import { useVehicleMakes } from "@/hooks/useVehicleMakes";
import LoadingSpinner from "@/components/LoadingSpinner";
import {
  PhotoIcon,
  CameraIcon,
  PlusIcon,
  XMarkIcon,
} from "react-native-heroicons/outline";

const MAX_CAR_IMAGES = 4;

const emptyForm = {
  vin: "",
  car_make: "",
  car_model: "",
  car_year: "",
  license_plate: "",
};

const AddCar = () => {
  const params = useLocalSearchParams<{ carId?: string | string[] }>();
  const carId =
    typeof params.carId === "string"
      ? params.carId
      : Array.isArray(params.carId)
        ? params.carId[0]
        : undefined;
  const isEditMode = !!carId;

  const queryClient = useQueryClient();
  const {
    data: editVehicle,
    isLoading: editVehicleLoading,
    error: editVehicleError,
  } = useQuery({
    queryKey: ["userCar", carId],
    queryFn: () => userAPI.getCarById(carId!),
    enabled: isEditMode,
  });
  const { data: vehicleMakes, loading: vehicleMakesLoading } = useVehicleMakes();
  const [carImages, setCarImages] = useState<string[]>([]);

  useEffect(() => {
    if (!isEditMode || !editVehicle) return;
    const rawImages = (editVehicle as any)?.images;
    if (Array.isArray(rawImages) && rawImages.length > 0) {
      const urls = rawImages
        .map((img: any) => (typeof img === "string" ? img : img?.image))
        .filter((u: any): u is string => typeof u === "string" && u.length > 0)
        .slice(0, MAX_CAR_IMAGES);
      if (urls.length > 0) {
        setCarImages(urls);
      }
    }
  }, [isEditMode, editVehicle]);

  const makeOptions = useMemo(
    () => vehicleMakes?.map((make) => ({ label: make.name, value: make.id.toString() })) ?? [],
    [vehicleMakes]
  );

  const getModelsForMake = useCallback(
    (makeId: string) => {
      if (!makeId || !vehicleMakes?.length) return [];
      return vehicleMakes.find((m) => m.id.toString() === makeId)?.models ?? [];
    },
    [vehicleMakes]
  );

  const resolveMakeModelNames = useCallback(
    (carMakeId: string, carModelValue: string) => {
      const makeName = vehicleMakes?.find((m) => m.id.toString() === carMakeId)?.name?.trim() ?? "";
      let modelName = "";
      if (carModelValue.startsWith("name:")) {
        modelName = carModelValue.slice(5).trim();
      } else if (carModelValue) {
        modelName =
          getModelsForMake(carMakeId).find((m) => m.id.toString() === carModelValue)?.name?.trim() ?? "";
      }
      return { makeName, modelName };
    },
    [vehicleMakes, getModelsForMake]
  );

  const initialValues = useMemo(() => {
    if (!isEditMode || !editVehicle) {
      return { ...emptyForm };
    }
    const v = editVehicle;
    const vin = v.vin != null ? String(v.vin) : "";
    const yearStr = v.year != null ? String(v.year) : "";
    const plate = v.license_plate != null ? String(v.license_plate) : "";
    if (!vehicleMakes?.length) {
      return { ...emptyForm, vin, car_year: yearStr, license_plate: plate };
    }
    const makeName = String(v.make ?? "").trim();
    const modelName = String(v.model ?? "").trim();
    const matchedMake = vehicleMakes.find(
      (m) => m.name.toLowerCase() === makeName.toLowerCase()
    );
    if (!matchedMake) {
      return { ...emptyForm, vin, car_year: yearStr, license_plate: plate };
    }
    const matchedModel = matchedMake.models.find(
      (m) => m.name.toLowerCase() === modelName.toLowerCase()
    );
    const car_model = matchedModel
      ? matchedModel.id.toString()
      : modelName
        ? `name:${modelName}`
        : "";
    return {
      vin,
      car_make: matchedMake.id.toString(),
      car_model,
      car_year: yearStr,
      license_plate: plate,
    };
  }, [isEditMode, editVehicle, vehicleMakes]);

  const saveMutation = useMutation({
    mutationFn: (payload: AddVehiclePayload) =>
      isEditMode && carId ? userAPI.updateCar(carId, payload) : userAPI.addCar(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["userCars"] });
      if (isEditMode && carId) {
        queryClient.invalidateQueries({ queryKey: ["userCar", carId] });
      }
      Alert.alert(
        isEditMode ? "Saved" : "Success!",
        isEditMode
          ? "Your car was updated successfully."
          : "Your car has been added successfully.",
        [{ text: "OK", onPress: () => router.back() }]
      );
    },
    onError: (error: any) => {
      let errorMessage = isEditMode
        ? "Failed to update car. Please try again."
        : "Failed to add car. Please try again.";

      if (error?.response?.data?.errors) {
        const errors = error.response.data.errors;
        if (errors.message) {
          errorMessage = errors.message;
        } else if (typeof errors === "object") {
          const errorMessages = Object.values(errors).flat();
          errorMessage = errorMessages.join(", ");
        }
      } else if (error?.response?.data?.message) {
        errorMessage = error.response.data.message;
      } else if (error?.message) {
        errorMessage = error.message;
      }

      Alert.alert("Error", errorMessage, [{ text: "OK" }]);
    },
  });

  const handlePickImages = async (source: "camera" | "gallery") => {
    const remaining = MAX_CAR_IMAGES - carImages.length;
    if (remaining <= 0) {
      Alert.alert("Maximum Reached", `You can add up to ${MAX_CAR_IMAGES} photos.`);
      return;
    }

    try {
      let result;
      if (source === "camera") {
        if (!Device.isDevice) {
          Alert.alert(
            "Simulator Notice",
            "Camera hardware is not available on the iOS Simulator. Opening photo gallery instead."
          );
          return handlePickImages("gallery");
        }

        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== "granted") {
          Alert.alert(
            "Permission Required",
            "We need camera permission to take a photo.",
            [{ text: "OK" }]
          );
          return;
        }
        result = await ImagePicker.launchCameraAsync({
          mediaTypes: ["images"],
          allowsEditing: true,
          aspect: [4, 3],
          quality: 0.6,
        });
      } else {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== "granted") {
          Alert.alert(
            "Permission Required",
            "We need photo library permission to upload images.",
            [{ text: "OK" }]
          );
          return;
        }
        result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["images"],
          allowsMultipleSelection: true,
          selectionLimit: remaining,
          quality: 0.6,
        });
      }

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const pickedUris = result.assets.map((a) => a.uri).filter(Boolean);
        setCarImages((prev) => [...prev, ...pickedUris].slice(0, MAX_CAR_IMAGES));
      }
    } catch {
      Alert.alert("Error", "Failed to upload image. Please try again.");
    }
  };

  const handleRemoveImage = (index: number) => {
    setCarImages((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (values: any, { setSubmitting }: any) => {
    try {
      const images = carImages
        .filter((uri) => uri && !uri.startsWith("http"))
        .map((uri, idx) => ({
          uri,
          name: `car_${idx + 1}_${Date.now()}.jpg`,
          type: "image/jpeg",
        }));

      const year = parseInt(String(values.car_year).trim(), 10);
      const { makeName, modelName } = resolveMakeModelNames(values.car_make, values.car_model);

      if (!makeName || !modelName) {
        Alert.alert(
          "Missing vehicle details",
          "Please select a valid make and model from the lists.",
          [{ text: "OK" }]
        );
        return;
      }

      await saveMutation.mutateAsync({
        vin: values.vin?.trim() || undefined,
        make: makeName,
        model: modelName,
        year,
        license_plate: values.license_plate?.trim() || undefined,
        images: images.length > 0 ? images : undefined,
      });
      // Mutation errors are handled in its onError callback
    } finally {
      setSubmitting(false);
    }
  };

  if (isEditMode && editVehicleLoading) {
    return (
      <SafeAreaView className="flex-1 bg-gray-50" edges={["top"]}>
        <StatusBar style="dark" />
        <View className="flex-row items-center px-5 py-4 bg-white border-b border-gray-100">
          <BackArrowBtn />
          <Text className="text-xl font-NunitoBold text-gray-900 ml-4">Edit Car</Text>
        </View>
        <LoadingSpinner
          message="Loading vehicle…"
          subMessage="Please wait"
          size="medium"
        />
      </SafeAreaView>
    );
  }

  if (isEditMode && (editVehicleError || !editVehicle)) {
    return (
      <SafeAreaView className="flex-1 bg-gray-50" edges={["top"]}>
        <StatusBar style="dark" />
        <View className="flex-row items-center px-5 py-4 bg-white border-b border-gray-100">
          <BackArrowBtn />
          <Text className="text-xl font-NunitoBold text-gray-900 ml-4">Edit Car</Text>
        </View>
        <View className="flex-1 justify-center items-center px-6">
          <Text className="text-lg font-NunitoBold text-gray-900 text-center mb-2">
            Could not load this vehicle
          </Text>
          <Text className="w-full px-6 text-sm font-NunitoMedium text-gray-500 text-center leading-5">
            Go back and try again.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-gray-50" edges={["top"]}>
      <StatusBar style="dark" />

      {/* Simple Header */}
      <View className="flex-row items-center px-5 py-4 bg-white">
        <BackArrowBtn />
        <Text className="text-xl font-NunitoBold text-gray-900 ml-4">
          {isEditMode ? "Edit Car" : "Add Car"}
        </Text>
      </View>

      <KeyboardAwareScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: Platform.OS === 'android' ? 70 : 40 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View className="px-5 py-4">

          <Formik
            key={isEditMode ? `edit-${carId}-${initialValues.car_make}` : "add"}
            enableReinitialize
            initialValues={initialValues}
            onSubmit={handleSubmit}
            validate={(values) => {
              const errors: any = {};

              if (!values.car_make || String(values.car_make).trim() === "") {
                errors.car_make = "Car make is required";
              }

              if (!values.car_model || String(values.car_model).trim() === "") {
                errors.car_model = "Car model is required";
              }

              if (!values.car_year || values.car_year.trim() === "") {
                errors.car_year = "Car year is required";
              } else {
                const year = parseInt(values.car_year);
                const currentYear = new Date().getFullYear();
                if (isNaN(year) || year < 1900 || year > currentYear + 1) {
                  errors.car_year = "Please enter a valid year";
                }
              }

              return errors;
            }}
          >
            {({ setFieldValue, setFieldTouched, values, errors, touched }) => {
              const baseModelOptions = getModelsForMake(values.car_make).map((m) => ({
                label: m.name,
                value: m.id.toString(),
              }));
              const modelOptions =
                values.car_model?.startsWith("name:") &&
                !baseModelOptions.some((o) => o.value === values.car_model)
                  ? [
                      ...baseModelOptions,
                      { label: values.car_model.slice(5), value: values.car_model },
                    ]
                  : baseModelOptions;

              // Decode VIN (NHTSA) and prefill make / model / year. VINInput auto-runs this when 17 valid chars are entered.
              const handleVINLookup = async (vin: string, setFieldValueInner: any) => {
                const clean = vin.replace(/\s/g, "").toUpperCase();
                if (clean.length !== 17) return;

                try {
                  const vehicleInfo = await decodeVIN(clean);
                  if (!vehicleInfo?.make?.trim() && !vehicleInfo?.model?.trim()) {
                    throw new Error(
                      "Unable to find vehicle information for this VIN. Please verify and try again."
                    );
                  }

                  const make = (vehicleInfo.make || "").trim();
                  let modelOnly = (vehicleInfo.model || "").trim();
                  if (make) {
                    const prefix = `${make} `;
                    if (modelOnly.toLowerCase().startsWith(prefix.toLowerCase())) {
                      modelOnly = modelOnly.slice(make.length).trim();
                    } else if (modelOnly.toLowerCase() === make.toLowerCase()) {
                      modelOnly = "";
                    }
                  }

                  const yearStr =
                    vehicleInfo.modelYear != null &&
                    String(vehicleInfo.modelYear).trim() !== "" &&
                    String(vehicleInfo.modelYear).trim() !== "0"
                      ? String(vehicleInfo.modelYear).trim()
                      : "";

                  setFieldValueInner("vin", clean);
                  setFieldValueInner("car_year", yearStr);

                  const matchedMake = vehicleMakes?.find(
                    (m) => m.name.toLowerCase() === make.toLowerCase()
                  );

                  if (matchedMake) {
                    setFieldValueInner("car_make", matchedMake.id.toString());

                    const nhtsaModel = modelOnly.toLowerCase();
                    const makeLc = make.toLowerCase();
                    const cleanModelName = nhtsaModel.startsWith(`${makeLc} `)
                      ? nhtsaModel.slice(makeLc.length).trim()
                      : nhtsaModel;

                    const matchedModel = matchedMake.models.find(
                      (m) =>
                        m.name.toLowerCase() === cleanModelName ||
                        m.name.toLowerCase() === nhtsaModel ||
                        m.name.toLowerCase().replace(/\s+/g, "") ===
                          cleanModelName.replace(/\s+/g, "")
                    );

                    if (matchedModel) {
                      setFieldValueInner("car_model", matchedModel.id.toString());
                    } else if (modelOnly) {
                      setFieldValueInner("car_model", `name:${modelOnly}`);
                    } else {
                      setFieldValueInner("car_model", "");
                    }
                  } else {
                    setFieldValueInner("car_make", "");
                    setFieldValueInner("car_model", "");
                  }
                } catch (error: any) {
                  const message =
                    error?.message ||
                    "Unable to find vehicle information for this VIN. Please check the VIN and try again.";
                  Alert.alert("VIN Lookup Failed", message, [{ text: "OK" }]);
                  throw error;
                }
              };

              return (
                <View>
                  <VINInput
                    name="vin"
                    label={isEditMode ? "VIN (Optional)" : "VIN"}
                    placeholder="Enter 17-character VIN to auto-fill make, model & year"
                    onVINLookup={handleVINLookup}
                    required={!isEditMode}
                  />

                  <View className="mt-4">
                    <SelectField
                      name="car_make"
                      label="Car Make"
                      placeholder={
                        vehicleMakesLoading ? "Loading makes…" : "Select car make"
                      }
                      options={makeOptions}
                      value={values.car_make}
                      onValueChange={(v) => {
                        setFieldValue("car_make", v);
                        setFieldValue("car_model", "");
                        setFieldTouched("car_make", true);
                      }}
                      error={errors.car_make as string}
                      touched={touched.car_make as boolean}
                      required
                    />
                  </View>

                  <View className="mt-4">
                    <SelectField
                      name="car_model"
                      label="Car Model"
                      placeholder={
                        !values.car_make
                          ? "Select make first"
                          : vehicleMakesLoading
                            ? "Loading models…"
                            : "Select car model"
                      }
                      options={modelOptions}
                      value={values.car_model}
                      onValueChange={(v) => {
                        setFieldValue("car_model", v);
                        setFieldTouched("car_model", true);
                      }}
                      error={errors.car_model as string}
                      touched={touched.car_model as boolean}
                      required
                    />
                  </View>

                  <FormikInput
                    name="car_year"
                    label="Year"
                    placeholder="e.g., 2020"
                    labelStyle="mt-4"
                    type="number"
                    keyboardType="numeric"
                    autoCorrect={false}
                    required
                  />

                  <FormikInput
                    name="license_plate"
                    label="License Plate (Optional)"
                    placeholder="e.g., ABC123"
                    labelStyle="mt-4"
                    type="text"
                    autoCapitalize="characters"
                    autoCorrect={false}
                  />

                  {/* Flexible Car Photos Section (up to 4 photos, any angle) */}
                  <View className="mt-6">
                    <View className="flex-row items-center justify-between mb-3">
                      <Text className="text-base font-NunitoBold text-gray-900">
                        Car Photos (Optional)
                      </Text>
                      <Text className="text-xs font-NunitoBold text-gray-500 bg-gray-100 px-2.5 py-1 rounded-full">
                        {carImages.length}/{MAX_CAR_IMAGES}
                      </Text>
                    </View>

                    {carImages.length === 0 ? (
                      <View className="border-2 border-dashed border-gray-200 rounded-2xl bg-white p-6 items-center">
                        <View className="w-12 h-12 rounded-full bg-red-50 items-center justify-center mb-3">
                          <PhotoIcon size={24} color="#D30309" />
                        </View>
                        <Text className="text-sm font-NunitoBold text-gray-900 mb-1">
                          Add up to {MAX_CAR_IMAGES} photos of your car
                        </Text>
                        <Text className="w-full text-xs font-NunitoMedium text-gray-500 text-center mb-4">
                          Upload 1 to 4 photos from any angle you like
                        </Text>
                        <View className="flex-row items-center gap-3">
                          <TouchableOpacity
                            onPress={() => handlePickImages("gallery")}
                            className="flex-row items-center bg-gray-900 px-4 py-2.5 rounded-xl"
                          >
                            <PhotoIcon size={16} color="#FFFFFF" />
                            <Text className="text-white text-xs font-NunitoBold ml-1.5">
                              Choose Photos
                            </Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => handlePickImages("camera")}
                            className="flex-row items-center bg-gray-100 px-4 py-2.5 rounded-xl"
                          >
                            <CameraIcon size={16} color="#1F2937" />
                            <Text className="text-gray-800 text-xs font-NunitoBold ml-1.5">
                              Camera
                            </Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    ) : (
                      <View>
                        <View className="flex-row flex-wrap gap-3">
                          {carImages.map((uri, index) => (
                            <View
                              key={`${uri}-${index}`}
                              style={{ width: "48%", height: 132 }}
                              className="relative rounded-2xl overflow-hidden bg-gray-100 border border-gray-200"
                            >
                              <Image
                                source={{ uri }}
                                className="w-full h-full"
                                resizeMode="cover"
                              />
                              <TouchableOpacity
                                onPress={() => handleRemoveImage(index)}
                                className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/70 items-center justify-center"
                              >
                                <XMarkIcon size={15} color="#FFFFFF" />
                              </TouchableOpacity>
                            </View>
                          ))}

                          {carImages.length < MAX_CAR_IMAGES && (
                            <TouchableOpacity
                              onPress={() => handlePickImages("gallery")}
                              style={{ width: "48%", height: 132 }}
                              className="rounded-2xl border-2 border-dashed border-gray-300 bg-white items-center justify-center"
                            >
                              <View className="w-10 h-10 rounded-full bg-red-50 items-center justify-center mb-1.5">
                                <PlusIcon size={20} color="#D30309" />
                              </View>
                              <Text className="text-xs font-NunitoBold text-gray-700">
                                Add Photo
                              </Text>
                            </TouchableOpacity>
                          )}
                        </View>

                        {carImages.length < MAX_CAR_IMAGES && (
                          <TouchableOpacity
                            onPress={() => handlePickImages("camera")}
                            className="mt-3 flex-row items-center justify-center py-2.5 rounded-xl bg-gray-100"
                          >
                            <CameraIcon size={16} color="#374151" />
                            <Text className="text-xs font-NunitoBold text-gray-700 ml-1.5">
                              Take Photo with Camera
                            </Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    )}
                  </View>

                  <View className="mt-6">
                    <FormikButton
                      title={isEditMode ? "Save changes" : "Add Car"}
                      className="py-4"
                      loading={saveMutation.isPending}
                    />
                  </View>
                </View>
              );
            }}
          </Formik>
        </View>
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
};

export default AddCar;

