import { useMemo, useCallback } from 'react';
import { AppState } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import Toast from 'react-native-toast-message';
import useWebSocket, { WebSocketMessage } from './useWebSocket';
import { scheduleGenericNotification, scheduleSuccessNotification, formatBrandedNotificationCopy } from '../services/notificationService';
import { useNotificationStore } from '@/stores/notificationStore';
import { useArrivalCodeStore } from '@/stores/arrivalCodeStore';
import { useRepairCompletionStore } from '@/stores/repairCompletionStore';
import { useAddonModalStore } from '@/stores/addonModalStore';
import { useMechanicPaymentReceivedStore } from '@/stores/mechanicPaymentReceivedStore';
import { useIncomingOrderStore, formatIncomingMechanicOrder } from '@/stores/incomingOrderStore';
import { mechanicAPI } from '@/lib/api/mechanic';
import { userProfileKeys, useActiveRoleProfile } from './useUserProfile';
import { useProfileStore } from './useProfileStore';
import { playMechanicNotificationSound, playGeneralNotificationSound } from '../utils/sound';

// Module-level deduplication and throttling to prevent cascade of identical invalidations across hook instances
const lastInvalidationMap = new Map<string, number>();

function shouldThrottleInvalidation(key: string, cooldownMs: number = 1500): boolean {
  const now = Date.now();
  const last = lastInvalidationMap.get(key) || 0;
  if (now - last < cooldownMs) {
    return true; // Already invalidated within cooldown window
  }
  lastInvalidationMap.set(key, now);
  return false;
}

let lastSoundTimestamp = 0;
function playDebouncedMechanicSound(cooldownMs: number = 2500) {
  const now = Date.now();
  if (now - lastSoundTimestamp < cooldownMs) return;
  lastSoundTimestamp = now;
  playMechanicNotificationSound();
}

interface UseNotificationWebSocketOptions {
  onNewOrder?: (order: any) => void;
  onOrderRemoved?: (orderId: string) => void;
  onRepairUpdate?: (orderId: string | null, status: string, data: any) => void;
  enabled?: boolean;
  triggerPush?: boolean;
}

/**
 * Real-time notification hook.
 * Centralizes all support and system-wide notifications.
 *
 * Repair event type variants handled (backend may use either naming convention):
 *   Top-level WS event: repair_update | repair-update | repair_status | repair-status
 *   Nested inside notification.new / notification wrappers: same values in .notification_type or .type
 */
export const useNotificationWebSocket = ({
  onNewOrder,
  onOrderRemoved,
  onRepairUpdate,
  enabled = true,
  triggerPush = false,
}: UseNotificationWebSocketOptions) => {
  const queryClient = useQueryClient();
  const { isMechanic, isMerchant, isVehicleRental } = useActiveRoleProfile();
  const isCustomerRole = !isMechanic && !isMerchant && !isVehicleRental;

  const isUuidLike = (val?: string | null): boolean => {
    if (!val) return false;
    return /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(String(val).trim()) || String(val).length >= 26;
  };

  const extractOrderId = useCallback((data?: any): string | null => {
    if (!data) return null;
    const candidates = [
      data?.repair_request?.id,
      data?.data?.repair_request?.id,
      data?.related_object_id,
      data?.repair_request_id,
      data?.repair_id,
      data?.repair_request,
      data?.related_id,
      data?.order_id,
      data?.request_id,
      data?.data?.related_object_id,
      data?.data?.repair_request_id,
      data?.data?.repair_id,
      data?.data?.repair_request,
      data?.data?.related_id,
      data?.data?.order_id,
      data?.data?.request_id,
      data?.notification?.related_object_id,
      data?.notification?.repair_request_id,
      data?.notification?.repair_request,
      data?.notification?.related_id,
      data?.notification?.order_id,
      data?.order?.repair_request_id,
      data?.order?.id,
      data?.data?.id,
      data?.id,
    ].filter(Boolean);

    // Prioritize candidate matching a valid UUID string
    const uuidCandidate = candidates.find((c) => typeof c === 'string' && isUuidLike(c));
    if (uuidCandidate) return String(uuidCandidate);

    return candidates[0] ? (typeof candidates[0] === 'string' ? candidates[0] : candidates[0]?.id ? String(candidates[0].id) : null) : null;
  }, []);

  const resolveOrderPayload = useCallback((data: any) => {
    if (!data) return data;
    const rawPayload = data.repair_request || data.order || data.data?.order || data.data?.repair_request || data.data || data;
    const resolvedId = extractOrderId(data) || extractOrderId(rawPayload);
    if (rawPayload && typeof rawPayload === 'object') {
      const bestId = (resolvedId && isUuidLike(resolvedId))
        ? resolvedId
        : (isUuidLike(rawPayload.id) ? rawPayload.id : (resolvedId || rawPayload.id));
      return {
        ...rawPayload,
        repair_request_id: bestId,
        id: bestId,
        related_object_id: resolvedId,
      };
    }
    return rawPayload;
  }, [extractOrderId]);

  const extractRoomId = useCallback((data?: any): string | null => {
    const rawId =
      data?.room_id ||
      data?.roomId ||
      data?.chat_room_id ||
      data?.chatRoomId ||
      data?.data?.room_id ||
      data?.data?.roomId ||
      data?.notification?.room_id ||
      data?.notification?.roomId ||
      (data?.notification_type?.includes('chat') ? (data?.related_object_id || data?.related_id) : null) ||
      (data?.type?.includes('chat') ? (data?.related_object_id || data?.related_id) : null);
    return rawId ? String(rawId) : null;
  }, []);

  /**
   * Invalidate & actively refetch chat room list and open chat messages.
   */
  const invalidateChatCaches = useCallback((data?: any) => {
    queryClient.invalidateQueries({ queryKey: ['chatRooms'], refetchType: 'active' });
    const roomId = extractRoomId(data);
    if (roomId) {
      queryClient.invalidateQueries({ queryKey: ['chat-messages', String(roomId)], refetchType: 'active' });
    }
  }, [queryClient, extractRoomId]);

  /**
   * Safely resolve repair request lifecycle status string.
   * Rejects boolean envelope flags (e.g. status: true) and maps verbal status descriptions.
   */
  const resolveStatusString = useCallback((data?: any): string | null => {
    if (!data) return null;
    const candidates = [
      data?.repair_request?.status,
      data?.data?.repair_request?.status,
      data?.status,
      data?.order_status,
      data?.repair_status,
      data?.data?.status,
      data?.data?.order_status,
      data?.data?.repair_status,
      data?.notification?.status,
      data?.notification?.order_status,
      data?.notification?.repair_status,
      data?.order?.status,
    ];
    for (const c of candidates) {
      if (typeof c === 'string') {
        const clean = c.trim().toLowerCase();
        if (clean && clean !== 'true' && clean !== 'false' && clean !== 'success' && clean !== 'error' && clean !== 'ok') {
          return clean;
        }
      }
    }

    const title = String(data?.title || data?.data?.title || data?.notification?.title || '').toLowerCase();
    const msg = String(data?.message || data?.data?.message || data?.notification?.message || data?.body || '').toLowerCase();
    const type = String(data?.notification_type || data?.type || data?.data?.type || '').toLowerCase();

    const combined = `${title} ${msg} ${type}`;
    if (combined.includes('verify_completed') || combined.includes('job verified')) return 'verify_completed';
    if (combined.includes('verified') || combined.includes('otp verified') || combined.includes('code verified')) return 'verified';
    if (combined.includes('completed') || combined.includes('finished')) return 'completed';
    if (combined.includes('in_progress') || combined.includes('started work') || combined.includes('repair in progress')) return 'in_progress';
    if (combined.includes('arrived')) return 'arrived';
    if (combined.includes('in_transit') || combined.includes('on the way') || combined.includes('transit')) return 'in_transit';
    if (combined.includes('accepted') || combined.includes('confirmed')) return 'accepted';
    if (combined.includes('cancelled') || combined.includes('canceled')) return 'cancelled';
    if (combined.includes('declined') || combined.includes('rejected')) return 'declined';
    return null;
  }, []);

  /**
   * Discriminate genuine new incoming dispatch modal events from status updates.
   * Prevents updates (like "Repair Request Accepted") from suppressing toasts or spamming modals.
   */
  const isGenuineNewDispatch = useCallback((type: string = '', title: string = '', message: string = ''): boolean => {
    const t = type.toLowerCase();
    const tit = title.toLowerCase();
    const msg = message.toLowerCase();

    const isExplicitNewType =
      t === 'new_repair_request' ||
      t === 'new-repair-request' ||
      t === 'new_repair' ||
      t === 'new-repair' ||
      t === 'new_mechanic_request' ||
      t === 'new-mechanic-request' ||
      t === 'repair_broadcast' ||
      t === 'repair-broadcast' ||
      t === 'repair_request_broadcast' ||
      t === 'repair-request-broadcast' ||
      t === 'new_order' ||
      t === 'new-order';

    const hasNewTitle =
      tit.includes('new repair request') ||
      tit.includes('new mechanic order') ||
      tit.includes('new order nearby') ||
      tit.includes('new booking');

    if (!isExplicitNewType && !hasNewTitle) {
      return false;
    }

    const isUpdateText =
      t.includes('update') ||
      t.includes('accepted') ||
      t.includes('transit') ||
      t.includes('arrived') ||
      t.includes('progress') ||
      t.includes('complete') ||
      t.includes('verified') ||
      t.includes('cancel') ||
      tit.includes('update') ||
      tit.includes('accepted') ||
      tit.includes('transit') ||
      tit.includes('on the way') ||
      tit.includes('arrived') ||
      tit.includes('progress') ||
      tit.includes('complete') ||
      tit.includes('verified') ||
      tit.includes('cancel') ||
      msg.includes('accepted') ||
      msg.includes('transit') ||
      msg.includes('on the way') ||
      msg.includes('arrived') ||
      msg.includes('progress') ||
      msg.includes('complete') ||
      msg.includes('verified') ||
      msg.includes('cancel');

    return !isUpdateText;
  }, []);

  /**
   * Shared cache invalidation for any repair request status change.
   * Covers both list views and the specific order detail (tracking screen).
   */
  const invalidateRepairCaches = useCallback((data?: any) => {
    const inferredStatus = resolveStatusString(data);
    const orderId = extractOrderId(data);

    const VALID_STATUSES = ['pending', 'accepted', 'in_transit', 'arrived', 'in_progress', 'completed', 'verified', 'verify_completed', 'cancelled', 'declined'];
    // Lifecycle order — used to ignore late/out-of-order events that would move a job backwards
    const STATUS_RANK: Record<string, number> = {
      pending: 0, accepted: 1, in_transit: 2, arrived: 3, in_progress: 4,
      completed: 5, verified: 6, verify_completed: 6,
    };
    const TERMINAL_STATUSES = ['cancelled', 'declined'];

    if (orderId && inferredStatus && VALID_STATUSES.includes(inferredStatus)) {
      queryClient.setQueryData(['repair-request', String(orderId)], (oldData: any) => {
        if (!oldData) return oldData;
        const target = oldData.data && typeof oldData.data === 'object' ? oldData.data : oldData;
        const current = target?.status;
        const isDowngrade =
          !TERMINAL_STATUSES.includes(inferredStatus) &&
          current in STATUS_RANK &&
          inferredStatus in STATUS_RANK &&
          STATUS_RANK[inferredStatus] < STATUS_RANK[current];
        if (isDowngrade || TERMINAL_STATUSES.includes(current)) return oldData;

        const incomingObj = data?.repair_request || data?.order || data?.data?.repair_request || data?.data?.order || {};
        console.log(`⚡ [invalidateRepairCaches] Optimistically updating repair ${orderId}: '${current}' → '${inferredStatus}'`);
        return oldData.data && typeof oldData.data === 'object'
          ? { ...oldData, data: { ...oldData.data, ...incomingObj, status: inferredStatus } }
          : { ...oldData, ...incomingObj, status: inferredStatus };
      });
    }

    // Invalidate list queries for active queries across both customer and mechanic
    queryClient.invalidateQueries({ queryKey: ['user', 'repair-requests'], refetchType: 'active' });
    queryClient.invalidateQueries({ queryKey: ['mechanic', 'repair-requests'], refetchType: 'active' });
    if (isMechanic) {
      queryClient.invalidateQueries({ queryKey: ['mechanic', 'analytics'], refetchType: 'active' });
    }

    // On payment verification or verify_completed, sync wallet & earnings immediately
    if (inferredStatus === 'verify_completed' || inferredStatus === 'verified' || data?.repair_request?.payment_status === 'paid') {
      queryClient.invalidateQueries({ queryKey: ['wallet'], refetchType: 'active' });
      queryClient.invalidateQueries({ queryKey: ['earnings'], refetchType: 'active' });
    }

    // Invalidate detail queries cleanly
    if (orderId) {
      queryClient.invalidateQueries({ queryKey: ['repair-request', String(orderId)], refetchType: 'active' });
      queryClient.invalidateQueries({ queryKey: ['problem-resolutions', String(orderId)], refetchType: 'active' });
    } else {
      queryClient.invalidateQueries({ queryKey: ['repair-request'], refetchType: 'active' });
      queryClient.invalidateQueries({ queryKey: ['problem-resolutions'], refetchType: 'active' });
    }

    // Trigger onRepairUpdate callback
    if (onRepairUpdate) {
      onRepairUpdate(orderId, inferredStatus || '', data);
    }
  }, [queryClient, extractOrderId, onRepairUpdate, isMechanic, resolveStatusString]);

  /**
   * Invalidate order caches for Sellers, Vehicle Rentals, and Customers.
   */
  const invalidateOrderCaches = useCallback((data?: any) => {
    queryClient.invalidateQueries({ queryKey: ['orders'] });
    queryClient.invalidateQueries({ queryKey: ['merchant-analytics'] });
    const orderId = extractOrderId(data);
    if (orderId) {
      queryClient.invalidateQueries({ queryKey: ['order', String(orderId)] });
      queryClient.invalidateQueries({ queryKey: ['orderDetail', String(orderId)] });
      queryClient.invalidateQueries({ queryKey: ['orderStatus', String(orderId)] });
    }
  }, [queryClient, extractOrderId]);

  /**
   * Invalidate bidding caches for live auctions and bids.
   */
  const invalidateBiddingCaches = useCallback((data?: any) => {
    queryClient.invalidateQueries({ queryKey: ['productBids'] });
    queryClient.invalidateQueries({ queryKey: ['my-bids'] });
    queryClient.invalidateQueries({ queryKey: ['active-bidding-products'] });
    queryClient.invalidateQueries({ queryKey: ['biddingCarousel'] });
    const productId = data?.product_id || data?.productId || data?.data?.product_id;
    if (productId) {
      queryClient.invalidateQueries({ queryKey: ['productDetail', String(productId)] });
    }
  }, [queryClient]);

  /**
   * Invalidate profile caches whenever an account, KYC, or profile status changes.
   */
  const invalidateProfileCaches = useCallback(() => {
    if (shouldThrottleInvalidation('user-profile-caches', 3000)) {
      return;
    }
    queryClient.invalidateQueries({ queryKey: userProfileKeys.all, refetchType: 'active' });
    queryClient.invalidateQueries({ queryKey: ['primary-profile'], refetchType: 'active' });
    queryClient.invalidateQueries({ queryKey: ['merchant-analytics'], refetchType: 'active' });
    useProfileStore.getState().setIsProfileComplete(true);
  }, [queryClient]);

  const isProfileOrKycUpdate = useCallback((type: string = '', title: string = '', message: string = '') => {
    const t = type.toLowerCase();
    const tit = title.toLowerCase();
    const msg = message.toLowerCase();

    // STRICT: Only genuine KYC / profile status lifecycle changes
    // MUST NOT match mechanic repair requests, orders, or general notifications!
    return (
      t === 'kyc_approved' ||
      t === 'kyc_rejected' ||
      t === 'kyc_verified' ||
      t === 'kyc_update' ||
      t === 'kyc-update' ||
      t === 'nin_verification' ||
      t === 'nin_verified' ||
      t === 'account_approved' ||
      t === 'profile_completed' ||
      t === 'merchant_approved' ||
      t === 'mechanic_approved' ||
      tit.includes('kyc approved') ||
      tit.includes('kyc verified') ||
      tit.includes('nin verified') ||
      tit.includes('account approved') ||
      msg.includes('kyc has been approved') ||
      msg.includes('account has been approved') ||
      msg.includes('profile has been approved')
    );
  }, []);

  /**
   * Real-time eviction: immediately removes a taken or cancelled order
   * from the mechanic's active pending list in the local React Query cache,
   * without waiting for HTTPS network roundtrip.
   */
  const removeOrderFromPendingCache = useCallback((data?: any) => {
    const orderId = extractOrderId(data);
    if (!orderId) return;

    if (onOrderRemoved) {
      onOrderRemoved(orderId);
    }
    useIncomingOrderStore.getState().removeOrder(orderId);

    queryClient.setQueriesData(
      { queryKey: ['mechanic', 'repair-requests'] },
      (oldData: any) => {
        if (!oldData) return oldData;
        if (Array.isArray(oldData)) {
          return oldData.filter((item: any) => String(item.id) !== orderId);
        }
        if (Array.isArray(oldData.data)) {
          return {
            ...oldData,
            data: oldData.data.filter((item: any) => String(item.id) !== orderId),
          };
        }
        if (Array.isArray(oldData.results)) {
          return {
            ...oldData,
            results: oldData.results.filter((item: any) => String(item.id) !== orderId),
          };
        }
        return oldData;
      }
    );

    invalidateRepairCaches(data);
  }, [extractOrderId, onOrderRemoved, queryClient, invalidateRepairCaches]);

  /** Returns true if the event type string is any known repair update/status variant */
  const isRepairUpdateType = (type: string) =>
    type === 'repair_status' ||
    type === 'repair-status' ||
    type === 'repair_update' ||
    type === 'repair-update' ||
    type === 'repair_updated' ||
    type === 'repair-updated' ||
    type === 'repair_request_updated' ||
    type === 'repair-request-updated' ||
    type === 'request_updated' ||
    type === 'request-updated' ||
    type === 'repair_edited' ||
    type === 'repair-edited' ||
    type === 'order_updated' ||
    type === 'order-updated';

  const handleMechanicPaymentNotification = useCallback((notifData: any, orderIdCandidate?: string | null) => {
    if (!isMechanic) return;
    const rawOrder = notifData?.repair_request || notifData?.order || notifData?.data?.repair_request || notifData?.data || notifData;
    const targetOrderId = String(orderIdCandidate || extractOrderId(notifData) || rawOrder?.id || '');
    const amountVal = rawOrder?.actual_cost || rawOrder?.estimated_cost || rawOrder?.total_amount || rawOrder?.amount || notifData?.amount || 0;
    const custName = rawOrder?.customer?.first_name
      ? `${rawOrder.customer.first_name} ${rawOrder.customer.last_name || ''}`.trim()
      : rawOrder?.customer_name || 'Valued Customer';
    const makeStr = typeof rawOrder?.vehicle_make === 'object' ? rawOrder.vehicle_make?.name : rawOrder?.vehicle_make;
    const modelStr = typeof rawOrder?.vehicle_model === 'object' ? rawOrder.vehicle_model?.name : rawOrder?.vehicle_model;
    const rawVeh = [rawOrder?.vehicle_year, makeStr, modelStr].filter(Boolean).join(' ').trim() || (typeof rawOrder?.vehicle_name === 'string' ? rawOrder.vehicle_name : 'Vehicle Service');
    const vehSummary = typeof rawVeh === 'string' ? rawVeh : 'Vehicle Service';

    if ((!amountVal || Number(amountVal) <= 0) && targetOrderId) {
      mechanicAPI.getRepairRequestDetail(targetOrderId).then((res: any) => {
        const detail = res?.data || res;
        const freshAmount = detail?.actual_cost || detail?.total_amount || detail?.estimated_cost || amountVal;
        const freshCust = detail?.customer?.first_name
          ? `${detail.customer.first_name} ${detail.customer.last_name || ''}`.trim()
          : detail?.customer_name || custName;
        const detMake = typeof detail?.vehicle_make === 'object' ? detail.vehicle_make?.name : detail?.vehicle_make;
        const detModel = typeof detail?.vehicle_model === 'object' ? detail.vehicle_model?.name : detail?.vehicle_model;
        const rawDetVeh = [detail?.vehicle_year, detMake, detModel].filter(Boolean).join(' ').trim() || (typeof detail?.vehicle_name === 'string' ? detail.vehicle_name : vehSummary);
        const freshVeh = typeof rawDetVeh === 'string' ? rawDetVeh : vehSummary;

        useMechanicPaymentReceivedStore.getState().showPaymentReceivedModal({
          orderId: targetOrderId,
          amount: freshAmount,
          customerName: freshCust,
          vehicleSummary: freshVeh,
          paymentMethod: detail?.payment_method === 'cash' ? 'Cash on Delivery' : 'Paystack Online',
        });
      }).catch(() => {
        useMechanicPaymentReceivedStore.getState().showPaymentReceivedModal({
          orderId: targetOrderId,
          amount: amountVal,
          customerName: custName,
          vehicleSummary: vehSummary,
          paymentMethod: 'Paystack Online',
        });
      });
    } else {
      useMechanicPaymentReceivedStore.getState().showPaymentReceivedModal({
        orderId: targetOrderId,
        amount: amountVal,
        customerName: custName,
        vehicleSummary: vehSummary,
        paymentMethod: 'Paystack Online',
      });
    }
  }, [extractOrderId, isMechanic]);

  const handleRepairStatusChange = useCallback((data: WebSocketMessage) => {
    // 1. Play notification sound & haptics (debounced)
    playDebouncedMechanicSound();

    // 2. Extract status and order info safely (rejecting boolean status flags)
    const rawData = (data as any)?.data || data;
    const status: string = resolveStatusString(data) || '';
    const orderId = extractOrderId(data);

    // 3. Cache management (removeOrderFromPendingCache already invalidates caches)
    if (status && status !== 'pending') {
      removeOrderFromPendingCache(data);
    } else {
      invalidateRepairCaches(data);
    }

    // 4. Construct user-friendly, branded title & message
    const rawTitle = rawData?.title || (data as any)?.title;
    const rawMessage = rawData?.message || (data as any)?.message || rawData?.body;

    const isRawServerString =
      !rawTitle ||
      !rawMessage ||
      (typeof rawTitle === 'string' && rawTitle.includes('_')) ||
      (typeof rawMessage === 'string' && rawMessage.includes('_')) ||
      (typeof rawTitle === 'string' && rawTitle.toLowerCase().includes('in_transit')) ||
      (typeof rawMessage === 'string' && rawMessage.toLowerCase().includes('in_transit'));

    let title = rawTitle;
    let message = rawMessage;

    if (isRawServerString || status) {
      switch (status) {
        case 'accepted':
          title = 'Mechanic Confirmed ✅';
          message = 'A mechanic has accepted your repair order and is preparing to dispatch!';
          break;
        case 'in_transit':
        case 'on_the_way':
          title = 'Mechanic On The Way 🚗';
          message = 'Your specialist is currently heading to your location. E.T.A ~10-15 mins.';
          break;
        case 'arrived':
          title = 'Mechanic Arrived 📍';
          message = 'The mechanic has arrived at your location! Check your arrival code.';
          break;
        case 'in_progress':
          title = 'Repair In Progress 🔧';
          message = isMechanic 
            ? 'Repair is in progress. Complete work and mark finished when done.' 
            : 'The mechanic has started working on your vehicle.';
          break;
        case 'completed':
          title = isMechanic ? 'Repair Marked Complete 🏁' : 'Repair Completed 🎉';
          message = isMechanic 
            ? 'You marked the repair as completed. Waiting for customer to verify.' 
            : 'Your mechanic has finished the repair. Please inspect and verify completion.';
          break;
        case 'verify_completed':
        case 'verified':
          title = isMechanic ? 'Job Verified by Customer! 🎉' : 'Job Verified ✅';
          message = isMechanic 
            ? 'The customer has confirmed and verified your repair. Your payment is being processed!' 
            : 'You have confirmed the service completion. Tap to leave a review!';
          break;
        case 'cancelled':
          title = 'Order Cancelled';
          message = 'The repair request has been cancelled.';
          break;
        case 'declined':
          title = 'Request Declined';
          message = 'The repair request was declined.';
          break;
        default:
          if (isRawServerString) {
            title = String(rawTitle || 'Repair Order Update')
              .replace(/verify_completed/gi, 'Job Verified')
              .replace(/in_transit/gi, 'On The Way')
              .replace(/in_progress/gi, 'In Progress')
              .replace(/_/g, ' ')
              .replace(/\b\w/g, (l: string) => l.toUpperCase());
            message = String(
              rawMessage ||
                (status
                  ? `Repair request status updated to ${status.replace(/_/g, ' ')}.`
                  : 'Your repair request has been updated.')
            ).replace(/verify_completed/gi, 'verified').replace(/_/g, ' ');
          }
          break;
      }
    }

    const bannerPayload = {
      ...data,
      related_object_id: orderId,
      notification_type: 'repair_update',
      status,
    };

    // For customers: suppress in-app banner for verify_completed (they already see in-page confirmation and button changes to Give Review)
    // For mechanics: ALWAYS show the celebratory banner so they know the customer verified!
    const isCustomerVerifying = !isMechanic && (status === 'verify_completed' || status === 'verified');

    if (!isCustomerVerifying) {
      const bannerKey = `${orderId || ''}-${status || ''}-${title}`;
      if (!shouldThrottleInvalidation(`banner-${bannerKey}`, 2500)) {
        useNotificationStore.getState().showNotification(
          title,
          message,
          (status === 'verify_completed' || status === 'verified') ? 'success' : 'order',
          bannerPayload
        );
      }
    }

    // 5. Trigger Arrival Code Modal for Customer when mechanic arrives
    const isOtpAlreadyVerified = !!(
      rawData?.is_otp_verified ||
      (data as any)?.is_otp_verified ||
      data?.repair_request?.is_otp_verified
    );
    const isPastArrivedStatus = [
      'in_progress',
      'completed',
      'inspecting',
      'verified',
      'verify_completed',
      'cancelled',
      'declined',
    ].includes(status);

    const isArrivedEvent =
      isCustomerRole &&
      orderId &&
      !isOtpAlreadyVerified &&
      !isPastArrivedStatus &&
      !useArrivalCodeStore.getState().verifiedOrderIds.includes(String(orderId)) &&
      !useArrivalCodeStore.getState().dismissedOrderIds.includes(String(orderId)) &&
      (status === 'arrived' ||
        ((title?.toLowerCase().includes('arrived') || message?.toLowerCase().includes('arrived')) &&
          status !== 'in_progress' &&
          status !== 'completed'));

    if (isArrivedEvent) {
      const rawOtp = data?.repair_request?.otp_code || data?.otp_code || data?.data?.otp_code || data?.order?.otp_code;
      const mechName = data?.repair_request?.mechanic
        ? `${data.repair_request.mechanic.first_name || ''} ${data.repair_request.mechanic.last_name || ''}`.trim()
        : data?.mechanic_name || (data?.mechanic?.first_name ? `${data.mechanic.first_name} ${data.mechanic.last_name || ''}`.trim() : undefined);
      const mechPhone = data?.repair_request?.mechanic?.phone_number || data?.mechanic_phone || data?.mechanic?.phone_number;

      if (rawOtp) {
        useArrivalCodeStore.getState().showArrivalModal({
          orderId: String(orderId),
          otpCode: String(rawOtp),
          mechanicName: mechName,
          mechanicPhone: mechPhone,
        });
      } else {
        mechanicAPI.getRepairRequestDetail(String(orderId)).then((res: any) => {
          const detail = res?.data || res;
          const currentStore = useArrivalCodeStore.getState();
          if (
            currentStore.verifiedOrderIds.includes(String(orderId)) ||
            currentStore.dismissedOrderIds.includes(String(orderId)) ||
            detail?.is_otp_verified ||
            (detail?.status && detail.status !== 'arrived')
          ) {
            return;
          }
          if (detail?.otp_code) {
            useArrivalCodeStore.getState().showArrivalModal({
              orderId: String(orderId),
              otpCode: String(detail.otp_code),
              mechanicName: detail?.mechanic ? `${detail.mechanic.first_name || ''} ${detail.mechanic.last_name || ''}`.trim() : mechName,
              mechanicPhone: detail?.mechanic?.phone_number || mechPhone,
              serviceAddress: detail?.service_address,
            });
          }
        }).catch(() => {});
      }
    } else if (
      status === 'in_progress' || 
      status === 'completed' || 
      status === 'inspecting' ||
      isOtpAlreadyVerified
    ) {
      const resolvedOrderId = String(orderId || rawData?.id || data?.repair_request?.id || '');
      if (resolvedOrderId) {
        useArrivalCodeStore.getState().markVerified(resolvedOrderId);
      } else {
        useArrivalCodeStore.getState().markVerified();
      }

      // Trigger Repair Completed Prompt Modal for Customer
      const isCompletedEvent =
        !isMechanic &&
        orderId &&
        (status === 'completed' ||
          title?.toLowerCase().includes('completed') ||
          message?.toLowerCase().includes('finished the repair'));

      if (isCompletedEvent) {
        const rawOrder = data?.repair_request || data?.order || data?.data?.repair_request || data?.data || data;
        const vehicleSummary = [
          rawOrder?.vehicle_year,
          rawOrder?.vehicle_make,
          rawOrder?.vehicle_model,
        ].filter(Boolean).join(' ') || rawOrder?.vehicle_name;

        const totalAmount = rawOrder?.actual_cost || rawOrder?.total_amount || rawOrder?.estimated_cost;
        const mechanicName = rawOrder?.mechanic
          ? `${rawOrder.mechanic.first_name || ''} ${rawOrder.mechanic.last_name || ''}`.trim()
          : data?.mechanic_name || (data?.mechanic?.first_name ? `${data.mechanic.first_name} ${data.mechanic.last_name || ''}`.trim() : undefined);
        const mechanicPhone = rawOrder?.mechanic?.phone_number || data?.mechanic_phone || data?.mechanic?.phone_number;

        if (!totalAmount || !vehicleSummary) {
          mechanicAPI.getRepairRequestDetail(String(orderId)).then((res: any) => {
            const detail = res?.data || res;
            const detVehicle = [
              detail?.vehicle_year,
              detail?.vehicle_make,
              detail?.vehicle_model,
            ].filter(Boolean).join(' ') || detail?.vehicle_name || vehicleSummary;
            const detAmount = detail?.actual_cost || detail?.total_amount || detail?.estimated_cost || totalAmount;
            const detMech = detail?.mechanic ? `${detail.mechanic.first_name || ''} ${detail.mechanic.last_name || ''}`.trim() : mechanicName;
            useRepairCompletionStore.getState().showCompletionModal({
              orderId: String(orderId),
              mechanicName: detMech || 'Specialist Mechanic',
              mechanicPhone: detail?.mechanic?.phone_number || mechanicPhone,
              vehicleSummary: detVehicle,
              totalAmount: detAmount,
              problemResolutions: detail?.problem_resolutions || rawOrder?.problem_resolutions || [],
            });
          }).catch(() => {
            useRepairCompletionStore.getState().showCompletionModal({
              orderId: String(orderId),
              mechanicName: mechanicName || 'Specialist Mechanic',
              mechanicPhone: mechanicPhone,
              vehicleSummary,
              totalAmount,
              problemResolutions: rawOrder?.problem_resolutions || [],
            });
          });
        } else {
          useRepairCompletionStore.getState().showCompletionModal({
            orderId: String(orderId),
            mechanicName: mechanicName || 'Specialist Mechanic',
            mechanicPhone: mechanicPhone,
            vehicleSummary,
            totalAmount,
            problemResolutions: rawOrder?.problem_resolutions || [],
          });
        }
      }
    }

    // 6. Trigger Payment Received Celebration Modal for Mechanic when customer verifies payment
    const rawRR = data?.repair_request || data?.order || data?.data?.repair_request || data?.data || data;
    const isPaymentConfirmed =
      status === 'verify_completed' ||
      status === 'verified' ||
      data?.repair_request?.payment_status === 'paid' ||
      rawRR?.payment_status === 'paid' ||
      (data as any)?.payment_status === 'paid' ||
      (status === 'completed' && (
        rawRR?.payment_status === 'paid' ||
        data?.payment_status === 'paid' ||
        title.toLowerCase().includes('payment') ||
        message.toLowerCase().includes('payment') ||
        title.toLowerCase().includes('paid')
      )) ||
      title.toLowerCase().includes('payment received') ||
      title.toLowerCase().includes('payment verified') ||
      title.toLowerCase().includes('wallet credited') ||
      message.toLowerCase().includes('payment received') ||
      message.toLowerCase().includes('payment verified') ||
      message.toLowerCase().includes('credited to your wallet');

    if (isMechanic && isPaymentConfirmed) {
      handleMechanicPaymentNotification(data, orderId);
    }

    if (triggerPush) {
      if (status === 'verify_completed' || status === 'verified') {
        scheduleSuccessNotification(title, message, bannerPayload);
      } else {
        scheduleGenericNotification(title, message, bannerPayload);
      }
    }
  }, [extractOrderId, removeOrderFromPendingCache, invalidateRepairCaches, triggerPush, isMechanic, resolveStatusString]);

  // ── Real-time Zero-Endpoint Add-on Handlers (Problem Resolutions) ──────────
  const handleAddonRequested = useCallback((data: WebSocketMessage) => {
    const rawData = (data as any)?.data || data;
    const repairId = extractOrderId(rawData) || rawData?.repair_id;
    let resolution = rawData?.resolution || rawData?.data?.resolution || rawData?.problem_resolution;

    // If resolution object is not directly provided in payload (e.g. delivered via notification message string), parse it!
    if (!resolution) {
      const rawMsg = rawData?.message || rawData?.body || '';
      const matchDesc = rawMsg.match(/['"‘“]([^'"’“”]+)['"’“”]/);
      const matchCost =
        rawMsg.match(/costing\s+([\d,.]+)/i) ||
        rawMsg.match(/(?:NGN|₦)\s*([\d,.]+)/i) ||
        rawMsg.match(/([\d,.]+)\s*(?:NGN|₦)/i);

      resolution = {
        id: rawData?.resolution_id || rawData?.resolutionId || rawData?.related_id || `pending_${Date.now()}`,
        description: matchDesc ? matchDesc[1] : (rawData?.title || 'Additional part required'),
        additional_cost: matchCost ? matchCost[1].replace(/,/g, '') : (rawData?.cost || '0.00'),
        status: 'pending',
        created_at: new Date().toISOString(),
      };
    }

    if (!repairId) return;

    // 1. Direct Zero-Endpoint Cache Mutation: Inject newly added resolution immediately
    queryClient.setQueryData(['problem-resolutions', String(repairId)], (old: any) => {
      const existing = Array.isArray(old) ? old : [];
      if (existing.some((r: any) => r?.id === resolution.id)) {
        return existing;
      }
      return [...existing, resolution];
    });

    // Also update order detail cache if problem_resolutions is embedded
    queryClient.setQueryData(['repair-request', String(repairId)], (old: any) => {
      if (!old) return old;
      const base = old.data ? old.data : old;
      const existingList = Array.isArray(base.problem_resolutions) ? base.problem_resolutions : [];
      if (existingList.some((r: any) => r?.id === resolution.id)) {
        return old;
      }
      const updated = {
        ...base,
        problem_resolutions: [...existingList, resolution],
      };
      return old.data ? { ...old, data: updated } : updated;
    });

    // 2. Sound & Haptics
    playGeneralNotificationSound();

    // 3. For customer: trigger rich modal
    if (!isMechanic) {
      const mechanicName = rawData?.mechanic_name || (rawData?.mechanic?.first_name 
        ? `${rawData.mechanic.first_name} ${rawData.mechanic.last_name || ''}`.trim() 
        : undefined);

      useAddonModalStore.getState().showCustomerAddonModal({
        repairId: String(repairId),
        resolution,
        mechanicName,
      });

      // Background sync: Only fetch if resolution id was not provided in the WebSocket payload
      if (!resolution?.id || String(resolution.id).startsWith('pending_')) {
        mechanicAPI.getProblemResolutions(String(repairId)).then((resolutions) => {
          if (Array.isArray(resolutions) && resolutions.length > 0) {
            queryClient.setQueryData(['problem-resolutions', String(repairId)], resolutions);
            const pending = resolutions.filter((r: any) => r.status === 'pending');
            const latestPending = pending[pending.length - 1] || resolutions[resolutions.length - 1];
            if (latestPending) {
              useAddonModalStore.getState().showCustomerAddonModal({
                repairId: String(repairId),
                resolution: latestPending,
                mechanicName,
              });
            }
          }
        }).catch(() => {});
      }
    }
  }, [extractOrderId, isMechanic, queryClient]);

  const handleAddonDecided = useCallback((data: WebSocketMessage) => {
    const rawData = (data as any)?.data || data;
    const repairId = extractOrderId(rawData) || rawData?.repair_id;
    const resolutionId = rawData?.resolution_id || rawData?.resolve_id || rawData?.id;
    const action = String(rawData?.action || 'approve').toLowerCase();
    const newEstimatedCost = rawData?.new_estimated_cost;
    const maxAllowedCost = rawData?.max_allowed_cost;

    if (!repairId) return;

    // 1. Direct Zero-Endpoint Cache Mutation: update resolution status
    let resolutionDescription: string | undefined;
    queryClient.setQueryData(['problem-resolutions', String(repairId)], (old: any) => {
      if (!Array.isArray(old)) return old;
      return old.map((r: any) => {
        if (r?.id === resolutionId) {
          resolutionDescription = r?.description;
          return {
            ...r,
            status: action === 'approve' ? 'approved' : 'rejected',
          };
        }
        return r;
      });
    });

    // 2. Direct Zero-Endpoint Cache Mutation: update order budget on both ends
    queryClient.setQueryData(['repair-request', String(repairId)], (old: any) => {
      if (!old) return old;
      const base = old.data ? old.data : old;
      const updatedResolutions = Array.isArray(base.problem_resolutions)
        ? base.problem_resolutions.map((r: any) => {
            if (r?.id === resolutionId) {
              if (!resolutionDescription) resolutionDescription = r?.description;
              return { ...r, status: action === 'approve' ? 'approved' : 'rejected' };
            }
            return r;
          })
        : base.problem_resolutions;

      const updated = {
        ...base,
        estimated_cost: newEstimatedCost !== undefined ? newEstimatedCost : base.estimated_cost,
        max_allowed_cost: maxAllowedCost !== undefined ? maxAllowedCost : base.max_allowed_cost,
        problem_resolutions: updatedResolutions,
      };
      return old.data ? { ...old, data: updated } : updated;
    });

    // 3. Mechanic or Customer feedback
    if (isMechanic) {
      playMechanicNotificationSound();
      useAddonModalStore.getState().showMechanicDecisionModal({
        repairId: String(repairId),
        resolutionId: String(resolutionId),
        action,
        resolutionDescription: resolutionDescription || rawData?.description,
        newEstimatedCost,
        maxAllowedCost,
      });
    } else {
      // If customer is viewing the screen, close any open request modal for this resolution
      if (resolutionId) {
        useAddonModalStore.getState().dismissCustomerResolution(String(resolutionId));
      }
      playGeneralNotificationSound();
    }
  }, [isMechanic]);

  const dispatchIncomingOrder = useCallback((orderPayload: any) => {
    if (onNewOrder) onNewOrder(orderPayload);
    if (isMechanic) {
      const formatted = formatIncomingMechanicOrder(orderPayload);
      useIncomingOrderStore.getState().addOrder(formatted);
    }
  }, [onNewOrder, isMechanic]);

  const eventHandlers = useMemo(() => ({

    // ── New Order Events (Strictly role-guarded to active mechanics) ──────────
    new_repair_request: (data: WebSocketMessage) => {
      invalidateRepairCaches(data);
      if (!isMechanic) return;
      const orderPayload = resolveOrderPayload(data);
      dispatchIncomingOrder(orderPayload);
      playDebouncedMechanicSound();
      const notifData = data.notification || data.data || data;
      const title = notifData?.title || 'New Repair Request';
      const message = notifData?.message || notifData?.body || 'You have a new mechanic order nearby!';
      if (triggerPush) {
        scheduleGenericNotification(title, message, notifData);
      }
    },

    'new-repair-request': (data: WebSocketMessage) => {
      invalidateRepairCaches(data);
      if (!isMechanic) return;
      const orderPayload = resolveOrderPayload(data);
      dispatchIncomingOrder(orderPayload);
      playDebouncedMechanicSound();
      const notifData = data.notification || data.data || data;
      const title = notifData?.title || 'New Repair Request';
      const message = notifData?.message || notifData?.body || 'You have a new mechanic order nearby!';
      if (triggerPush) {
        scheduleGenericNotification(title, message, notifData);
      }
    },

    new_repair: (data: WebSocketMessage) => {
      invalidateRepairCaches(data);
      if (!isMechanic) return;
      const orderPayload = resolveOrderPayload(data);
      dispatchIncomingOrder(orderPayload);
      playDebouncedMechanicSound();
      const notifData = data.notification || data.data || data;
      const title = notifData?.title || 'New Repair Request';
      const message = notifData?.message || notifData?.body || 'You have a new mechanic order nearby!';
      if (triggerPush) {
        scheduleGenericNotification(title, message, notifData);
      }
    },

    'new-repair': (data: WebSocketMessage) => {
      invalidateRepairCaches(data);
      if (!isMechanic) return;
      const orderPayload = resolveOrderPayload(data);
      dispatchIncomingOrder(orderPayload);
      playDebouncedMechanicSound();
      const notifData = data.notification || data.data || data;
      const title = notifData?.title || 'New Repair Request';
      const message = notifData?.message || notifData?.body || 'You have a new mechanic order nearby!';
      if (triggerPush) {
        scheduleGenericNotification(title, message, notifData);
      }
    },

    repair_request: (data: WebSocketMessage) => {
      invalidateRepairCaches(data);
      const inferredStatus = resolveStatusString(data);
      if (!isMechanic) {
        if (inferredStatus) {
          handleRepairStatusChange(data);
        }
        return;
      }
      const orderPayload = resolveOrderPayload(data);
      dispatchIncomingOrder(orderPayload);
      playDebouncedMechanicSound();
      const notifData = data.notification || data.data || data;
      const title = notifData?.title || 'New Repair Request';
      const message = notifData?.message || notifData?.body || 'You have a new mechanic order nearby!';
      if (triggerPush) {
        scheduleGenericNotification(title, message, notifData);
      }
    },

    'repair-request': (data: WebSocketMessage) => {
      invalidateRepairCaches(data);
      const inferredStatus = resolveStatusString(data);
      if (!isMechanic) {
        if (inferredStatus) {
          handleRepairStatusChange(data);
        }
        return;
      }
      const orderPayload = resolveOrderPayload(data);
      dispatchIncomingOrder(orderPayload);
      playDebouncedMechanicSound();
      const notifData = data.notification || data.data || data;
      const title = notifData?.title || 'New Repair Request';
      const message = notifData?.message || notifData?.body || 'You have a new mechanic order nearby!';
      if (triggerPush) {
        scheduleGenericNotification(title, message, notifData);
      }
    },

    mechanic_request: (data: WebSocketMessage) => {
      invalidateRepairCaches(data);
      if (!isMechanic) return;
      const orderPayload = resolveOrderPayload(data);
      dispatchIncomingOrder(orderPayload);
      playDebouncedMechanicSound();
      const notifData = data.notification || data.data || data;
      const title = notifData?.title || 'New Repair Request';
      const message = notifData?.message || notifData?.body || 'You have a new mechanic order nearby!';
      if (triggerPush) {
        scheduleGenericNotification(title, message, notifData);
      }
    },

    'mechanic-request': (data: WebSocketMessage) => {
      invalidateRepairCaches(data);
      if (!isMechanic) return;
      const orderPayload = resolveOrderPayload(data);
      dispatchIncomingOrder(orderPayload);
      playDebouncedMechanicSound();
      const notifData = data.notification || data.data || data;
      const title = notifData?.title || 'New Repair Request';
      const message = notifData?.message || notifData?.body || 'You have a new mechanic order nearby!';
      if (triggerPush) {
        scheduleGenericNotification(title, message, notifData);
      }
    },

    new_mechanic_request: (data: WebSocketMessage) => {
      invalidateRepairCaches(data);
      if (!isMechanic) return;
      const orderPayload = resolveOrderPayload(data);
      dispatchIncomingOrder(orderPayload);
      playDebouncedMechanicSound();
      const notifData = data.notification || data.data || data;
      const title = notifData?.title || 'New Repair Request';
      const message = notifData?.message || notifData?.body || 'You have a new mechanic order nearby!';
      if (triggerPush) {
        scheduleGenericNotification(title, message, notifData);
      }
    },

    'new-mechanic-request': (data: WebSocketMessage) => {
      invalidateRepairCaches(data);
      if (!isMechanic) return;
      const orderPayload = resolveOrderPayload(data);
      dispatchIncomingOrder(orderPayload);
      playDebouncedMechanicSound();
      const notifData = data.notification || data.data || data;
      const title = notifData?.title || 'New Repair Request';
      const message = notifData?.message || notifData?.body || 'You have a new mechanic order nearby!';
      if (triggerPush) {
        scheduleGenericNotification(title, message, notifData);
      }
    },

    repair_created: (data: WebSocketMessage) => {
      invalidateRepairCaches(data);
      if (!isMechanic) return;
      const orderPayload = resolveOrderPayload(data);
      dispatchIncomingOrder(orderPayload);
      playDebouncedMechanicSound();
      const notifData = data.notification || data.data || data;
      const title = notifData?.title || 'New Repair Request';
      const message = notifData?.message || notifData?.body || 'You have a new mechanic order nearby!';
      if (triggerPush) {
        scheduleGenericNotification(title, message, notifData);
      }
    },

    'repair-created': (data: WebSocketMessage) => {
      invalidateRepairCaches(data);
      if (!isMechanic) return;
      const orderPayload = resolveOrderPayload(data);
      dispatchIncomingOrder(orderPayload);
      playDebouncedMechanicSound();
      const notifData = data.notification || data.data || data;
      const title = notifData?.title || 'New Repair Request';
      const message = notifData?.message || notifData?.body || 'You have a new mechanic order nearby!';
      if (triggerPush) {
        scheduleGenericNotification(title, message, notifData);
      }
    },

    request_created: (data: WebSocketMessage) => {
      invalidateRepairCaches(data);
      if (!isMechanic) return;
      const orderPayload = resolveOrderPayload(data);
      dispatchIncomingOrder(orderPayload);
      playDebouncedMechanicSound();
      const notifData = data.notification || data.data || data;
      const title = notifData?.title || 'New Repair Request';
      const message = notifData?.message || notifData?.body || 'You have a new mechanic order nearby!';
      if (triggerPush) {
        scheduleGenericNotification(title, message, notifData);
      }
    },

    'request-created': (data: WebSocketMessage) => {
      invalidateRepairCaches(data);
      if (!isMechanic) return;
      const orderPayload = resolveOrderPayload(data);
      dispatchIncomingOrder(orderPayload);
      playDebouncedMechanicSound();
      const notifData = data.notification || data.data || data;
      const title = notifData?.title || 'New Repair Request';
      const message = notifData?.message || notifData?.body || 'You have a new mechanic order nearby!';
      if (triggerPush) {
        scheduleGenericNotification(title, message, notifData);
      }
    },

    repair_broadcast: (data: WebSocketMessage) => {
      invalidateRepairCaches(data);
      if (!isMechanic) return;
      const orderPayload = resolveOrderPayload(data);
      dispatchIncomingOrder(orderPayload);
      playDebouncedMechanicSound();
      const notifData = data.notification || data.data || data;
      const title = notifData?.title || 'New Repair Request';
      const message = notifData?.message || notifData?.body || 'You have a new mechanic order nearby!';
      if (triggerPush) {
        scheduleGenericNotification(title, message, notifData);
      }
    },

    'repair-broadcast': (data: WebSocketMessage) => {
      invalidateRepairCaches(data);
      if (!isMechanic) return;
      const orderPayload = resolveOrderPayload(data);
      dispatchIncomingOrder(orderPayload);
      playDebouncedMechanicSound();
      const notifData = data.notification || data.data || data;
      const title = notifData?.title || 'New Repair Request';
      const message = notifData?.message || notifData?.body || 'You have a new mechanic order nearby!';
      if (triggerPush) {
        scheduleGenericNotification(title, message, notifData);
      }
    },

    repair_request_broadcast: (data: WebSocketMessage) => {
      invalidateRepairCaches(data);
      if (!isMechanic) return;
      const orderPayload = resolveOrderPayload(data);
      dispatchIncomingOrder(orderPayload);
      playDebouncedMechanicSound();
      const notifData = data.notification || data.data || data;
      const title = notifData?.title || 'New Repair Request';
      const message = notifData?.message || notifData?.body || 'You have a new mechanic order nearby!';
      if (triggerPush) {
        scheduleGenericNotification(title, message, notifData);
      }
    },

    'repair-request-broadcast': (data: WebSocketMessage) => {
      invalidateRepairCaches(data);
      if (!isMechanic) return;
      const orderPayload = resolveOrderPayload(data);
      dispatchIncomingOrder(orderPayload);
      playDebouncedMechanicSound();
      const notifData = data.notification || data.data || data;
      const title = notifData?.title || 'New Repair Request';
      const message = notifData?.message || notifData?.body || 'You have a new mechanic order nearby!';
      if (triggerPush) {
        scheduleGenericNotification(title, message, notifData);
      }
    },

    new_order: (data: WebSocketMessage) => {
      if (isMechanic) {
        invalidateRepairCaches(data);
        const orderPayload = resolveOrderPayload(data);
        dispatchIncomingOrder(orderPayload);
        playDebouncedMechanicSound();
        const notifData = data.notification || data.data || data;
        if (triggerPush) {
          scheduleGenericNotification(notifData?.title || 'New Repair Request', notifData?.message || 'You have a new mechanic order nearby!', notifData);
        }
      } else if (isMerchant || isVehicleRental) {
        invalidateOrderCaches(data);
        const orderPayload = resolveOrderPayload(data);
        dispatchIncomingOrder(orderPayload);
        playDebouncedMechanicSound();
        const notifData = data.notification || data.data || data;
        const title = notifData?.title || 'New Order';
        const message = notifData?.message || notifData?.body || 'A new order has been placed.';
        if (!onNewOrder) {
          useNotificationStore.getState().showNotification(title, message, 'order', notifData);
        }
        if (triggerPush) {
          scheduleGenericNotification(title, message, notifData);
        }
      } else {
        // Primary user / Customer: silently invalidate caches without dispatching incoming seller/mechanic orders
        invalidateOrderCaches(data);
      }
    },

    'new-order': (data: WebSocketMessage) => {
      if (isMechanic) {
        invalidateRepairCaches(data);
        const orderPayload = resolveOrderPayload(data);
        dispatchIncomingOrder(orderPayload);
        playDebouncedMechanicSound();
        const notifData = data.notification || data.data || data;
        if (triggerPush) {
          scheduleGenericNotification(notifData?.title || 'New Repair Request', notifData?.message || 'You have a new mechanic order nearby!', notifData);
        }
      } else if (isMerchant || isVehicleRental) {
        invalidateOrderCaches(data);
        const orderPayload = resolveOrderPayload(data);
        if (onNewOrder) onNewOrder(orderPayload);
        playDebouncedMechanicSound();
        const notifData = data.notification || data.data || data;
        const title = notifData?.title || 'New Order';
        const message = notifData?.message || notifData?.body || 'A new order has been placed.';
        if (!onNewOrder) {
          useNotificationStore.getState().showNotification(title, message, 'order', notifData);
        }
        if (triggerPush) {
          scheduleGenericNotification(title, message, notifData);
        }
      } else {
        invalidateOrderCaches(data);
      }
    },

    // ── Seller & Vehicle Rental Order Updates ────────────────────────────────
    order_update: (data: WebSocketMessage) => {
      invalidateOrderCaches(data);
    },
    'order-update': (data: WebSocketMessage) => {
      invalidateOrderCaches(data);
    },
    order_status: (data: WebSocketMessage) => {
      invalidateOrderCaches(data);
    },
    'order-status': (data: WebSocketMessage) => {
      invalidateOrderCaches(data);
    },
    order_shipped: (data: WebSocketMessage) => {
      invalidateOrderCaches(data);
      if (triggerPush) {
        scheduleSuccessNotification('Order Shipped', 'Your order is on the way!', data);
        useNotificationStore.getState().showNotification('Order Shipped', 'Your order is on the way!', 'order', data);
      }
    },
    order_delivered: (data: WebSocketMessage) => {
      invalidateOrderCaches(data);
      if (triggerPush) {
        scheduleSuccessNotification('Order Delivered', 'Your order has been delivered!', data);
        useNotificationStore.getState().showNotification('Order Delivered', 'Your order has been delivered!', 'success', data);
      }
    },
    order_cancelled: (data: WebSocketMessage) => {
      invalidateOrderCaches(data);
      if (triggerPush) {
        scheduleGenericNotification('Order Cancelled', 'An order has been cancelled.', data);
        useNotificationStore.getState().showNotification('Order Cancelled', 'An order has been cancelled.', 'info', data);
      }
    },
    rental_booked: (data: WebSocketMessage) => {
      invalidateOrderCaches(data);
      playDebouncedMechanicSound();
      if (triggerPush) {
        scheduleGenericNotification('Rental Booking', 'A new vehicle rental booking was received!', data);
        useNotificationStore.getState().showNotification('Rental Booking', 'A new vehicle rental booking was received!', 'order', data);
      }
    },
    rental_update: (data: WebSocketMessage) => {
      invalidateOrderCaches(data);
    },
    'rental-update': (data: WebSocketMessage) => {
      invalidateOrderCaches(data);
    },

    // ── Bidding Events ────────────────────────────────────────────────────────
    bid_placed: (data: WebSocketMessage) => {
      invalidateBiddingCaches(data);
      if (triggerPush) {
        scheduleGenericNotification('New Bid Placed', 'A new bid was placed on an auction.', data);
        useNotificationStore.getState().showNotification('New Bid Placed', 'A new bid was placed on an auction.', 'info', data);
      }
    },
    new_bid: (data: WebSocketMessage) => {
      invalidateBiddingCaches(data);
      if (triggerPush) {
        scheduleGenericNotification('New Bid', 'A new bid was submitted.', data);
        useNotificationStore.getState().showNotification('New Bid', 'A new bid was submitted.', 'info', data);
      }
    },
    bid_updated: (data: WebSocketMessage) => {
      invalidateBiddingCaches(data);
    },
    bid_accepted: (data: WebSocketMessage) => {
      invalidateBiddingCaches(data);
      if (triggerPush) {
        scheduleSuccessNotification('Bid Accepted', 'Your bid has been accepted by the seller!', data);
        useNotificationStore.getState().showNotification('Bid Accepted', 'Your bid has been accepted by the seller!', 'success', data);
      }
    },
    bid_rejected: (data: WebSocketMessage) => {
      invalidateBiddingCaches(data);
      if (triggerPush) {
        scheduleGenericNotification('Bid Rejected', 'Your bid was not accepted.', data);
        useNotificationStore.getState().showNotification('Bid Rejected', 'Your bid was not accepted.', 'info', data);
      }
    },

    // ── Repair Status & Edit Update Events (top-level, ALL naming variants) ───
    // Django Channels contract: repair_request.update
    'repair_request.update': handleRepairStatusChange,
    'repair_request_update': handleRepairStatusChange,
    'repair-request.update': handleRepairStatusChange,
    'repair-request-update': handleRepairStatusChange,
    repair_update: handleRepairStatusChange,
    'repair-update': handleRepairStatusChange,
    repair_updated: handleRepairStatusChange,
    'repair-updated': handleRepairStatusChange,
    repair_request_updated: handleRepairStatusChange,
    'repair-request-updated': handleRepairStatusChange,
    request_updated: handleRepairStatusChange,
    'request-updated': handleRepairStatusChange,
    repair_edited: handleRepairStatusChange,
    'repair-edited': handleRepairStatusChange,
    order_updated: handleRepairStatusChange,
    'order-updated': handleRepairStatusChange,
    repair_status: handleRepairStatusChange,
    'repair-status': handleRepairStatusChange,
    repair_accepted: handleRepairStatusChange,
    'repair-accepted': handleRepairStatusChange,
    repair_in_transit: handleRepairStatusChange,
    'repair-in-transit': handleRepairStatusChange,
    repair_arrived: handleRepairStatusChange,
    'repair-arrived': handleRepairStatusChange,
    repair_in_progress: handleRepairStatusChange,
    'repair-in-progress': handleRepairStatusChange,
    repair_request_in_progress: handleRepairStatusChange,
    'repair-request-in-progress': handleRepairStatusChange,
    repair_completed: handleRepairStatusChange,
    'repair-completed': handleRepairStatusChange,
    verify_completed: handleRepairStatusChange,
    'verify-completed': handleRepairStatusChange,
    repair_verify_completed: handleRepairStatusChange,
    'repair-verify-completed': handleRepairStatusChange,
    repair_verified: handleRepairStatusChange,
    'repair-verified': handleRepairStatusChange,
    job_verified: handleRepairStatusChange,
    'job-verified': handleRepairStatusChange,
    order_accepted: handleRepairStatusChange,
    'order-accepted': handleRepairStatusChange,
    repair_request_status: handleRepairStatusChange,
    'repair-request-status': handleRepairStatusChange,
    status_update: handleRepairStatusChange,
    'status-update': handleRepairStatusChange,
    repair_status_update: handleRepairStatusChange,
    'repair-status-update': handleRepairStatusChange,

    // ── Payment Verification & Settlement Events ──────────────────────────────
    'payment.successful': handleRepairStatusChange,
    'payment_successful': handleRepairStatusChange,
    'payment.success': handleRepairStatusChange,
    'payment_success': handleRepairStatusChange,
    'payment.received': handleRepairStatusChange,
    'payment_received': handleRepairStatusChange,
    'payment.verified': handleRepairStatusChange,
    'payment_verified': handleRepairStatusChange,
    'payment.completed': handleRepairStatusChange,
    'payment_completed': handleRepairStatusChange,
    payment: handleRepairStatusChange,
    'repair_request.paid': handleRepairStatusChange,
    'repair_request_paid': handleRepairStatusChange,
    'repair_request.payment_verified': handleRepairStatusChange,
    'repair_request_payment_verified': handleRepairStatusChange,

    // ── Real-time Add-on (Problem Resolution) Lifecycle ──────────────────────
    'repair_request.addon_requested': handleAddonRequested,
    'repair_request_addon_requested': handleAddonRequested,
    addon_requested: handleAddonRequested,
    'addon-requested': handleAddonRequested,

    'repair_request.addon_decided': handleAddonDecided,
    'repair_request_addon_decided': handleAddonDecided,
    addon_decided: handleAddonDecided,
    'addon-decided': handleAddonDecided,

    // ── OTP & Arrival Verification Events ─────────────────────────────────────
    otp_verified: (data: WebSocketMessage) => {
      invalidateRepairCaches(data);
      useArrivalCodeStore.getState().markVerified();
    },
    'otp-verified': (data: WebSocketMessage) => {
      invalidateRepairCaches(data);
      useArrivalCodeStore.getState().markVerified();
    },
    repair_otp_verified: (data: WebSocketMessage) => {
      invalidateRepairCaches(data);
      useArrivalCodeStore.getState().markVerified();
    },
    'repair-otp-verified': (data: WebSocketMessage) => {
      invalidateRepairCaches(data);
      useArrivalCodeStore.getState().markVerified();
    },
    arrival_verified: (data: WebSocketMessage) => {
      invalidateRepairCaches(data);
      useArrivalCodeStore.getState().markVerified();
    },
    'arrival-verified': (data: WebSocketMessage) => {
      invalidateRepairCaches(data);
      useArrivalCodeStore.getState().markVerified();
    },
    code_verified: (data: WebSocketMessage) => {
      invalidateRepairCaches(data);
      useArrivalCodeStore.getState().markVerified();
    },
    'code-verified': (data: WebSocketMessage) => {
      invalidateRepairCaches(data);
      useArrivalCodeStore.getState().markVerified();
    },

    // ── Real-time Job Taken / Removed by Another Mechanic ─────────────────────
    repair_taken: (data: WebSocketMessage) => {
      removeOrderFromPendingCache(data);
    },
    'repair-taken': (data: WebSocketMessage) => {
      removeOrderFromPendingCache(data);
    },
    order_taken: (data: WebSocketMessage) => {
      removeOrderFromPendingCache(data);
    },
    'order-taken': (data: WebSocketMessage) => {
      removeOrderFromPendingCache(data);
    },
    repair_request_removed: (data: WebSocketMessage) => {
      removeOrderFromPendingCache(data);
    },
    'repair-request-removed': (data: WebSocketMessage) => {
      removeOrderFromPendingCache(data);
    },
    repair_assigned: (data: WebSocketMessage) => {
      removeOrderFromPendingCache(data);
    },

    // ── Customer Cancellation Event ───────────────────────────────────────────
    // Fires when a customer cancels an active repair request.
    repair_cancelled: (data: WebSocketMessage) => {
      removeOrderFromPendingCache(data);
      if (triggerPush) {
        scheduleGenericNotification(
          'Job Cancelled',
          'A customer has cancelled their repair request.',
          data
        );
        useNotificationStore.getState().showNotification(
          'Job Cancelled',
          'A customer has cancelled their repair request.',
          'info',
          data
        );
      }
    },
    'repair-cancelled': (data: WebSocketMessage) => {
      removeOrderFromPendingCache(data);
      if (triggerPush) {
        scheduleGenericNotification(
          'Job Cancelled',
          'A customer has cancelled their repair request.',
          data
        );
        useNotificationStore.getState().showNotification(
          'Job Cancelled',
          'A customer has cancelled their repair request.',
          'info',
          data
        );
      }
    },


    // ── Support/Chat Events ───────────────────────────────────────────────────
    chat_message: (data: WebSocketMessage) => {
      queryClient.refetchQueries({ queryKey: ['support-conversations'] });
      queryClient.refetchQueries({ queryKey: ['support-messages'] });
      invalidateChatCaches(data);
      playGeneralNotificationSound();
    },
    new_message: (data: WebSocketMessage) => {
      queryClient.refetchQueries({ queryKey: ['support-conversations'] });
      invalidateChatCaches(data);
      playGeneralNotificationSound();
    },
    support_update: () => queryClient.refetchQueries({ queryKey: ['support-conversations'] }),

    // ── Canonical Backend Notification Events ─────────────────────────────────
    'notification.count': () => {
      queryClient.invalidateQueries({ queryKey: userProfileKeys.notifications(), refetchType: 'active' });
    },
    'notification.count_update': (_data: any) => {
      queryClient.invalidateQueries({ queryKey: userProfileKeys.notifications(), refetchType: 'active' });
    },

    // Top-level account & KYC approval events
    profile_approved: () => invalidateProfileCaches(),
    'profile-approved': () => invalidateProfileCaches(),
    account_approved: () => invalidateProfileCaches(),
    'account-approved': () => invalidateProfileCaches(),
    merchant_approved: () => invalidateProfileCaches(),
    'merchant-approved': () => invalidateProfileCaches(),
    mechanic_approved: () => invalidateProfileCaches(),
    'mechanic-approved': () => invalidateProfileCaches(),
    kyc_approved: () => invalidateProfileCaches(),
    'kyc-approved': () => invalidateProfileCaches(),
    kyc_update: () => invalidateProfileCaches(),
    'kyc-update': () => invalidateProfileCaches(),
    kyc_verified: () => invalidateProfileCaches(),
    'kyc-verified': () => invalidateProfileCaches(),

    // Notification wrapper — nested .type field may be any of the repair variants
    'notification.new': (data: WebSocketMessage) => {
      const notifData = data.notification || data.data || data;
      if (notifData) {
        const rawTitle = notifData.title || 'Notification';
        const rawMessage = notifData.message || notifData.body || notifData.description || 'You have a new update';
        const type: string = notifData.notification_type || notifData.type || '';
        const orderId = extractOrderId(notifData) || extractOrderId(data);
        const resolvedStatus = resolveStatusString(notifData) || resolveStatusString(data);

        // Intercept real-time addon (problem resolution) events inside notification payload
        const isAddonDecidedEvent =
          type.includes('addon_decided') ||
          type.includes('addon-decided') ||
          rawTitle.toLowerCase().includes('add-on approved') ||
          rawTitle.toLowerCase().includes('add-on declined') ||
          rawTitle.toLowerCase().includes('addon approved') ||
          rawTitle.toLowerCase().includes('addon declined') ||
          rawMessage.toLowerCase().includes('approved your add-on') ||
          rawMessage.toLowerCase().includes('declined your add-on') ||
          rawMessage.toLowerCase().includes('approved the add-on') ||
          rawMessage.toLowerCase().includes('declined the add-on');

        if (isAddonDecidedEvent) {
          handleAddonDecided(notifData);
          return;
        }

        const isAddonRequestedEvent =
          type.includes('addon') ||
          type.includes('add_on') ||
          rawTitle.toLowerCase().includes('add-on') ||
          rawTitle.toLowerCase().includes('addon') ||
          rawMessage.toLowerCase().includes('add-on') ||
          rawMessage.toLowerCase().includes('addon') ||
          rawTitle.toLowerCase().includes('approval required');

        if (isAddonRequestedEvent) {
          handleAddonRequested(notifData);
          return;
        }

        const branded = formatBrandedNotificationCopy(rawTitle, rawMessage, isMechanic);
        const title = branded.title;
        const message = branded.body;

        const isProfileUpdate = isProfileOrKycUpdate(type, title, message);
        if (isProfileUpdate) {
          invalidateProfileCaches();
        }

        const isChat = type === 'support_chat' || type === 'chat_message' || type === 'chat' || type === 'p2p' || type.includes('chat');
        if (isChat) {
          queryClient.invalidateQueries({ queryKey: ['support-conversations'], refetchType: 'active' });
          queryClient.invalidateQueries({ queryKey: ['support-messages'], refetchType: 'active' });
          invalidateChatCaches(notifData);
        }

        const isRepair =
          !isChat &&
          (isRepairUpdateType(type) ||
            type.includes('repair') ||
            type.includes('transit') ||
            type.includes('accepted') ||
            Boolean(resolvedStatus));

        const isNewDispatch = isGenuineNewDispatch(type, rawTitle, rawMessage);

        if (isRepair) {
          invalidateRepairCaches(notifData);
          if (isNewDispatch) {
            if (isMechanic) {
              playDebouncedMechanicSound();
              dispatchIncomingOrder(resolveOrderPayload(notifData));
            }
            // For non-mechanics (customers), do NOT play any sound for new mechanic dispatch broadcasts
          } else {
            playGeneralNotificationSound();
          }
        } else if (!isChat) {
          playGeneralNotificationSound();
        }

        const isOtpVerifiedEvent =
          type.includes('otp') ||
          type.includes('arrival_verified') ||
          type.includes('code_verified') ||
          title.toLowerCase().includes('verified') ||
          message.toLowerCase().includes('code verified') ||
          message.toLowerCase().includes('arrival confirmed') ||
          notifData?.is_otp_verified ||
          resolvedStatus === 'in_progress' ||
          resolvedStatus === 'inspecting' ||
          resolvedStatus === 'completed' ||
          resolvedStatus === 'verify_completed';

        if (isOtpVerifiedEvent) {
          useArrivalCodeStore.getState().markVerified(orderId || undefined);
        }

        // Only schedule a local OS heads-up notification when app is NOT in the foreground;
        // in foreground, GlobalNotificationBanner already displays it (prevents duplicate banners).
        if (triggerPush && AppState.currentState !== 'active') {
          // Do NOT send push notifications for new mechanic job dispatches to non-mechanics!
          if (isRepair && isNewDispatch && !isMechanic) {
            // Suppress push
          } else if (type === 'success' || isProfileUpdate || isMechanic) {
            scheduleSuccessNotification(title, message, notifData);
          } else {
            scheduleGenericNotification(title, message, notifData);
          }
        }

        const isCustomerVerifying =
          !isMechanic &&
          (type.includes('verify_completed') ||
            rawTitle.toLowerCase().includes('verify_completed') ||
            rawMessage.toLowerCase().includes('verify_completed') ||
            title.toLowerCase().includes('verified') ||
            type.includes('payment') ||
            rawTitle.toLowerCase().includes('payment') ||
            title.toLowerCase().includes('payment'));

        const isRepairCompletedAftermath =
          resolvedStatus === 'verify_completed' ||
          type.includes('verify_completed') ||
          type.includes('payment') ||
          title.toLowerCase().includes('payment') ||
          message.toLowerCase().includes('payment');

        // Suppress incoming mechanic job dispatch from becoming a generic banner/toast:
        // - For mechanics: NewOrderBanner modal presents the incoming request.
        // - For customers/non-mechanics: they should never see mechanic job dispatch banners!
        // - When order is in payment or verified, suppress generic 'finished repair' banners
        // Trigger Payment Received Celebration Modal for Mechanic on notification (UNCONDITIONALLY)
        const isPaymentNotifForMechanic =
          isMechanic &&
          (type.includes('payment') ||
            type.includes('verify_completed') ||
            title.toLowerCase().includes('payment') ||
            message.toLowerCase().includes('payment') ||
            title.toLowerCase().includes('wallet credited') ||
            message.toLowerCase().includes('wallet credited') ||
            title.toLowerCase().includes('job verified'));

        if (isPaymentNotifForMechanic) {
          handleMechanicPaymentNotification(notifData, orderId);
        }

        // Customer payment confirmed toast
        if (isCustomerRole && isCustomerVerifying) {
          Toast.show({
            type: 'success',
            text1: 'Payment Confirmed ✅',
            text2: 'Repair verified and completed successfully.',
          });
        }

        const shouldSuppressBanner =
          (isRepair && isNewDispatch) ||
          isCustomerVerifying ||
          isRepairCompletedAftermath;

        if (!shouldSuppressBanner) {
          const bannerKey = `${orderId || ''}-${title.trim().toLowerCase()}-${message.trim().toLowerCase()}`;
          if (!shouldThrottleInvalidation(`banner-${bannerKey}`, 3000)) {
            useNotificationStore.getState().showNotification(
              title,
              message,
              isChat ? 'chat' : (type === 'success' || isProfileUpdate || isMechanic) ? 'success' : 'order',
              { ...notifData, related_object_id: orderId, status: resolvedStatus }
            );
          }

          // Trigger Repair Completed Prompt Modal for Customer on notification
          const isCompletedNotif =
            !isMechanic &&
            orderId &&
            resolvedStatus !== 'verify_completed' &&
            !isCustomerVerifying &&
            (resolvedStatus === 'completed' ||
              title.toLowerCase().includes('completed') ||
              message.toLowerCase().includes('finished the repair'));

          if (isCompletedNotif) {
            const rawOrder = notifData?.order || notifData?.data || notifData;
            const vehicleSummary = [
              rawOrder?.vehicle_year,
              rawOrder?.vehicle_make,
              rawOrder?.vehicle_model,
            ].filter(Boolean).join(' ') || rawOrder?.vehicle_name;
            const totalAmount = rawOrder?.total_amount || rawOrder?.estimated_cost || rawOrder?.actual_cost;
            const mechanicName = notifData?.mechanic_name || (notifData?.mechanic?.first_name ? `${notifData.mechanic.first_name} ${notifData.mechanic.last_name || ''}`.trim() : undefined);

            useRepairCompletionStore.getState().showCompletionModal({
              orderId: String(orderId),
              mechanicName: mechanicName || 'Specialist Mechanic',
              mechanicPhone: notifData?.mechanic_phone || notifData?.mechanic?.phone_number,
              vehicleSummary,
              totalAmount,
              problemResolutions: rawOrder?.problem_resolutions || [],
            });
          }
        }
      }
    },

    notification: (data: WebSocketMessage) => {
      const notifData = data.notification || data.data || data;
      if (notifData) {
        const rawTitle = notifData.title || 'Notification';
        const rawMessage = notifData.message || notifData.body || notifData.description || 'You have a new update';
        const type: string = notifData.notification_type || notifData.type || '';
        const orderId = extractOrderId(notifData) || extractOrderId(data);
        const resolvedStatus = resolveStatusString(notifData) || resolveStatusString(data);

        // Intercept real-time addon (problem resolution) events inside notification payload
        const isAddonDecidedEvent =
          type.includes('addon_decided') ||
          type.includes('addon-decided') ||
          rawTitle.toLowerCase().includes('add-on approved') ||
          rawTitle.toLowerCase().includes('add-on declined') ||
          rawTitle.toLowerCase().includes('addon approved') ||
          rawTitle.toLowerCase().includes('addon declined') ||
          rawMessage.toLowerCase().includes('approved your add-on') ||
          rawMessage.toLowerCase().includes('declined your add-on') ||
          rawMessage.toLowerCase().includes('approved the add-on') ||
          rawMessage.toLowerCase().includes('declined the add-on');

        if (isAddonDecidedEvent) {
          handleAddonDecided(notifData);
          return;
        }

        const isAddonRequestedEvent =
          type.includes('addon') ||
          type.includes('add_on') ||
          rawTitle.toLowerCase().includes('add-on') ||
          rawTitle.toLowerCase().includes('addon') ||
          rawMessage.toLowerCase().includes('add-on') ||
          rawMessage.toLowerCase().includes('addon') ||
          rawTitle.toLowerCase().includes('approval required');

        if (isAddonRequestedEvent) {
          handleAddonRequested(notifData);
          return;
        }

        const branded = formatBrandedNotificationCopy(rawTitle, rawMessage, isMechanic);
        const title = branded.title;
        const message = branded.body;

        const isProfileUpdate = isProfileOrKycUpdate(type, title, message);
        if (isProfileUpdate) {
          invalidateProfileCaches();
        }

        const isChat = type === 'support_chat' || type === 'chat_message' || type === 'chat' || type === 'p2p' || type.includes('chat');
        if (isChat) {
          queryClient.invalidateQueries({ queryKey: ['support-conversations'], refetchType: 'active' });
          queryClient.invalidateQueries({ queryKey: ['support-messages'], refetchType: 'active' });
          invalidateChatCaches(notifData);
        }

        const isRepair =
          !isChat &&
          (isRepairUpdateType(type) ||
            type.includes('repair') ||
            type.includes('transit') ||
            type.includes('accepted') ||
            Boolean(resolvedStatus));

        const isNewDispatch = isGenuineNewDispatch(type, rawTitle, rawMessage);

        if (isRepair) {
          invalidateRepairCaches(notifData);
          if (isNewDispatch) {
            if (isMechanic) {
              playDebouncedMechanicSound();
              dispatchIncomingOrder(resolveOrderPayload(notifData));
            }
            // For non-mechanics (customers), do NOT play any sound for new mechanic dispatch broadcasts
          } else {
            playGeneralNotificationSound();
          }
        } else if (!isChat) {
          playGeneralNotificationSound();
        }

        const isOtpVerifiedEvent =
          type.includes('otp') ||
          type.includes('arrival_verified') ||
          type.includes('code_verified') ||
          title.toLowerCase().includes('verified') ||
          message.toLowerCase().includes('code verified') ||
          message.toLowerCase().includes('arrival confirmed') ||
          notifData?.is_otp_verified ||
          resolvedStatus === 'in_progress' ||
          resolvedStatus === 'inspecting' ||
          resolvedStatus === 'completed' ||
          resolvedStatus === 'verify_completed';

        if (isOtpVerifiedEvent) {
          useArrivalCodeStore.getState().markVerified(orderId || undefined);
        }

        // Only schedule a local OS heads-up notification when app is NOT in the foreground;
        // in foreground, GlobalNotificationBanner already displays it (prevents duplicate banners).
        if (triggerPush && AppState.currentState !== 'active') {
          // Do NOT send push notifications for new mechanic job dispatches to non-mechanics!
          if (isRepair && isNewDispatch && !isMechanic) {
            // Suppress push
          } else if (type === 'success' || isProfileUpdate || isMechanic) {
            scheduleSuccessNotification(title, message, notifData);
          } else {
            scheduleGenericNotification(title, message, notifData);
          }
        }

        const isCustomerVerifying =
          !isMechanic &&
          (type.includes('verify_completed') ||
            rawTitle.toLowerCase().includes('verify_completed') ||
            rawMessage.toLowerCase().includes('verify_completed') ||
            title.toLowerCase().includes('verified') ||
            type.includes('payment') ||
            rawTitle.toLowerCase().includes('payment') ||
            title.toLowerCase().includes('payment'));

        const isRepairCompletedAftermath =
          resolvedStatus === 'verify_completed' ||
          type.includes('verify_completed') ||
          type.includes('payment') ||
          title.toLowerCase().includes('payment') ||
          message.toLowerCase().includes('payment');

        // Suppress incoming mechanic job dispatch from becoming a generic banner/toast:
        // - For mechanics: NewOrderBanner modal presents the incoming request.
        // - For customers/non-mechanics: they should never see mechanic job dispatch banners!
        // Trigger Payment Received Celebration Modal for Mechanic on notification (UNCONDITIONALLY)
        const isPaymentNotifForMechanic =
          isMechanic &&
          (type.includes('payment') ||
            type.includes('verify_completed') ||
            title.toLowerCase().includes('payment') ||
            message.toLowerCase().includes('payment') ||
            title.toLowerCase().includes('wallet credited') ||
            message.toLowerCase().includes('wallet credited') ||
            title.toLowerCase().includes('job verified'));

        if (isPaymentNotifForMechanic) {
          handleMechanicPaymentNotification(notifData, orderId);
        }

        // Customer payment confirmed toast
        if (isCustomerRole && isCustomerVerifying) {
          Toast.show({
            type: 'success',
            text1: 'Payment Confirmed ✅',
            text2: 'Repair verified and completed successfully.',
          });
        }

        const shouldSuppressBanner =
          (isRepair && isNewDispatch) ||
          isCustomerVerifying ||
          isRepairCompletedAftermath;

        if (!shouldSuppressBanner) {
          const bannerKey = `${orderId || ''}-${title.trim().toLowerCase()}-${message.trim().toLowerCase()}`;
          if (!shouldThrottleInvalidation(`banner-${bannerKey}`, 3000)) {
            useNotificationStore.getState().showNotification(
              title,
              message,
              isChat ? 'chat' : (type === 'success' || isProfileUpdate || isMechanic) ? 'success' : 'order',
              { ...notifData, related_object_id: orderId, status: resolvedStatus }
            );
          }

          // Trigger Repair Completed Prompt Modal for Customer on notification
          const isCompletedNotif =
            !isMechanic &&
            orderId &&
            resolvedStatus !== 'verify_completed' &&
            !isCustomerVerifying &&
            (resolvedStatus === 'completed' ||
              title.toLowerCase().includes('completed') ||
              message.toLowerCase().includes('finished the repair'));

          if (isCompletedNotif) {
            const rawOrder = notifData?.order || notifData?.data || notifData;
            const vehicleSummary = [
              rawOrder?.vehicle_year,
              rawOrder?.vehicle_make,
              rawOrder?.vehicle_model,
            ].filter(Boolean).join(' ') || rawOrder?.vehicle_name;
            const totalAmount = rawOrder?.total_amount || rawOrder?.estimated_cost || rawOrder?.actual_cost;
            const mechanicName = notifData?.mechanic_name || (notifData?.mechanic?.first_name ? `${notifData.mechanic.first_name} ${notifData.mechanic.last_name || ''}`.trim() : undefined);

            useRepairCompletionStore.getState().showCompletionModal({
              orderId: String(orderId),
              mechanicName: mechanicName || 'Specialist Mechanic',
              mechanicPhone: notifData?.mechanic_phone || notifData?.mechanic?.phone_number,
              vehicleSummary,
              totalAmount,
              problemResolutions: rawOrder?.problem_resolutions || [],
            });
          }
        }
      }
    },

    message: () => queryClient.invalidateQueries({ queryKey: ['support-conversations'], refetchType: 'active' }),
    update: () => {},

  }), [
    onNewOrder,
    queryClient,
    triggerPush,
    invalidateRepairCaches,
    invalidateChatCaches,
    invalidateOrderCaches,
    invalidateBiddingCaches,
    invalidateProfileCaches,
    isProfileOrKycUpdate,
    removeOrderFromPendingCache,
    handleRepairStatusChange,
    handleAddonRequested,
    handleAddonDecided,
    isMechanic,
    isMerchant,
    isVehicleRental,
    isGenuineNewDispatch,
    resolveStatusString,
  ]);

  const { isConnected, reconnect } = useWebSocket({
    urlPath: 'notifications/',
    eventHandlers,
    enabled,
  });

  return { isConnected, reconnect };
};
