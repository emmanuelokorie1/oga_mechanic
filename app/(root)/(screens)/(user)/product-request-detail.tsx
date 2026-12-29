import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Image,
  RefreshControl,
  Modal,
  TouchableWithoutFeedback,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import {
  CheckCircleIcon,
  MapPinIcon,
  StarIcon,
  TagIcon,
  XCircleIcon,
} from 'react-native-heroicons/outline';
import BackArrowBtn from '@/components/BackArrowBtn';
import LoadingSpinner from '@/components/LoadingSpinner';
import ImageGalleryModal from '@/components/ImageGalleryModal';
import { routes } from '@/constants/routes';
import {
  ProductRequestItem,
  ProductRequestReply,
  productRequestsAPI,
} from '@/lib/api/productRequests';
import { showToast } from '@/utils/toastUtils';
import { getApiErrorMessage } from '@/utils/errorMessages';

const ProductRequestDetail = () => {
  const params = useLocalSearchParams<{ id?: string }>();
  const requestId = Array.isArray(params.id) ? params.id[0] : params.id;

  const queryClient = useQueryClient();
  const [item, setItem] = useState<ProductRequestItem | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [pendingStatus, setPendingStatus] = useState<'fulfilled' | 'closed' | null>(null);
  const [galleryVisible, setGalleryVisible] = useState(false);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const hasLoadedRef = React.useRef(false);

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

  const handleStatusChange = (nextStatus: 'fulfilled' | 'closed') => {
    if (!item) return;
    setPendingStatus(nextStatus);
  };

  const confirmStatusChange = async () => {
    if (!item || !pendingStatus) return;
    const targetStatus = pendingStatus;
    setIsUpdatingStatus(true);
    try {
      const updated = await productRequestsAPI.updateRequestStatus(
        item.id,
        targetStatus
      );
      setItem((prev) => (prev ? { ...prev, ...updated } : updated));
      queryClient.invalidateQueries({ queryKey: ['user', 'product-requests', 'carousel'] });
      setPendingStatus(null);
      showToast.success(
        targetStatus === 'fulfilled'
          ? 'Request marked as fulfilled!'
          : 'Request closed.'
      );
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'products'));
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  if (isLoading) {
    return (
      <SafeAreaView className="flex-1 bg-white items-center justify-center" edges={['top']}>
        <LoadingSpinner message="Loading request details..." />
      </SafeAreaView>
    );
  }

  if (!item) {
    return (
      <SafeAreaView className="flex-1 bg-white items-center justify-center px-6" edges={['top']}>
        <Text className="text-sm font-NunitoBold text-gray-800 mb-3">
          Product request not found.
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

  const replies: ProductRequestReply[] = item.replies || [];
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
              Request Details
            </Text>
            <Text className="text-[11px] text-gray-500 font-NunitoMedium">
              {replies.length} {replies.length === 1 ? 'Seller Offer' : 'Seller Offers'}
            </Text>
          </View>
        </View>
        <View
          className={`px-2.5 py-1 rounded-full border ${
            item.status === 'open'
              ? 'bg-emerald-50 border-emerald-200'
              : item.status === 'fulfilled'
              ? 'bg-blue-50 border-blue-200'
              : 'bg-gray-100 border-gray-200'
          }`}
        >
          <Text
            className={`text-[10px] font-NunitoExtraBold uppercase ${
              item.status === 'open'
                ? 'text-emerald-700'
                : item.status === 'fulfilled'
                ? 'text-blue-700'
                : 'text-gray-600'
            }`}
          >
            {item.status}
          </Text>
        </View>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 16, paddingBottom: 36 }}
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
        {/* Request Summary Card */}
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
              Target Budget: {budgetText}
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

          {/* Buyer Status Controls */}
          {item.is_owner !== false && item.status === 'open' && (
            <View className="flex-row gap-2.5 mt-4 pt-3.5 border-t border-gray-100">
              <TouchableOpacity
                onPress={() => handleStatusChange('fulfilled')}
                disabled={isUpdatingStatus}
                className="flex-1 bg-emerald-50 border border-emerald-200 py-2.5 rounded-xl flex-row items-center justify-center"
              >
                <CheckCircleIcon size={15} color="#059669" />
                <Text className="text-xs font-NunitoExtraBold text-emerald-700 ml-1.5">
                  Mark Fulfilled
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => handleStatusChange('closed')}
                disabled={isUpdatingStatus}
                className="flex-1 bg-gray-100 border border-gray-200 py-2.5 rounded-xl flex-row items-center justify-center"
              >
                <XCircleIcon size={15} color="#4B5563" />
                <Text className="text-xs font-NunitoExtraBold text-gray-700 ml-1.5">
                  Close Request
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Seller Replies Section */}
        <Text className="text-xs font-NunitoExtraBold text-gray-400 uppercase tracking-wider mb-3 ml-1">
          Seller Product Offers ({replies.length})
        </Text>

        {replies.length === 0 ? (
          <View className="bg-white rounded-2xl p-6 border border-gray-200/80 items-center">
            <Text className="text-sm font-NunitoExtraBold text-gray-900 mb-1">
              Waiting for sellers to respond
            </Text>
            <Text className="text-xs text-gray-500 font-NunitoMedium text-center leading-5">
              Verified sellers have been notified about your request. You&apos;ll get a notification as soon as a seller replies with a matching product.
            </Text>
          </View>
        ) : (
          replies.map((reply) => {
            const productImg = reply.product?.images?.[0]?.image;
            const priceNum = Number(reply.product?.price || 0);

            return (
              <TouchableOpacity
                key={reply.id}
                onPress={() => {
                  if (!reply.product?.id) {
                    showToast.error('This product is no longer available.');
                    return;
                  }
                  router.push({
                    pathname: routes.ProductDetail as any,
                    params: { id: reply.product.id },
                  });
                }}
                activeOpacity={0.82}
                className="bg-white rounded-2xl p-4 mb-3 border border-gray-200/80"
              >
                {/* Seller Row */}
                <View className="flex-row items-center justify-between mb-3 pb-2.5 border-b border-gray-100">
                  <View className="flex-row items-center flex-1 pr-2">
                    <Text className="text-xs font-NunitoExtraBold text-gray-900" numberOfLines={1}>
                      {reply.seller?.store_name || 'Verified Seller'}
                    </Text>
                    {reply.seller?.rating ? (
                      <View className="flex-row items-center ml-2 bg-amber-50 px-1.5 py-0.5 rounded-md">
                        <StarIcon size={11} color="#D97706" />
                        <Text className="text-[10px] font-NunitoBold text-amber-800 ml-0.5">
                          {Number(reply.seller.rating).toFixed(1)}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  <Text className="text-[10px] text-gray-400 font-NunitoMedium">
                    {new Date(reply.created_at).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                    })}
                  </Text>
                </View>

                {/* Product Card */}
                <View className="flex-row items-center">
                  <Image
                    source={{
                      uri: productImg || 'https://via.placeholder.com/150',
                    }}
                    className="w-20 h-20 rounded-xl bg-gray-100 mr-3.5"
                    resizeMode="cover"
                  />
                  <View className="flex-1">
                    <Text
                      className="text-sm font-NunitoExtraBold text-gray-900"
                      numberOfLines={2}
                    >
                      {reply.product?.name}
                    </Text>
                    <Text className="text-base font-NunitoExtraBold text-emerald-700 mt-1">
                      ₦{priceNum.toLocaleString()}
                    </Text>
                    {reply.product?.stock !== undefined && (
                      <Text className="text-[11px] text-gray-500 font-NunitoMedium mt-0.5">
                        {reply.product.stock} in stock
                      </Text>
                    )}
                  </View>
                </View>

                {reply.note ? (
                  <View className="mt-3 bg-[#F8F9FA] rounded-xl p-2.5 border border-gray-100">
                    <Text className="text-xs text-gray-700 font-NunitoMedium leading-4">
                      &ldquo;{reply.note}&rdquo;
                    </Text>
                  </View>
                ) : null}

                <View className="mt-3 bg-[#D30309] rounded-xl py-2.5 items-center">
                  <Text className="text-white text-xs font-NunitoExtraBold">
                    View Product & Buy
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>

      {/* Custom Status Confirmation Modal */}
      <Modal
        visible={!!pendingStatus}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => !isUpdatingStatus && setPendingStatus(null)}
      >
        <TouchableWithoutFeedback onPress={() => !isUpdatingStatus && setPendingStatus(null)}>
          <View className="flex-1 bg-black/50 items-center justify-center px-6">
            <TouchableWithoutFeedback>
              <View className="w-full max-w-[340px] bg-white rounded-3xl p-6 items-center shadow-lg">
                <View
                  className={`w-14 h-14 rounded-2xl items-center justify-center mb-4 ${
                    pendingStatus === 'fulfilled' ? 'bg-emerald-50' : 'bg-red-50'
                  }`}
                >
                  {pendingStatus === 'fulfilled' ? (
                    <CheckCircleIcon size={30} color="#059669" />
                  ) : (
                    <XCircleIcon size={30} color="#D30309" />
                  )}
                </View>

                <Text className="text-lg font-NunitoExtraBold text-gray-900 text-center">
                  {pendingStatus === 'fulfilled'
                    ? 'Mark Request as Fulfilled?'
                    : 'Close Request?'}
                </Text>

                <Text className="text-sm font-NunitoMedium text-gray-500 text-center mt-2 leading-5">
                  {pendingStatus === 'fulfilled'
                    ? 'Sellers will no longer be able to send new offers for this request.'
                    : 'Close this request so sellers stop replying to it.'}
                </Text>

                <View className="flex-row gap-3 w-full mt-6">
                  <TouchableOpacity
                    disabled={isUpdatingStatus}
                    onPress={() => setPendingStatus(null)}
                    activeOpacity={0.8}
                    className="flex-1 py-3 rounded-xl bg-gray-100 items-center justify-center"
                  >
                    <Text className="text-sm font-NunitoBold text-gray-700">Cancel</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    disabled={isUpdatingStatus}
                    onPress={confirmStatusChange}
                    activeOpacity={0.85}
                    className={`flex-1 py-3 rounded-xl items-center justify-center ${
                      pendingStatus === 'fulfilled' ? 'bg-emerald-600' : 'bg-[#D30309]'
                    }`}
                  >
                    {isUpdatingStatus ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text className="text-sm font-NunitoExtraBold text-white">
                        {pendingStatus === 'fulfilled' ? 'Mark Fulfilled' : 'Close Request'}
                      </Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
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

export default ProductRequestDetail;
