import React, { useState, useCallback, useEffect } from 'react'
import { View, Text, TouchableOpacity, ScrollView, FlatList, RefreshControl, Dimensions, Image, Linking, Platform, ActivityIndicator } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { StatusBar } from 'expo-status-bar'
import { StarIcon, PhoneIcon, ChatBubbleLeftRightIcon, MapPinIcon, CalendarIcon, EnvelopeIcon, CheckIcon } from 'react-native-heroicons/outline'
import { StarIcon as StarIconSolid } from 'react-native-heroicons/solid'
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router'
import LoadingSpinner from '@/components/LoadingSpinner'
import { routes } from '@/constants/routes'
import { useQuery } from '@tanstack/react-query'
import { productsAPI } from '@/lib/api/products'
import { useMerchantProfileByUuid, useFollowMerchant, useUnfollowMerchant, useFollowedMerchants } from '@/hooks/useUserProfile'
import { showToast } from '@/utils/toastUtils'
import { getApiErrorMessage } from '@/utils/errorMessages'
import Card1 from '@/components/cards/Card1'
import BackArrowBtn from '@/components/BackArrowBtn'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { LinearGradient } from 'expo-linear-gradient'
import ContactSelectionModal from '@/components/modals/ContactSelectionModal'
import { formatWhatsAppNumber, resolvePhoneWithAdminFallback, formatDisplayPhoneNumber } from '@/utils/phoneUtils'

const { width: screenWidth } = Dimensions.get("window");

const MerchantProfile = () => {
  const [activeTab, setActiveTab] = useState<'products' | 'reviews'>('products')
  const [isContactModalVisible, setIsContactModalVisible] = useState(false)

  const { merchantId } = useLocalSearchParams<{ merchantId?: string }>()

  // Fetch merchant profile data
  const {
    data: merchantProfileData,
    isLoading: isProfileLoading,
    error: profileError,
    refetch: refetchProfile
  } = useMerchantProfileByUuid(merchantId || '', !!merchantId)

  const followMutation = useFollowMerchant();
  const unfollowMutation = useUnfollowMerchant();
  const { data: followedMerchantsData, refetch: refetchFollowed } = useFollowedMerchants();
  const [optimisticFollowing, setOptimisticFollowing] = useState<boolean | null>(null);

  // Fetch merchant products
  const {
    data: productsData,
    isLoading: isProductsLoading,
    error: productsError,
    refetch: refetchProducts
  } = useQuery({
    queryKey: ['merchant-products', merchantId],
    queryFn: async () => {
      const response = await productsAPI.getProducts(
        undefined, // categoryId
        undefined, // minPrice
        undefined, // maxPrice
        undefined, // offset
        undefined, // limit
        merchantId  // merchantId
      )
      return response.data
    },
    enabled: !!merchantId,
  })

  // Extract merchant data from profile API
  const merchantData = merchantProfileData?.data?.merchant_profile 
  const userData = merchantData?.user 
  const merchantProducts = productsData 
    ? (Array.isArray(productsData) ? productsData : (productsData as any).results || [])
    : []
  const profilePicture = merchantData?.profile_picture || merchantData?.selfie;

  // Combined loading and error states
  const isLoading = isProfileLoading || isProductsLoading
  const error = profileError || productsError

  const onRefresh = useCallback(async () => {
    try {
      await Promise.all([refetchProfile(), refetchProducts()])
    } catch (error) {
    }
  }, [refetchProfile, refetchProducts])

  const targetFollowId = userData?.id || merchantId || '';
  const followedList = Array.isArray(followedMerchantsData?.data)
    ? followedMerchantsData.data
    : Array.isArray(followedMerchantsData?.results)
    ? followedMerchantsData.results
    : [];
  const isInFollowedList = followedList.some((entry: any) => {
    const entryId = entry?.merchant?.id || entry?.merchant_profile?.user?.id || entry?.merchant_id;
    return (
      !!entryId &&
      (String(entryId) === String(targetFollowId) || String(entryId) === String(merchantId))
    );
  });
  const serverIsFollowing =
    typeof merchantData?.is_following === 'boolean'
      ? merchantData.is_following
      : typeof (merchantProfileData?.data as any)?.is_following === 'boolean'
      ? (merchantProfileData?.data as any).is_following
      : isInFollowedList;
  const isFollowing = optimisticFollowing !== null ? optimisticFollowing : serverIsFollowing;

  useEffect(() => {
    setOptimisticFollowing(null);
  }, [serverIsFollowing]);

  const handleFollowToggle = async () => {
    if (!targetFollowId) return;

    const nextFollowing = !isFollowing;
    setOptimisticFollowing(nextFollowing);

    try {
      if (isFollowing) {
        await unfollowMutation.mutateAsync(targetFollowId);
        showToast.success("Unfollowed seller");
      } else {
        await followMutation.mutateAsync(targetFollowId);
        showToast.success("Following seller");
      }
      await Promise.all([refetchProfile(), refetchFollowed()]);
    } catch (err: any) {
      setOptimisticFollowing(null);
      const apiMsg =
        err?.response?.data?.message ||
        err?.response?.data?.detail ||
        err?.response?.data?.error ||
        getApiErrorMessage(err, 'profile');
      showToast.error(apiMsg || "Failed to update follow status");
    }
  };

  const isPending = followMutation.isPending || unfollowMutation.isPending;
  
  const handleCall = useCallback(() => {
    setIsContactModalVisible(true);
    if (Platform.OS === 'ios') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
  }, []);

  const performVoiceCall = useCallback(() => {
    const dialNumber = resolvePhoneWithAdminFallback(userData?.phone_number);
    Linking.openURL(`tel:${dialNumber}`);
  }, [userData?.phone_number]);

  const performWhatsAppCall = useCallback(() => {
    const cleanedNumber = formatWhatsAppNumber(resolvePhoneWithAdminFallback(userData?.phone_number));
    const whatsappUrl = `https://wa.me/${cleanedNumber}`;
    
    Linking.canOpenURL(whatsappUrl).then(supported => {
      if (supported) {
        Linking.openURL(whatsappUrl);
      } else {
        showToast.error("WhatsApp is not installed");
      }
    });
  }, [userData?.phone_number]);

  const handleChat = useCallback(() => {
    if (!userData) return;
    
    router.push({
      pathname: routes.chatMechanic, // Reusing chat for now
      params: {
        mechanicId: userData.id,
        mechanicName: merchantData?.store_name || `${userData.first_name || ''} ${userData.last_name || ''}`.trim(),
        mechanicImage: profilePicture || "",
      }
    });

    if (Platform.OS === 'ios') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  }, [userData, merchantData]);

  // Show loading state
  if (isLoading) {
    return (
      <LoadingSpinner
        message="Loading Merchant Profile..."
        subMessage="Please wait while we fetch the information"
        size="medium"
      />
    )
  }

  // Show error state
  if (error || !merchantData) {
    return (
      <SafeAreaView className="flex-1 bg-gray-50" edges={["top"]}>
        <StatusBar style="dark" />
        <View className="flex-1 items-center justify-center px-6">
          <Text className="text-xl font-NunitoBold text-gray-900 mb-2">Merchant Not Found</Text>
          <Text className="text-gray-500 text-center mb-6">
            Unable to load merchant profile. Please try again.
          </Text>
          <TouchableOpacity
            onPress={() => router.back()}
            className="bg-primary-500 px-6 py-3 rounded-xl"
          >
            <Text className="text-white font-NunitoBold">Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    )
  }

  const renderStars = (rating: number) => {
    return Array.from({ length: 5 }, (_: any, i: number) => (
      <Text key={i} className={`${i < Math.floor(rating) ? 'text-yellow-400' : 'text-gray-300'}`}>★</Text>
    ))
  }

  const renderProductCard = ({ item }: { item: any }) => (
    <View className="w-1/2 px-2 mb-4">
      <Card1
        Images={item.images?.[0]?.image || item.image}
        rating={item?.rating || 0}
        name={item?.name}
        price={item?.price || '0'}
        reviewCount={item?.reviewCount || 0}
        isFavorite={item?.is_in_favorite_list}
        productId={item?.id}
        showLove={true}
        address={item?.address}
        onPress={() => {
          router.push({
            pathname: routes.ProductDetail,
            params: {
              productId: item.id,
              productName: item.name,
              productPrice: item.price,
            },
          });
        }}
      />
    </View>
  )

  return (
    <SafeAreaView className="flex-1 bg-[#F8F9FA]" edges={["top"]}>
      <StatusBar style="dark" />

      {/* Clean Sticky Top Navigation Bar with Follow Pill */}
      <View className="px-5 py-3 bg-white border-b border-gray-100 flex-row items-center justify-between">
        <View className="flex-row items-center">
          <BackArrowBtn />
          <Text className="ml-3 text-lg font-NunitoExtraBold text-gray-900">
            Seller Store
          </Text>
        </View>

        <TouchableOpacity
          onPress={handleFollowToggle}
          disabled={isPending}
          activeOpacity={0.85}
          className={`px-4 py-2 rounded-full flex-row items-center justify-center border ${
            isFollowing
              ? 'bg-emerald-50 border-emerald-200'
              : 'bg-[#0F172A] border-[#0F172A]'
          }`}
        >
          {isPending ? (
            <ActivityIndicator size="small" color={isFollowing ? '#059669' : '#FFFFFF'} />
          ) : (
            <Text
              className={`text-xs font-NunitoExtraBold ${
                isFollowing ? 'text-emerald-700' : 'text-white'
              }`}
            >
              {isFollowing ? '✓ Following' : '+ Follow'}
            </Text>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isLoading}
            onRefresh={onRefresh}
            tintColor="#D30309"
            colors={['#D30309']}
          />
        }
      >
        {/* Flagship Store Identity Card */}
        <View className="px-4 pt-4">
          <View className="bg-white rounded-3xl p-5 border border-gray-100">
            {/* Avatar + Store Name Row */}
            <View className="flex-row items-center">
              <View className="relative">
                <View
                  style={{ borderWidth: 2, borderColor: '#FCA5A5' }}
                  className="w-[70px] h-[70px] rounded-2xl justify-center items-center overflow-hidden bg-gray-100"
                >
                  {profilePicture ? (
                    <Image
                      source={{ uri: profilePicture }}
                      className="w-full h-full"
                      resizeMode="cover"
                    />
                  ) : (
                    <Text className="text-2xl font-NunitoExtraBold text-primary-600 uppercase">
                      {(merchantData?.store_name || userData?.first_name || 'M').charAt(0)}
                    </Text>
                  )}
                </View>
                <View className="absolute -bottom-1 -right-1 bg-emerald-500 w-6 h-6 rounded-full items-center justify-center border-2 border-white">
                  <CheckIcon size={12} color="white" strokeWidth={4} />
                </View>
              </View>

              <View className="flex-1 ml-4">
                <Text
                  className="text-xl font-NunitoExtraBold text-gray-900 leading-tight"
                  numberOfLines={1}
                >
                  {merchantData?.store_name || `${userData?.first_name || ''} ${userData?.last_name || ''}`.trim() || 'Merchant Store'}
                </Text>

                <View className="flex-row items-center flex-wrap gap-2 mt-1.5">
                  <View className="flex-row items-center bg-amber-50 border border-amber-100 px-2 py-0.5 rounded-full">
                    <StarIcon size={11} color="#D97706" fill="#D97706" />
                    <Text className="text-[11px] font-NunitoExtraBold text-amber-800 ml-1">
                      {merchantProducts[0]?.merchant_rating?.toFixed(1) || '0.0'}
                    </Text>
                  </View>
                  <View className="bg-blue-50 border border-blue-100 px-2 py-0.5 rounded-full">
                    <Text className="text-[10.5px] font-NunitoBold text-blue-700">
                      Verified Seller
                    </Text>
                  </View>
                  <Text className="text-gray-400 text-[11px] font-NunitoMedium">
                    Since {userData?.date_joined ? new Date(userData.date_joined).getFullYear() : '2024'}
                  </Text>
                </View>
              </View>
            </View>

            {/* Hairline 3-Column Metrics Strip */}
            <View className="flex-row items-center mt-5 pt-4 border-t border-gray-100">
              <View className="flex-1 items-center">
                <Text className="text-base font-NunitoExtraBold text-gray-900">
                  {merchantProducts.length}
                </Text>
                <Text className="text-[10.5px] text-gray-400 font-NunitoSemiBold uppercase tracking-wider mt-0.5">
                  Products
                </Text>
              </View>

              <View className="w-[1px] h-7 bg-gray-100" />

              <View className="flex-1 items-center">
                <Text className="text-base font-NunitoExtraBold text-gray-900">
                  {merchantProducts.reduce((sum: number, p: any) => sum + (p.purchased_count || 0), 0)}
                </Text>
                <Text className="text-[10.5px] text-gray-400 font-NunitoSemiBold uppercase tracking-wider mt-0.5">
                  Sales
                </Text>
              </View>

              <View className="w-[1px] h-7 bg-gray-100" />

              <View className="flex-1 items-center">
                <Text className="text-base font-NunitoExtraBold text-gray-900">
                  {merchantData?.followers_count ?? (isFollowing ? 1 : 0)}
                </Text>
                <Text className="text-[10.5px] text-gray-400 font-NunitoSemiBold uppercase tracking-wider mt-0.5">
                  Followers
                </Text>
              </View>
            </View>

            {/* Compact Contact & Location Rows */}
            {(userData?.phone_number || userData?.email || merchantData?.location) && (
              <View className="mt-4 pt-3.5 border-t border-gray-100 gap-2.5">
                {userData?.phone_number && (
                  <TouchableOpacity
                    onPress={handleCall}
                    activeOpacity={0.75}
                    className="flex-row items-center"
                  >
                    <View className="w-7 h-7 rounded-lg bg-red-50 items-center justify-center">
                      <PhoneIcon size={14} color="#D30309" />
                    </View>
                    <Text className="text-xs font-NunitoBold text-gray-800 ml-2.5">
                      {formatDisplayPhoneNumber(userData.phone_number)}
                    </Text>
                  </TouchableOpacity>
                )}

                {userData?.email && (
                  <View className="flex-row items-center">
                    <View className="w-7 h-7 rounded-lg bg-gray-100 items-center justify-center">
                      <EnvelopeIcon size={14} color="#4B5563" />
                    </View>
                    <Text className="text-xs font-NunitoMedium text-gray-600 ml-2.5 flex-1" numberOfLines={1}>
                      {userData.email}
                    </Text>
                  </View>
                )}

                {merchantData?.location && (
                  <View className="flex-row items-start">
                    <View className="w-7 h-7 rounded-lg bg-gray-100 items-center justify-center">
                      <MapPinIcon size={14} color="#4B5563" />
                    </View>
                    <Text className="flex-1 text-xs font-NunitoMedium text-gray-600 ml-2.5 leading-4 pt-1">
                      {merchantData.location}
                    </Text>
                  </View>
                )}
              </View>
            )}

            {/* Spacious 50/50 Primary Action Row */}
            <View className="flex-row items-center gap-3 mt-5">
              <TouchableOpacity
                onPress={handleChat}
                className="flex-1 bg-gray-100 h-11 rounded-xl flex-row items-center justify-center"
                activeOpacity={0.75}
              >
                <ChatBubbleLeftRightIcon size={17} color="#111827" />
                <Text className="ml-2 font-NunitoExtraBold text-gray-900 text-sm">Message</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleCall}
                className="flex-1 bg-[#D30309] h-11 rounded-xl flex-row items-center justify-center"
                activeOpacity={0.85}
              >
                <PhoneIcon size={17} color="white" />
                <Text className="ml-2 font-NunitoExtraBold text-white text-sm">Call Seller</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        <View className="px-4 mt-4">
          {/* Clean Segmented Tabs */}
          <View className="flex-row bg-gray-200/70 rounded-2xl p-1 mb-4">
            <TouchableOpacity
              onPress={() => setActiveTab('products')}
              activeOpacity={0.8}
              className={`flex-1 py-2.5 rounded-xl ${activeTab === 'products' ? 'bg-white' : 'bg-transparent'}`}
            >
              <Text className={`text-center text-xs font-NunitoExtraBold ${activeTab === 'products' ? 'text-gray-900' : 'text-gray-500'}`}>
                Products ({merchantProducts.length})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setActiveTab('reviews')}
              activeOpacity={0.8}
              className={`flex-1 py-2.5 rounded-xl ${activeTab === 'reviews' ? 'bg-white' : 'bg-transparent'}`}
            >
              <Text className={`text-center text-xs font-NunitoExtraBold ${activeTab === 'reviews' ? 'text-gray-900' : 'text-gray-500'}`}>
                Reviews
              </Text>
            </TouchableOpacity>
          </View>

          {/* Tab Content */}
          <View className="pb-10">
            {activeTab === 'products' ? (
              <View key="merchant-products-tab">
                <View className="flex-row items-center justify-between mb-3 px-1">
                  <Text className="text-base font-NunitoExtraBold text-gray-900">Store Inventory</Text>
                  <Text className="text-xs text-gray-500 font-NunitoBold">
                    {merchantProducts.length} {merchantProducts.length === 1 ? 'item' : 'items'}
                  </Text>
                </View>

                {merchantProducts.length > 0 ? (
                  <FlatList
                    data={merchantProducts}
                    renderItem={renderProductCard}
                    keyExtractor={(item) => item.id}
                    numColumns={2}
                    scrollEnabled={false}
                    columnWrapperStyle={{ justifyContent: 'space-between' }}
                  />
                ) : (
                  <View className="bg-white rounded-2xl p-10 items-center border border-gray-100 border-dashed">
                    <Text className="text-gray-400 font-NunitoMedium text-center">
                      No products available yet
                    </Text>
                  </View>
                )}
              </View>
            ) : (
              <View key="merchant-reviews-tab">
                {/* No reviews available yet */}
                <View className="bg-white rounded-2xl p-10 items-center border border-gray-100">
                  <StarIcon size={40} color="#E5E7EB" />
                  <Text className="text-gray-900 font-NunitoBold text-center mt-4 mb-1">
                    No reviews yet
                  </Text>
                  <Text className="text-gray-400 text-sm text-center">
                    This merchant hasn&apos;t received any reviews yet.
                  </Text>
                </View>
              </View>
            )}
          </View>
        </View>
      </ScrollView>

      <ContactSelectionModal
        visible={isContactModalVisible}
        onClose={() => setIsContactModalVisible(false)}
        onVoiceCall={performVoiceCall}
        onWhatsAppCall={performWhatsAppCall}
        phoneNumber={resolvePhoneWithAdminFallback(userData?.phone_number)}
        storeName={merchantData?.store_name ?? undefined}
      />
    </SafeAreaView>
  )
}

export default MerchantProfile