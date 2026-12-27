import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  ActivityIndicator,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Animated,
  Dimensions,
  Easing,
  BackHandler,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import * as Clipboard from "expo-clipboard";
import BackArrowBtn from "@/components/BackArrowBtn";
import { routes } from "@/constants/routes";
import { useVerifyPayment } from "@/hooks/usePayment";
import { useNotificationStore } from "@/stores/notificationStore";
import Toast from "react-native-toast-message";
import MechanicReviewModal from "@/components/modals/MechanicReviewModal";
import { useRepairRequestDetail, useRateRepairRequest } from "@/hooks/useRepairRequests";
import { useCreateMechanicReview } from "@/hooks/useMechanics";
import { SparklesIcon } from "react-native-heroicons/outline";
import {
  CheckCircleIcon,
  XCircleIcon,
  ClockIcon,
  ShieldCheckIcon,
  DocumentDuplicateIcon,
  CheckIcon,
  LockClosedIcon,
  EnvelopeIcon,
  ArrowRightIcon,
  StarIcon,
} from "react-native-heroicons/solid";

const { width } = Dimensions.get("window");

// ─── Status Config ────────────────────────────────────────────────────────────

type StatusKey = "success" | "failed" | "pending" | "verifying";

interface StatusConfig {
  gradientColors: readonly [string, string, string];
  sealColors: readonly [string, string, string];
  accentColor: string;
  badgeBg: string;
  badgeText: string;
  badgeLabel: string;
  title: string;
  ctaPrimaryBg: readonly [string, string];
  ctaText: string;
  footerText: string;
}

const STATUS_MAP: Record<StatusKey, StatusConfig> = {
  success: {
    gradientColors: ["#F0FDF4", "#F8FAFC", "#FFFFFF"],
    sealColors: ["#10B981", "#059669", "#047857"],
    accentColor: "#059669",
    badgeBg: "#DCFCE7",
    badgeText: "#15803D",
    badgeLabel: "Settled",
    title: "Payment Successful",
    ctaPrimaryBg: ["#D30309", "#A80207"],
    ctaText: "Return to Order & Review",
    footerText: "256-bit encrypted • Official receipt sent to your email",
  },
  failed: {
    gradientColors: ["#FFF1F2", "#F8FAFC", "#FFFFFF"],
    sealColors: ["#F87171", "#DC2626", "#B91C1C"],
    accentColor: "#DC2626",
    badgeBg: "#FEE2E2",
    badgeText: "#B91C1C",
    badgeLabel: "Failed",
    title: "Payment Failed",
    ctaPrimaryBg: ["#DC2626", "#B91C1C"],
    ctaText: "Try Again",
    footerText: "Please check your network or try a different card",
  },
  pending: {
    gradientColors: ["#FFFBEB", "#F8FAFC", "#FFFFFF"],
    sealColors: ["#FBBF24", "#D97706", "#B45309"],
    accentColor: "#D97706",
    badgeBg: "#FEF3C7",
    badgeText: "#92400E",
    badgeLabel: "Pending",
    title: "Awaiting Confirmation",
    ctaPrimaryBg: ["#D97706", "#B45309"],
    ctaText: "Return to Order",
    footerText: "We are confirming payment with your bank",
  },
  verifying: {
    gradientColors: ["#EFF6FF", "#F8FAFC", "#FFFFFF"],
    sealColors: ["#60A5FA", "#2563EB", "#1D4ED8"],
    accentColor: "#2563EB",
    badgeBg: "#DBEAFE",
    badgeText: "#1D4ED8",
    badgeLabel: "Verifying",
    title: "Verifying Settlement",
    ctaPrimaryBg: ["#2563EB", "#1D4ED8"],
    ctaText: "Please wait...",
    footerText: "Securely verifying transaction with Paystack",
  },
};

// ─── Main Component ───────────────────────────────────────────────────────────

const PaymentResult = () => {
  const params = useLocalSearchParams();

  const initialStatus = params.status as string;
  const orderId = params.orderId as string;
  const totalAmount = params.totalAmount as string;
  const paymentReference = params.paymentReference as string;
  const initialMessage = params.message as string;
  const orderType = params.orderType as string | undefined;

  const [status, setStatus] = useState(initialStatus);
  const [message, setMessage] = useState(initialMessage);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [isVerifying, setIsVerifying] = useState(
    initialStatus === "pending" && !!paymentReference
  );

  // Hide any pending notification toasts on payment result mount
  useEffect(() => {
    useNotificationStore.getState().hideNotification();
  }, []);

  const { data: verificationData, isLoading, error } = useVerifyPayment(
    paymentReference,
    {
      enabled: initialStatus === "pending" && !!paymentReference,
      orderId,
      orderType,
    }
  );

  // Animations
  const scaleAnim = useRef(new Animated.Value(0.7)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    try {
      if (status === "success") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } else if (status === "failed") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
    } catch {}

    Animated.parallel([
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 65,
        friction: 8,
        useNativeDriver: true,
      }),
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 450,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 450,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [status]);

  useEffect(() => {
    if (isVerifying || isLoading) {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.08,
            duration: 800,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 800,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ])
      );
      loop.start();
      return () => loop.stop();
    } else {
      pulseAnim.stopAnimation();
      pulseAnim.setValue(1);
    }
  }, [isVerifying, isLoading, pulseAnim]);

  useEffect(() => {
    if (verificationData) {
      const ps = (
        verificationData.data?.payment_status ||
        verificationData.payment_status ||
        (verificationData.status === true ? "success" : "") ||
        ""
      ).toString().toLowerCase();

      if (["success", "paid", "successful"].includes(ps) || verificationData.status === true) {
        setStatus("success");
        setMessage("Payment verified successfully. Net earnings credited to mechanic wallet. Repair order completed.");
      } else if (["failed", "cancelled"].includes(ps) || verificationData.status === false) {
        setStatus("failed");
        setMessage(
          verificationData.data?.gateway_response ||
          verificationData.message ||
          "Payment was not completed."
        );
      }
      setIsVerifying(false);
    } else if (error) {
      setIsVerifying(false);
    }
  }, [verificationData, error]);

  const resolvedKey: StatusKey =
    isVerifying || isLoading
      ? "verifying"
      : status === "success"
      ? "success"
      : status === "pending"
      ? "pending"
      : "failed";

  const cfg = STATUS_MAP[resolvedKey];
  const isSuccess = resolvedKey === "success";
  const isFailed = resolvedKey === "failed";
  const isPending = resolvedKey === "pending";
  const isVerifyingState = resolvedKey === "verifying";

  const isMechanicOrder =
    orderType === "mechanic" ||
    orderType === "repair_request" ||
    params?.orderType === "mechanic";

  // Query order detail to populate mechanic info for review
  const { data: repairDetailRes } = useRepairRequestDetail(
    isMechanicOrder && orderId ? orderId : undefined
  );
  const repairDetail = repairDetailRes?.data;
  const mechObj = repairDetail?.mechanic;
  const targetMechanicId =
    mechObj?.user?.id?.toString() ||
    mechObj?.user_id?.toString() ||
    mechObj?.id?.toString() ||
    repairDetail?.mechanic_id?.toString() ||
    "";
  const targetMechanicName = mechObj
    ? `${mechObj.first_name || ""} ${mechObj.last_name || ""}`.trim() || "Specialist Mechanic"
    : "Specialist Mechanic";
  const targetMechanicImage =
    mechObj?.selfie || mechObj?.avatar || mechObj?.profile_picture;

  const [showReviewModal, setShowReviewModal] = useState(false);
  const [selectedRating, setSelectedRating] = useState<number>(5);
  const [hasReviewed, setHasReviewed] = useState(false);

  const rateRepairMutation = useRateRepairRequest();
  const createReviewMutation = useCreateMechanicReview();

  const handleReviewSubmit = async (rating: number, comment: string) => {
    try {
      if (orderId) {
        try {
          await rateRepairMutation.mutateAsync({
            repairId: orderId,
            rating,
            comment,
          });
        } catch (rateErr) {
          if (targetMechanicId) {
            await createReviewMutation.mutateAsync({
              mechanicId: targetMechanicId,
              payload: {
                data: {
                  mechanic_id: targetMechanicId,
                  rating,
                  comment,
                },
                requestType: "inbound",
              },
            });
          } else {
            throw rateErr;
          }
        }
      } else if (targetMechanicId) {
        await createReviewMutation.mutateAsync({
          mechanicId: targetMechanicId,
          payload: {
            data: {
              mechanic_id: targetMechanicId,
              rating,
              comment,
            },
            requestType: "inbound",
          },
        });
      }
      setHasReviewed(true);
      setShowReviewModal(false);
      Toast.show({
        type: "success",
        text1: "Review Submitted ⭐",
        text2: "Thank you for rating your specialist!",
      });
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Review Failed",
        text2: err?.message || "Could not submit review. Please try again.",
      });
      throw err;
    }
  };

  const handleContinue = React.useCallback(() => {
    if (isMechanicOrder) {
      router.replace({
        pathname: routes.trackMechanicOrder,
        params: {
          orderId: orderId || (params?.orderId as string),
          openReview: isSuccess && !hasReviewed ? "true" : undefined,
        },
      });
      return;
    }
    if (isSuccess) router.replace(routes?.home);
    else router.replace(routes?.cart);
  }, [isMechanicOrder, orderId, params?.orderId, isSuccess, hasReviewed]);

  const handleCopy = async (key: string, text: string) => {
    try {
      await Clipboard.setStringAsync(text);
      setCopiedKey(key);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setTimeout(() => {
        setCopiedKey(null);
      }, 2000);
    } catch {}
  };

  // Intercept Android hardware back press
  useEffect(() => {
    const onBackPress = () => {
      handleContinue();
      return true;
    };
    const sub = BackHandler.addEventListener("hardwareBackPress", onBackPress);
    return () => sub.remove();
  }, [handleContinue]);

  // Formatted date string
  const formattedDate = new Date().toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });

  const parsedAmount = totalAmount ? parseFloat(totalAmount) : 0;
  const formattedAmount = isNaN(parsedAmount)
    ? totalAmount || "0.00"
    : parsedAmount.toLocaleString("en-NG", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });

  return (
    <LinearGradient
      colors={cfg.gradientColors}
      style={styles.root}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
    >
      <SafeAreaView style={styles.safe} edges={["top"]}>
        {/* Top Header */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={handleContinue}
            activeOpacity={0.7}
            style={styles.backButton}
          >
            <BackArrowBtn onPress={handleContinue} />
          </TouchableOpacity>

          <View style={styles.securityBadge}>
            <LockClosedIcon size={12} color="#059669" />
            <Text style={styles.securityBadgeText}>256-BIT ENCRYPTED</Text>
          </View>

          <View style={{ width: 40 }} />
        </View>

        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
          {/* Hero Seal */}
          <Animated.View
            style={[
              styles.heroWrap,
              {
                opacity: fadeAnim,
                transform: [{ scale: Animated.multiply(scaleAnim, pulseAnim) }],
              },
            ]}
          >
            {/* Ambient Aura Ring */}
            <View style={[styles.haloRing, { backgroundColor: cfg.accentColor + "14" }]}>
              {/* Inner Circle Glow */}
              <View style={[styles.haloRingInner, { backgroundColor: cfg.accentColor + "22" }]}>
                {/* Premium Seal */}
                <LinearGradient
                  colors={cfg.sealColors}
                  style={styles.sealCircle}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                >
                  {isVerifyingState ? (
                    <ActivityIndicator size={36} color="#FFFFFF" />
                  ) : isSuccess ? (
                    <CheckCircleIcon size={56} color="#FFFFFF" />
                  ) : isPending ? (
                    <ClockIcon size={56} color="#FFFFFF" />
                  ) : (
                    <XCircleIcon size={56} color="#FFFFFF" />
                  )}
                </LinearGradient>
              </View>
            </View>
          </Animated.View>

          {/* Title & Description */}
          <Animated.View
            style={[
              styles.textWrap,
              {
                opacity: fadeAnim,
                transform: [{ translateY: slideAnim }],
              },
            ]}
          >
            <Text style={styles.heroTitle}>{cfg.title}</Text>
            <Text style={styles.heroMessage}>
              {isVerifyingState
                ? "Connecting with the payment gateway to finalize your receipt."
                : message ||
                  (isSuccess
                    ? isMechanicOrder
                      ? "Payment verified successfully. Net earnings credited to mechanic wallet. Repair order completed."
                      : "Payment verified successfully. Your order has been confirmed."
                    : isFailed
                    ? "Your transaction could not be processed. Please try again."
                    : "Your transaction is awaiting confirmation from your bank.")}
            </Text>
          </Animated.View>

          {/* Classic Digital Receipt Card */}
          {orderId && (
            <Animated.View
              style={[
                styles.receiptCard,
                {
                  opacity: fadeAnim,
                  transform: [{ translateY: slideAnim }],
                },
              ]}
            >
              {/* Brand Accent Top Stripe */}
              <View
                style={[
                  styles.cardBrandAccent,
                  { backgroundColor: isSuccess ? "#D30309" : cfg.accentColor },
                ]}
              />

              {/* Card Top Label */}
              <View style={styles.cardHeader}>
                <View style={styles.cardHeaderLeft}>
                  <ShieldCheckIcon size={18} color="#059669" />
                  <Text style={styles.cardHeaderTitle}>TRANSACTION RECEIPT</Text>
                </View>

                <View style={[styles.badgePill, { backgroundColor: cfg.badgeBg }]}>
                  <View style={[styles.badgeDot, { backgroundColor: cfg.accentColor }]} />
                  <Text style={[styles.badgePillText, { color: cfg.badgeText }]}>
                    {cfg.badgeLabel.toUpperCase()}
                  </Text>
                </View>
              </View>

              {/* Amount Highlight */}
              <View style={styles.amountContainer}>
                <Text style={styles.amountSubtext}>AMOUNT SETTLED</Text>
                <View style={styles.amountRow}>
                  <Text style={styles.currencySymbol}>₦</Text>
                  <Text style={styles.amountValue}>{formattedAmount}</Text>
                </View>
                <Text style={styles.amountStatusHint}>
                  {isSuccess
                    ? "Settled securely • Net earnings credited to specialist"
                    : isPending
                    ? "Awaiting final settlement confirmation"
                    : "Transaction unsuccessful"}
                </Text>
              </View>

              {/* Perforated Divider with Cutout Notches */}
              <View style={styles.perforationWrapper}>
                <View style={styles.notchLeft} />
                <View style={styles.dashedLineContainer}>
                  {Array.from({ length: 24 }).map((_, i) => (
                    <View key={i} style={styles.dashSegment} />
                  ))}
                </View>
                <View style={styles.notchRight} />
              </View>

              {/* Receipt Key-Value Rows */}
              <View style={styles.detailsContainer}>
                {/* Date Row */}
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>DATE & TIME</Text>
                  <Text style={styles.detailValue}>{formattedDate}</Text>
                </View>

                {/* Gateway Row */}
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>PAYMENT METHOD</Text>
                  <View style={styles.gatewayPill}>
                    <LockClosedIcon size={11} color="#059669" />
                    <Text style={styles.gatewayPillText}>Paystack Online</Text>
                  </View>
                </View>

                {/* Order ID */}
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>ORDER ID</Text>
                  <TouchableOpacity
                    onPress={() => handleCopy("orderId", orderId)}
                    activeOpacity={0.7}
                    style={styles.copyableValueRow}
                  >
                    <Text style={styles.detailValueMono} numberOfLines={1}>
                      {orderId.length > 20
                        ? `${orderId.substring(0, 10)}...${orderId.substring(orderId.length - 8)}`
                        : orderId}
                    </Text>
                    {copiedKey === "orderId" ? (
                      <CheckIcon size={14} color="#059669" />
                    ) : (
                      <DocumentDuplicateIcon size={14} color="#94A3B8" />
                    )}
                  </TouchableOpacity>
                </View>

                {/* Reference */}
                {paymentReference ? (
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>REFERENCE</Text>
                    <TouchableOpacity
                      onPress={() => handleCopy("reference", paymentReference)}
                      activeOpacity={0.7}
                      style={styles.copyableValueRow}
                    >
                      <Text style={styles.detailValueMono} numberOfLines={1}>
                        {paymentReference.length > 20
                          ? `${paymentReference.substring(0, 10)}...${paymentReference.substring(
                              paymentReference.length - 8
                            )}`
                          : paymentReference}
                      </Text>
                      {copiedKey === "reference" ? (
                        <CheckIcon size={14} color="#059669" />
                      ) : (
                        <DocumentDuplicateIcon size={14} color="#94A3B8" />
                      )}
                    </TouchableOpacity>
                  </View>
                ) : null}
              </View>
            </Animated.View>
          )}

          {/* Rate Specialist Section for completed mechanic repairs */}
          {!isVerifyingState && isSuccess && isMechanicOrder && (
            <Animated.View
              style={[
                styles.reviewCardContainer,
                {
                  opacity: fadeAnim,
                  transform: [{ translateY: slideAnim }],
                },
              ]}
            >
              {hasReviewed ? (
                <View className="bg-emerald-50 border border-emerald-200 rounded-3xl p-4 flex-row items-center mb-4">
                  <View className="w-10 h-10 rounded-2xl bg-emerald-100 items-center justify-center mr-3">
                    <CheckCircleIcon size={22} color="#059669" />
                  </View>
                  <View className="flex-1">
                    <Text className="text-sm font-NunitoExtraBold text-emerald-900">
                      Review Submitted!
                    </Text>
                    <Text className="text-xs font-NunitoMedium text-emerald-700 mt-0.5">
                      Thank you for sharing your feedback on {targetMechanicName}.
                    </Text>
                  </View>
                </View>
              ) : (
                <View className="bg-white rounded-3xl p-5 border border-amber-200 shadow-xs mb-4">
                  <View className="flex-row items-center mb-3">
                    <View className="w-10 h-10 rounded-2xl bg-amber-50 items-center justify-center mr-3 border border-amber-200">
                      <SparklesIcon size={20} color="#D97706" />
                    </View>
                    <View className="flex-1">
                      <Text className="text-sm font-NunitoExtraBold text-slate-900">
                        Rate Your Specialist
                      </Text>
                      <Text className="text-xs font-NunitoMedium text-slate-500 mt-0.5">
                        How was your experience with {targetMechanicName}?
                      </Text>
                    </View>
                  </View>

                  {/* 5-Star Row */}
                  <View className="flex-row items-center justify-around py-2.5 px-2 bg-amber-50/50 rounded-2xl mb-3.5 border border-amber-100">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <TouchableOpacity
                        key={star}
                        onPress={() => {
                          setSelectedRating(star);
                          setShowReviewModal(true);
                        }}
                        activeOpacity={0.7}
                        className="p-1 items-center active:scale-95"
                      >
                        <StarIcon size={28} color="#FBBF24" />
                        <Text className="text-[10px] font-NunitoBold text-amber-800 mt-0.5">
                          {star}★
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  <TouchableOpacity
                    onPress={() => {
                      setSelectedRating(5);
                      setShowReviewModal(true);
                    }}
                    activeOpacity={0.85}
                    className="w-full py-3 bg-[#D30309] rounded-2xl items-center justify-center flex-row shadow-sm shadow-[#D30309]/30"
                  >
                    <StarIcon size={16} color="#FFFFFF" />
                    <Text className="text-white font-NunitoExtraBold text-xs ml-2">
                      Leave a Review
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </Animated.View>
          )}

          {/* Action CTAs */}
          {!isVerifyingState && (
            <Animated.View
              style={[
                styles.ctaContainer,
                {
                  opacity: fadeAnim,
                  transform: [{ translateY: slideAnim }],
                },
              ]}
            >
              <TouchableOpacity
                onPress={handleContinue}
                activeOpacity={0.85}
                style={[
                  styles.btnPrimaryShadow,
                  isSuccess && { shadowColor: "#D30309" },
                ]}
              >
                <LinearGradient
                  colors={cfg.ctaPrimaryBg}
                  style={styles.btnPrimary}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                >
                  <Text style={styles.btnPrimaryText}>
                    {isMechanicOrder
                      ? isSuccess
                        ? "Return to Order & Review"
                        : "Back to Repair Order"
                      : cfg.ctaText}
                  </Text>
                  <ArrowRightIcon size={18} color="#FFFFFF" />
                </LinearGradient>
              </TouchableOpacity>

              {/* Reassurance Footer */}
              <View style={styles.footerNote}>
                <EnvelopeIcon size={14} color="#94A3B8" />
                <Text style={styles.footerNoteText}>{cfg.footerText}</Text>
              </View>
            </Animated.View>
          )}
        </ScrollView>

        {/* Mechanic Review Modal */}
        <MechanicReviewModal
          visible={showReviewModal}
          onClose={() => setShowReviewModal(false)}
          mechanicId={targetMechanicId}
          mechanicName={targetMechanicName}
          mechanicImage={targetMechanicImage}
          onSubmit={handleReviewSubmit}
          isLoading={rateRepairMutation.isPending || createReviewMutation.isPending}
          initialRating={selectedRating}
          initialComment=""
        />
      </SafeAreaView>
    </LinearGradient>
  );
};

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  reviewCardContainer: {
    width: width - 36,
  },
  root: {
    flex: 1,
  },
  safe: {
    flex: 1,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  securityBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: "rgba(5, 150, 105, 0.08)",
    borderWidth: 1,
    borderColor: "rgba(5, 150, 105, 0.18)",
    gap: 5,
  },
  securityBadgeText: {
    fontSize: 10,
    fontFamily: "Nunito-Bold",
    color: "#059669",
    letterSpacing: 0.8,
  },

  scroll: {
    paddingBottom: 48,
    alignItems: "center",
  },

  // Hero Seal
  heroWrap: {
    marginTop: 14,
    marginBottom: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  haloRing: {
    width: 132,
    height: 132,
    borderRadius: 66,
    alignItems: "center",
    justifyContent: "center",
  },
  haloRingInner: {
    width: 110,
    height: 110,
    borderRadius: 55,
    alignItems: "center",
    justifyContent: "center",
  },
  sealCircle: {
    width: 90,
    height: 90,
    borderRadius: 45,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#059669",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 8,
  },

  textWrap: {
    alignItems: "center",
    paddingHorizontal: 28,
    marginBottom: 24,
  },
  heroTitle: {
    fontSize: 25,
    fontFamily: "Nunito-ExtraBold",
    color: "#0F172A",
    letterSpacing: -0.4,
    marginBottom: 8,
    textAlign: "center",
  },
  heroMessage: {
    fontSize: 13.5,
    fontFamily: "Nunito-Medium",
    color: "#64748B",
    textAlign: "center",
    lineHeight: 20,
    maxWidth: "92%",
  },

  // Digital Receipt Card
  receiptCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    width: width - 36,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.06,
    shadowRadius: 20,
    elevation: 5,
    marginBottom: 24,
    overflow: "hidden",
  },
  cardBrandAccent: {
    height: 4,
    width: "100%",
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 22,
    paddingTop: 18,
    paddingBottom: 14,
  },
  cardHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  cardHeaderTitle: {
    fontSize: 11.5,
    fontFamily: "Nunito-ExtraBold",
    color: "#475569",
    letterSpacing: 0.8,
  },
  badgePill: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 14,
    gap: 5,
  },
  badgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  badgePillText: {
    fontSize: 11,
    fontFamily: "Nunito-Bold",
    letterSpacing: 0.4,
  },

  amountContainer: {
    paddingHorizontal: 22,
    paddingBottom: 18,
    alignItems: "flex-start",
  },
  amountSubtext: {
    fontSize: 11,
    fontFamily: "Nunito-Bold",
    color: "#94A3B8",
    letterSpacing: 0.6,
    marginBottom: 4,
  },
  amountRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 4,
  },
  currencySymbol: {
    fontSize: 22,
    fontFamily: "Nunito-ExtraBold",
    color: "#0F172A",
  },
  amountValue: {
    fontSize: 32,
    fontFamily: "Nunito-ExtraBold",
    color: "#0F172A",
    letterSpacing: -0.8,
  },
  amountStatusHint: {
    fontSize: 12,
    fontFamily: "Nunito-Medium",
    color: "#64748B",
    marginTop: 4,
  },

  // Perforation
  perforationWrapper: {
    flexDirection: "row",
    alignItems: "center",
    position: "relative",
    height: 24,
    overflow: "visible",
  },
  notchLeft: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#F4FBF7",
    marginLeft: -10,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  dashedLineContainer: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 8,
  },
  dashSegment: {
    width: 5,
    height: 1.5,
    borderRadius: 1,
    backgroundColor: "#CBD5E1",
  },
  notchRight: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#F4FBF7",
    marginRight: -10,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },

  detailsContainer: {
    paddingHorizontal: 22,
    paddingTop: 16,
    paddingBottom: 20,
    gap: 13,
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  detailLabel: {
    fontSize: 11.5,
    fontFamily: "Nunito-Bold",
    color: "#94A3B8",
    letterSpacing: 0.4,
  },
  detailValue: {
    fontSize: 13,
    fontFamily: "Nunito-Bold",
    color: "#1E293B",
  },
  gatewayPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(5, 150, 105, 0.08)",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    gap: 4,
  },
  gatewayPillText: {
    fontSize: 11.5,
    fontFamily: "Nunito-Bold",
    color: "#059669",
  },
  copyableValueRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    maxWidth: "60%",
  },
  detailValueMono: {
    fontSize: 12.5,
    fontFamily: "Nunito-Bold",
    color: "#334155",
    letterSpacing: -0.2,
  },

  // CTA Section
  ctaContainer: {
    width: width - 36,
    gap: 14,
  },
  btnPrimaryShadow: {
    borderRadius: 18,
    shadowColor: "#059669",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 14,
    elevation: 6,
  },
  btnPrimary: {
    height: 56,
    borderRadius: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 20,
  },
  btnPrimaryText: {
    fontSize: 16,
    fontFamily: "Nunito-ExtraBold",
    color: "#FFFFFF",
    letterSpacing: 0.2,
  },

  footerNote: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 4,
  },
  footerNoteText: {
    fontSize: 11.5,
    fontFamily: "Nunito-Medium",
    color: "#94A3B8",
  },
});

export default PaymentResult;