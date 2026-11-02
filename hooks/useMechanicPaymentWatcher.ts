import { useEffect, useRef } from 'react';
import { useRepairRequests } from '@/hooks/useRepairRequests';
import { useMechanicPaymentReceivedStore } from '@/stores/mechanicPaymentReceivedStore';
import { useActiveRoleProfile } from '@/hooks/useUserProfile';

/**
 * useMechanicPaymentWatcher
 * Automatically watches mechanic repair requests in the background.
 * When a customer payment completes and net earnings are credited,
 * this hook immediately presents the MechanicPaymentReceivedModal.
 */
export const useMechanicPaymentWatcher = () => {
  const { isMechanic } = useActiveRoleProfile();
  const { data: requestsRes } = useRepairRequests(undefined, isMechanic);
  const promptedIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!isMechanic || !requestsRes) return;

    const requests = Array.isArray(requestsRes?.data)
      ? requestsRes.data
      : (requestsRes?.data?.results || requestsRes?.results || []);

    if (!Array.isArray(requests) || requests.length === 0) return;

    const store = useMechanicPaymentReceivedStore.getState();

    // If modal is already showing, do nothing
    if (store.isVisible) return;

    // Find any order marked as completed/paid that hasn't been dismissed in this session
    const paidOrder = requests.find((r: any) => {
      const id = String(r.id);
      if (store.dismissedOrderIds.includes(id)) return false;
      if (promptedIdsRef.current.has(id)) return false;

      const s = (r.status || '').toLowerCase();
      const p = (r.payment_status || '').toLowerCase();
      // Only trigger when customer payment has genuinely settled / verified (NEVER for bare 'completed' repair work)
      const isPaid = p === 'paid' || s === 'verify_completed' || s === 'verified' || !!r.verify_completed_at;
      if (!isPaid) return false;

      // Filter to jobs completed/updated within the last 3 hours so historical jobs don't pop up
      const timeStr = r.updated_at || r.completed_at || r.created_at;
      if (timeStr) {
        const timeMs = new Date(timeStr).getTime();
        if (!isNaN(timeMs)) {
          const diffMs = Math.abs(Date.now() - timeMs);
          // If older than 3 hours, skip
          if (diffMs > 3 * 60 * 60 * 1000) {
            return false;
          }
        }
      }
      return true;
    });

    if (paidOrder) {
      const orderId = String(paidOrder.id);
      promptedIdsRef.current.add(orderId);

      const customer = paidOrder.customer;
      const customerName = customer?.first_name
        ? `${customer.first_name} ${customer.last_name || ''}`.trim()
        : paidOrder.customer_name || 'Valued Customer';

      const makeStr = typeof paidOrder.vehicle_make === 'object' ? paidOrder.vehicle_make?.name : paidOrder.vehicle_make;
      const modelStr = typeof paidOrder.vehicle_model === 'object' ? paidOrder.vehicle_model?.name : paidOrder.vehicle_model;
      const rawVeh = [
        paidOrder.vehicle_year,
        makeStr,
        modelStr,
      ].filter(Boolean).join(' ') || (typeof paidOrder.vehicle_name === 'string' ? paidOrder.vehicle_name : 'Vehicle Service');
      const vehicleSummary = typeof rawVeh === 'string' ? rawVeh : 'Vehicle Service';

      const amount =
        paidOrder.actual_cost ||
        paidOrder.estimated_cost ||
        paidOrder.amount ||
        0;

      store.showPaymentReceivedModal({
        orderId,
        amount,
        customerName,
        vehicleSummary,
        paymentMethod: paidOrder.payment_method === 'cash' ? 'Cash on Delivery' : 'Paystack Online',
      });
    }
  }, [requestsRes, isMechanic]);
};

export default useMechanicPaymentWatcher;
