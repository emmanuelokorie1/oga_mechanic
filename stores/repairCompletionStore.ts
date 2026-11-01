import { create } from 'zustand';

export interface RepairCompletionModalData {
  orderId: string;
  mechanicName?: string;
  mechanicPhone?: string;
  mechanicImage?: string;
  vehicleSummary?: string;
  totalAmount?: number | string;
  problemResolutions?: Array<string | { description?: string }>;
}

interface RepairCompletionStoreState {
  isVisible: boolean;
  orderId: string | null;
  mechanicName: string | null;
  mechanicPhone: string | null;
  mechanicImage: string | null;
  vehicleSummary: string | null;
  totalAmount: number | string | null;
  problemResolutions: Array<string | { description?: string }>;
  dismissedOrderIds: string[];

  showCompletionModal: (data: RepairCompletionModalData, force?: boolean) => void;
  hideCompletionModal: () => void;
  dismissOrder: (orderId: string) => void;
  reset: () => void;
}

export const useRepairCompletionStore = create<RepairCompletionStoreState>((set) => ({
  isVisible: false,
  orderId: null,
  mechanicName: null,
  mechanicPhone: null,
  mechanicImage: null,
  vehicleSummary: null,
  totalAmount: null,
  problemResolutions: [],
  dismissedOrderIds: [],

  showCompletionModal: (data, force = false) => {
    set((state) => {
      // Don't pop up again if the user explicitly dismissed this order in this session, unless forced
      if (!force && state.dismissedOrderIds.includes(data.orderId)) {
        return state;
      }
      return {
        isVisible: true,
        orderId: data.orderId,
        mechanicName: data.mechanicName || 'Specialist Mechanic',
        mechanicPhone: data.mechanicPhone || null,
        mechanicImage: data.mechanicImage || null,
        vehicleSummary: data.vehicleSummary || null,
        totalAmount: data.totalAmount || null,
        problemResolutions: data.problemResolutions || [],
      };
    });
  },

  hideCompletionModal: () => {
    set({ isVisible: false });
  },

  dismissOrder: (orderId) => {
    set((state) => ({
      isVisible: false,
      dismissedOrderIds: state.dismissedOrderIds.includes(orderId)
        ? state.dismissedOrderIds
        : [...state.dismissedOrderIds, orderId],
    }));
  },

  reset: () => {
    set({
      isVisible: false,
      orderId: null,
      mechanicName: null,
      mechanicPhone: null,
      mechanicImage: null,
      vehicleSummary: null,
      totalAmount: null,
      problemResolutions: [],
      dismissedOrderIds: [],
    });
  },
}));
