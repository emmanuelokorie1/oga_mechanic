import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  StyleSheet,
  Platform,
  Dimensions,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import {
  WrenchScrewdriverIcon,
  CheckCircleIcon,
  XCircleIcon,
  ExclamationCircleIcon,
  ShieldCheckIcon,
  ExclamationTriangleIcon,
} from 'react-native-heroicons/outline';
import { CheckCircleIcon as CheckCircleIconSolid } from 'react-native-heroicons/solid';
import { ProblemResolution } from '@/lib/api/mechanic';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface CustomerProblemResolutionsCardProps {
  resolutions: ProblemResolution[];
  onRespond: (resolveId: string, action: 'approve' | 'reject') => void;
  isResponding?: boolean;
  activeRespondingId?: string | null;
  currentEstimate?: string | number | null;
  maxAllowedCost?: string | number | null;
}

interface ConfirmState {
  id: string;
  action: 'approve' | 'reject';
  description: string;
  cost: string;
}

export const CustomerProblemResolutionsCard: React.FC<CustomerProblemResolutionsCardProps> = ({
  resolutions,
  onRespond,
  isResponding = false,
  activeRespondingId = null,
  currentEstimate,
  maxAllowedCost,
}) => {
  const [confirmModalData, setConfirmModalData] = useState<ConfirmState | null>(null);

  if (!resolutions || resolutions.length === 0) {
    return null;
  }

  const pendingCount = resolutions.filter((r) => r.status === 'pending').length;

  const handlePromptApprove = (res: ProblemResolution) => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch {}
    const costFormatted = parseFloat(String(res.additional_cost || 0)).toLocaleString();
    setConfirmModalData({
      id: res.id,
      action: 'approve',
      description: res.description,
      cost: costFormatted,
    });
  };

  const handlePromptReject = (res: ProblemResolution) => {
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    } catch {}
    const costFormatted = parseFloat(String(res.additional_cost || 0)).toLocaleString();
    setConfirmModalData({
      id: res.id,
      action: 'reject',
      description: res.description,
      cost: costFormatted,
    });
  };

  const handleExecuteConfirm = () => {
    if (!confirmModalData) return;
    const { id, action } = confirmModalData;
    setConfirmModalData(null);
    onRespond(id, action);
  };

  return (
    <View className="mx-4 mt-4 bg-white rounded-3xl p-5 border border-amber-200 shadow-md">
      {/* Header */}
      <View className="flex-row items-center justify-between pb-3.5 border-b border-gray-100 mb-4">
        <View className="flex-row items-center flex-1 pr-2">
          <View className="w-10 h-10 rounded-2xl bg-amber-50 items-center justify-center mr-3 border border-amber-200">
            <WrenchScrewdriverIcon size={22} color="#D97706" />
          </View>
          <View className="flex-1">
            <Text className="text-base font-NunitoExtraBold text-gray-900">
              Extra Work Approvals
            </Text>
            <Text className="text-xs font-NunitoMedium text-gray-500 mt-0.5">
              Itemized add-ons submitted by specialist
            </Text>
          </View>
        </View>

        {pendingCount > 0 ? (
          <View className="px-2.5 py-1 bg-amber-50 rounded-full border border-amber-300 flex-row items-center">
            <View className="w-2 h-2 rounded-full bg-amber-500 mr-1.5 animate-pulse" />
            <Text className="text-[10px] font-NunitoBold text-amber-800">
              {pendingCount} Pending
            </Text>
          </View>
        ) : (
          <View className="px-2.5 py-1 bg-emerald-50 rounded-full border border-emerald-200 flex-row items-center">
            <CheckCircleIconSolid size={12} color="#059669" />
            <Text className="text-[10px] font-NunitoBold text-emerald-800 ml-1">
              All Reviewed
            </Text>
          </View>
        )}
      </View>

      {/* Notice for pending add-on */}
      {pendingCount > 0 && (
        <View className="bg-amber-50/80 border border-amber-200 rounded-2xl p-3 mb-4">
          <Text className="text-xs font-NunitoBold text-amber-900 mb-1">
            Action Required
          </Text>
          <Text className="text-[11px] font-NunitoMedium text-amber-800 leading-4">
            Your specialist discovered additional faults while repairing your vehicle. Review each item below to approve or decline the extra cost.
          </Text>
        </View>
      )}

      {/* List of resolutions with generous breathing space between cards */}
      <View style={{ gap: 14 }}>
        {resolutions.map((res) => {
          const isPending = res.status === 'pending';
          const isApproved = res.status === 'approved';
          const isRejected = res.status === 'rejected';
          const isThisLoading = isResponding && activeRespondingId === res.id;
          const costFormatted = parseFloat(String(res.additional_cost || 0)).toLocaleString();

          return (
            <View
              key={res.id}
              style={[
                styles.resolutionCard,
                isPending
                  ? styles.cardPending
                  : isApproved
                  ? styles.cardApproved
                  : styles.cardRejected,
              ]}
            >
              <View className="flex-row items-start justify-between mb-2">
                <View className="flex-1 pr-3">
                  <Text className="text-sm font-NunitoBold text-gray-900 leading-5">
                    {res.description}
                  </Text>
                </View>
                <View className="items-end">
                  <Text className="text-base font-NunitoExtraBold text-gray-900">
                    +₦{costFormatted}
                  </Text>
                  <View
                    className={`px-2.5 py-0.5 rounded-full mt-1.5 ${
                      isApproved
                        ? 'bg-emerald-100'
                        : isPending
                        ? 'bg-amber-100'
                        : 'bg-red-100'
                    }`}
                  >
                    <Text
                      className={`text-[9px] font-NunitoBold uppercase ${
                        isApproved
                          ? 'text-emerald-800'
                          : isPending
                          ? 'text-amber-800'
                          : 'text-red-800'
                      }`}
                    >
                      {isApproved ? 'Approved' : isPending ? 'Awaiting Your Approval' : 'Declined'}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Action buttons if pending */}
              {isPending && (
                <View className="flex-row gap-2 mt-3 pt-3 border-t border-amber-100">
                  <TouchableOpacity
                    onPress={() => handlePromptApprove(res)}
                    disabled={isResponding}
                    activeOpacity={0.8}
                    className={`flex-1 flex-row items-center justify-center bg-emerald-600 py-2.5 rounded-xl ${
                      isResponding ? 'opacity-60' : ''
                    }`}
                  >
                    {isThisLoading ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <>
                        <CheckCircleIcon size={16} color="#FFFFFF" />
                        <Text className="text-white font-NunitoBold text-xs ml-1.5">
                          Approve (+₦{costFormatted})
                        </Text>
                      </>
                    )}
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => handlePromptReject(res)}
                    disabled={isResponding}
                    activeOpacity={0.7}
                    className={`flex-1 flex-row items-center justify-center bg-white border border-red-300 py-2.5 rounded-xl ${
                      isResponding ? 'opacity-60' : ''
                    }`}
                  >
                    <XCircleIcon size={16} color="#DC2626" />
                    <Text className="text-red-600 font-NunitoBold text-xs ml-1.5">
                      Decline
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          );
        })}
      </View>

      {/* Confirmation Modal */}
      <Modal
        visible={Boolean(confirmModalData)}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmModalData(null)}
        statusBarTranslucent
      >
        <View style={styles.modalBackdrop}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setConfirmModalData(null)}
          />

          <View style={styles.modalContent}>
            {/* Header Icon */}
            <View
              style={[
                styles.modalIconCircle,
                confirmModalData?.action === 'approve'
                  ? styles.modalIconCircleApprove
                  : styles.modalIconCircleReject,
              ]}
            >
              {confirmModalData?.action === 'approve' ? (
                <CheckCircleIcon size={32} color="#059669" />
              ) : (
                <ExclamationTriangleIcon size={32} color="#DC2626" />
              )}
            </View>

            {/* Title */}
            <Text style={styles.modalTitle}>
              {confirmModalData?.action === 'approve'
                ? 'Approve Extra Repair?'
                : 'Decline Extra Repair?'}
            </Text>

            {/* Subtitle / Details Card */}
            <View style={styles.modalDetailsCard}>
              <Text style={styles.modalItemTitle} numberOfLines={2}>
                {confirmModalData?.description}
              </Text>
              <Text style={styles.modalCostText}>
                +₦{confirmModalData?.cost}
              </Text>
            </View>

            <Text style={styles.modalBodyText}>
              {confirmModalData?.action === 'approve'
                ? 'This extra cost will be added to your estimated repair total and billed upon job completion.'
                : 'The specialist will skip this part and continue only with your originally approved repair scope.'}
            </Text>

            {/* Buttons */}
            <View style={styles.modalButtonRow}>
              <TouchableOpacity
                style={styles.modalCancelButton}
                onPress={() => setConfirmModalData(null)}
                activeOpacity={0.75}
              >
                <Text style={styles.modalCancelButtonText}>Go Back</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.modalConfirmButton,
                  confirmModalData?.action === 'approve'
                    ? styles.modalConfirmApprove
                    : styles.modalConfirmReject,
                ]}
                onPress={handleExecuteConfirm}
                activeOpacity={0.85}
              >
                <Text style={styles.modalConfirmButtonText}>
                  {confirmModalData?.action === 'approve' ? 'Yes, Approve' : 'Yes, Decline'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  resolutionCard: {
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
      },
      android: {
        elevation: 1.5,
      },
    }),
  },
  cardPending: {
    backgroundColor: '#FFFDF5',
    borderColor: '#FDE68A',
  },
  cardApproved: {
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
  },
  cardRejected: {
    backgroundColor: '#F9FAFB',
    borderColor: '#E5E7EB',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 22,
  },
  modalContent: {
    width: Math.min(SCREEN_WIDTH - 44, 380),
    backgroundColor: '#FFFFFF',
    borderRadius: 26,
    padding: 22,
    alignItems: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.2,
        shadowRadius: 18,
      },
      android: {
        elevation: 12,
      },
    }),
  },
  modalIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  modalIconCircleApprove: {
    backgroundColor: '#ECFDF5',
    borderWidth: 2,
    borderColor: '#A7F3D0',
  },
  modalIconCircleReject: {
    backgroundColor: '#FEF2F2',
    borderWidth: 2,
    borderColor: '#FECACA',
  },
  modalTitle: {
    fontSize: 18,
    fontFamily: 'NunitoExtraBold',
    color: '#111827',
    textAlign: 'center',
    marginBottom: 10,
  },
  modalDetailsCard: {
    width: '100%',
    backgroundColor: '#F9FAFB',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalItemTitle: {
    fontSize: 13,
    fontFamily: 'NunitoBold',
    color: '#374151',
    textAlign: 'center',
    marginBottom: 4,
  },
  modalCostText: {
    fontSize: 16,
    fontFamily: 'NunitoExtraBold',
    color: '#059669',
  },
  modalBodyText: {
    fontSize: 12,
    fontFamily: 'NunitoMedium',
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 17,
    marginBottom: 20,
    paddingHorizontal: 6,
  },
  modalButtonRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  modalCancelButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelButtonText: {
    fontSize: 13,
    fontFamily: 'NunitoBold',
    color: '#4B5563',
  },
  modalConfirmButton: {
    flex: 1.2,
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalConfirmApprove: {
    backgroundColor: '#059669',
  },
  modalConfirmReject: {
    backgroundColor: '#DC2626',
  },
  modalConfirmButtonText: {
    fontSize: 13,
    fontFamily: 'NunitoBold',
    color: '#FFFFFF',
  },
});
export default CustomerProblemResolutionsCard;
