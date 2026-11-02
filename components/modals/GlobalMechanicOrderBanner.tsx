import React from 'react';
import { router } from 'expo-router';
import Toast from 'react-native-toast-message';
import { useQueryClient } from '@tanstack/react-query';
import { useIncomingOrderStore } from '@/stores/incomingOrderStore';
import { NewOrderBanner, type MechanicRequestItem } from '@/components/NewOrderBanner';
import { useActiveRoleProfile } from '@/hooks/useUserProfile';
import { mechanicAPI } from '@/lib/api/mechanic';
import { mechanicRoutes } from '@/constants/routes';
import { useNotificationStore } from '@/stores/notificationStore';
import { getApiErrorMessage } from '@/utils/errorMessages';

export const GlobalMechanicOrderBanner: React.FC = () => {
  const queryClient = useQueryClient();
  const { isMechanic } = useActiveRoleProfile();
  const orders = useIncomingOrderStore((state) => state.orders);
  const removeOrder = useIncomingOrderStore((state) => state.removeOrder);
  const dismissOrder = useIncomingOrderStore((state) => state.dismissOrder);
  const clearOrders = useIncomingOrderStore((state) => state.clearOrders);

  if (!isMechanic || orders.length === 0) {
    return null;
  }

  const resolveTargetOrderId = (orderId: string): string => {
    const matched = orders.find(
      (o) =>
        String(o.id) === orderId ||
        String(o.raw?.resolvedUuid) === orderId ||
        String(o.orderNumber) === orderId
    );
    return String(matched?.raw?.resolvedUuid || matched?.id || orderId);
  };

  const handleView = (order: MechanicRequestItem) => {
    const targetId = resolveTargetOrderId(order.id);
    removeOrder(order.id);
    router.push({
      pathname: mechanicRoutes.orderDetails as any,
      params: { orderId: targetId },
    });
  };

  const handleAccept = async (orderId: string) => {
    const targetId = resolveTargetOrderId(orderId);
    removeOrder(orderId);

    try {
      await mechanicAPI.acceptRepairRequest(targetId);
      queryClient.invalidateQueries({ queryKey: ['mechanic', 'repair-requests'] });
      queryClient.invalidateQueries({ queryKey: ['user', 'repair-requests'] });
      queryClient.invalidateQueries({ queryKey: ['repair-request', targetId] });
      queryClient.invalidateQueries({ queryKey: ['mechanic', 'analytics'] });

      Toast.show({
        type: 'success',
        text1: 'Request Accepted ✅',
        text2: 'Opening job details...',
      });

      useNotificationStore.getState().showNotification(
        'Request Accepted ✅',
        'You have accepted this repair request. Opening job details...',
        'success',
        { related_object_id: targetId, orderId: targetId, status: 'accepted' }
      );

      router.push({
        pathname: mechanicRoutes.orderDetails as any,
        params: { orderId: targetId },
      });
    } catch (error: any) {
      queryClient.invalidateQueries({ queryKey: ['mechanic', 'repair-requests'] });
      const errMsg = getApiErrorMessage(error, 'general');
      Toast.show({
        type: 'error',
        text1: 'Cannot Accept Request',
        text2: errMsg || 'This request is no longer available.',
      });
    }
  };

  const handleDecline = async (orderId: string) => {
    const targetId = resolveTargetOrderId(orderId);
    dismissOrder(orderId);

    try {
      await mechanicAPI.declineRepairRequest(targetId);
      queryClient.invalidateQueries({ queryKey: ['mechanic', 'repair-requests'] });

      Toast.show({
        type: 'info',
        text1: 'Request Declined',
        text2: 'Repair request removed from your queue.',
      });
    } catch {
      // Cleanly handled via dismissOrder
    }
  };

  return (
    <NewOrderBanner
      orders={orders}
      onView={handleView}
      onAccept={handleAccept}
      onDecline={handleDecline}
      onDismissOrder={(id) => dismissOrder(id)}
      onClose={() => clearOrders()}
    />
  );
};

export default GlobalMechanicOrderBanner;
