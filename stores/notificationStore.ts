import { create } from 'zustand';
import Toast from 'react-native-toast-message';

let hideBannerTimer: ReturnType<typeof setTimeout> | null = null;

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error' | 'order' | 'chat';
  data?: any;
  timestamp: number;
}

interface NotificationState {
  isVisible: boolean;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error' | 'order' | 'chat';
  data?: any;
  
  // History for the modal
  recentNotifications: NotificationItem[];
  isHistoryModalVisible: boolean;
  
  showNotification: (title: string, message: string, type?: 'info' | 'success' | 'warning' | 'error' | 'order' | 'chat', data?: any) => void;
  hideNotification: () => void;
  toggleHistoryModal: (visible: boolean) => void;
  clearHistory: () => void;
  removeHistoryItem: (id: string) => void;
}

export const useNotificationStore = create<NotificationState>((set) => ({
  isVisible: false,
  title: '',
  message: '',
  type: 'info',
  data: null,
  
  recentNotifications: [],
  isHistoryModalVisible: false,
  
  showNotification: (title, message, type = 'info', data = null) => {
    const now = Date.now();
    const state = useNotificationStore.getState();

    // Deduplicate identical notifications arriving within 2.5s (e.g. duplicate WS events)
    const last = state.recentNotifications[0];
    if (
      last &&
      now - last.timestamp < 2500 &&
      last.title === title &&
      last.message === message
    ) {
      return;
    }

    // Dismiss any visible react-native-toast-message card so two banners never stack visually
    try {
      Toast.hide();
    } catch (_) {}

    const newItem: NotificationItem = {
      id: Math.random().toString(36).substring(7),
      title,
      message,
      type,
      data,
      timestamp: now,
    };

    set((prev) => {
      const newHistory = [newItem, ...prev.recentNotifications].slice(0, 20);
      return {
        isVisible: true,
        title,
        message,
        type,
        data,
        recentNotifications: newHistory,
      };
    });

    if (hideBannerTimer) {
      clearTimeout(hideBannerTimer);
    }
    hideBannerTimer = setTimeout(() => {
      set((prev) => {
        if (prev.title === title && prev.isVisible) {
          return { ...prev, isVisible: false };
        }
        return prev;
      });
      hideBannerTimer = null;
    }, 8000);
  },
  
  hideNotification: () => set({ isVisible: false }),
  toggleHistoryModal: (visible) => set({ isHistoryModalVisible: visible, isVisible: false }), // Hide banner when opening modal
  clearHistory: () => set({ recentNotifications: [] }),
  removeHistoryItem: (id) => set((state) => ({ 
    recentNotifications: state.recentNotifications.filter(n => n.id !== id) 
  })),
}));
