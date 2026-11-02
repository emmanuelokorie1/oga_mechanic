import React, { useEffect, useRef } from 'react';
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
import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useMechanicPaymentReceivedStore } from '@/stores/mechanicPaymentReceivedStore';
import { useActiveRoleProfile } from '@/hooks/useUserProfile';
import { playGeneralNotificationSound } from '@/utils/sound';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export const MechanicPaymentReceivedModal: React.FC = () => {
  const queryClient = useQueryClient();
  const { isMechanic } = useActiveRoleProfile();
  const {
    isVisible,
    data,
    hidePaymentReceivedModal,
    dismissPaymentModal,
  } = useMechanicPaymentReceivedStore();

  const scaleAnim = useRef(new Animated.Value(0.92)).current;
  const lastProcessedOrderRef = useRef<string | null>(null);

  useEffect(() => {
    if (isVisible && data && isMechanic) {
      const orderKey = String(data.orderId || '');
      if (lastProcessedOrderRef.current !== orderKey) {
        lastProcessedOrderRef.current = orderKey;
        playGeneralNotificationSound();
        try {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } catch {}

        // Refresh wallet & repair caches so the balance and jobs counter stay fresh
        queryClient.invalidateQueries({ queryKey: ['wallet'] });
        queryClient.invalidateQueries({ queryKey: ['earnings'] });
        queryClient.invalidateQueries({ queryKey: ['mechanic', 'repair-requests'] });
        queryClient.invalidateQueries({ queryKey: ['mechanic', 'analytics'] });
        queryClient.invalidateQueries({ queryKey: ['repair-requests'] });
        if (data.orderId) {
          queryClient.invalidateQueries({ queryKey: ['repair-request', String(data.orderId)] });
        }
      }

      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 8,
        tension: 65,
        useNativeDriver: true,
      }).start();
    } else {
      scaleAnim.setValue(0.92);
    }
  }, [isVisible, data, isMechanic, queryClient]);

  if (!isVisible || !data || !isMechanic) {
    return null;
  }

  const handleDismiss = () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {}

    const curOrderId = data?.orderId;
    if (curOrderId) {
      dismissPaymentModal(String(curOrderId));
    } else {
      hidePaymentReceivedModal();
    }
  };

  const handleGoToEarnings = () => {
    handleDismiss();
    router.push('/(root)/(tabs)/(mechanic)/earnings' as any);
  };

  const numAmount = Number(data.amount || 0);
  const formattedAmount =
    isNaN(numAmount) || numAmount <= 0
      ? null
      : `+ ₦${numAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const vehicleText =
    typeof data.vehicleSummary === 'string'
      ? data.vehicleSummary.replace(/\b2\s+HONDA\b/i, 'HONDA').replace(/\s+/g, ' ').trim()
      : (data.vehicleSummary ? String(data.vehicleSummary) : null);

  return (
    <Modal
      transparent
      visible={isVisible}
      animationType="fade"
      onRequestClose={handleDismiss}
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        {/* Full-screen tap to dismiss */}
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={handleDismiss}
        />

        {/* Modal Card */}
        <Animated.View
          style={[
            styles.cardContainer,
            {
              transform: [{ scale: scaleAnim }],
            },
          ]}
        >
          {/* Top Celebration Brand Accent Bar */}
          <View className="h-1.5 w-full bg-[#D30309] rounded-t-3xl" />

          {/* Close Button */}
          <TouchableOpacity
            onPress={handleDismiss}
            activeOpacity={0.7}
            className="absolute top-4 right-4 w-8 h-8 rounded-full bg-slate-100 items-center justify-center z-10"
          >
            <Ionicons name="close" size={18} color="#64748B" />
          </TouchableOpacity>

          <View className="p-6 items-center">
            {/* Celebration Icon with rings */}
            <View className="w-20 h-20 rounded-full bg-emerald-50 border-4 border-emerald-100 items-center justify-center mb-4 shadow-sm">
              <View className="w-14 h-14 rounded-full bg-emerald-500 items-center justify-center shadow-md shadow-emerald-500/30">
                <Ionicons name="checkmark-sharp" size={32} color="#FFFFFF" />
              </View>
            </View>

            {/* Pill Badge (Emerald Green for Settled Status) */}
            <View className="flex-row items-center bg-emerald-50 border border-emerald-100 px-3 py-1 rounded-full mb-2">
              <MaterialCommunityIcons name="wallet-outline" size={14} color="#059669" />
              <Text className="text-[11px] font-NunitoExtraBold text-emerald-700 uppercase tracking-wider ml-1.5">
                Payment Received & Settled
              </Text>
            </View>

            {/* Title */}
            <Text className="text-xl font-NunitoExtraBold text-slate-900 text-center mb-1">
              Wallet Credited!
            </Text>

            {/* Amount (Positive Green for Financial Clarity) */}
            {formattedAmount ? (
              <View className="my-2 bg-slate-50 border border-slate-100 px-5 py-2.5 rounded-2xl items-center w-full">
                <Text className="text-[11px] font-NunitoBold text-slate-400 uppercase tracking-wider">
                  Amount Received
                </Text>
                <Text className="text-3xl font-NunitoExtraBold text-emerald-600 mt-0.5">
                  {formattedAmount}
                </Text>
              </View>
            ) : null}

            {/* Summary description */}
            <Text className="text-xs font-NunitoMedium text-slate-500 text-center px-2 mt-2 leading-relaxed">
              The customer has completed online payment for this repair job. Your earnings have been credited to your wallet balance.
            </Text>

            {/* Transaction Details Box */}
            <View className="w-full bg-slate-50 border border-slate-200/70 rounded-2xl p-3 mt-4 space-y-2">
              {data.customerName && (
                <View className="flex-row items-center justify-between">
                  <Text className="text-[11px] font-NunitoBold text-slate-400">Customer</Text>
                  <Text className="text-xs font-NunitoExtraBold text-slate-800">
                    {data.customerName}
                  </Text>
                </View>
              )}

              {vehicleText && (
                <View className="flex-row items-center justify-between mt-1">
                  <Text className="text-[11px] font-NunitoBold text-slate-400">Vehicle</Text>
                  <Text className="text-xs font-NunitoBold text-slate-800" numberOfLines={1}>
                    {vehicleText}
                  </Text>
                </View>
              )}

              <View className="flex-row items-center justify-between mt-1">
                <Text className="text-[11px] font-NunitoBold text-slate-400">Payment Channel</Text>
                <View className="flex-row items-center">
                  <View className="w-2 h-2 rounded-full bg-emerald-500 mr-1.5" />
                  <Text className="text-xs font-NunitoBold text-emerald-700">
                    {data.paymentMethod || 'Paystack Online'}
                  </Text>
                </View>
              </View>
            </View>

            {/* CTA Buttons */}
            <View className="w-full mt-5 gap-2">
              <TouchableOpacity
                onPress={handleGoToEarnings}
                activeOpacity={0.85}
                className="w-full bg-[#D30309] py-3.5 rounded-2xl items-center justify-center shadow-md shadow-[#D30309]/30 flex-row"
              >
                <MaterialCommunityIcons name="wallet" size={18} color="#FFFFFF" />
                <Text className="text-white font-NunitoExtraBold text-sm ml-2">
                  View Earnings & Wallet
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleDismiss}
                activeOpacity={0.7}
                className="w-full bg-slate-100 py-3 rounded-2xl items-center justify-center"
              >
                <Text className="text-slate-600 font-NunitoBold text-xs">
                  Done
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    zIndex: 9999,
  },
  cardContainer: {
    width: Math.min(SCREEN_WIDTH - 40, 390),
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.25,
        shadowRadius: 20,
      },
      android: {
        elevation: 10,
      },
    }),
  },
});

export default MechanicPaymentReceivedModal;
