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
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useAddonModalStore } from '@/stores/addonModalStore';
import { playMechanicNotificationSound } from '@/utils/sound';
import { useActiveRoleProfile } from '@/hooks/useUserProfile';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export const MechanicAddonDecisionModal: React.FC = () => {
  const { isMechanic } = useActiveRoleProfile();
  const {
    isMechanicModalVisible,
    mechanicData,
    hideMechanicDecisionModal,
  } = useAddonModalStore();

  const scaleAnim = useRef(new Animated.Value(0.92)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (isMechanicModalVisible && mechanicData) {
      playMechanicNotificationSound();
      try {
        if (mechanicData.action === 'approve') {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } else {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        }
      } catch {}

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
      fadeAnim.setValue(0);
      scaleAnim.setValue(0.92);
    }
  }, [isMechanicModalVisible, mechanicData]);

  if (!isMechanicModalVisible || !mechanicData || !isMechanic) {
    return null;
  }

  const { action, resolutionDescription, newEstimatedCost } = mechanicData;
  const isApproved = action === 'approve';

  const rawCost = newEstimatedCost ? Number(newEstimatedCost) : 0;
  const formattedBudget = isNaN(rawCost) ? null : rawCost.toLocaleString('en-NG', { minimumFractionDigits: 2 });

  const handleDismiss = () => {
    hideMechanicDecisionModal();
  };

  return (
    <Modal
      transparent
      animationType="fade"
      visible={isMechanicModalVisible}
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
            styles.container,
            {
              transform: [{ scale: scaleAnim }],
              opacity: fadeAnim,
            },
          ]}
        >
          {/* Top handle */}
          <View style={styles.handle} />

          {/* Close button */}
          <TouchableOpacity
            style={styles.closeButton}
            onPress={handleDismiss}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Ionicons name="close" size={20} color="#6B7280" />
          </TouchableOpacity>

          {/* Status Icon */}
          <View
            style={[
              styles.iconCircle,
              isApproved ? styles.iconCircleApproved : styles.iconCircleDeclined,
            ]}
          >
            <MaterialCommunityIcons
              name={isApproved ? 'check-decagram' : 'close-octagon'}
              size={34}
              color={isApproved ? '#059669' : '#DC2626'}
            />
          </View>

          {/* Header Title */}
          <Text style={styles.titleText}>
            {isApproved ? 'Add-On Approved! 🎉' : 'Add-On Declined'}
          </Text>

          {/* Subtitle message */}
          <Text style={styles.subtitleText}>
            {isApproved
              ? 'The customer has accepted the additional repair work.'
              : 'The customer has declined the additional part/service.'}
          </Text>

          {/* Details Card */}
          <View
            style={[
              styles.card,
              isApproved ? styles.cardApproved : styles.cardDeclined,
            ]}
          >
            {resolutionDescription ? (
              <View style={styles.cardRow}>
                <Text style={styles.cardLabel}>Item</Text>
                <Text style={styles.cardValue} numberOfLines={2}>
                  {resolutionDescription}
                </Text>
              </View>
            ) : null}

            {isApproved && formattedBudget ? (
              <View style={[styles.cardRow, { marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#E5E7EB' }]}>
                <Text style={styles.cardLabel}>New Total Budget</Text>
                <Text style={styles.budgetAmount}>₦{formattedBudget}</Text>
              </View>
            ) : null}

            <View style={styles.instructionRow}>
              <Ionicons
                name={isApproved ? 'information-circle' : 'alert-circle'}
                size={16}
                color={isApproved ? '#059669' : '#D97706'}
              />
              <Text style={[styles.instructionText, isApproved ? { color: '#065F46' } : { color: '#92400E' }]}>
                {isApproved
                  ? 'You are authorized to proceed with replacing this item.'
                  : 'Please proceed with the original repair scope only.'}
              </Text>
            </View>
          </View>

          {/* Action Button */}
          <TouchableOpacity
            style={[
              styles.primaryButton,
              isApproved ? styles.primaryButtonApproved : styles.primaryButtonDeclined,
            ]}
            onPress={handleDismiss}
            activeOpacity={0.88}
          >
            <Text style={styles.primaryButtonText}>Continue Job</Text>
          </TouchableOpacity>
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
  container: {
    width: Math.min(SCREEN_WIDTH - 36, 400),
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
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    marginTop: 4,
  },
  iconCircleApproved: {
    backgroundColor: '#ECFDF5',
    borderWidth: 2,
    borderColor: '#A7F3D0',
  },
  iconCircleDeclined: {
    backgroundColor: '#FEF2F2',
    borderWidth: 2,
    borderColor: '#FECACA',
  },
  titleText: {
    fontSize: 20,
    fontFamily: 'NunitoExtraBold',
    color: '#111827',
    textAlign: 'center',
    marginBottom: 6,
  },
  subtitleText: {
    fontSize: 13,
    fontFamily: 'NunitoMedium',
    color: '#4B5563',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 16,
    paddingHorizontal: 8,
  },
  card: {
    width: '100%',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    marginBottom: 20,
  },
  cardApproved: {
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
  },
  cardDeclined: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardLabel: {
    fontSize: 12,
    fontFamily: 'NunitoBold',
    color: '#6B7280',
  },
  cardValue: {
    fontSize: 13,
    fontFamily: 'NunitoExtraBold',
    color: '#1F2937',
    maxWidth: '65%',
    textAlign: 'right',
  },
  budgetAmount: {
    fontSize: 16,
    fontFamily: 'NunitoExtraBold',
    color: '#047857',
  },
  instructionRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0, 0, 0, 0.05)',
  },
  instructionText: {
    fontSize: 12,
    fontFamily: 'NunitoMedium',
    marginLeft: 6,
    flex: 1,
    lineHeight: 16,
  },
  primaryButton: {
    width: '100%',
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.25,
        shadowRadius: 8,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  primaryButtonApproved: {
    backgroundColor: '#059669',
    shadowColor: '#059669',
  },
  primaryButtonDeclined: {
    backgroundColor: '#374151',
    shadowColor: '#374151',
  },
  primaryButtonText: {
    fontSize: 15,
    fontFamily: 'NunitoBold',
    color: '#FFFFFF',
  },
});

export default MechanicAddonDecisionModal;
