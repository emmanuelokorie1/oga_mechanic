import { useEffect } from 'react';
import { usePathname, useLocalSearchParams } from 'expo-router';
import { useUserRepairRequests } from '@/hooks/useRepairRequests';
import { useActiveRoleProfile } from '@/hooks/useUserProfile';
import { useRepairCompletionStore } from '@/stores/repairCompletionStore';
import { useVehicleMakes } from '@/hooks/useVehicleMakes';

/**
 * useRepairCompletedWatcher
 * Watches user repair requests across the customer interface.
 * When a mechanic finishes work and status becomes "completed" (awaiting settlement),
 * this hook pops up CustomerRepairCompletedModal anywhere in the app to prompt
 * the user to review the invoice and settle payment.
 */
export const useRepairCompletedWatcher = () => {
  const pathname = usePathname();
  const params = useLocalSearchParams();
  const { isMechanic, isMerchant, isVehicleRental } = useActiveRoleProfile();
  const isCustomerRole = !isMechanic && !isMerchant && !isVehicleRental;

  const { data: userRequestsRes } = useUserRepairRequests(
    undefined,
    isCustomerRole,
    { refetchInterval: false }
  );

  const rawRequests = Array.isArray(userRequestsRes?.data)
    ? userRequestsRes.data
    : (userRequestsRes?.data?.results || userRequestsRes?.results || []);
  const hasCompletedRepair =
    isCustomerRole &&
    Array.isArray(rawRequests) &&
    rawRequests.some((r: any) => (r?.status || '').toLowerCase() === 'completed');

  const { data: vehicleMakes } = useVehicleMakes(hasCompletedRepair);

  useEffect(() => {
    if (!isCustomerRole || !userRequestsRes) return;

    const requests = Array.isArray(userRequestsRes?.data)
      ? userRequestsRes.data
      : (userRequestsRes?.data?.results || userRequestsRes?.results || []);

    if (!Array.isArray(requests) || requests.length === 0) return;

    const store = useRepairCompletionStore.getState();

    const isPaymentScreen =
      pathname?.toLowerCase().includes('payment') ||
      pathname?.toLowerCase().includes('/pay');

    // 1. If user is currently on any payment screen, ensure modal is closed and do not pop up
    if (isPaymentScreen) {
      if (store.isVisible) {
        store.hideCompletionModal();
      }
      return;
    }

    // 2. If modal is currently open, hide it if order has been settled / verified
    if (store.isVisible && store.orderId) {
      const activeOrder = requests.find((r: any) => String(r.id) === String(store.orderId));
      if (activeOrder) {
        const curStatus = (activeOrder.status || '').toLowerCase();
        if (curStatus === 'verified' || curStatus === 'verify_completed' || curStatus === 'cancelled') {
          store.hideCompletionModal();
          return;
        }
      }
    }

    // 3. Find any order currently marked as 'completed' (awaiting customer review & payment)
    const completedOrder = requests.find((r: any) => {
      const status = (r.status || '').toLowerCase();
      return status === 'completed' && !r.verify_completed_at;
    });

    if (completedOrder) {
      const orderId = String(completedOrder.id);

      // Check if user has already dismissed this order's modal during this session
      if (store.dismissedOrderIds.includes(orderId)) {
        return;
      }

      // If modal is already showing this order, do nothing
      if (store.isVisible && store.orderId === orderId) {
        return;
      }

      // If customer is already directly on the tracking screen for this order, do not interrupt
      const isAlreadyOnTracking =
        pathname?.includes('track-mechanic-order') &&
        (params?.orderId === orderId || params?.id === orderId);

      if (isAlreadyOnTracking) {
        return;
      }

      // Format mechanic name
      const mechanic = completedOrder.mechanic;
      const mechanicName = mechanic
        ? `${mechanic.first_name || ''} ${mechanic.last_name || ''}`.trim()
        : (completedOrder.mechanic_name || 'Specialist Mechanic');
      const mechanicPhone = mechanic?.phone_number || completedOrder.mechanic_phone || null;

      // Format vehicle summary
      const makeId = completedOrder.vehicle_make;
      const modelId = completedOrder.vehicle_model;
      let makeName = '';
      let modelName = '';
      if (typeof makeId === 'string' && isNaN(Number(makeId))) {
        makeName = makeId;
      } else if (vehicleMakes && makeId) {
        const found = vehicleMakes.find((m: any) => m.id?.toString() === makeId?.toString());
        makeName = found?.name || '';
      }
      if (typeof modelId === 'string' && isNaN(Number(modelId))) {
        modelName = modelId;
      } else if (vehicleMakes && makeId && modelId) {
        const foundMake = vehicleMakes.find((m: any) => m.id?.toString() === makeId?.toString());
        const foundModel = foundMake?.models?.find((m: any) => m.id?.toString() === modelId?.toString());
        modelName = foundModel?.name || '';
      }
      const year = completedOrder.vehicle_year ? `${completedOrder.vehicle_year} ` : '';
      const vehicleSummary = [year + makeName, modelName].filter(Boolean).join(' ').trim() || completedOrder.vehicle_name || 'Vehicle Service';

      // Total amount
      const totalAmount =
        completedOrder.total_amount ??
        completedOrder.estimated_cost ??
        completedOrder.final_cost ??
        completedOrder.actual_cost ??
        completedOrder.cost ??
        completedOrder.amount ??
        completedOrder.price;

      store.showCompletionModal({
        orderId,
        mechanicName,
        mechanicPhone,
        vehicleSummary,
        totalAmount,
        problemResolutions: completedOrder.problem_resolutions || [],
      });
    }
  }, [isCustomerRole, userRequestsRes, vehicleMakes, pathname, params?.orderId, params?.id]);
};

export default useRepairCompletedWatcher;
