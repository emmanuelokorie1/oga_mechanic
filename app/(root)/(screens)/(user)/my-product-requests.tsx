import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import {
  PlusIcon,
  ChatBubbleBottomCenterTextIcon,
  ClockIcon,
  MapPinIcon,
  ChevronRightIcon,
  MagnifyingGlassPlusIcon,
} from 'react-native-heroicons/outline';
import BackArrowBtn from '@/components/BackArrowBtn';
import LoadingSpinner from '@/components/LoadingSpinner';
import { routes } from '@/constants/routes';
import {
  ProductRequestItem,
  productRequestsAPI,
  ProductRequestStatus,
} from '@/lib/api/productRequests';
import { getApiErrorMessage } from '@/utils/errorMessages';

const statusStyles: Record<
  ProductRequestStatus,
  { label: string; bg: string; text: string }
> = {
  open: { label: 'Open', bg: 'bg-emerald-50 border-emerald-200', text: 'text-emerald-700' },
  fulfilled: { label: 'Fulfilled', bg: 'bg-blue-50 border-blue-200', text: 'text-blue-700' },
  closed: { label: 'Closed', bg: 'bg-gray-100 border-gray-200', text: 'text-gray-600' },
  expired: { label: 'Expired', bg: 'bg-amber-50 border-amber-200', text: 'text-amber-700' },
};

const formatDate = (iso?: string) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

const MyProductRequests = () => {
  const [requests, setRequests] = useState<ProductRequestItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadRequests = useCallback(async (showSpinner = false) => {
    if (showSpinner) setIsLoading(true);
    setError(null);
    try {
      const res = await productRequestsAPI.getRequests({ scope: 'mine', page_size: 30 });
      setRequests(res.results || []);
      hasLoadedRef.current = true;
    } catch (err) {
      setError(getApiErrorMessage(err, 'products'));
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  const hasLoadedRef = React.useRef(false);

  useFocusEffect(
    useCallback(() => {
      loadRequests(!hasLoadedRef.current);
    }, [loadRequests])
  );

  const handleRefresh = () => {
    setIsRefreshing(true);
    loadRequests(false);
  };

  const renderItem = ({ item }: { item: ProductRequestItem }) => {
    const st = statusStyles[item.status] || statusStyles.open;
    const thumb = item.images?.[0];
    const vehicleLine = [item.vehicle_year, item.vehicle_make, item.vehicle_model]
      .filter(Boolean)
      .join(' ');
    const budgetLine =
      item.budget_min || item.budget_max
        ? `₦${Number(item.budget_min || 0).toLocaleString()}${
            item.budget_max ? ` – ₦${Number(item.budget_max).toLocaleString()}` : '+'
          }`
        : null;

    return (
      <TouchableOpacity
        onPress={() =>
          router.push({
            pathname: routes.productRequestDetail as any,
            params: { id: item.id },
          })
        }
        activeOpacity={0.8}
        className="bg-white rounded-2xl p-4 mb-3 border border-gray-200/80"
      >
        <View className="flex-row items-start justify-between mb-2">
          <View className="flex-row items-center flex-wrap gap-1.5 flex-1 pr-2">
            <View className={`px-2.5 py-0.5 rounded-full border ${st.bg}`}>
              <Text className={`text-[10px] font-NunitoExtraBold ${st.text}`}>
                {st.label}
              </Text>
            </View>
            {item.category?.name ? (
              <View className="bg-gray-100 px-2 py-0.5 rounded-full">
                <Text className="text-[10px] font-NunitoBold text-gray-600">
                  {item.category.name}
                </Text>
              </View>
            ) : null}
          </View>
          <Text className="text-[11px] text-gray-400 font-NunitoMedium">
            {formatDate(item.created_at)}
          </Text>
        </View>

        <View className="flex-row items-center">
          {thumb ? (
            <Image
              source={{ uri: thumb }}
              className="w-16 h-16 rounded-xl bg-gray-100 mr-3"
              resizeMode="cover"
            />
          ) : null}
          <View className="flex-1">
            <Text className="text-[15px] font-NunitoExtraBold text-gray-900" numberOfLines={2}>
              {item.title}
            </Text>
            {vehicleLine ? (
              <Text className="text-xs text-gray-500 font-NunitoSemiBold mt-0.5">
                {vehicleLine}
              </Text>
            ) : null}
            {budgetLine ? (
              <Text className="text-xs text-emerald-700 font-NunitoExtraBold mt-1">
                Budget: {budgetLine}
              </Text>
            ) : null}
          </View>
        </View>

        <View className="flex-row items-center justify-between mt-3 pt-3 border-t border-gray-100">
          <View className="flex-row items-center gap-3">
            <View className="flex-row items-center">
              <ChatBubbleBottomCenterTextIcon size={14} color="#D30309" />
              <Text className="text-xs font-NunitoExtraBold text-gray-800 ml-1">
                {item.replies_count} {item.replies_count === 1 ? 'Seller Reply' : 'Seller Replies'}
              </Text>
            </View>
            {item.location_state ? (
              <View className="flex-row items-center">
                <MapPinIcon size={13} color="#9CA3AF" />
                <Text className="text-[11px] text-gray-500 font-NunitoMedium ml-0.5">
                  {item.location_state}
                </Text>
              </View>
            ) : null}
          </View>
          <ChevronRightIcon size={16} color="#9CA3AF" />
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F8F9FA]" edges={['top']}>
      {/* Header */}
      <View className="flex-row items-center justify-between px-5 py-3.5 bg-white border-b border-gray-100">
        <View className="flex-row items-center">
          <BackArrowBtn />
          <View className="ml-3">
            <Text className="text-base font-NunitoExtraBold text-gray-900">
              My Product Requests
            </Text>
            <Text className="text-[11px] text-gray-500 font-NunitoMedium">
              Track seller offers for items you need
            </Text>
          </View>
        </View>
        <TouchableOpacity
          onPress={() => router.push(routes.createProductRequest as any)}
          activeOpacity={0.8}
          className="bg-[#D30309] px-3 py-2 rounded-xl flex-row items-center"
        >
          <PlusIcon size={15} color="#FFFFFF" />
          <Text className="text-white text-xs font-NunitoExtraBold ml-1">New</Text>
        </TouchableOpacity>
      </View>

      {isLoading ? (
        <View className="flex-1 items-center justify-center">
          <LoadingSpinner message="Loading your requests..." />
        </View>
      ) : error ? (
        <View className="flex-1 items-center justify-center px-8">
          <Text className="text-sm font-NunitoBold text-gray-800 text-center mb-2">
            Could not load requests
          </Text>
          <Text className="text-xs text-gray-500 text-center mb-4">{error}</Text>
          <TouchableOpacity
            onPress={() => loadRequests(true)}
            className="bg-gray-900 px-5 py-2.5 rounded-xl"
          >
            <Text className="text-white text-xs font-NunitoBold">Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={requests}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={{ padding: 16, paddingBottom: 40, flexGrow: 1 }}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={handleRefresh}
              tintColor="#D30309"
              colors={['#D30309']}
            />
          }
          ListEmptyComponent={
            <View className="flex-1 items-center justify-center px-6 py-16">
              <View className="w-16 h-16 rounded-2xl bg-red-50 items-center justify-center mb-4">
                <MagnifyingGlassPlusIcon size={30} color="#D30309" />
              </View>
              <Text className="text-base font-NunitoExtraBold text-gray-900 text-center mb-1.5">
                No product requests yet
              </Text>
              <Text className="text-xs text-gray-500 font-NunitoMedium text-center leading-5 mb-6">
                Looking for a spare part or car not in the store? Post a request and verified sellers will reply with matching products.
              </Text>
              <TouchableOpacity
                onPress={() => router.push(routes.createProductRequest as any)}
                activeOpacity={0.85}
                className="bg-[#D30309] px-6 py-3.5 rounded-xl flex-row items-center"
              >
                <PlusIcon size={16} color="#FFFFFF" />
                <Text className="text-white text-xs font-NunitoExtraBold ml-1.5">
                  Request a Product
                </Text>
              </TouchableOpacity>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
};

export default MyProductRequests;
