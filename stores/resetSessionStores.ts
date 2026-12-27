import { useMechanicStore } from './mechanicStore';
import { useRegistrationStore } from './registrationStore';
import { useNotificationStore } from './notificationStore';
import { useArrivalCodeStore } from './arrivalCodeStore';
import { useRepairCompletionStore } from './repairCompletionStore';
import { useAddonModalStore } from './addonModalStore';
import { useIncomingOrderStore } from './incomingOrderStore';
import { useMechanicPaymentReceivedStore } from './mechanicPaymentReceivedStore';
import { useProfileStore } from '@/hooks/useProfileStore';

/**
 * Resets role-scoped ephemeral UI stores (safe to call on role switch and logout).
 */
export function resetRoleStores(): void {
  try {
    useMechanicStore.getState().reset();
    useArrivalCodeStore.getState().reset();
    useRepairCompletionStore.getState().reset();
    useAddonModalStore.getState().reset();
    useIncomingOrderStore.getState().reset();
    useMechanicPaymentReceivedStore.getState().reset();
    useProfileStore.getState().setIsProfileComplete(true);
    useProfileStore.getState().setIsNewSwitch(false);
  } catch (e) {
    if (__DEV__) {
      console.warn('[resetRoleStores] Warning:', e);
    }
  }
}

/**
 * Resets all session-scoped Zustand stores on full logout.
 */
export function resetAllSessionStores(): void {
  resetRoleStores();
  try {
    useRegistrationStore.getState().clearStepByStepData();
    useNotificationStore.getState().hideNotification();
    useNotificationStore.getState().clearHistory();
  } catch (e) {
    if (__DEV__) {
      console.warn('[resetAllSessionStores] Warning:', e);
    }
  }
}
