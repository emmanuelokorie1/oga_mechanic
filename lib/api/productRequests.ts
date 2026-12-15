import api from '../axios';
import { SERVICE_ENDPOINTS } from '../endpoints';
import { createFormDataFile } from '@/utils/imagePickerHelper';

export type ProductRequestCondition = 'new' | 'tokunbo' | 'used' | 'any';
export type ProductRequestStatus = 'open' | 'fulfilled' | 'closed' | 'expired';

export interface ProductRequestSeller {
  id: string;
  store_name: string;
  rating?: number | null;
}

export interface ProductRequestReplyProduct {
  id: string;
  name: string;
  price: string;
  images?: Array<{
    id?: number;
    image: string;
    ordering?: number;
    created_at?: string;
  }>;
  category?: {
    id: number;
    name: string;
  };
  stock?: number;
}

export interface ProductRequestReply {
  id: string;
  note: string;
  created_at: string;
  seller: ProductRequestSeller;
  product: ProductRequestReplyProduct;
}

export interface ProductRequestItem {
  id: string;
  title: string;
  description: string;
  category?: {
    id: number;
    name: string;
  } | null;
  vehicle_make?: string;
  vehicle_model?: string;
  vehicle_year?: number | null;
  vehicle_vin?: string;
  condition: ProductRequestCondition;
  budget_min?: string | null;
  budget_max?: string | null;
  location_state?: string;
  images?: string[];
  status: ProductRequestStatus;
  replies_count: number;
  has_my_reply?: boolean;
  requester_name?: string;
  expires_at: string;
  created_at: string;
  is_owner?: boolean;
  replies?: ProductRequestReply[];
}

export interface ProductRequestListResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: ProductRequestItem[];
}

export interface CreateProductRequestPayload {
  title: string;
  description?: string;
  category_id?: number;
  vehicle_make?: string;
  vehicle_model?: string;
  vehicle_year?: number;
  vehicle_vin?: string;
  condition?: ProductRequestCondition;
  budget_min?: string | number;
  budget_max?: string | number;
  location_state?: string;
  imageUris?: string[];
}

export interface ListProductRequestsParams {
  scope?: 'mine' | 'marketplace';
  category_id?: number;
  state?: string;
  search?: string;
  page?: number;
  page_size?: number;
}

export const productRequestsAPI = {
  createRequest: async (
    payload: CreateProductRequestPayload
  ): Promise<ProductRequestItem> => {
    const hasImages = Array.isArray(payload.imageUris) && payload.imageUris.length > 0;

    if (hasImages) {
      const formData = new FormData();
      formData.append('title', payload.title.trim());
      if (payload.description) formData.append('description', payload.description.trim());
      if (payload.category_id) formData.append('category_id', String(payload.category_id));
      if (payload.vehicle_make) formData.append('vehicle_make', payload.vehicle_make.trim());
      if (payload.vehicle_model) formData.append('vehicle_model', payload.vehicle_model.trim());
      if (payload.vehicle_year) formData.append('vehicle_year', String(payload.vehicle_year));
      if (payload.vehicle_vin) formData.append('vehicle_vin', payload.vehicle_vin.trim().toUpperCase());
      if (payload.condition) formData.append('condition', payload.condition);
      if (payload.budget_min !== undefined && payload.budget_min !== '') {
        formData.append('budget_min', String(payload.budget_min));
      }
      if (payload.budget_max !== undefined && payload.budget_max !== '') {
        formData.append('budget_max', String(payload.budget_max));
      }
      if (payload.location_state) {
        formData.append('location_state', payload.location_state.trim());
      }

      payload.imageUris!.slice(0, 3).forEach((uri, idx) => {
        const fileObj = createFormDataFile(uri, `request_img_${idx}`);
        formData.append('uploaded_images', fileObj as any);
      });

      console.log('📤 [ProductRequest] Uploading multipart request via Axios (XHR) with', payload.imageUris!.length, 'image(s)');
      const res = await api.post<any>(SERVICE_ENDPOINTS.PRODUCT_REQUESTS, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 60000,
      });
      return res?.data?.data || res?.data;
    }

    const body: Record<string, any> = {
      title: payload.title.trim(),
      condition: payload.condition || 'any',
    };
    if (payload.description) body.description = payload.description.trim();
    if (payload.category_id) body.category_id = payload.category_id;
    if (payload.vehicle_make) body.vehicle_make = payload.vehicle_make.trim();
    if (payload.vehicle_model) body.vehicle_model = payload.vehicle_model.trim();
    if (payload.vehicle_year) body.vehicle_year = payload.vehicle_year;
    if (payload.vehicle_vin) body.vehicle_vin = payload.vehicle_vin.trim().toUpperCase();
    if (payload.budget_min !== undefined && payload.budget_min !== '') {
      body.budget_min = String(payload.budget_min);
    }
    if (payload.budget_max !== undefined && payload.budget_max !== '') {
      body.budget_max = String(payload.budget_max);
    }
    if (payload.location_state) body.location_state = payload.location_state.trim();

    const res = await api.post<any>(SERVICE_ENDPOINTS.PRODUCT_REQUESTS, body);
    return res?.data?.data || res?.data;
  },

  getRequests: async (
    params: ListProductRequestsParams = {}
  ): Promise<ProductRequestListResponse> => {
    const query = new URLSearchParams();
    query.append('scope', params.scope || 'mine');
    if (params.category_id) query.append('category_id', String(params.category_id));
    if (params.state) query.append('state', params.state);
    if (params.search) query.append('search', params.search);
    if (params.page) query.append('page', String(params.page));
    if (params.page_size) query.append('page_size', String(params.page_size));

    const res = await api.get<any>(
      `${SERVICE_ENDPOINTS.PRODUCT_REQUESTS}?${query.toString()}`
    );
    const data = res?.data?.data;
    if (data && Array.isArray(data.results)) {
      return data;
    }
    if (Array.isArray(data)) {
      return { count: data.length, next: null, previous: null, results: data };
    }
    return { count: 0, next: null, previous: null, results: [] };
  },

  getRequestDetail: async (id: string): Promise<ProductRequestItem> => {
    const res = await api.get<any>(SERVICE_ENDPOINTS.PRODUCT_REQUEST_DETAIL(id));
    return res?.data?.data || res?.data;
  },

  replyWithProduct: async (
    requestId: string,
    productId: string,
    note?: string
  ): Promise<ProductRequestReply> => {
    const res = await api.post<any>(SERVICE_ENDPOINTS.PRODUCT_REQUEST_REPLIES(requestId), {
      product_id: productId,
      ...(note?.trim() ? { note: note.trim() } : {}),
    });
    return res?.data?.data || res?.data;
  },

  updateRequestStatus: async (
    requestId: string,
    status: 'fulfilled' | 'closed'
  ): Promise<ProductRequestItem> => {
    const res = await api.patch<any>(SERVICE_ENDPOINTS.PRODUCT_REQUEST_STATUS(requestId), {
      status,
    });
    return res?.data?.data || res?.data;
  },
};
