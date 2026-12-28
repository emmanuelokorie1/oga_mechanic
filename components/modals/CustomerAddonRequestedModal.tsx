import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  Animated,
  StyleSheet,
  Platform,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { router, usePathname, useLocalSearchParams } from 'expo-router';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import Ionicons from '@expo/vector-icons/Ionicons';
import { routes } from '@/constants/routes';
import { useAddonModalStore } from '@/stores/addonModalStore';
import { useRespondProblemResolution } from '@/hooks/useRepairRequests';
import { playGeneralNotificationSound } from '@/utils/sound';
import Toast from 'react-native-toast-message';
import { getApiErrorMessage } from '@/utils/errorMessages';
import { useActiveRoleProfile } from '@/hooks/useUserProfile';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export const CustomerAddonRequestedModal: React.FC = () => {
  const pathname = usePathname();
  const params = useLocalSearchParams();
  const { isMechanic, isMerchant, isVehicleRental } = useActiveRoleProfile();
  const isCustomer = !isMechanic && !isMerchant && !isVehicleRental;
  const {
    isCustomerModalVisible,
    customerData,
    hideCustomerAddonModal,
    dismissCustomerResolution,
  } = useAddonModalStore();

  const [isSubmitting, setIsSubmitting] = useState<'approve' | 'reject' | null>(null);
  const respondMutation = useRespondProblemResolution();

  const scaleAnim = useRef(new Animated.Value(0.92)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const lastSoundKeyRef = useRef<string | null>(null);

  // Pulse animation for alert badge
  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 0.45,
          duration: 750,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 750,
          useNativeDriver: true,
        }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [pulseAnim]);

  // Entrance animation & Sound effect
  useEffect(() => {
    if (isCustomerModalVisible && customerData) {
      // If customer is already on tracking screen for this exact order, close modal so it doesn't interrupt
      const isAlreadyOnTracking =
        pathname?.includes('track-mechanic-order') &&
        (params?.orderId === customerData.repairId || params?.id === customerData.repairId);

      const isPaymentScreen =
        pathname?.toLowerCase().includes('payment') ||
        pathname?.toLowerCase().includes('/pay');

      if (isAlreadyOnTracking || isPaymentScreen) {
        hideCustomerAddonModal();
        return;
      }

      const soundKey = `${customerData.repairId}:${customerData.resolution?.id || ''}`;
      if (lastSoundKeyRef.current !== soundKey) {
        lastSoundKeyRef.current = soundKey;
        playGeneralNotificationSound();
        try {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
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
      lastSoundKeyRef.current = null;
      fadeAnim.setValue(0);
      scaleAnim.setValue(0.92);
      setIsSubmitting(null);
    }
  }, [isCustomerModalVisible, customerData, pathname, params]);

  const isPaymentScreen =
    pathname?.toLowerCase().includes('payment') ||
    pathname?.toLowerCase().includes('/pay');

  if (!isCustomerModalVisible || !customerData || isPaymentScreen) {
    return null;
  }

  const { repairId, resolution, mechanicName } = customerData;
  const rawCost = resolution?.additional_cost ? Number(resolution.additional_cost) : 0;
  const formattedCost = isNaN(rawCost) ? '0.00' : rawCost.toLocaleString('en-NG', { minimumFractionDigits: 2 });

  const handleRespond = async (action: 'approve' | 'reject') => {
    if (!resolution?.id || !repairId) return;
    setIsSubmitting(action);
    try {
      await respondMutation.mutateAsync({
        repairId,
        resolveId: resolution.id,
        action,
      });

      if (action === 'approve') {
        try {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } catch {}
        Toast.show({
          type: 'success',
          text1: 'Add-On Approved',
          text2: `Added ${resolution.description || 'part'} (+₦${formattedCost}) to your job.`,
        });
      } else {
        try {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        } catch {}
        Toast.show({
          type: 'info',
          text1: 'Add-On Declined',
          text2: 'You declined the additional repair work.',
        });
      }

      dismissCustomerResolution(resolution.id);
    } catch (err: any) {
      Toast.show({
        type: 'error',
        text1: 'Action Failed',
        text2: getApiErrorMessage(err) || 'Could not update problem resolution',
      });
    } finally {
      setIsSubmitting(null);
    }
  };

  const handleReviewOrder = () => {
    hideCustomerAddonModal();
    if (repairId) {
      router.push({
        pathname: routes.trackMechanicOrder as any,
        params: { orderId: repairId },
      });
    }
  };

  const handleDismiss = () => {
    if (resolution?.id) {
      dismissCustomerResolution(resolution.id);
    } else {
      hideCustomerAddonModal();
    }
  };

  if (!isCustomerModalVisible || !customerData || isMechanic || !isCustomer || pathname?.includes('(mechanic)')) {
    return null;
  }

  return (
    <Modal
      transparent
      animationType="fade"
      visible={isCustomerModalVisible}
      onRequestClose={handleDismiss}
      statusBarTranslucent
    >
      <View style={styles.backdrop}>
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={handleDismiss}
        />

        <Animated.View
          style={[
            styles.sheetContainer,
            {
              transform: [{ scale: scaleAnim }],
              opacity: fadeAnim,
            },
          ]}
        >
          {/* Top handle indicator */}
          <View style={styles.handle} />

          {/* Close button */}
          <TouchableOpacity
            style={styles.closeButton}
            onPress={handleDismiss}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Ionicons name="close" size={20} color="#6B7280" />
          </TouchableOpacity>

          {/* Header Icon + Badge */}
          <View style={styles.headerRow}>
            <View style={styles.iconCircle}>
              <MaterialCommunityIcons name="car-wrench" size={28} color="#D97706" />
            </View>
            <Animated.View style={[styles.liveBadge, { opacity: pulseAnim }]}>
              <View style={styles.pulsingDot} />
              <Text style={styles.liveBadgeText}>ACTION REQUIRED</Text>
            </Animated.View>
          </View>

          {/* Title & Subtitle */}
          <Text style={styles.titleText}>Additional Part Identified</Text>
          <Text style={styles.subtitleText}>
            {mechanicName ? `${mechanicName} found` : 'Your mechanic discovered'} an extra issue during inspection that requires your approval.
          </Text>

          {/* Itemized Card */}
          <View style={styles.itemCard}>
            <View style={styles.itemRow}>
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={styles.itemLabel}>Identified Part / Issue</Text>
                <Text style={styles.itemDescription} numberOfLines={3}>
                  {resolution?.description || 'Additional repair service required'}
                </Text>
              </View>
              <View style={styles.costBadge}>
                <Text style={styles.costBadgeLabel}>Extra Cost</Text>
                <Text style={styles.costBadgeAmount}>+₦{formattedCost}</Text>
              </View>
            </View>

            <View style={styles.securityNoteRow}>
              <MaterialCommunityIcons name="shield-check" size={16} color="#059669" />
              <Text style={styles.securityNoteText}>
                No extra payment is deducted now. This will be added to your final settlement invoice upon completion.
              </Text>
            </View>
          </View>

          {/* Action Buttons */}
          <View style={styles.actionButtonsContainer}>
            {/* Direct Approve Button */}
            <TouchableOpacity
              style={[styles.approveButton, isSubmitting ? styles.buttonDisabled : null]}
              onPress={() => handleRespond('approve')}
              disabled={Boolean(isSubmitting)}
              activeOpacity={0.88}
            >
              {isSubmitting === 'approve' ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <View style={styles.buttonInnerRow}>
                  <Ionicons name="checkmark-circle" size={18} color="#FFFFFF" style={{ marginRight: 6 }} />
                  <Text style={styles.approveButtonText}>Approve (+₦{formattedCost})</Text>
                </View>
              )}
            </TouchableOpacity>

            {/* Bottom Row: Decline & Review Order */}
            <View style={styles.secondaryRow}>
              <TouchableOpacity
                style={[styles.declineButton, isSubmitting ? styles.buttonDisabled : null]}
                onPress={() => handleRespond('reject')}
                disabled={Boolean(isSubmitting)}
                activeOpacity={0.8}
              >
                {isSubmitting === 'reject' ? (
                  <ActivityIndicator size="small" color="#DC2626" />
                ) : (
                  <Text style={styles.declineButtonText}>Decline</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.reviewButton}
                onPress={handleReviewOrder}
                activeOpacity={0.8}
              >
                <Text style={styles.reviewButtonText}>Review Full Order</Text>
                <Ionicons name="arrow-forward" size={14} color="#374151" style={{ marginLeft: 4 }} />
              </TouchableOpacity>
            </View>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  sheetContainer: {
    width: Math.min(SCREEN_WIDTH - 36, 420),
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    paddingTop: 14,
    paddingBottom: 24,
    paddingHorizontal: 22,
    alignItems: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.22,
        shadowRadius: 20,
      },
      android: {
        elevation: 12,
      },
    }),
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#E5E7EB',
    marginBottom: 12,
  },
  closeButton: {
    position: 'absolute',
    top: 16,
    right: 18,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: 14,
    marginTop: 4,
  },
  iconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FDE68A',
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFBEB',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#FCD34D',
  },
  pulsingDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#D97706',
    marginRight: 6,
  },
  liveBadgeText: {
    fontSize: 10,
    fontFamily: 'NunitoBold',
    color: '#B45309',
    letterSpacing: 0.5,
  },
  titleText: {
    fontSize: 19,
    fontFamily: 'NunitoExtraBold',
    color: '#111827',
    textAlign: 'left',
    width: '100%',
    marginBottom: 6,
  },
  subtitleText: {
    fontSize: 13,
    fontFamily: 'NunitoMedium',
    color: '#4B5563',
    textAlign: 'left',
    width: '100%',
    lineHeight: 18,
    marginBottom: 16,
  },
  itemCard: {
    width: '100%',
    backgroundColor: '#F9FAFB',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: 20,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    marginBottom: 10,
  },
  itemLabel: {
    fontSize: 11,
    fontFamily: 'NunitoBold',
    color: '#6B7280',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  itemDescription: {
    fontSize: 14,
    fontFamily: 'NunitoBold',
    color: '#1F2937',
    lineHeight: 19,
  },
  costBadge: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    alignItems: 'flex-end',
  },
  costBadgeLabel: {
    fontSize: 9,
    fontFamily: 'NunitoBold',
    color: '#065F46',
    textTransform: 'uppercase',
  },
  costBadgeAmount: {
    fontSize: 15,
    fontFamily: 'NunitoExtraBold',
    color: '#047857',
  },
  securityNoteRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  securityNoteText: {
    fontSize: 11,
    fontFamily: 'NunitoMedium',
    color: '#059669',
    flex: 1,
    marginLeft: 6,
    lineHeight: 15,
  },
  actionButtonsContainer: {
    width: '100%',
  },
  approveButton: {
    width: '100%',
    backgroundColor: '#059669',
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
    ...Platform.select({
      ios: {
        shadowColor: '#059669',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.28,
        shadowRadius: 8,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  buttonDisabled: {
    opacity: 0.65,
  },
  buttonInnerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  approveButtonText: {
    fontSize: 15,
    fontFamily: 'NunitoBold',
    color: '#FFFFFF',
  },
  secondaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
  },
  declineButton: {
    flex: 0.38,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FECACA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  declineButtonText: {
    fontSize: 13,
    fontFamily: 'NunitoBold',
    color: '#B91C1C',
  },
  reviewButton: {
    flex: 0.58,
    flexDirection: 'row',
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  reviewButtonText: {
    fontSize: 13,
    fontFamily: 'NunitoBold',
    color: '#374151',
  },
});

export default CustomerAddonRequestedModal;
