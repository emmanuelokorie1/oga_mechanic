import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { mechanicAPI, type RepairPaymentMethod, type ProblemResolution } from '@/lib/api/mechanic';
import { useUserStore } from '@/stores/userStore';

// Hook to fetch repair requests
export const useRepairRequests = (
  status?: string, 
  enabled: boolean = true,
  options?: { refetchInterval?: number | false }
) => {
  const token = useUserStore((state) => state.accessToken);

  return useQuery({
    queryKey: ['mechanic', 'repair-requests', status || 'all'],
    queryFn: () => mechanicAPI.getRepairRequests(status),
    enabled: enabled && !!token,
    staleTime: 60 * 1000, // 60s cache freshness prevents repeated spam
    gcTime: 5 * 60 * 1000,
    retry: 1,
    refetchOnMount: false,
    refetchOnWindowFocus: false, // Prevent focus storm
    refetchOnReconnect: true,
    refetchInterval: options?.refetchInterval ?? false,
    networkMode: 'online',
  });
};

// Hook to fetch mechanic analytics
export const useMechanicAnalytics = (enabled: boolean = true) => {
  const token = useUserStore((state) => state.accessToken);

  return useQuery({
    queryKey: ['mechanic', 'analytics'],
    queryFn: () => mechanicAPI.getMechanicAnalytics(),
    enabled: enabled && !!token,
    staleTime: 60 * 1000, // 60s cache freshness
    gcTime: 10 * 60 * 1000,
    retry: 1,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: true,
    networkMode: 'online',
  });
};

// Hook to accept repair request
export const useAcceptRepairRequest = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (requestId: string) => mechanicAPI.acceptRepairRequest(requestId),
    onSuccess: (_, requestId) => {
      // Invalidate and refetch all related repair request queries
      queryClient.invalidateQueries({ queryKey: ['mechanic', 'repair-requests'] });
      queryClient.invalidateQueries({ queryKey: ['user', 'repair-requests'] });
      queryClient.invalidateQueries({ queryKey: ['repair-request', requestId] });
      queryClient.invalidateQueries({ queryKey: ['mechanic', 'analytics'] });
    },
  });
};

// Hook to decline repair request
export const useDeclineRepairRequest = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (requestId: string) => mechanicAPI.declineRepairRequest(requestId),
    onSuccess: (_, requestId) => {
      // Invalidate and refetch all related repair request queries
      queryClient.invalidateQueries({ queryKey: ['mechanic', 'repair-requests'] });
      queryClient.invalidateQueries({ queryKey: ['user', 'repair-requests'] });
      queryClient.invalidateQueries({ queryKey: ['repair-request', requestId] });
      queryClient.invalidateQueries({ queryKey: ['mechanic', 'analytics'] });
    },
  });
};

// Hook to fetch user's repair requests
export const useUserRepairRequests = (
  status?: string, 
  enabled: boolean = true,
  options?: { refetchInterval?: number | false }
) => {
  const token = useUserStore((state) => state.accessToken);

  return useQuery({
    queryKey: ['user', 'repair-requests', status || 'all'],
    queryFn: () => mechanicAPI.getUserRepairRequests(status),
    enabled: enabled && !!token,
    staleTime: options?.refetchInterval ? 0 : 60 * 1000,
    gcTime: 5 * 60 * 1000, // 5 minutes
    retry: 1,
    placeholderData: (previousData) => previousData,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: true,
    refetchInterval: options?.refetchInterval ?? false,
    networkMode: 'online',
  });
};

// Hook to fetch repair request detail by ID with smart status-aware polling
export const useRepairRequestDetail = (requestId: string | undefined, pollInterval?: number) => {
  const token = useUserStore((state) => state.accessToken);

  return useQuery({
    queryKey: ['repair-request', requestId],
    queryFn: () => mechanicAPI.getRepairRequestDetail(requestId!),
    enabled: !!requestId && !!token,
    staleTime: 30 * 1000,
    gcTime: 5 * 60 * 1000,
    retry: 1,
    refetchOnMount: true, // refetch on screen re-entry if older than staleTime
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    refetchInterval: (query) => {
      // If caller explicitly configured an interval, honor it; otherwise disable polling in favor of WebSockets
      if (pollInterval !== undefined) {
        return pollInterval > 0 ? pollInterval : false;
      }

      // WebSocket events ('repair-request-updated', 'repair_in_transit', etc.)
      // handle real-time sync without polling the endpoint every interval.
      return false;
    },
    networkMode: 'online',
  });
};

// Hook to update repair request
export const useUpdateRepairRequest = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ requestId, payload }: { requestId: string; payload: any }) =>
      mechanicAPI.updateRepairRequest(requestId, payload),
    onSuccess: (_, variables) => {
      // Invalidate active repair request detail
      queryClient.invalidateQueries({ queryKey: ['repair-request', variables.requestId], refetchType: 'active' });
      // Invalidate active repair requests lists
      queryClient.invalidateQueries({ queryKey: ['user', 'repair-requests'], refetchType: 'active' });
      queryClient.invalidateQueries({ queryKey: ['mechanic', 'repair-requests'], refetchType: 'active' });
    },
  });
};

// Hook to update repair request status (e.g., in_transit, in_progress)
export const useUpdateRepairRequestStatus = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ requestId, status }: { requestId: string; status: string }) =>
      mechanicAPI.updateRepairRequestStatus(requestId, status),
    onSuccess: (_, variables) => {
      // Reflect the new status immediately so status-driven UI (e.g. OTP entry) appears at once
      queryClient.setQueryData(['repair-request', variables.requestId], (old: any) => {
        if (!old) return old;
        return old.data && typeof old.data === 'object'
          ? { ...old, data: { ...old.data, status: variables.status } }
          : { ...old, status: variables.status };
      });
      // Invalidate and refetch all related repair request queries
      queryClient.invalidateQueries({ queryKey: ['mechanic', 'repair-requests'] });
      queryClient.invalidateQueries({ queryKey: ['user', 'repair-requests'] });
      queryClient.invalidateQueries({ queryKey: ['repair-request', variables.requestId] });
      queryClient.invalidateQueries({ queryKey: ['mechanic', 'analytics'] });
    },
  });
};

// Hook to cancel repair request (for mechanics after accepting)
export const useCancelRepairRequest = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ requestId, reason }: { requestId: string; reason: string }) =>
      mechanicAPI.cancelRepairRequest(requestId, reason),
    onSuccess: (_, variables) => {
      // Invalidate and refetch all related repair request queries
      queryClient.invalidateQueries({ queryKey: ['mechanic', 'repair-requests'] });
      queryClient.invalidateQueries({ queryKey: ['user', 'repair-requests'] });
      queryClient.invalidateQueries({ queryKey: ['repair-request', variables.requestId] });
      queryClient.invalidateQueries({ queryKey: ['mechanic', 'analytics'] });
    },
  });
};

// Hook to verify repair request OTP
export const useVerifyRepairRequestOtp = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ requestId, otpCode }: { requestId: string; otpCode: string }) =>
      mechanicAPI.verifyRepairRequestOtp(requestId, otpCode),
    onSuccess: (_, variables) => {
      // Invalidate and refetch repair request detail
      queryClient.invalidateQueries({ queryKey: ['repair-request', variables.requestId] });
      // Invalidate both user and mechanic repair requests list
      queryClient.invalidateQueries({ queryKey: ['user', 'repair-requests'] });
      queryClient.invalidateQueries({ queryKey: ['mechanic', 'repair-requests'] });
    },
  });
};

export interface VerifyRepairCompletionArgs {
  requestId: string;
  paymentData?: {
    payment_method?: 'online' | 'cash' | string;
    payment_reference?: string;
  };
}

// Hook to verify repair completion (from user part)
export const useVerifyRepairCompletion = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (args: string | VerifyRepairCompletionArgs) => {
      if (typeof args === 'string') {
        return mechanicAPI.verifyRepairCompletion(args);
      }
      return mechanicAPI.verifyRepairCompletion(args.requestId, args.paymentData);
    },
    onSuccess: (_, args) => {
      const requestId = typeof args === 'string' ? args : args.requestId;
      // Invalidate and refetch all related repair request queries
      queryClient.invalidateQueries({ queryKey: ['mechanic', 'repair-requests'] });
      queryClient.invalidateQueries({ queryKey: ['user', 'repair-requests'] });
      queryClient.invalidateQueries({ queryKey: ['repair-request', requestId] });
      queryClient.invalidateQueries({ queryKey: ['mechanic', 'analytics'] });
    },
  });
};

// Hook to initiate (online) or confirm (cash_on_delivery) payment for a repair request
export const useInitiateRepairPayment = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      requestId,
      paymentMethod,
      mobileCallbackUrl,
    }: {
      requestId: string;
      paymentMethod: RepairPaymentMethod;
      mobileCallbackUrl?: string;
    }) => mechanicAPI.initiateRepairPayment(requestId, paymentMethod, mobileCallbackUrl),
    onSuccess: (_, { requestId, paymentMethod }) => {
      // Cash payment finalizes the repair immediately on the backend
      if (paymentMethod === 'cash_on_delivery') {
        queryClient.invalidateQueries({ queryKey: ['repair-request', requestId] });
        queryClient.invalidateQueries({ queryKey: ['user', 'repair-requests'] });
        queryClient.invalidateQueries({ queryKey: ['mechanic', 'repair-requests'] });
      }
    },
  });
};

// Hook to fetch problem resolutions (itemized add-ons) for a repair request
export const useProblemResolutions = (
  repairId: string | undefined,
  enabled: boolean = true
) => {
  const token = useUserStore((state) => state.accessToken);

  return useQuery<ProblemResolution[]>({
    queryKey: ['problem-resolutions', repairId],
    queryFn: () => mechanicAPI.getProblemResolutions(repairId!),
    enabled: !!repairId && !!token && enabled,
    staleTime: 15 * 1000,
    gcTime: 5 * 60 * 1000,
    refetchOnMount: true,
  });
};

// Hook for mechanic to submit a problem resolution (add-on)
export const useAddProblemResolution = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      repairId,
      description,
      additionalCost,
    }: {
      repairId: string;
      description: string;
      additionalCost: number;
    }) =>
      mechanicAPI.addProblemResolution(repairId, {
        description,
        additional_cost: additionalCost,
      }),
    onSuccess: (data: any, variables) => {
      // 1. Direct Zero-Endpoint Cache Mutation: inject newly added resolution
      const newResolution = data?.data || data?.resolution || data;
      if (newResolution && (newResolution.id || newResolution.description)) {
        const item: ProblemResolution = {
          id: newResolution.id || `temp_${Date.now()}`,
          description: newResolution.description || variables.description,
          additional_cost: newResolution.additional_cost || variables.additionalCost,
          status: newResolution.status || 'pending',
          created_at: newResolution.created_at || new Date().toISOString(),
        };

        queryClient.setQueryData(['problem-resolutions', variables.repairId], (old: any) => {
          const list = Array.isArray(old) ? old : [];
          if (list.some((r: any) => r?.id === item.id)) return list;
          return [...list, item];
        });

        // Also update repair-request detail cache if it embeds problem_resolutions
        queryClient.setQueryData(['repair-request', variables.repairId], (old: any) => {
          if (!old) return old;
          const base = old.data ? old.data : old;
          const list = Array.isArray(base.problem_resolutions) ? base.problem_resolutions : [];
          if (list.some((r: any) => r?.id === item.id)) return old;
          const updated = { ...base, problem_resolutions: [...list, item] };
          return old.data ? { ...old, data: updated } : updated;
        });
      } else {
        queryClient.invalidateQueries({
          queryKey: ['problem-resolutions', variables.repairId],
          refetchType: 'active',
        });
      }
    },
  });
};

// Hook for customer to approve or reject a problem resolution
export const useRespondProblemResolution = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      repairId,
      resolveId,
      action,
    }: {
      repairId: string;
      resolveId: string;
      action: 'approve' | 'reject';
    }) =>
      mechanicAPI.respondToProblemResolution(repairId, resolveId, action),
    onSuccess: (data: any, variables) => {
      // 1. Direct Zero-Endpoint Cache Mutation: update resolution status in problem-resolutions cache
      queryClient.setQueryData(['problem-resolutions', variables.repairId], (old: any) => {
        if (!Array.isArray(old)) return old;
        return old.map((r: any) =>
          r?.id === variables.resolveId ? { ...r, status: variables.action === 'approve' ? 'approved' : 'rejected' } : r
        );
      });

      // 2. Direct Zero-Endpoint Cache Mutation: update repair detail cache (budget & resolutions)
      const newEstimatedCost = data?.data?.new_estimated_cost;
      const maxAllowedCost = data?.data?.max_allowed_cost;

      queryClient.setQueryData(['repair-request', variables.repairId], (old: any) => {
        if (!old) return old;
        const base = old.data ? old.data : old;
        const updatedResolutions = Array.isArray(base.problem_resolutions)
          ? base.problem_resolutions.map((r: any) =>
              r?.id === variables.resolveId
                ? { ...r, status: variables.action === 'approve' ? 'approved' : 'rejected' }
                : r
            )
          : base.problem_resolutions;

        const updated = {
          ...base,
          estimated_cost: newEstimatedCost !== undefined ? newEstimatedCost : base.estimated_cost,
          max_allowed_cost: maxAllowedCost !== undefined ? maxAllowedCost : base.max_allowed_cost,
          problem_resolutions: updatedResolutions,
        };
        return old.data ? { ...old, data: updated } : updated;
      });
    },
  });
};

// Hook for mechanic to complete repair request with actual_cost (+30% variance protection)
export const useCompleteRepairJob = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      requestId,
      actualCost,
    }: {
      requestId: string;
      actualCost: number;
    }) => mechanicAPI.completeRepairRequest(requestId, actualCost),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ['repair-request', variables.requestId],
      });
      queryClient.invalidateQueries({
        queryKey: ['mechanic', 'repair-requests'],
      });
      queryClient.invalidateQueries({
        queryKey: ['user', 'repair-requests'],
      });
      queryClient.invalidateQueries({
        queryKey: ['mechanic', 'analytics'],
      });
    },
  });
};

// Hook to verify repair payment online
export const useVerifyRepairPayment = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      repairId,
      reference,
    }: {
      repairId: string;
      reference?: string;
    }) => mechanicAPI.verifyRepairPayment(repairId, reference),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ['repair-request', variables.repairId],
      });
      queryClient.invalidateQueries({
        queryKey: ['user', 'repair-requests'],
      });
      queryClient.invalidateQueries({
        queryKey: ['mechanic', 'repair-requests'],
      });
      queryClient.invalidateQueries({
        queryKey: ['mechanic', 'analytics'],
      });
      queryClient.invalidateQueries({
        queryKey: ['wallet'],
      });
    },
  });
};

// Hook for customer to rate mechanic on a repair request
export const useRateRepairRequest = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      repairId,
      rating,
      comment,
    }: {
      repairId: string;
      rating: number;
      comment: string;
    }) => mechanicAPI.rateRepairRequest(repairId, { rating, comment }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ['repair-request', variables.repairId],
      });
      queryClient.invalidateQueries({
        queryKey: ['user', 'repair-requests'],
      });
    },
  });
};

