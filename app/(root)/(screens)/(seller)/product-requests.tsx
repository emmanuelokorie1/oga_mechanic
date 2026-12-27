import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Image,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import {
  MagnifyingGlassIcon,
  MapPinIcon,
  ChevronRightIcon,
  CheckBadgeIcon,
  MegaphoneIcon,
} from 'react-native-heroicons/outline';
import BackArrowBtn from '@/components/BackArrowBtn';
import LoadingSpinner from '@/components/LoadingSpinner';
import { sellerRoutes } from '@/constants/routes';
import {
  ProductRequestItem,
  productRequestsAPI,
} from '@/lib/api/productRequests';
import { getApiErrorMessage } from '@/utils/errorMessages';

const formatDate = (iso?: string) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

const SellerProductRequests = () => {
  const [requests, setRequests] = useState<ProductRequestItem[]>([]);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hasLoadedRef = React.useRef(false);
  const searchRef = React.useRef('');
  searchRef.current = search;

  const loadRequests = useCallback(
    async (queryText?: string, showSpinner = false) => {
      const effectiveQuery = queryText !== undefined ? queryText : searchRef.current;
      if (showSpinner) setIsLoading(true);
      setError(null);
      try {
        const res = await productRequestsAPI.getRequests({
          scope: 'marketplace',
          search: effectiveQuery.trim() || undefined,
          page_size: 30,
        });
        setRequests(res.results || []);
        hasLoadedRef.current = true;
      } catch (err) {
        setError(getApiErrorMessage(err, 'products'));
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    []
  );

  useFocusEffect(
    useCallback(() => {
      loadRequests(searchRef.current, !hasLoadedRef.current);
    }, [loadRequests])
  );

  // Debounce search typing instead of firing on every keystroke
  React.useEffect(() => {
    if (!hasLoadedRef.current) return;
    const timer = setTimeout(() => {
      loadRequests(search, false);
    }, 350);
    return () => clearTimeout(timer);
  }, [search, loadRequests]);

  const renderItem = ({ item }: { item: ProductRequestItem }) => {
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
            pathname: sellerRoutes.productRequestDetail as any,
            params: { id: item.id },
          })
        }
        activeOpacity={0.8}
        className="bg-white rounded-2xl p-4 mb-3 border border-gray-200/80"
      >
        <View className="flex-row items-center justify-between mb-2">
          <View className="flex-row items-center gap-1.5 flex-wrap flex-1 pr-2">
            {item.category?.name ? (
              <View className="bg-gray-100 px-2.5 py-0.5 rounded-full">
                <Text className="text-[10px] font-NunitoBold text-gray-700">
                  {item.category.name}
                </Text>
              </View>
            ) : null}
            {item.has_my_reply && (
              <View className="bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full flex-row items-center">
                <CheckBadgeIcon size={11} color="#059669" />
                <Text className="text-[10px] font-NunitoExtraBold text-emerald-700 ml-1">
                  You Replied
                </Text>
              </View>
            )}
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
            {item.requester_name ? (
              <Text className="text-[11px] text-gray-500 font-NunitoSemiBold">
                By {item.requester_name}
              </Text>
            ) : null}
            {item.location_state ? (
              <View className="flex-row items-center">
                <MapPinIcon size={13} color="#9CA3AF" />
                <Text className="text-[11px] text-gray-500 font-NunitoMedium ml-0.5">
                  {item.location_state}
                </Text>
              </View>
            ) : null}
          </View>
          <View className="flex-row items-center">
            <Text className="text-xs font-NunitoExtraBold text-[#D30309] mr-1">
              {item.has_my_reply ? 'View Offer' : 'Reply'}
            </Text>
            <ChevronRightIcon size={14} color="#D30309" />
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F8F9FA]" edges={['top']}>
      {/* Header */}
      <View className="px-5 py-3.5 bg-white border-b border-gray-100">
        <View className="flex-row items-center mb-3">
          <BackArrowBtn />
          <View className="ml-3">
            <Text className="text-base font-NunitoExtraBold text-gray-900">
              Buyer Product Requests
            </Text>
            <Text className="text-[11px] text-gray-500 font-NunitoMedium">
              Reply with a product from your store or upload a new one
            </Text>
          </View>
        </View>

        {/* Search bar */}
        <View className="flex-row items-center bg-[#F8F9FA] border border-gray-200 rounded-xl px-3">
          <MagnifyingGlassIcon size={16} color="#9CA3AF" />
          <TextInput
            value={search}
            onChangeText={setSearch}
            onSubmitEditing={() => loadRequests(search, true)}
            returnKeyType="search"
            placeholder="Search by part, car make, model, or VIN..."
            placeholderTextColor="#9CA3AF"
            className="flex-1 py-2.5 px-2 text-xs font-NunitoSemiBold text-gray-900"
          />
          {search.length > 0 && (
            <TouchableOpacity
              onPress={() => {
                setSearch('');
                loadRequests('', true);
              }}
            >
              <Text className="text-xs font-NunitoBold text-gray-400">Clear</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {isLoading ? (
        <View className="flex-1 items-center justify-center">
          <LoadingSpinner message="Loading buyer requests..." />
        </View>
      ) : error ? (
        <View className="flex-1 items-center justify-center px-8">
          <Text className="text-sm font-NunitoBold text-gray-800 text-center mb-2">
            Could not load buyer requests
          </Text>
          <Text className="text-xs text-gray-500 text-center mb-4">{error}</Text>
          <TouchableOpacity
            onPress={() => loadRequests(search, true)}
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
              onRefresh={() => {
                setIsRefreshing(true);
                loadRequests(search, false);
              }}
              tintColor="#D30309"
              colors={['#D30309']}
            />
          }
          ListEmptyComponent={
            <View className="flex-1 items-center justify-center px-6 py-16">
              <View className="w-16 h-16 rounded-2xl bg-gray-100 items-center justify-center mb-4">
                <MegaphoneIcon size={28} color="#9CA3AF" />
              </View>
              <Text className="text-base font-NunitoExtraBold text-gray-900 text-center mb-1">
                No open requests right now
              </Text>
              <Text className="text-xs text-gray-500 font-NunitoMedium text-center leading-5">
                When buyers request spare parts or vehicles not yet in the store, they will appear here.
              </Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
};

export default SellerProductRequests;
