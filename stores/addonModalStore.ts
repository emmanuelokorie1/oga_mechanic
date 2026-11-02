import { create } from 'zustand';
import { ProblemResolution } from '@/lib/api/mechanic';

export interface CustomerAddonModalData {
  repairId: string;
  resolution: ProblemResolution | {
    id: string;
    description: string;
    additional_cost: string | number;
    status?: string;
    created_at?: string;
  };
  mechanicName?: string;
  currentEstimate?: string | number | null;
}

export interface MechanicDecisionModalData {
  repairId: string;
  resolutionId: string;
  action: 'approve' | 'reject' | 'decline' | string;
  resolutionDescription?: string;
  newEstimatedCost?: string | number | null;
  maxAllowedCost?: string | number | null;
}

interface AddonModalState {
  // Customer Modal State
  isCustomerModalVisible: boolean;
  customerData: CustomerAddonModalData | null;
  dismissedResolutionIds: string[];

  // Mechanic Modal State
  isMechanicModalVisible: boolean;
  mechanicData: MechanicDecisionModalData | null;

  // Actions
  showCustomerAddonModal: (data: CustomerAddonModalData) => void;
  hideCustomerAddonModal: () => void;
  dismissCustomerResolution: (resolutionId: string) => void;

  showMechanicDecisionModal: (data: MechanicDecisionModalData) => void;
  hideMechanicDecisionModal: () => void;

  reset: () => void;
}

export const useAddonModalStore = create<AddonModalState>((set) => ({
  isCustomerModalVisible: false,
  customerData: null,
  dismissedResolutionIds: [],

  isMechanicModalVisible: false,
  mechanicData: null,

  showCustomerAddonModal: (data) => {
    set((state) => {
      const resId = data.resolution?.id;
      if (resId && state.dismissedResolutionIds.includes(resId)) {
        return state;
      }
      return {
        isCustomerModalVisible: true,
        customerData: data,
      };
    });
  },

  hideCustomerAddonModal: () => {
    set({ isCustomerModalVisible: false });
  },

  dismissCustomerResolution: (resolutionId) => {
    set((state) => ({
      isCustomerModalVisible: false,
      dismissedResolutionIds: state.dismissedResolutionIds.includes(resolutionId)
        ? state.dismissedResolutionIds
        : [...state.dismissedResolutionIds, resolutionId],
    }));
  },

  showMechanicDecisionModal: (data) => {
    set({
      isMechanicModalVisible: true,
      mechanicData: data,
    });
  },

  hideMechanicDecisionModal: () => {
    set({ isMechanicModalVisible: false });
  },

  reset: () => {
    set({
      isCustomerModalVisible: false,
      customerData: null,
      dismissedResolutionIds: [],
      isMechanicModalVisible: false,
      mechanicData: null,
    });
  },
}));
