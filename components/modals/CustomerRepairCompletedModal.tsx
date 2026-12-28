import React, { useEffect, useRef, useMemo } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  Animated,
  StyleSheet,
  Platform,
  Dimensions,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { router, usePathname, useLocalSearchParams } from 'expo-router';
import { routes } from '@/constants/routes';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRepairCompletionStore } from '@/stores/repairCompletionStore';
import { useRepairRequestDetail } from '@/hooks/useRepairRequests';
import { useVehicleMakes } from '@/hooks/useVehicleMakes';
import { playGeneralNotificationSound } from '@/utils/sound';
import { useActiveRoleProfile } from '@/hooks/useUserProfile';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export const CustomerRepairCompletedModal: React.FC = () => {
  const pathname = usePathname();
  const params = useLocalSearchParams();
  const { isMechanic, isMerchant, isVehicleRental } = useActiveRoleProfile();
  const isCustomer = !isMechanic && !isMerchant && !isVehicleRental;
  const {
    isVisible,
    orderId,
    mechanicName,
    vehicleSummary,
    totalAmount,
    problemResolutions,
    hideCompletionModal,
    dismissOrder,
  } = useRepairCompletionStore();

  // Fetch live order detail as a fallback if amount, vehicle or mechanic is incomplete
  const { data: detailRes } = useRepairRequestDetail(
    isVisible && orderId ? orderId : undefined
  );
  const { data: vehicleMakes } = useVehicleMakes(isVisible);

  const detail = detailRes?.data;

  const scaleAnim = useRef(new Animated.Value(0.92)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const lastSoundOrderIdRef = useRef<string | null>(null);

  // Pulse animation for completed badge
  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 0.4,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 700,
          useNativeDriver: true,
        }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [pulseAnim]);

  // Entrance animation & Sound effect
  useEffect(() => {
    const isPaymentScreen =
      pathname?.toLowerCase().includes('payment') ||
      pathname?.toLowerCase().includes('/pay');

    if (isVisible) {
      // Don't display if user is already on the tracking screen for this exact order or on payment screens
      const isAlreadyOnTracking =
        pathname?.includes('track-mechanic-order') &&
        (params?.orderId === orderId || params?.id === orderId);

      if (isAlreadyOnTracking || isPaymentScreen) {
        hideCompletionModal();
        return;
      }

      const soundKey = orderId || 'visible';
      if (lastSoundOrderIdRef.current !== soundKey) {
        lastSoundOrderIdRef.current = soundKey;
        playGeneralNotificationSound();
        try {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } catch {}
      }

      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 220,
          useNativeDriver: true,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          friction: 8,
          tension: 65,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      lastSoundOrderIdRef.current = null;
      fadeAnim.setValue(0);
      scaleAnim.setValue(0.92);
    }
  }, [isVisible, pathname, params?.orderId, orderId, hideCompletionModal]);

  const handleDismiss = () => {
    if (orderId) {
      dismissOrder(orderId);
    } else {
      hideCompletionModal();
    }
  };

  const handleReviewAndPay = () => {
    if (!orderId) {
      handleDismiss();
      return;
    }
    const targetOrderId = orderId;
    handleDismiss();

    router.push({
      pathname: routes.trackMechanicOrder as any,
      params: { orderId: targetOrderId, openPayment: 'true' },
    });
  };

  // Resolve amount (fallback from store to live detail)
  const rawAmount =
    totalAmount ??
    detail?.actual_cost ??
    detail?.final_cost ??
    detail?.total_amount ??
    detail?.estimated_cost ??
    detail?.cost ??
    detail?.amount;

  const formattedAmount =
    rawAmount != null && !isNaN(Number(rawAmount))
      ? `₦${Number(rawAmount).toLocaleString()}`
      : null;

  // Resolve vehicle summary
  const resolvedVehicle = useMemo(() => {
    if (vehicleSummary && vehicleSummary !== 'Vehicle Service') {
      return vehicleSummary;
    }
    if (!detail) return vehicleSummary || 'Vehicle Service';

    const makeId = detail.vehicle_make;
    const modelId = detail.vehicle_model;
    let makeName = '';
    let modelName = '';

    if (typeof makeId === 'string' && isNaN(Number(makeId))) {
      makeName = makeId;
    } else if (vehicleMakes && makeId) {
      const found = vehicleMakes.find((m: any) => m.id?.toString() === makeId?.toString());
      makeName = found?.name || '';
    }

    if (typeof modelId === 'string' && isNaN(Number(modelId))) {
      modelName = modelId;
    } else if (vehicleMakes && makeId && modelId) {
      const foundMake = vehicleMakes.find((m: any) => m.id?.toString() === makeId?.toString());
      const foundModel = foundMake?.models?.find((m: any) => m.id?.toString() === modelId?.toString());
      modelName = foundModel?.name || '';
    }

    const year = detail.vehicle_year ? `${detail.vehicle_year} ` : '';
    const resolved = [year + makeName, modelName].filter(Boolean).join(' ').trim();
    return resolved || detail.vehicle_name || 'Vehicle Service';
  }, [vehicleSummary, detail, vehicleMakes]);

  // Extract resolutions for preview
  const effectiveResolutions = (problemResolutions && problemResolutions.length > 0)
    ? problemResolutions
    : (detail?.problem_resolutions || []);

  const resolutionList: string[] = (effectiveResolutions || [])
    .map((r: any) => (typeof r === 'string' ? r : r?.description || ''))
    .filter(Boolean);

  const isPaymentScreen =
    pathname?.toLowerCase().includes('payment') ||
    pathname?.toLowerCase().includes('/pay');

  if (!isVisible || !orderId || isPaymentScreen || isMechanic || !isCustomer || pathname?.includes('(mechanic)')) return null;

  return (
    <Modal
      transparent
      visible={isVisible}
      animationType="fade"
      onRequestClose={handleDismiss}
      statusBarTranslucent
    >
      <View style={styles.backdrop}>
        {/* Dark Scrim overlay */}
        <TouchableOpacity
          activeOpacity={1}
          style={StyleSheet.absoluteFill}
          onPress={handleDismiss}
        />

        <Animated.View
          style={[
            styles.cardContainer,
            {
              opacity: fadeAnim,
              transform: [{ scale: scaleAnim }],
            },
          ]}
        >
          {/* ── Top Header Band ──────────────────────────────────────────── */}
          <View className="px-6 pt-5 pb-4 rounded-t-[30px] border-b bg-emerald-50/70 border-emerald-100">
            <View className="flex-row items-center justify-between mb-3">
              {/* Status Badge */}
              <View className="flex-row items-center">
                <View className="px-3 py-1 rounded-full flex-row items-center bg-emerald-100 border border-emerald-300">
                  <Animated.View
                    style={{
                      width: 7,
                      height: 7,
                      borderRadius: 3.5,
                      backgroundColor: '#059669',
                      marginRight: 6,
                      opacity: pulseAnim,
                    }}
                  />
                  <Text className="font-NunitoExtraBold text-[11px] uppercase tracking-wider text-emerald-800">
                    Repair Completed
                  </Text>
                </View>
              </View>

              {/* Close Button */}
              <TouchableOpacity
                onPress={handleDismiss}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                className="w-7 h-7 rounded-full bg-white border border-slate-200 items-center justify-center shadow-xs"
              >
                <Ionicons name="close" size={16} color="#64748B" />
              </TouchableOpacity>
            </View>

            {/* Mechanic Profile Info */}
            <View className="flex-row items-center">
              <View className="w-12 h-12 rounded-2xl bg-white border border-emerald-200 items-center justify-center mr-3 shadow-xs">
                <MaterialCommunityIcons
                  name="check-decagram"
                  size={26}
                  color="#059669"
                />
              </View>

              <View className="flex-1">
                <Text className="text-base font-NunitoExtraBold text-slate-900 leading-tight">
                  {mechanicName || 'Specialist Mechanic'}
                </Text>
                <Text className="text-xs font-NunitoMedium text-emerald-700 mt-0.5">
                  Finished repair • Awaiting payment & settlement
                </Text>
              </View>
            </View>
          </View>

          {/* ── Body ────────────────────────────────────────────────────── */}
          <View className="p-6">
            {/* Vehicle & Order pill */}
            <View className="bg-slate-50 rounded-2xl p-3 mb-4 border border-slate-100 flex-row items-center justify-between">
              <View className="flex-row items-center flex-1 mr-3">
                <View className="w-9 h-9 rounded-xl bg-slate-200/70 items-center justify-center mr-2.5">
                  <MaterialCommunityIcons name="car-wrench" size={20} color="#0F172A" />
                </View>
                <View className="flex-1">
                  <Text className="text-[11px] font-NunitoBold text-slate-400 uppercase tracking-wider">
                    Vehicle Serviced
                  </Text>
                  <Text className="text-xs font-NunitoExtraBold text-slate-800" numberOfLines={1}>
                    {resolvedVehicle}
                  </Text>
                </View>
              </View>

              {formattedAmount ? (
                <View className="items-end bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200">
                  <Text className="text-[10px] font-NunitoBold text-emerald-600 uppercase tracking-wider">
                    Amount Due
                  </Text>
                  <Text className="text-sm font-NunitoExtraBold text-emerald-800">
                    {formattedAmount}
                  </Text>
                </View>
              ) : (
                <View className="items-end bg-slate-100 px-2.5 py-1.5 rounded-xl border border-slate-200">
                  <Text className="text-[10px] font-NunitoBold text-slate-400 uppercase tracking-wider">
                    Amount
                  </Text>
                  <Text className="text-xs font-NunitoBold text-slate-600">
                    On Invoice
                  </Text>
                </View>
              )}
            </View>

            {/* Work Summary if provided */}
            {resolutionList.length > 0 && (
              <View className="mb-4 bg-slate-50/70 rounded-2xl p-3 border border-slate-100">
                <Text className="text-[11px] font-NunitoBold text-slate-500 uppercase tracking-wider mb-1.5">
                  Work Completed
                </Text>
                {resolutionList.slice(0, 3).map((item, idx) => (
                  <View key={idx} className="flex-row items-center py-0.5">
                    <MaterialCommunityIcons name="check-circle" size={14} color="#059669" />
                    <Text className="text-xs font-NunitoMedium text-slate-700 ml-1.5" numberOfLines={1}>
                      {item}
                    </Text>
                  </View>
                ))}
              </View>
            )}

            <Text className="text-center text-xs font-NunitoMedium text-slate-500 leading-4 mb-5 px-2">
              Please inspect the vehicle, verify the completed work with your specialist, and settle invoice to complete the order.
            </Text>

            {/* ── Primary Action: Review & Pay ───────────────────────────── */}
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={handleReviewAndPay}
              className="bg-primary-500 rounded-2xl py-3.5 px-4 flex-row items-center justify-center shadow-sm shadow-primary-500/30"
            >
              <MaterialCommunityIcons name="credit-card-check" size={18} color="#FFFFFF" />
              <Text className="text-white font-NunitoExtraBold text-sm ml-2">
                Review Invoice & Settle Payment
              </Text>
            </TouchableOpacity>

            {/* ── Secondary Action: Later ─────────────────────────────────── */}
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={handleDismiss}
              className="mt-2.5 py-2 items-center justify-center"
            >
              <Text className="text-xs font-NunitoBold text-slate-400">
                I'll Review Later
              </Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
    zIndex: 9999,
  },
  cardContainer: {
    width: Math.min(SCREEN_WIDTH - 40, 380),
    backgroundColor: '#FFFFFF',
    borderRadius: 30,
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.25,
    shadowRadius: 28,
    elevation: 16,
  },
});

export default CustomerRepairCompletedModal;
