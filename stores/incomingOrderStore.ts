import { create } from 'zustand';
import type { MechanicRequestItem } from '@/components/NewOrderBanner';

const isUuidLike = (val?: string | null): boolean => {
  if (!val) return false;
  return (
    /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(
      String(val).trim()
    ) || String(val).length >= 26
  );
};

export const formatIncomingMechanicOrder = (
  order: any,
  cachedOrdersList: any[] = []
): MechanicRequestItem => {
  const candidateIds = [
    order?.repair_request_id,
    order?.related_object_id,
    order?.repair_request,
    order?.data?.repair_request_id,
    order?.data?.related_object_id,
    order?.data?.repair_request,
    order?.data?.id,
    order?.notification?.related_object_id,
    order?.notification?.repair_request_id,
    order?.notification?.related_id,
    order?.order_id,
    order?.request_id,
    order?.id,
  ].filter(Boolean);

  const uuidCandidate = candidateIds.find((id) => isUuidLike(String(id)));

  const cachedMatch = cachedOrdersList.find((item: any) => {
    if (!item?.id) return false;
    if (uuidCandidate && String(item.id) === String(uuidCandidate)) return true;
    return candidateIds.some(
      (cand) => String(cand) === String(item.id) || String(cand) === String(item.order_number)
    );
  });

  const resolvedUuid = uuidCandidate
    ? String(uuidCandidate)
    : cachedMatch?.id && isUuidLike(String(cachedMatch.id))
    ? String(cachedMatch.id)
    : String(candidateIds[0] || Date.now());

  const orderId = resolvedUuid;

  const rawMake = order?.vehicle_make || order?.make || cachedMatch?.vehicle_make;
  const rawModel = order?.vehicle_model || order?.model || cachedMatch?.vehicle_model;
  const makeName = rawMake ? String(rawMake) : '';
  const modelName = rawModel ? String(rawModel) : '';

  const matchedCustName = cachedMatch?.customer
    ? `${cachedMatch.customer.first_name || ''} ${cachedMatch.customer.last_name || ''}`.trim()
    : cachedMatch?.customer_name;

  const customerName =
    matchedCustName ||
    order?.customer_name ||
    (order?.customer
      ? `${order.customer.first_name || ''} ${order.customer.last_name || ''}`.trim()
      : '');

  const rawServiceType =
    order?.service_type || order?.service_name || cachedMatch?.service_name || '';
  const sanitizedServiceType = isUuidLike(rawServiceType)
    ? 'Express Repair'
    : rawServiceType || 'Express Repair';

  const rawProblem =
    order?.problem_description ||
    order?.issue_description ||
    order?.description ||
    cachedMatch?.problem_description ||
    cachedMatch?.issue_description ||
    '';
  const cleanProblem = isUuidLike(rawProblem) ? '' : rawProblem;

  return {
    id: orderId,
    orderNumber:
      order?.order_number ||
      cachedMatch?.order_number ||
      (order?.id && !isUuidLike(String(order.id))
        ? String(order.id)
        : orderId.length > 5
        ? orderId.slice(-5)
        : orderId),
    customerName: customerName || 'Customer Breakdown Request',
    customerPhone:
      order?.customer?.phone_number ||
      order?.phone_number ||
      cachedMatch?.customer?.phone_number ||
      '',
    vehicleMake: makeName,
    vehicleModel: modelName,
    vehicleYear: order?.vehicle_year || order?.year || cachedMatch?.vehicle_year || '',
    serviceType: sanitizedServiceType,
    serviceAddress:
      order?.service_address ||
      order?.address ||
      order?.location ||
      cachedMatch?.service_address ||
      'Customer Breakdown Location',
    problemDescription: cleanProblem,
    estimatedCost:
      order?.estimated_cost ?? order?.cost ?? cachedMatch?.estimated_cost ?? null,
    eta: order?.eta || 'Immediate • ~12 mins',
    urgency: order?.urgency || 'Express delivery',
    createdAt: order?.created_at || new Date().toISOString(),
    raw: {
      ...order,
      resolvedUuid: orderId,
    },
  };
};

interface IncomingOrderState {
  orders: MechanicRequestItem[];
  dismissedOrderIds: string[];

  addOrder: (order: MechanicRequestItem) => void;
  removeOrder: (orderId: string) => void;
  clearOrders: () => void;
  dismissOrder: (orderId: string) => void;
  reset: () => void;
}

export const useIncomingOrderStore = create<IncomingOrderState>((set) => ({
  orders: [],
  dismissedOrderIds: [],

  addOrder: (order) => {
    set((state) => {
      const targetId = String(order.id || '');
      const rawUuid = String(order.raw?.resolvedUuid || '');
      const orderNum = String(order.orderNumber || '');

      // Check if order was already dismissed in this session
      if (
        (targetId && state.dismissedOrderIds.includes(targetId)) ||
        (rawUuid && state.dismissedOrderIds.includes(rawUuid)) ||
        (orderNum && state.dismissedOrderIds.includes(orderNum))
      ) {
        return state;
      }

      // Check if order already exists in queue -> update it, otherwise prepend
      const existingIdx = state.orders.findIndex(
        (o) =>
          String(o.id) === targetId ||
          (rawUuid && String(o.raw?.resolvedUuid) === rawUuid) ||
          (orderNum && String(o.orderNumber) === orderNum)
      );

      if (existingIdx >= 0) {
        const nextOrders = [...state.orders];
        nextOrders[existingIdx] = { ...nextOrders[existingIdx], ...order };
        return { orders: nextOrders };
      }

      return { orders: [order, ...state.orders] };
    });
  },

  removeOrder: (orderId) => {
    set((state) => {
      const idStr = String(orderId);
      return {
        orders: state.orders.filter(
          (o) =>
            String(o.id) !== idStr &&
            String(o.raw?.resolvedUuid) !== idStr &&
            String(o.orderNumber) !== idStr
        ),
      };
    });
  },

  dismissOrder: (orderId) => {
    set((state) => {
      const idStr = String(orderId);
      return {
        orders: state.orders.filter(
          (o) =>
            String(o.id) !== idStr &&
            String(o.raw?.resolvedUuid) !== idStr &&
            String(o.orderNumber) !== idStr
        ),
        dismissedOrderIds: state.dismissedOrderIds.includes(idStr)
          ? state.dismissedOrderIds
          : [...state.dismissedOrderIds, idStr],
      };
    });
  },

  clearOrders: () => {
    set({ orders: [] });
  },

  reset: () => {
    set({ orders: [], dismissedOrderIds: [] });
  },
}));
