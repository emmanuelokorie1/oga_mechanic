
import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Image,
  Platform,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import {
  PlusIcon,
  ChevronRightIcon,
  QueueListIcon,
  MegaphoneIcon,
} from "react-native-heroicons/outline";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import Navbar from "@/components/Navbar";
import AndroidNavBarSpacer from "@/components/AndroidNavBarSpacer";
import { useMerchantAnalytics } from "@/hooks/useMerchantAnalytics";
import { productsAPI } from "@/lib/api/products";
import { productRequestsAPI } from "@/lib/api/productRequests";
import {
  usePrimaryUserProfile,
  useMerchantProfile,
  useVehicleRentalProfile,
} from "@/hooks/useUserProfile";
import { useProfileStore } from "@/hooks/useProfileStore";
import ProfileCompletionModal from "@/components/modals/ProfileCompletionModal";
import SubscriptionGateModal from "@/components/modals/SubscriptionGateModal";
import { useSellerUploadGate } from "@/hooks/useSellerUploadGate";
import KYCBanner from "@/components/KYCBanner";
import BiddingCarousel from "@/components/bidding/BiddingCarousel";
import ProductRequestCarouselCard from "@/components/cards/ProductRequestCarouselCard";
import SpecialistIconBtn from "@/components/SpecialistIconBtn";
import { sellerRoutes } from "@/constants/routes";
import { useDoubleBackToExit } from "@/hooks/useDoubleBackToExit";

const CAR_CATEGORY_ID = 23;

// ─────────────────────────────────────────────────────────────────────────────
// HERO CARD  — primary/10 tint background
// ─────────────────────────────────────────────────────────────────────────────
const HeroCard = ({
  isVehicleRental,
  onCta,
}: {
  isVehicleRental: boolean;
  onCta: () => void;
}) => (
  <View
    style={{
      marginHorizontal: 20,
      marginTop: 8,
      marginBottom: 24,
      borderRadius: 22,
      backgroundColor: "rgba(211, 3, 9, 0.10)",
      borderWidth: 1,
      borderColor: "rgba(211, 3, 9, 0.15)",
      overflow: "hidden",
      minHeight: 158,
    }}
  >
    {/* subtle circle accents */}
    <View
      style={{
        position: "absolute",
        right: -24,
        top: -24,
        width: 160,
        height: 160,
        borderRadius: 80,
        backgroundColor: "rgba(211, 3, 9, 0.05)",
      }}
    />
    <View
      style={{
        position: "absolute",
        left: -40,
        bottom: -40,
        width: 120,
        height: 120,
        borderRadius: 60,
        backgroundColor: "rgba(211, 3, 9, 0.04)",
      }}
    />
    <View style={{ flexDirection: "row", alignItems: "flex-end", padding: 22 }}>
      {/* text + CTA */}
      <View style={{ flex: 1, paddingRight: 10 }}>
        <Text
          style={{
            fontSize: 20,
            fontFamily: "NunitoExtraBold",
            color: "#111827",
            lineHeight: 26,
            marginBottom: 16,
          }}
        >
          {isVehicleRental
            ? "List your car.\nEarn on your schedule."
            : "Manage your store.\nGrow your sales."}
        </Text>

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={onCta}
          style={{
            flexDirection: "row",
            alignItems: "center",
            alignSelf: "flex-start",
            backgroundColor: "#D30309",
            borderRadius: 50,
            paddingHorizontal: 14,
            paddingVertical: 8,
            gap: 6,
          }}
        >
          <PlusIcon size={13} color="white" strokeWidth={2.5} />
          <Text style={{ fontSize: 12, fontFamily: "NunitoBold", color: "white" }}>
            {isVehicleRental ? "Add Vehicle" : "Add Product"}
          </Text>
        </TouchableOpacity>
      </View>

      {/* illustration */}
      <Image
        source={
          isVehicleRental
            ? require("@/assets/icons/car_rent.png")
            : require("@/assets/icons/sparePart.png")
        }
        style={{ width: 120, height: 100, resizeMode: "contain" }}
      />
    </View>
  </View>
);

// ─────────────────────────────────────────────────────────────────────────────
// METRIC CARD (Aesthetic matches mechanic home)
// ─────────────────────────────────────────────────────────────────────────────
interface MetricCardProps {
  label: string;
  value: number | string;
  sublabel: string;
  accentColor?: string;
}

const MetricCard = ({ label, value, sublabel, accentColor = '#D30309' }: MetricCardProps) => (
  <View
    className="flex-1 bg-white rounded-xl border border-gray-200 items-center justify-between py-2.5 px-2 "
    style={{ minHeight: 110 }}
  >
    <View style={{ minHeight: 26, justifyContent: 'center', alignItems: 'center' }}>
      <Text
        numberOfLines={2}
        className="text-[10px] font-NunitoBold text-slate-500 uppercase tracking-wide text-center"
      >
        {label}
      </Text>
    </View>
    <Text
      style={{
        fontSize: 22,
        fontFamily: 'NunitoExtraBold',
        color: accentColor,
        lineHeight: 26,
        marginVertical: 2,
      }}
    >
      {value}
    </Text>
    <View style={{ minHeight: 26, justifyContent: 'center', alignItems: 'center' }}>
      <Text
        numberOfLines={2}
        className="text-[11px] font-NunitoMedium text-slate-500 text-center leading-tight"
      >
        {sublabel}
      </Text>
    </View>
  </View>
);

// ─────────────────────────────────────────────────────────────────────────────
// PRODUCT LISTING CARD (Aesthetic from user reference, clean)
// ─────────────────────────────────────────────────────────────────────────────
const ProductListingCard = ({
  item,
  isVehicleRental,
  onPress,
}: {
  item: any;
  isVehicleRental: boolean;
  onPress: () => void;
}) => {
  const productImage = item.images && item.images.length > 0 ? item.images[0].image : null;

  return (
    <TouchableOpacity
      activeOpacity={0.75}
      onPress={onPress}
      style={{
        backgroundColor: "#FFFFFF",
        borderRadius: 18,
        padding: 16,
        flexDirection: "row",
        alignItems: "center",
        marginBottom: 10,
        borderWidth: 1,
        borderColor: "#E2E8F0",
      }}
    >
      {/* Left content */}
      <View style={{ flex: 1, paddingRight: 12 }}>
        <Text
          style={{
            fontSize: 15,
            fontFamily: "NunitoExtraBold",
            color: "#0F172A",
            marginBottom: 4,
          }}
          numberOfLines={1}
        >
          {item.name}
        </Text>

        <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 8 }}>
          <Text style={{ fontSize: 11, fontFamily: "NunitoMedium", color: "#64748B" }}>
            {isVehicleRental
              ? (item.body_type?.replace("_", " ") || "Vehicle")
              : (item.category_name || "Product")}
          </Text>
          {item.rating && (
            <>
              <Text style={{ fontSize: 11, color: "#CBD5E1", marginHorizontal: 6 }}>•</Text>
              <Text style={{ fontSize: 11, fontFamily: "NunitoBold", color: "#EAB308" }}>
                ★ {parseFloat(item.rating).toFixed(1)}
              </Text>
            </>
          )}
        </View>

        <Text style={{ fontSize: 14, fontFamily: "NunitoExtraBold", color: "#D30309" }}>
          ₦{parseFloat(item.price).toLocaleString()}
          {isVehicleRental && (
            <Text style={{ fontSize: 10, fontFamily: "NunitoBold", color: "#94A3B8" }}>/day</Text>
          )}
        </Text>
      </View>

      {/* Right thumbnail */}
      <View
        style={{
          width: 72,
          height: 72,
          borderRadius: 14,
          backgroundColor: "#F1F5F9",
          overflow: "hidden",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        {productImage ? (
          <Image
            source={{ uri: productImage }}
            style={{ width: "100%", height: "100%", resizeMode: "cover" }}
          />
        ) : (
          <Image
            source={
              isVehicleRental
                ? require("@/assets/icons/car_rent.png")
                : require("@/assets/icons/sparePart.png")
            }
            style={{ width: 48, height: 48, resizeMode: "contain", opacity: 0.5 }}
          />
        )}
      </View>
    </TouchableOpacity>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// MAIN SCREEN
// ─────────────────────────────────────────────────────────────────────────────
const SellerHome = () => {
  useDoubleBackToExit();
  const [refreshing, setRefreshing] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);

  const {
    checkUploadPermission,
    showSubscriptionModal,
    setShowSubscriptionModal,
    totalProductsCount,
  } = useSellerUploadGate();

  const setIsProfileComplete = useProfileStore((s) => s.setIsProfileComplete);
  const isNewSwitch = useProfileStore((s) => s.isNewSwitch);
  const setIsNewSwitch = useProfileStore((s) => s.setIsNewSwitch);
  const isProfileComplete = useProfileStore((s) => s.isProfileComplete);

  const {
    data: primaryProfileData,
    isLoading: isProfileLoading,
    refetch: refetchProfile,
  } = usePrimaryUserProfile();

  const activeRoleRaw =
    primaryProfileData?.active_role ||
    primaryProfileData?.data?.active_role ||
    (primaryProfileData?.data as any)?.current_role;

  const activeRole = typeof activeRoleRaw === "object" ? activeRoleRaw?.name : activeRoleRaw;
  const isVehicleRental = activeRole === "vehicle_rental";
  const isSeller = activeRole === "merchant" || activeRole === "seller";

  const merchantProfileQuery = useMerchantProfile(isSeller);
  const vehicleRentalProfileQuery = useVehicleRentalProfile(isVehicleRental);
  const activeProfileQuery = isVehicleRental
    ? vehicleRentalProfileQuery
    : merchantProfileQuery;

  const profileData = primaryProfileData;
  const merchantId =
    activeRole === "merchant" || activeRole === "vehicle_rental"
      ? (profileData?.data as any)?.user?.id || (profileData?.data as any)?.user_id
      : (profileData?.data as any)?.user_id;

  // Analytics query (only for merchants, never for vehicle rental)
  const { data: analyticsData, isLoading: isLoadingAnalytics, refetch: refetchAnalytics } =
    useMerchantAnalytics(isSeller && !isVehicleRental);

  // Live open buyer product requests for Seller Home hero banner
  const { data: openProductRequestsData, refetch: refetchProductRequests } = useQuery({
    queryKey: ["seller-open-product-requests-count"],
    queryFn: () => productRequestsAPI.getRequests({ scope: "marketplace", page_size: 5 }),
    staleTime: 20000,
  });
  const openRequestsList = openProductRequestsData?.results ?? [];
  const openRequestsCount = openProductRequestsData?.count ?? openRequestsList.length;

  // Latest 3 listed items query
  const { data: latestItems = [], isLoading: isLoadingItems, refetch: refetchItems } = useQuery({
    queryKey: ["merchant-latest-listed-items", merchantId, isVehicleRental],
    queryFn: async () => {
      if (!merchantId) return [];
      const response = await productsAPI.getProducts(
        isVehicleRental ? CAR_CATEGORY_ID : undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        merchantId,
        isVehicleRental ? true : false
      );
      const data = response.data;
      const list = Array.isArray(data) ? data : (data?.results || []);
      return list.slice(0, 3);
    },
    enabled: !!merchantId,
  });

  const hasShownModalRef = React.useRef(false);
  const timerIdRef = React.useRef<NodeJS.Timeout | null>(null);

  React.useEffect(() => {
    if (activeProfileQuery.data && !activeProfileQuery.isLoading) {
      const isComplete = activeProfileQuery.data?.data?.kyc?.is_complete ?? false;
      setIsProfileComplete(isComplete);
      if (isNewSwitch && !isComplete && !hasShownModalRef.current) {
        if (!timerIdRef.current) {
          timerIdRef.current = setTimeout(() => {
            setShowProfileModal(true);
            hasShownModalRef.current = true;
            setIsNewSwitch(false);
            timerIdRef.current = null;
          }, 3000);
        }
      } else if (!isNewSwitch && timerIdRef.current) {
        clearTimeout(timerIdRef.current);
        timerIdRef.current = null;
      }
    }
    return () => {
      if (timerIdRef.current) {
        clearTimeout(timerIdRef.current);
        timerIdRef.current = null;
      }
    };
  }, [activeProfileQuery.data, activeProfileQuery.isLoading, setIsProfileComplete, isNewSwitch]);

  const isRejected = Boolean(
    (activeProfileQuery.data?.data as any)?.merchant_profile?.disapproved ||
    (activeProfileQuery.data?.data as any)?.vehicle_rental_profile?.disapproved
  );

  const isPendingApproval = Boolean(
    !isRejected &&
    (activeProfileQuery.data?.data?.kyc?.is_complete || isProfileComplete) &&
    !(
      isVehicleRental
        ? (activeProfileQuery.data?.data as any)?.vehicle_rental_profile?.is_approved
        : (activeProfileQuery.data?.data as any)?.merchant_profile?.is_approved
    )
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const promises: Promise<any>[] = [
        refetchProfile(),
        refetchItems(),
        activeProfileQuery.refetch(),
      ];
      if (isSeller && !isVehicleRental) {
        promises.push(refetchAnalytics());
      }
      await Promise.all(promises);
    } finally {
      setRefreshing(false);
    }
  }, [refetchAnalytics, refetchProfile, refetchItems, activeProfileQuery, isSeller, isVehicleRental]);

  const handleCta = (action?: 'uploadSpareParts' | 'uploadCars' | 'kyc') => {
    if (action === 'kyc' && isPendingApproval) {
      Alert.alert(
        "Verification Pending",
        "Your profile has been submitted and is currently being reviewed by our team. Approval usually takes less than 24 hours."
      );
      return;
    }

    if (isPendingApproval) {
      Alert.alert(
        "Verification Under Review",
        "Your KYC verification is currently under review. You'll be able to upload listings once approved."
      );
      return;
    }

    if (!isProfileComplete || action === 'kyc') {
      setShowProfileModal(true);
      return;
    }

    if (!checkUploadPermission()) {
      return;
    }

    if (action === 'uploadSpareParts') {
      if (isVehicleRental) {
        router.push(sellerRoutes.uploadCarToRent as any);
        return;
      }
      router.push(sellerRoutes.uploadSpareParts as any);
      return;
    }

    if (action === 'uploadCars') {
      router.push(isVehicleRental ? sellerRoutes.uploadCarToRent as any : sellerRoutes.uploadProducts as any);
      return;
    }

    // Default fallback (used by HeroCard if uncommented)
    router.push(
      isVehicleRental
        ? (sellerRoutes.uploadCarToRent as any)
        : (sellerRoutes.uploadProducts as any)
    );
  };

  // derived metrics from analytics or rental profile
  const totalListings = isVehicleRental
    ? ((activeProfileQuery.data?.data as any)?.total_cars_for_rent ?? (Array.isArray(latestItems) ? latestItems.length : 0))
    : (analyticsData?.product_count ?? 0);
  const avgRating = isVehicleRental ? 0 : (analyticsData?.product_performance?.avg_rating ?? 0.0);
  const reviewedCount = isVehicleRental ? 0 : (analyticsData?.product_performance?.products_with_reviews ?? 0);

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: "#F8F9FB" }}
      edges={["top"]}
    >
      <StatusBar style="dark" />

      {/* floating chat */}
      <View
        style={{
          position: "absolute",
          bottom: Platform.OS === "ios" ? 105 : 100,
          right: 20,
          zIndex: 1000,
        }}
      >
        <SpecialistIconBtn isFloating />
      </View>

      {/* Sticky Navbar */}
      <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 4 }}>
        <Navbar />
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingBottom: Platform.OS === "ios" ? 100 : 100,
          flexGrow: 1,
        }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#D30309"
            colors={["#D30309"]}
            title="Pull to refresh"
            titleColor="#94A3B8"
          />
        }
      >

        {/* Active Buyer Product Request Hero Banner + Compact Upload Pills (when open requests exist) */}
        {openRequestsList.length > 0 && isProfileComplete && !isPendingApproval ? (
          <View style={{ paddingHorizontal: 14, paddingTop: 10, paddingBottom: 4 }}>
            <ProductRequestCarouselCard
              requests={openRequestsList}
              totalCount={openRequestsCount}
            />
            {isVehicleRental ? (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => handleCta('uploadCars')}
                style={{
                  marginTop: 10,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  backgroundColor: '#FFFFFF',
                  borderWidth: 1,
                  borderColor: '#E5E7EB',
                  borderRadius: 14,
                  paddingHorizontal: 14,
                  paddingVertical: 10,
                }}
              >
                <Text style={{ fontSize: 13, fontFamily: 'NunitoBold', color: '#1F2937' }}>
                  Upload Cars for Rent
                </Text>
                <View
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 10,
                    backgroundColor: '#FEF2F2',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <MaterialCommunityIcons name="cloud-upload" size={16} color="#D30309" />
                </View>
              </TouchableOpacity>
            ) : (
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => handleCta('uploadSpareParts')}
                  style={{
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    backgroundColor: '#FFFFFF',
                    borderWidth: 1,
                    borderColor: '#E5E7EB',
                    borderRadius: 14,
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                  }}
                >
                  <Text
                    numberOfLines={1}
                    style={{ flex: 1, fontSize: 12, fontFamily: 'NunitoBold', color: '#1F2937', marginRight: 6 }}
                  >
                    Upload Spare Parts
                  </Text>
                  <View
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: 9,
                      backgroundColor: '#1E293B',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <MaterialCommunityIcons name="car-cog" size={15} color="#FFFFFF" />
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => handleCta('uploadCars')}
                  style={{
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    backgroundColor: '#FFFFFF',
                    borderWidth: 1,
                    borderColor: '#E5E7EB',
                    borderRadius: 14,
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                  }}
                >
                  <Text
                    numberOfLines={1}
                    style={{ flex: 1, fontSize: 12, fontFamily: 'NunitoBold', color: '#1F2937', marginRight: 6 }}
                  >
                    Upload Cars
                  </Text>
                  <View
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: 9,
                      backgroundColor: '#FEF2F2',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <MaterialCommunityIcons name="car" size={15} color="#D30309" />
                  </View>
                </TouchableOpacity>
              </View>
            )}
          </View>
        ) : (
          /* KYC + bidding (default when no open buyer requests) */
          <View style={{ paddingHorizontal: 14, marginBottom: 4 }}>
            <BiddingCarousel
              containerPadding={14}
              fallbackVariant={
                activeProfileQuery.isLoading
                  ? undefined
                  : isPendingApproval
                    ? (isVehicleRental ? 'rental_kyc_pending' : 'kyc_pending')
                    : !isProfileComplete
                      ? (isVehicleRental ? 'rental_kyc_incomplete' : 'kyc_incomplete')
                      : isVehicleRental
                        ? 'vehicle_rental'
                        : 'seller'
              }
              onSellerAction={handleCta}
            />
          </View>
        )}

        {/* ── HERO ─────────────────────────────────────────────────── */}
        {/* <HeroCard isVehicleRental={isVehicleRental} onCta={handleCta} /> */}

        {/* ── METRICS ────────────────────────────────────── */}
        <View style={{ flexDirection: "row", gap: 8, paddingHorizontal: 14, marginBottom: 12 }} className="pt-3">
          <MetricCard
            label={isVehicleRental ? "Total Rentals" : "Total Products"}
            value={totalListings}
            sublabel={isVehicleRental ? "vehicles" : "listed items"}
            accentColor="#0F172A"
          />
          {/* Using a placeholder for sales/orders to balance the UI, since we only had rating stats before */}
          <MetricCard
            label={isVehicleRental ? "Active Bookings" : "Total Views"}
            value={isVehicleRental ? ((activeProfileQuery.data?.data as any)?.active_bookings_count ?? 0) : "-"}
            sublabel={isVehicleRental ? "bookings" : "store views"}
            accentColor="#16A34A"
          />
        </View>

        {/* ── COMPACT RATING STRIP (only for merchants) ───────────────────────── */}
        {!isVehicleRental && !isLoadingAnalytics && (
          <View style={{ paddingHorizontal: 14, marginBottom: 28 }}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => router.push(sellerRoutes.profile as any)}
              className="flex-row items-center justify-between bg-white border border-gray-200 rounded-2xl px-4 py-3"
            >
              <View className="flex-row items-center gap-2">
                <Text style={{ fontSize: 28, fontFamily: 'NunitoExtraBold', color: '#0F172A' }}>
                  {avgRating > 0 ? avgRating.toFixed(1) : '0'}
                </Text>
                <View>
                  <View className="flex-row gap-0.5 mb-0.5">
                    {[1, 2, 3, 4, 5].map(s => (
                      <MaterialCommunityIcons
                        key={s}
                        name={s <= Math.round(avgRating) ? 'star' : 'star-outline'}
                        size={14}
                        color="#F59E0B"
                      />
                    ))}
                  </View>
                  <Text className="text-[11px] font-NunitoMedium text-slate-400">
                    {reviewedCount} review{Number(reviewedCount) !== 1 ? 's' : ''}
                  </Text>
                </View>
              </View>
              <View className="flex-row items-center gap-1">
                <Text className="text-[12px] font-NunitoBold text-primary-500">See all</Text>
                <ChevronRightIcon size={14} color="#D30309" />
              </View>
            </TouchableOpacity>
          </View>
        )}

        {/* ── BUYER PRODUCT REQUESTS BANNER (only when hero banner isn't already showing) ── */}
        {openRequestsList.length === 0 && (
          <View style={{ paddingHorizontal: 14, marginBottom: 20 }}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => router.push(sellerRoutes.productRequests as any)}
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              backgroundColor: "#FFFFFF",
              borderWidth: 1,
              borderColor: openRequestsCount > 0 ? "#FECACA" : "#E5E7EB",
              borderRadius: 16,
              paddingHorizontal: 16,
              paddingVertical: 14,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", flex: 1, paddingRight: 10 }}>
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 12,
                  backgroundColor: "#FEF2F2",
                  borderWidth: 1,
                  borderColor: "#FEE2E2",
                  alignItems: "center",
                  justifyContent: "center",
                  marginRight: 12,
                }}
              >
                <MegaphoneIcon size={20} color="#D30309" />
              </View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Text style={{ fontSize: 14, fontFamily: "NunitoExtraBold", color: "#111827" }}>
                    Buyer Product Requests
                  </Text>
                  {openRequestsCount > 0 && (
                    <View
                      style={{
                        backgroundColor: "#D30309",
                        paddingHorizontal: 7,
                        paddingVertical: 2,
                        borderRadius: 999,
                      }}
                    >
                      <Text style={{ fontSize: 10, fontFamily: "NunitoExtraBold", color: "#FFFFFF" }}>
                        {openRequestsCount} New
                      </Text>
                    </View>
                  )}
                </View>
                <Text style={{ fontSize: 11, fontFamily: "NunitoMedium", color: "#6B7280", marginTop: 2 }}>
                  Browse items buyers need & reply with your listings
                </Text>
              </View>
            </View>
            <ChevronRightIcon size={16} color="#D30309" />
          </TouchableOpacity>
          </View>
        )}

        {/* ── LISTINGS FEED ────────────────────────────────────────── */}
        <View style={{ paddingHorizontal: 14 }}>
            <View className="flex-row items-center justify-between mb-4">
              <Text className="text-lg font-NunitoBold text-gray-900">
                {isVehicleRental ? "Latest Rentals" : "Latest Products"}
              </Text>
              <TouchableOpacity onPress={() => router?.push(sellerRoutes.products as any)}>
                <Text className="text-red-600 font-NunitoBold">Manage all</Text>
              </TouchableOpacity>
            </View>

          {latestItems.length > 0 ? (
            latestItems.map((item: any, index: number) => {
              return (
                <ProductListingCard
                  key={item.id || index}
                  item={item}
                  isVehicleRental={isVehicleRental}
                  onPress={() =>
                    router.push({
                      pathname: sellerRoutes.productDetails as any,
                      params: {
                        productType: isVehicleRental
                          ? "rentedCar"
                          : item.category === CAR_CATEGORY_ID
                            ? "car"
                            : "sparePart",
                        productId: item.id,
                      },
                    })
                  }
                />
              );
            })
          ) : (
            // empty state
            <View
              style={{
                backgroundColor: "#FFFFFF",
                borderRadius: 18,
                padding: 36,
                alignItems: "center",
                borderWidth: 1,
                borderColor: "#E2E8F0",
              }}
            >
              <Image
                source={
                  isVehicleRental
                    ? require("@/assets/icons/car_rent.png")
                    : require("@/assets/icons/sparePart.png")
                }
                style={{
                  width: 80,
                  height: 64,
                  resizeMode: "contain",
                  opacity: 0.25,
                }}
              />
              <Text
                style={{
                  marginTop: 16,
                  fontSize: 13,
                  fontFamily: "NunitoBold",
                  color: "#94A3B8",
                }}
              >
                No {isVehicleRental ? "rentals" : "products"} listed yet
              </Text>
              <Text
                style={{
                  marginTop: 4,
                  fontSize: 11,
                  fontFamily: "NunitoMedium",
                  color: "#CBD5E1",
                  textAlign: "center",
                }}
              >
                {isVehicleRental
                  ? "Your vehicle listings will appear here"
                  : "Your product listings will appear here"}
              </Text>
            </View>
          )}
        </View>

        {/* Bottom spacer for clean clearance above floating tab bar */}
        <View style={{ height: 24 }} />
      </ScrollView>

      <ProfileCompletionModal
        isVisible={showProfileModal}
        roleName={isVehicleRental ? "vehicle_rental" : "seller"}
        onComplete={() => setShowProfileModal(false)}
        onClose={() => setShowProfileModal(false)}
        isPending={isPendingApproval}
      />

      <SubscriptionGateModal
        isVisible={showSubscriptionModal}
        onClose={() => setShowSubscriptionModal(false)}
        usedUploads={totalProductsCount}
        roleName={isVehicleRental ? "vehicle_rental" : "seller"}
      />
    </SafeAreaView>
  );
};

export default SellerHome;