import { create } from 'zustand';

export interface ArrivalCodeModalData {
  orderId: string;
  otpCode: string;
  mechanicName?: string;
  mechanicPhone?: string;
  mechanicImage?: string;
  vehicleSummary?: string;
  serviceAddress?: string;
}

interface ArrivalCodeStoreState {
  isVisible: boolean;
  isVerified: boolean;
  orderId: string | null;
  otpCode: string | null;
  mechanicName: string | null;
  mechanicPhone: string | null;
  mechanicImage: string | null;
  vehicleSummary: string | null;
  serviceAddress: string | null;
  dismissedOrderIds: string[];
  verifiedOrderIds: string[];

  showArrivalModal: (data: ArrivalCodeModalData) => void;
  hideArrivalModal: () => void;
  markVerified: (orderId?: string) => void;
  dismissOrder: (orderId: string) => void;
  reset: () => void;
}

export const useArrivalCodeStore = create<ArrivalCodeStoreState>((set) => ({
  isVisible: false,
  isVerified: false,
  orderId: null,
  otpCode: null,
  mechanicName: null,
  mechanicPhone: null,
  mechanicImage: null,
  vehicleSummary: null,
  serviceAddress: null,
  dismissedOrderIds: [],
  verifiedOrderIds: [],

  showArrivalModal: (data) => {
    set((state) => {
      const orderIdStr = String(data.orderId);
      // Don't pop up again if the user dismissed this order or it is already verified
      if (
        state.dismissedOrderIds.includes(orderIdStr) ||
        state.verifiedOrderIds.includes(orderIdStr)
      ) {
        return state;
      }
      return {
        isVisible: true,
        isVerified: false,
        orderId: orderIdStr,
        otpCode: data.otpCode,
        mechanicName: data.mechanicName || 'Specialist Mechanic',
        mechanicPhone: data.mechanicPhone || null,
        mechanicImage: data.mechanicImage || null,
        vehicleSummary: data.vehicleSummary || null,
        serviceAddress: data.serviceAddress || null,
      };
    });
  },

  hideArrivalModal: () => {
    set({ isVisible: false, isVerified: false });
  },

  markVerified: (orderId?: string) => {
    set((state) => {
      const idsToAdd: string[] = [];
      if (orderId) idsToAdd.push(String(orderId));
      if (state.orderId) idsToAdd.push(String(state.orderId));

      const nextDismissed = [...state.dismissedOrderIds];
      const nextVerified = [...state.verifiedOrderIds];

      idsToAdd.forEach((id) => {
        if (!nextDismissed.includes(id)) nextDismissed.push(id);
        if (!nextVerified.includes(id)) nextVerified.push(id);
      });

      return {
        isVerified: true,
        dismissedOrderIds: nextDismissed,
        verifiedOrderIds: nextVerified,
      };
    });
  },

  dismissOrder: (orderId: string) => {
    set((state) => {
      const idStr = String(orderId);
      return {
        isVisible: false,
        isVerified: false,
        orderId: null,
        otpCode: null,
        dismissedOrderIds: state.dismissedOrderIds.includes(idStr)
          ? state.dismissedOrderIds
          : [...state.dismissedOrderIds, idStr],
      };
    });
  },

  reset: () => {
    set({
      isVisible: false,
      isVerified: false,
      orderId: null,
      otpCode: null,
      mechanicName: null,
      mechanicPhone: null,
      mechanicImage: null,
      vehicleSummary: null,
      serviceAddress: null,
      dismissedOrderIds: [],
      verifiedOrderIds: [],
    });
  },
}));
