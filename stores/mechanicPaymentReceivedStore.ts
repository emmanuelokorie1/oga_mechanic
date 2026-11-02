import { create } from 'zustand';

export interface MechanicPaymentReceivedData {
  orderId: string;
  amount: number | string;
  customerName?: string;
  vehicleSummary?: string;
  paymentMethod?: string;
}

interface MechanicPaymentReceivedState {
  isVisible: boolean;
  data: MechanicPaymentReceivedData | null;
  dismissedOrderIds: string[];

  showPaymentReceivedModal: (data: MechanicPaymentReceivedData) => void;
  hidePaymentReceivedModal: () => void;
  dismissPaymentModal: (orderId: string) => void;
  reset: () => void;
}

export const useMechanicPaymentReceivedStore = create<MechanicPaymentReceivedState>((set) => ({
  isVisible: false,
  data: null,
  dismissedOrderIds: [],

  showPaymentReceivedModal: (data) => {
    set({
      isVisible: true,
      data,
    });
  },

  hidePaymentReceivedModal: () => {
    set({ isVisible: false });
  },

  dismissPaymentModal: (orderId: string) => {
    set((state) => ({
      isVisible: false,
      data: null,
      dismissedOrderIds: [...state.dismissedOrderIds, String(orderId)],
    }));
  },

  reset: () => {
    set({
      isVisible: false,
      data: null,
      dismissedOrderIds: [],
    });
  },
}));
