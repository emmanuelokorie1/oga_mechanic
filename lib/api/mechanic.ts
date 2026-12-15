import api from '../axios';
import { SERVICE_ENDPOINTS, MECHANIC_ENDPOINTS } from '../endpoints';

// Types
export interface CarDetails {
  carSelection: 'Yes' | 'No';
  selectedCar?: string;
  carModel?: string;
  carYear?: string;
  address: string;
  carIssue: string;
}

export interface RepairRequestData {
  mechanic_id?: string;
  /** Single service type (ID) when only one selected */
  service_type?: string;
  /** Multi-select service categories (IDs) when multiple selected */
  service_categories?: string[];
  /**
   * Linked saved vehicle UUID (for "Choose from saved vehicles" flow).
   * Backend can derive make/model/year/vin from this relation.
   */
  user_vehicle?: string;
  vehicle_make?: string;
  vehicle_model?: string;
  vehicle_year?: number;
  vehicle_vin?: string;
  problem_description: string;
  service_address: string;
  service_latitude?: number;
  service_longitude?: number;
  schedule?: boolean;
  preferred_date?: string;
  preferred_time_slot?: string;
}

export interface RepairRequestPayload {
  data: RepairRequestData;
  requestType: string;
}

export interface Mechanic {
  id: string;
  name: string;
  rating: number;
  reviewCount: number;
  location: string;
  specialties: string[];
  hourlyRate: number;
  availability: boolean;
  profileImage: string;
}

export interface FindMechanicResponse {
  mechanics: Mechanic[];
  total: number;
  message: string;
}

export interface ServiceType {
  id: string;
  name: string;
  description?: string;
  base_price: string;
  vehicle_make_name: string;
  vehicle_model_name?: string;
  vehicle_make: number | null;
  vehicle_model?: number | null;
  created_at: string;
  updated_at: string;
}

export interface ServiceTypesResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: ServiceType[];
}

export type RepairPaymentMethod = 'online' | 'cash_on_delivery';

export interface RepairPaymentResponse {
  status?: boolean;
  message?: string;
  data?: any;
  /** Paystack checkout URL (only for 'online') */
  authorizationUrl?: string;
  /** Paystack transaction reference (only for 'online') */
  reference?: string;
}

export interface ProblemResolution {
  id: string;
  description: string;
  additional_cost: string | number;
  status: 'pending' | 'approved' | 'rejected';
  approved_at?: string | null;
  rejected_at?: string | null;
  created_at: string;
}

export interface ProblemResolutionsResponse {
  requestTime?: string;
  requestType?: string;
  status?: boolean;
  message?: string;
  data: ProblemResolution[];
}

export interface MechanicReviewInfo {
  id: number;
  user_id?: string;
  full_name?: string;
  phone_number?: string;
  city?: string;
  is_approved?: boolean;
}

export interface MechanicReview {
  id: number;
  mechanic_id: number;
  request_id: string | null;
  mechanic_info?: MechanicReviewInfo;
  user: string;
  rating: number;
  comment: string;
  created_at: string;
  updated_at: string;
}

export interface RespondProblemResolutionResult {
  resolution: ProblemResolution;
  new_estimated_cost: string;
  max_allowed_cost: string;
}

// In-flight promise map to deduplicate identical concurrent API calls
const inFlightGetPromises = new Map<string, Promise<any>>();

const dedupeInFlight = (key: string, fetcher: () => Promise<any>): Promise<any> => {
  const existing = inFlightGetPromises.get(key);
  if (existing) {
    return existing;
  }
  const promise = fetcher().finally(() => {
    inFlightGetPromises.delete(key);
  });
  inFlightGetPromises.set(key, promise);
  return promise;
};

// API Functions
export const mechanicAPI = {
  // Get service types
  getServiceTypes: async (): Promise<ServiceTypesResponse> => {
    return dedupeInFlight('service-types', async () => {
      const response = await api.get(MECHANIC_ENDPOINTS.SERVICE_TYPES);
      return response.data;
    });
  },

  // Find mechanics based on car details
  findMechanic: async (carDetails: CarDetails): Promise<FindMechanicResponse> => {
    const response = await api.post(SERVICE_ENDPOINTS.MECHANICS_FIND, carDetails);
    return response.data;
  },

  // Get mechanic profile
  getMechanicProfile: async (mechanicId: string): Promise<Mechanic> => {
    return dedupeInFlight(`mechanic-profile-${mechanicId}`, async () => {
      const response = await api.get(SERVICE_ENDPOINTS.MECHANIC_PROFILE(mechanicId));
      return response.data;
    });
  },

  // Get mechanic details (new endpoint)
  getMechanicDetail: async (mechanicId: string): Promise<any> => {
    return dedupeInFlight(`mechanic-detail-${mechanicId}`, async () => {
      console.log('🔧 Fetching mechanic detail for ID:', mechanicId);
      const response = await api.get(SERVICE_ENDPOINTS.MECHANIC_DETAIL(mechanicId));
      console.log('✅ Mechanic detail response:', response.data);
      return response.data;
    });
  },

  // Get nearby mechanics
  getNearbyMechanics: async (latitude: number, longitude: number, radius: number = 10): Promise<Mechanic[]> => {
    const response = await api.get(SERVICE_ENDPOINTS.MECHANICS_NEARBY, {
      params: { lat: latitude, lng: longitude, radius }
    });
    return response.data;
  },

  // Get all available mechanics
  getAvailableMechanics: async (): Promise<Mechanic[]> => {
    return dedupeInFlight('available-mechanics', async () => {
      const response = await api.get(SERVICE_ENDPOINTS.MECHANICS_AVAILABLE);
      return response.data;
    });
  },

  // Book mechanic
  bookMechanic: async (mechanicId: string, bookingDetails: any): Promise<any> => {
    const response = await api.post(SERVICE_ENDPOINTS.MECHANIC_PROFILE(mechanicId), bookingDetails);
    return response.data;
  },

  createRepairRequest: async (payload: RepairRequestPayload): Promise<any> => {
    const response = await api.post(MECHANIC_ENDPOINTS.REPAIR_REQUESTS, payload);
    return response.data;
  },

  // Get mechanic reviews
  getMechanicReviews: async (mechanicId: string): Promise<any> => {
    return dedupeInFlight(`mechanic-reviews-${mechanicId}`, async () => {
      const response = await api.get(`/users/mechanics/${mechanicId}/reviews/`);
      return response.data;
    });
  },

  // Create mechanic review (POST /users/mechanics/{user_id}/reviews/)
  createMechanicReview: async (
    mechanicId: string,
    payload:
      | { data: { mechanic_id: string | number; rating: number; comment: string; request_id?: string }; requestType?: string }
      | { rating: number; comment: string; request_id?: string; repair_request_id?: string; [key: string]: any }
  ): Promise<any> => {
    const response = await api.post(`/users/mechanics/${mechanicId}/reviews/`, payload);
    return response.data;
  },

  // Update mechanic review (PUT /users/mechanics/{user_id}/reviews/{id}/)
  updateMechanicReview: async (
    mechanicId: string,
    reviewId: string | number,
    payload: { rating: number; comment: string; [key: string]: any } | { data: { rating: number; comment: string }; requestType?: string }
  ): Promise<any> => {
    const response = await api.put(`/users/mechanics/${mechanicId}/reviews/${reviewId}/`, payload);
    return response.data;
  },

  // Delete mechanic review (DELETE /users/mechanics/{user_id}/reviews/{id}/)
  deleteMechanicReview: async (
    mechanicId: string,
    reviewId: string | number
  ): Promise<any> => {
    const response = await api.delete(`/users/mechanics/${mechanicId}/reviews/${reviewId}/`);
    return response.data;
  },

  // Get repair requests for mechanic
  getRepairRequests: async (status?: string): Promise<any> => {
    const key = `repair-requests-${status || 'all'}`;
    return dedupeInFlight(key, async () => {
      const params = status ? { status } : {};
      const response = await api.get(MECHANIC_ENDPOINTS.REPAIR_REQUESTS, { params });
      return response.data;
    });
  },

  // Get user's repair requests
  getUserRepairRequests: async (status?: string): Promise<any> => {
    const key = `user-repair-requests-${status || 'all'}`;
    return dedupeInFlight(key, async () => {
      const params = status && status !== 'all' ? { status } : {};
      const response = await api.get(MECHANIC_ENDPOINTS.REPAIR_REQUESTS, { params });
      return response.data;
    });
  },

  // Get repair request detail by ID.
  // NOTE: no manual in-flight dedupe here — reusing a promise started before a status
  // PATCH made post-mutation refetches return stale data. React Query already dedupes
  // concurrent fetches for the same ['repair-request', id] key.
  getRepairRequestDetail: async (requestId: string): Promise<any> => {
    if (!requestId) return null;
    const response = await api.get(`${MECHANIC_ENDPOINTS.REPAIR_REQUESTS}${requestId}/`);
    return response.data;
  },

  // Update repair request
  updateRepairRequest: async (requestId: string, payload: RepairRequestPayload): Promise<any> => {
    const response = await api.patch(`${MECHANIC_ENDPOINTS.REPAIR_REQUESTS}${requestId}/`, payload);
    return response.data;
  },

  // Update repair request status (e.g., in_transit, in_progress)
  updateRepairRequestStatus: async (requestId: string, status: string): Promise<any> => {
    const response = await api.patch(`${MECHANIC_ENDPOINTS.REPAIR_REQUESTS}${requestId}/`, {
      data: {
        status: status,
      },
      requestType: 'inbound',
    });
    
    // Check if API returned status: false (error in successful HTTP response)
    if (response.data?.status === false && response.data?.message) {
      const error: any = new Error(response.data.message);
      error.response = {
        data: {
          status: false,
          message: response.data.message,
        },
      };
      throw error;
    }
    
    return response.data;
  },

  // Cancel repair request with reason
  cancelRepairRequest: async (requestId: string, reason: string): Promise<any> => {
    const response = await api.patch(`${MECHANIC_ENDPOINTS.REPAIR_REQUESTS}${requestId}/`, {
      data: {
        status: 'cancelled',
        cancellation_reason: reason,
      },
      requestType: 'inbound',
    });
    
    // Check if API returned status: false (error in successful HTTP response)
    if (response.data?.status === false && response.data?.message) {
      const error: any = new Error(response.data.message);
      error.response = {
        data: {
          status: false,
          message: response.data.message,
        },
      };
      throw error;
    }
    
    return response.data;
  },

  // Respond to repair request (accept or decline)
  respondToRepairRequest: async (requestId: string, action: 'accept' | 'decline'): Promise<any> => {
    const response = await api.post(`${MECHANIC_ENDPOINTS.REPAIR_REQUESTS}${requestId}/respond/`, {
      data: {
        action: action,
      },
      requestType: 'inbound',
    });
    return response.data;
  },

  // Accept repair request
  acceptRepairRequest: async (requestId: string): Promise<any> => {
    const response = await api.post(`${MECHANIC_ENDPOINTS.REPAIR_REQUESTS}${requestId}/respond/`, {
      data: {
        action: 'accept',
      },
      requestType: 'inbound',
    });
    
    // Check if API returned status: false (error in successful HTTP response)
    if (response.data?.status === false && response.data?.message) {
      const error: any = new Error(response.data.message);
      error.response = {
        data: {
          status: false,
          message: response.data.message,
        },
      };
      throw error;
    }
    
    return response.data;
  },

  // Decline repair request
  declineRepairRequest: async (requestId: string): Promise<any> => {
    const response = await api.post(`${MECHANIC_ENDPOINTS.REPAIR_REQUESTS}${requestId}/respond/`, {
      data: {
        action: 'decline',
      },
      requestType: 'inbound',
    });
    
    // Check if API returned status: false (error in successful HTTP response)
    if (response.data?.status === false && response.data?.message) {
      const error: any = new Error(response.data.message);
      error.response = {
        data: {
          status: false,
          message: response.data.message,
        },
      };
      throw error;
    }
    
    return response.data;
  },

  // Get mechanic analytics
  getMechanicAnalytics: async (): Promise<any> => {
    return dedupeInFlight('mechanic-analytics', async () => {
      const response = await api.get(MECHANIC_ENDPOINTS.ANALYTICS);
      return response.data;
    });
  },

  // Verify repair request OTP
  verifyRepairRequestOtp: async (requestId: string, otpCode: string): Promise<any> => {
    const response = await api.post(MECHANIC_ENDPOINTS.VERIFY_OTP(requestId), {
      data: {
        otp_code: otpCode,
      },
      requestType: 'inbound',
    });

    // Check if API returned status: false (error in successful HTTP response)
    if (response.data?.status === false && response.data?.message) {
      const error: any = new Error(response.data.message);
      error.response = {
        data: {
          status: false,
          message: response.data.message,
        },
      };
      throw error;
    }

    return response.data;
  },

  // Verify repair completion (from user or mechanic part) with optional payment info
  verifyRepairCompletion: async (
    requestId: string,
    paymentData?: { payment_method?: 'online' | 'cash' | string; payment_reference?: string }
  ): Promise<any> => {
    // If online payment, always use the dedicated verify-payment endpoint
    if (paymentData?.payment_method === 'online' || paymentData?.payment_reference) {
      return mechanicAPI.verifyRepairPayment(requestId, paymentData?.payment_reference);
    }

    const payloadData: any = {
      status: 'verify_completed',
    };
    if (paymentData?.payment_method) {
      payloadData.payment_method = paymentData.payment_method;
    }
    if (paymentData?.payment_reference) {
      payloadData.payment_reference = paymentData.payment_reference;
    }

    const response = await api.patch(`${MECHANIC_ENDPOINTS.REPAIR_REQUESTS}${requestId}/`, {
      data: payloadData,
      requestType: 'inbound',
    });

    // Check if API returned status: false (error in successful HTTP response)
    if (response.data?.status === false && response.data?.message) {
      const error: any = new Error(response.data.message);
      error.response = {
        data: {
          status: false,
          message: response.data.message,
        },
      };
      throw error;
    }

    return response.data;
  },

  /**
   * Initiate or confirm repair payment (customer).
   * POST /mechanics/repair-requests/{repair_id}/pay/
   * - 'online': initializes Paystack and returns an authorization URL.
   * - 'cash_on_delivery': confirms cash paid in hand, debits platform commission
   *   from the mechanic wallet and marks the repair verified.
   */
  initiateRepairPayment: async (
    requestId: string,
    paymentMethod: RepairPaymentMethod = 'online',
    mobileCallbackUrl?: string
  ): Promise<RepairPaymentResponse> => {
    const payload = {
      data: {
        payment_method: paymentMethod,
        ...(mobileCallbackUrl && { mobile_callback_url: mobileCallbackUrl }),
      },
      requestType: 'inbound',
    };

    const response = await api.post(`${MECHANIC_ENDPOINTS.REPAIR_REQUESTS}${requestId}/pay/`, payload);
    const body = response.data;

    if (body?.status === false) {
      const error: any = new Error(body?.message || 'Unable to process payment.');
      error.response = { data: { status: false, message: body?.message } };
      throw error;
    }

    // Normalise Paystack fields (backend may nest them or use different keys)
    const d = body?.data ?? {};
    const authorizationUrl =
      d.authorization_url || d.payment_url || d.paystack?.authorization_url || d.data?.authorization_url || body?.authorization_url;
    const reference =
      d.reference || d.payment_reference || d.paystack?.reference || d.data?.reference || body?.reference;

    return { ...body, authorizationUrl, reference };
  },
  
  // Register device for push notifications
  registerPushDevice: async (fcmToken: string): Promise<any> => {
    const response = await api.post('/users/notifications/devices/', {
      fcm_token: fcmToken
    });
    return response.data;
  },

  getVehicleExpertise: async (): Promise<any> => {
    return dedupeInFlight('vehicle-expertise', async () => {
      const response = await api.get(MECHANIC_ENDPOINTS.VEHICLE_EXPERTISE);
      return response.data;
    });
  },

  getVehicleMakes: async (): Promise<any[]> => {
    return dedupeInFlight('vehicle-makes', async () => {
      const response = await api.get(MECHANIC_ENDPOINTS.VEHICLE_MAKES);
      return response.data;
    });
  },

  getSpecializations: async (): Promise<any[]> => {
    return dedupeInFlight('specializations', async () => {
      const response = await api.get(MECHANIC_ENDPOINTS.SPECIALIZATIONS);
      return response.data;
    });
  },

  createVehicleExpertise: async (expertise: any[]): Promise<any> => {
    const response = await api.post(MECHANIC_ENDPOINTS.VEHICLE_EXPERTISE, {
      requestType: "inbound",
      data: expertise
    });
    return response.data;
  },

  // 5.1 & 5.2 Problem Resolves (Add-ons)
  getProblemResolutions: async (repairId: string): Promise<ProblemResolution[]> => {
    return dedupeInFlight(`problem-resolutions-${repairId}`, async () => {
      const response = await api.get(MECHANIC_ENDPOINTS.PROBLEM_RESOLUTIONS(repairId));
      const data = response.data?.data ?? response.data;
      return Array.isArray(data) ? data : [];
    });
  },

  addProblemResolution: async (
    repairId: string,
    data: { description: string; additional_cost: number }
  ): Promise<any> => {
    const response = await api.post(MECHANIC_ENDPOINTS.PROBLEM_RESOLUTIONS(repairId), {
      data: {
        description: data.description,
        additional_cost: data.additional_cost,
      },
      requestType: 'inbound',
    });

    if (response.data?.status === false && response.data?.message) {
      const error: any = new Error(
        typeof response.data.message === 'string'
          ? response.data.message
          : 'Failed to add problem resolution'
      );
      error.response = { data: response.data };
      throw error;
    }

    return response.data;
  },

  // 5.3 Customer respond to Problem Resolve (approve / reject)
  respondToProblemResolution: async (
    repairId: string,
    resolveId: string,
    action: 'approve' | 'reject'
  ): Promise<any> => {
    const response = await api.post(
      MECHANIC_ENDPOINTS.RESPOND_PROBLEM_RESOLUTION(repairId, resolveId),
      {
        data: {
          action,
        },
        requestType: 'inbound',
      }
    );

    if (response.data?.status === false && response.data?.message) {
      const error: any = new Error(
        typeof response.data.message === 'string'
          ? response.data.message
          : 'Failed to respond to problem resolution'
      );
      error.response = { data: response.data };
      throw error;
    }

    return response.data;
  },

  // 5.4 Mechanic completes job with final actual cost (+30% variance protection)
  completeRepairRequest: async (
    repairId: string,
    actualCost: number
  ): Promise<any> => {
    const response = await api.patch(
      `${MECHANIC_ENDPOINTS.REPAIR_REQUESTS}${repairId}/`,
      {
        data: {
          actual_cost: actualCost,
          status: 'completed',
        },
        requestType: 'inbound',
      }
    );

    if (response.data?.status === false && response.data?.message) {
      const error: any = new Error(
        typeof response.data.message === 'string'
          ? response.data.message
          : 'Failed to complete repair request'
      );
      error.response = { data: response.data };
      throw error;
    }

    return response.data;
  },

  // 6A.2 Customer or mechanic verifies online payment for a repair request
  verifyRepairPayment: async (
    repairId: string,
    reference?: string
  ): Promise<any> => {
    const dedupeKey = `verify-payment-${repairId}-${reference || 'noref'}`;
    return dedupeInFlight(dedupeKey, async () => {
      const payload: any = {
        requestType: 'inbound',
      };
      if (reference) {
        payload.reference = reference;
        payload.data = {
          reference,
        };
      } else {
        payload.data = {};
      }

      const response = await api.post(
        MECHANIC_ENDPOINTS.VERIFY_PAYMENT(repairId),
        payload
      );

      if (response.data?.status === false && response.data?.message) {
        const error: any = new Error(
          typeof response.data.message === 'string'
            ? response.data.message
            : 'Payment verification failed'
        );
        error.response = { data: response.data };
        throw error;
      }

      return response.data;
    });
  },

  // 7 Customer rates the mechanic for a repair request
  rateRepairRequest: async (
    repairId: string,
    ratingData: { rating: number; comment: string }
  ): Promise<any> => {
    const response = await api.post(
      MECHANIC_ENDPOINTS.RATE(repairId),
      {
        data: {
          rating: ratingData.rating,
          comment: ratingData.comment,
        },
        requestType: 'inbound',
      }
    );

    if (response.data?.status === false && response.data?.message) {
      const error: any = new Error(
        typeof response.data.message === 'string'
          ? response.data.message
          : 'Failed to rate specialist'
      );
      error.response = { data: response.data };
      throw error;
    }

    return response.data;
  },
};