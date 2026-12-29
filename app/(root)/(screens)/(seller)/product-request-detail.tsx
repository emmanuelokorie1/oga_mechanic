import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Image,
  TextInput,
  RefreshControl,
  ActivityIndicator,
  Modal,
  FlatList,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import {
  MapPinIcon,
  TagIcon,
  PlusCircleIcon,
  Squares2X2Icon,
  CheckCircleIcon,
  XMarkIcon,
} from 'react-native-heroicons/outline';
import BackArrowBtn from '@/components/BackArrowBtn';
import LoadingSpinner from '@/components/LoadingSpinner';
import CustomButton from '@/components/CustomButton';
import ImageGalleryModal from '@/components/ImageGalleryModal';
import { sellerRoutes } from '@/constants/routes';
import {
  ProductRequestItem,
  ProductRequestReply,
  productRequestsAPI,
} from '@/lib/api/productRequests';
import { ProductListResponse, productsAPI } from '@/lib/api/products';
import { usePrimaryUserProfile } from '@/hooks/useUserProfile';
import { useSellerUploadGate } from '@/hooks/useSellerUploadGate';
import ProfileCompletionModal from '@/components/modals/ProfileCompletionModal';
import SubscriptionGateModal from '@/components/modals/SubscriptionGateModal';
import { showToast } from '@/utils/toastUtils';
import { getApiErrorMessage } from '@/utils/errorMessages';

const SellerProductRequestDetail = () => {
  const params = useLocalSearchParams<{ id?: string }>();
  const requestId = Array.isArray(params.id) ? params.id[0] : params.id;
  const { data: primaryProfile, refetch: refetchPrimaryProfile } = usePrimaryUserProfile();
  const {
    checkUploadPermission,
    showSubscriptionModal,
    setShowSubscriptionModal,
    showProfileModal,
    setShowProfileModal,
    isPendingApproval,
    isVehicleRental,
  } = useSellerUploadGate();
  const merchantId =
    (primaryProfile as any)?.data?.user?.id ||
    (primaryProfile as any)?.data?.user_id ||
    (primaryProfile as any)?.user?.id ||
    (primaryProfile as any)?.data?.id ||
    '';

  const [item, setItem] = useState<ProductRequestItem | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [galleryVisible, setGalleryVisible] = useState(false);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const hasLoadedRef = React.useRef(false);

  // Reply with existing product state
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [myProducts, setMyProducts] = useState<ProductListResponse[]>([]);
  const [isLoadingProducts, setIsLoadingProducts] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<ProductListResponse | null>(null);
  const [replyNote, setReplyNote] = useState('');
  const [isSubmittingReply, setIsSubmittingReply] = useState(false);

  const loadDetail = useCallback(
    async (showSpinner = false) => {
      if (!requestId) {
        setIsLoading(false);
        setIsRefreshing(false);
        return;
      }
      if (showSpinner) setIsLoading(true);
      try {
        const data = await productRequestsAPI.getRequestDetail(requestId);
        setItem(data);
        hasLoadedRef.current = true;
      } catch (err) {
        showToast.error(getApiErrorMessage(err, 'products'));
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [requestId]
  );

  useFocusEffect(
    useCallback(() => {
      loadDetail(!hasLoadedRef.current);
    }, [loadDetail])
  );

  const handleGuardedUpload = useCallback(
    (isCarCategory: boolean) => {
      if (!item) return;
      if (!checkUploadPermission()) return;
      router.push({
        pathname: (isCarCategory
          ? sellerRoutes.uploadProducts
          : sellerRoutes.uploadSpareParts) as any,
        params: { productRequestId: item.id },
      });
    },
    [item, checkUploadPermission]
  );

  const openExistingProductPicker = async () => {
    setIsPickerOpen(true);
    setIsLoadingProducts(true);
    let resolvedMerchantId = merchantId;
    if (!resolvedMerchantId) {
      try {
        const fresh = await refetchPrimaryProfile();
        const d: any = fresh?.data;
        resolvedMerchantId = d?.data?.user?.id || d?.data?.user_id || d?.user?.id || d?.data?.id || '';
      } catch (_) {}
    }
    if (!resolvedMerchantId) {
      setMyProducts([]);
      setIsLoadingProducts(false);
      return;
    }
    try {
      const res = await productsAPI.getProducts(
        null,
        undefined,
        undefined,
        0,
        50,
        resolvedMerchantId
      );
      const raw = res?.data;
      const list: ProductListResponse[] = Array.isArray(raw)
        ? raw
        : Array.isArray((raw as any)?.results)
        ? (raw as any).results
        : [];
      const ownOnly = list.filter((p: any) => {
        const ownerId = p?.merchant?.id || p?.merchant_id;
        return !ownerId || String(ownerId) === String(resolvedMerchantId);
      });
      setMyProducts(ownOnly);
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'products'));
    } finally {
      setIsLoadingProducts(false);
    }
  };

  const handleSubmitExistingReply = async () => {
    if (!item || !selectedProduct) return;
    setIsSubmittingReply(true);
    try {
      await productRequestsAPI.replyWithProduct(item.id, selectedProduct.id, replyNote);
      showToast.success('Your product offer was sent to the buyer!');
      setSelectedProduct(null);
      setReplyNote('');
      loadDetail(false);
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'products'));
    } finally {
      setIsSubmittingReply(false);
    }
  };

  if (isLoading) {
    return (
      <SafeAreaView className="flex-1 bg-white items-center justify-center" edges={['top']}>
        <LoadingSpinner message="Loading request..." />
      </SafeAreaView>
    );
  }

  if (!item) {
    return (
      <SafeAreaView className="flex-1 bg-white items-center justify-center px-6" edges={['top']}>
        <Text className="text-sm font-NunitoBold text-gray-800 mb-3">
          Request not found.
        </Text>
        <TouchableOpacity
          onPress={() => router.back()}
          className="bg-gray-900 px-5 py-2.5 rounded-xl"
        >
          <Text className="text-white text-xs font-NunitoBold">Go Back</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  // Backend enforces privacy: replies here contains ONLY this seller's own replies
  const myReplies: ProductRequestReply[] = item.replies || [];
  const canReply = item.status === 'open' && myReplies.length < 3;
  const vehicleInfo = [item.vehicle_year, item.vehicle_make, item.vehicle_model]
    .filter(Boolean)
    .join(' ');
  const budgetText =
    item.budget_min || item.budget_max
      ? `₦${Number(item.budget_min || 0).toLocaleString()}${
          item.budget_max ? ` – ₦${Number(item.budget_max).toLocaleString()}` : '+'
        }`
      : null;

  return (
    <SafeAreaView className="flex-1 bg-[#F8F9FA]" edges={['top']}>
      {/* Header */}
      <View className="flex-row items-center justify-between px-5 py-3.5 bg-white border-b border-gray-100">
        <View className="flex-row items-center">
          <BackArrowBtn />
          <View className="ml-3">
            <Text className="text-base font-NunitoExtraBold text-gray-900">
              Buyer Request
            </Text>
            <Text className="text-[11px] text-gray-500 font-NunitoMedium">
              {item.requester_name ? `Requested by ${item.requester_name}` : 'Open Marketplace Request'}
            </Text>
          </View>
        </View>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => {
              setIsRefreshing(true);
              loadDetail(false);
            }}
            tintColor="#D30309"
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Buyer Request Details Card */}
        <View className="bg-white rounded-2xl p-4 border border-gray-200/80 mb-5">
          <Text className="text-lg font-NunitoExtraBold text-gray-900 mb-1.5">
            {item.title}
          </Text>
          {item.description ? (
            <Text className="text-xs text-gray-600 font-NunitoMedium leading-5 mb-3">
              {item.description}
            </Text>
          ) : null}

          <View className="flex-row flex-wrap gap-2 mb-3">
            {item.category?.name ? (
              <View className="bg-gray-100 px-2.5 py-1 rounded-lg flex-row items-center">
                <TagIcon size={12} color="#4B5563" />
                <Text className="text-[11px] font-NunitoBold text-gray-700 ml-1">
                  {item.category.name}
                </Text>
              </View>
            ) : null}
            {item.condition && item.condition !== 'any' ? (
              <View className="bg-blue-50 px-2.5 py-1 rounded-lg">
                <Text className="text-[11px] font-NunitoBold text-blue-700 capitalize">
                  {item.condition}
                </Text>
              </View>
            ) : null}
            {item.location_state ? (
              <View className="bg-gray-100 px-2.5 py-1 rounded-lg flex-row items-center">
                <MapPinIcon size={12} color="#4B5563" />
                <Text className="text-[11px] font-NunitoBold text-gray-700 ml-1">
                  {item.location_state}
                </Text>
              </View>
            ) : null}
          </View>

          {vehicleInfo || item.vehicle_vin ? (
            <View className="bg-[#F8F9FA] rounded-xl p-3 border border-gray-100 mb-3">
              {vehicleInfo ? (
                <Text className="text-xs font-NunitoBold text-gray-800">
                  Vehicle: {vehicleInfo}
                </Text>
              ) : null}
              {item.vehicle_vin ? (
                <Text className="text-[11px] font-NunitoSemiBold text-gray-500 mt-0.5 tracking-wider">
                  VIN: {item.vehicle_vin}
                </Text>
              ) : null}
            </View>
          ) : null}

          {budgetText ? (
            <Text className="text-xs font-NunitoExtraBold text-emerald-700 mb-2">
              Buyer Budget: {budgetText}
            </Text>
          ) : null}

          {item.images && item.images.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mt-2">
              {item.images.map((uri, idx) => (
                <TouchableOpacity
                  key={uri + idx}
                  activeOpacity={0.85}
                  onPress={() => {
                    setSelectedImageIndex(idx);
                    setGalleryVisible(true);
                  }}
                >
                  <Image
                    source={{ uri }}
                    className="w-24 h-20 rounded-xl mr-2 bg-gray-100"
                    resizeMode="cover"
                  />
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}
        </View>

        {/* Seller Reply Actions */}
        {canReply && (
          <View className="bg-white rounded-2xl p-4 border border-gray-200/80 mb-5">
            <Text className="text-sm font-NunitoExtraBold text-gray-900 mb-1">
              Respond with a Product
            </Text>
            <Text className="text-xs text-gray-500 font-NunitoMedium leading-5 mb-3.5">
              Attach an item already in your store, or upload a new listing (it will publish to the Marketplace and notify this buyer).
            </Text>

            {selectedProduct ? (
              <View className="bg-[#F8F9FA] rounded-2xl p-3.5 border border-gray-200 mb-3">
                <View className="flex-row items-center justify-between mb-2">
                  <Text className="text-[11px] font-NunitoExtraBold text-gray-500 uppercase">
                    Selected Store Product
                  </Text>
                  <TouchableOpacity onPress={() => setSelectedProduct(null)}>
                    <Text className="text-xs font-NunitoBold text-[#D30309]">Change</Text>
                  </TouchableOpacity>
                </View>
                <View className="flex-row items-center mb-3">
                  <Image
                    source={{
                      uri:
                        selectedProduct.images?.[0]?.image ||
                        'https://via.placeholder.com/150',
                    }}
                    className="w-14 h-14 rounded-xl bg-gray-200 mr-3"
                  />
                  <View className="flex-1">
                    <Text className="text-sm font-NunitoExtraBold text-gray-900" numberOfLines={2}>
                      {selectedProduct.name}
                    </Text>
                    <Text className="text-xs font-NunitoExtraBold text-emerald-700 mt-0.5">
                      ₦{Number(selectedProduct.price || 0).toLocaleString()}
                    </Text>
                  </View>
                </View>

                <TextInput
                  value={replyNote}
                  onChangeText={setReplyNote}
                  placeholder="Optional note (e.g. Original OEM in stock, same-day Lagos delivery)"
                  placeholderTextColor="#9CA3AF"
                  multiline
                  className="bg-white border border-gray-200 rounded-xl px-3 py-2.5 text-xs font-NunitoMedium text-gray-900 mb-3 min-h-[60px]"
                />

                <CustomButton
                  title={isSubmittingReply ? 'Sending Offer...' : 'Send Product Offer'}
                  onPress={handleSubmitExistingReply}
                  disabled={isSubmittingReply}
                />
              </View>
            ) : (
              <View className="gap-2.5">
                <TouchableOpacity
                  onPress={openExistingProductPicker}
                  activeOpacity={0.82}
                  className="bg-gray-900 rounded-xl py-3.5 px-4 flex-row items-center justify-center"
                >
                  <Squares2X2Icon size={17} color="#FFFFFF" />
                  <Text className="text-white text-xs font-NunitoExtraBold ml-2">
                    Attach Existing Product from My Store
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => {
                    const isCarCategory = (item.category?.name || '')
                      .toLowerCase()
                      .includes('car');
                    handleGuardedUpload(isCarCategory);
                  }}
                  activeOpacity={0.82}
                  className="bg-red-50 border border-red-200 rounded-xl py-3.5 px-4 flex-row items-center justify-center"
                >
                  <PlusCircleIcon size={17} color="#D30309" />
                  <Text className="text-[#D30309] text-xs font-NunitoExtraBold ml-2">
                    {(item.category?.name || '').toLowerCase().includes('car')
                      ? 'Upload New Vehicle for This Request'
                      : 'Upload New Spare Part for This Request'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}

        {/* This Seller's Own Submitted Replies (Private to This Seller) */}
        <Text className="text-xs font-NunitoExtraBold text-gray-400 uppercase tracking-wider mb-3 ml-1">
          Your Submitted Offers ({myReplies.length}/3)
        </Text>

        {myReplies.length === 0 ? (
          <View className="bg-white rounded-2xl p-5 border border-gray-200/80 items-center">
            <Text className="text-xs text-gray-500 font-NunitoMedium text-center">
              You haven&apos;t replied to this request yet. Other sellers&apos; offers are private.
            </Text>
          </View>
        ) : (
          myReplies.map((reply) => (
            <View
              key={reply.id}
              className="bg-white rounded-2xl p-4 mb-3 border border-emerald-200"
            >
              <View className="flex-row items-center mb-2.5">
                <CheckCircleIcon size={15} color="#059669" />
                <Text className="text-xs font-NunitoExtraBold text-emerald-700 ml-1.5">
                  Offer Sent to Buyer
                </Text>
              </View>
              <View className="flex-row items-center">
                <Image
                  source={{
                    uri:
                      reply.product?.images?.[0]?.image ||
                      'https://via.placeholder.com/150',
                  }}
                  className="w-16 h-16 rounded-xl bg-gray-100 mr-3"
                />
                <View className="flex-1">
                  <Text className="text-sm font-NunitoExtraBold text-gray-900" numberOfLines={2}>
                    {reply.product?.name}
                  </Text>
                  <Text className="text-sm font-NunitoExtraBold text-emerald-700 mt-0.5">
                    ₦{Number(reply.product?.price || 0).toLocaleString()}
                  </Text>
                </View>
              </View>
              {reply.note ? (
                <Text className="text-xs text-gray-600 font-NunitoMedium mt-2.5">
                  Note: &ldquo;{reply.note}&rdquo;
                </Text>
              ) : null}
            </View>
          ))
        )}
      </ScrollView>

      {/* Store Product Picker Modal */}
      <Modal
        visible={isPickerOpen}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setIsPickerOpen(false)}
      >
        <SafeAreaView className="flex-1 bg-[#F8F9FA]">
          <View className="flex-row items-center justify-between px-5 py-3.5 bg-white border-b border-gray-100">
            <Text className="text-base font-NunitoExtraBold text-gray-900">
              Select a Product from Your Store
            </Text>
            <TouchableOpacity
              onPress={() => setIsPickerOpen(false)}
              className="w-8 h-8 rounded-full bg-gray-100 items-center justify-center"
            >
              <XMarkIcon size={18} color="#374151" />
            </TouchableOpacity>
          </View>

          {isLoadingProducts ? (
            <View className="flex-1 items-center justify-center">
              <ActivityIndicator size="large" color="#D30309" />
            </View>
          ) : (
            <FlatList
              data={myProducts}
              keyExtractor={(p) => p.id}
              contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
              renderItem={({ item: prod }) => (
                <TouchableOpacity
                  onPress={() => {
                    setSelectedProduct(prod);
                    setIsPickerOpen(false);
                  }}
                  activeOpacity={0.8}
                  className="bg-white rounded-2xl p-3.5 mb-2.5 border border-gray-200/80 flex-row items-center"
                >
                  <Image
                    source={{
                      uri: prod.images?.[0]?.image || 'https://via.placeholder.com/150',
                    }}
                    className="w-16 h-16 rounded-xl bg-gray-100 mr-3"
                  />
                  <View className="flex-1">
                    <Text className="text-sm font-NunitoExtraBold text-gray-900" numberOfLines={2}>
                      {prod.name}
                    </Text>
                    <Text className="text-xs font-NunitoExtraBold text-emerald-700 mt-0.5">
                      ₦{Number(prod.price || 0).toLocaleString()}
                    </Text>
                  </View>
                </TouchableOpacity>
              )}
              ListEmptyComponent={
                <View className="items-center py-16 px-6">
                  <Text className="text-sm font-NunitoExtraBold text-gray-900 mb-1.5">
                    No products in your store yet
                  </Text>
                  <Text className="text-xs text-gray-500 font-NunitoMedium text-center leading-5 mb-5">
                    Upload a new product to publish it to the Marketplace and reply to this buyer.
                  </Text>
                  <TouchableOpacity
                    onPress={() => {
                      setIsPickerOpen(false);
                      const isCarCategory = (item.category?.name || '')
                        .toLowerCase()
                        .includes('car');
                      handleGuardedUpload(isCarCategory);
                    }}
                    activeOpacity={0.85}
                    className="bg-[#D30309] px-6 py-3.5 rounded-xl flex-row items-center"
                  >
                    <PlusCircleIcon size={17} color="#FFFFFF" />
                    <Text className="text-white text-xs font-NunitoExtraBold ml-2">
                      {(item.category?.name || '').toLowerCase().includes('car')
                        ? 'Upload New Vehicle'
                        : 'Upload New Spare Part'}
                    </Text>
                  </TouchableOpacity>
                </View>
              }
            />
          )}
        </SafeAreaView>
      </Modal>

      <ProfileCompletionModal
        isVisible={showProfileModal}
        roleName={isVehicleRental ? 'vehicle_rental' : 'merchant'}
        onComplete={() => setShowProfileModal(false)}
        onClose={() => setShowProfileModal(false)}
        isPending={isPendingApproval}
      />

      <SubscriptionGateModal
        isVisible={showSubscriptionModal}
        onClose={() => setShowSubscriptionModal(false)}
      />
      <ImageGalleryModal
        visible={galleryVisible}
        onClose={() => setGalleryVisible(false)}
        images={(item.images || []).map((uri, idx) => ({ id: idx, image: uri }))}
        selectedIndex={selectedImageIndex}
        onImageSelect={setSelectedImageIndex}
      />
    </SafeAreaView>
  );
};

export default SellerProductRequestDetail;
