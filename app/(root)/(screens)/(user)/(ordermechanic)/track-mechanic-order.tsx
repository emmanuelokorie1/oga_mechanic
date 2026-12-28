import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { View, Text, ScrollView, RefreshControl, Linking, Platform, Alert } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { communicationsAPI, extractChatRooms } from '@/lib/api/communications';
import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams, useFocusEffect } from 'expo-router';
import BackArrowBtn from '@/components/BackArrowBtn';
import ContactSelectionModal from '@/components/modals/ContactSelectionModal';
import { formatWhatsAppNumber, OGA_MECHANIC_ADMIN_PHONE, resolvePhoneWithAdminFallback } from '@/utils/phoneUtils';
import CustomButton from '@/components/CustomButton';
import { routes } from '@/constants/routes';
import LoadingSpinner from '@/components/LoadingSpinner';
import TrackOrderSkeleton from '@/components/skeletons/TrackOrderSkeleton';
import AnimatedErrorCard from '@/components/AnimatedErrorCard';
import { useArrivalCodeStore } from '@/stores/arrivalCodeStore';
import { getApiErrorMessage } from '@/utils/errorMessages';
import { CheckCircleIcon as CheckCircleIconSolid } from 'react-native-heroicons/solid';
import {
  useRepairRequestDetail,
  useCancelRepairRequest,
  useInitiateRepairPayment,
  useProblemResolutions,
  useRespondProblemResolution,
  useRateRepairRequest,
} from '@/hooks/useRepairRequests';
import { useVehicleMakes } from '@/hooks/useVehicleMakes';
import { useServiceTypes } from '@/hooks/useServiceTypes';
import { resolveServiceDisplayName, isIdLike } from '@/utils/serviceUtils';
import MechanicReviewModal from '@/components/modals/MechanicReviewModal';
import CancelRequestModal from '@/components/modals/CancelRequestModal';
import PaymentMethodModal from '@/components/modals/PaymentMethodModal';
import EditRequestConfirmModal from '@/components/modals/EditRequestConfirmModal';
import CashPaymentConfirmModal from '@/components/modals/CashPaymentConfirmModal';
import {
  useCreateMechanicReview,
  useUpdateMechanicReview,
  useDeleteMechanicReview,
  useGetMechanicReviews,
} from '@/hooks/useMechanics';
import { usePrimaryUserProfile } from '@/hooks/useUserProfile';
import { useCustomAlert } from '@/hooks/useCustomAlert';
import CustomAlert from '@/components/CustomAlert';
import { useRepairCompletionStore } from '@/stores/repairCompletionStore';

// Modular Subcomponents
import {
  OrderStatus,
  TrackOrderData,
  TrackLiveMapHero,
  TrackSearchingHero,
  TrackActiveRepairHero,
  TrackArrivalSecurityPass,
  TrackMilestoneStepper,
  TrackInvoiceCard,
  TrackReviewCard,
  TrackBookingDetailsCard,
  CustomerProblemResolutionsCard,
} from '@/components/trackMechanicMetrics';

const openInMaps = async (address: string) => {
  if (!address) return;
  const encodedAddress = encodeURIComponent(address);
  const googleMapsUrl = `comgooglemaps://?q=${encodedAddress}`;
  const appleMapsUrl = `maps://0,0?q=${encodedAddress}`;
  const webUrl = `https://www.google.com/maps/search/?api=1&query=${encodedAddress}`;

  if (Platform.OS === 'ios') {
    try {
      const canOpenGoogleMaps = await Linking.canOpenURL('comgooglemaps://');
      if (canOpenGoogleMaps) {
        await Linking.openURL(googleMapsUrl);
      } else {
        await Linking.openURL(appleMapsUrl);
      }
    } catch {
      Linking.openURL(webUrl);
    }
  } else {
    const androidUrl = `geo:0,0?q=${encodedAddress}`;
    Linking.openURL(androidUrl).catch(() => {
      Linking.openURL(webUrl);
    });
  }
};

const TrackMechanicOrder = () => {
  const params = useLocalSearchParams();
  const orderId = useMemo(() => {
    const rawId = params?.orderId || params?.id;
    return Array.isArray(rawId) ? rawId[0] : (rawId as string | undefined);
  }, [params?.orderId, params?.id]);

  const [refreshing, setRefreshing] = useState(false);
  const [showDetailedTimeline, setShowDetailedTimeline] = useState(false);

  // Modal states
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [selectedInitialRating, setSelectedInitialRating] = useState<number>(5);
  const [showEditConfirmModal, setShowEditConfirmModal] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [selectedCancelReason, setSelectedCancelReason] = useState<string>('');

  // Copy to clipboard state
  const [isContactModalVisible, setIsContactModalVisible] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [isAddressCopied, setIsAddressCopied] = useState(false);
  const copyTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const addressCopyTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Review mutations
  const createReviewMutation = useCreateMechanicReview();
  const updateReviewMutation = useUpdateMechanicReview();
  const deleteReviewMutation = useDeleteMechanicReview();

  // User profile
  const { data: primaryProfileData } = usePrimaryUserProfile();
  const currentUserId = primaryProfileData?.data?.user_id;
  const currentUserEmail = primaryProfileData?.data?.email;

  // Repair Request mutations
  const cancelRequestMutation = useCancelRepairRequest();
  const initiatePaymentMutation = useInitiateRepairPayment();
  const rateRepairMutation = useRateRepairRequest();

  const insets = useSafeAreaInsets();

  // Payment states
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showCashConfirmModal, setShowCashConfirmModal] = useState(false);
  const [isInitiatingPayment, setIsInitiatingPayment] = useState(false);

  // Custom Alert
  const { visible: alertVisible, alertConfig, hideAlert, showError, showSuccess } = useCustomAlert();
  const [isStartingChat, setIsStartingChat] = useState(false);

  // Mechanic Location State
  const [mechanicLocation, setMechanicLocation] = useState<{ latitude: number; longitude: number } | null>(null);

  // Query Order Detail
  const {
    data: orderData,
    isLoading: isLoadingData,
    error: errorData,
    refetch,
  } = useRepairRequestDetail(orderId);

  // Query Problem Resolutions (itemized add-ons) - only eligible once mechanic is assigned/working
  const currentOrderStatus = (orderData?.data?.status || '').toLowerCase();
  const isResolutionsEligible =
    !!orderId &&
    !!orderData?.data &&
    currentOrderStatus !== 'pending' &&
    currentOrderStatus !== 'cancelled' &&
    currentOrderStatus !== 'declined';

  const {
    data: problemResolutions = [],
    refetch: refetchProblemResolutions,
  } = useProblemResolutions(orderId, isResolutionsEligible);

  const respondProblemResolutionMutation = useRespondProblemResolution();
  const [activeRespondingResolutionId, setActiveRespondingResolutionId] = useState<string | null>(null);

  const refetchRef = useRef(refetch);
  refetchRef.current = refetch;

  const isInitialLoadRef = useRef(true);

  useFocusEffect(
    useCallback(() => {
      if (isInitialLoadRef.current) {
        isInitialLoadRef.current = false;
        return;
      }
      refetchRef.current();
    }, [])
  );

  // Pending response timer
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    const rawStatus = orderData?.data?.status || 'pending';
    if (rawStatus !== 'pending') return;

    const requestedTime = orderData?.data?.requested_at
      ? new Date(orderData.data.requested_at).getTime()
      : (orderData?.data?.created_at ? new Date(orderData.data.created_at).getTime() : Date.now());

    const updateTimer = () => {
      const now = Date.now();
      const diffSec = Math.max(0, Math.floor((now - requestedTime) / 1000));
      setElapsedSeconds(diffSec);
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [orderData?.data?.status, orderData?.data?.requested_at, orderData?.data?.created_at]);

  // Vehicle makes & Service types
  const { data: vehicleMakes } = useVehicleMakes();
  const { serviceTypes } = useServiceTypes();

  const serviceLat = orderData?.data?.service_latitude ? Number(orderData.data.service_latitude) : undefined;
  const serviceLng = orderData?.data?.service_longitude ? Number(orderData.data.service_longitude) : undefined;

  useEffect(() => {
    const apiLat = orderData?.data?.mechanic_latitude;
    const apiLng = orderData?.data?.mechanic_longitude;

    if (apiLat && apiLng) {
      setMechanicLocation({ latitude: Number(apiLat), longitude: Number(apiLng) });
    } else if (serviceLat && serviceLng && !mechanicLocation) {
      setMechanicLocation({ latitude: serviceLat, longitude: serviceLng });
    }
  }, [orderData?.data?.mechanic_latitude, orderData?.data?.mechanic_longitude, serviceLat, serviceLng, mechanicLocation]);

  const getMakeName = (makeId: string | number) => {
    if (!makeId) return '';
    if (typeof makeId === 'string' && !isIdLike(makeId)) return makeId;
    if (!vehicleMakes) return '';
    const make = vehicleMakes.find(
      (m) => m.id.toString() === makeId.toString() || m.name?.toLowerCase() === makeId.toString().toLowerCase()
    );
    return make?.name || '';
  };

  const getModelName = (makeId: string | number, modelId: string | number) => {
    if (!modelId) return '';
    if (typeof modelId === 'string' && !isIdLike(modelId)) return modelId;
    if (!vehicleMakes) return '';
    const make = vehicleMakes.find(
      (m) => m.id.toString() === makeId?.toString() || m.name?.toLowerCase() === makeId?.toString().toLowerCase()
    );
    const model = make?.models?.find(
      (m) => m.id.toString() === modelId.toString() || m.name?.toLowerCase() === modelId.toString().toLowerCase()
    );
    return model?.name || '';
  };

  const copyToClipboard = async (text: string) => {
    try {
      if (!text || text.trim() === '') return;
      await Clipboard.setStringAsync(text);
      setIsCopied(true);
      if (copyTimeoutRef.current) clearTimeout(copyTimeoutRef.current);
      copyTimeoutRef.current = setTimeout(() => setIsCopied(false), 2500);
    } catch (error) {
      console.error('Failed to copy to clipboard:', error);
    }
  };

  const copyAddressToClipboard = async (text: string) => {
    try {
      if (!text || text.trim() === '') return;
      await Clipboard.setStringAsync(text);
      setIsAddressCopied(true);
      if (addressCopyTimeoutRef.current) clearTimeout(addressCopyTimeoutRef.current);
      addressCopyTimeoutRef.current = setTimeout(() => setIsAddressCopied(false), 2500);
    } catch (error) {
      console.error('Failed to copy address:', error);
    }
  };

  useEffect(() => {
    return () => {
      if (copyTimeoutRef.current) clearTimeout(copyTimeoutRef.current);
      if (addressCopyTimeoutRef.current) clearTimeout(addressCopyTimeoutRef.current);
    };
  }, []);

  const statusFlow: OrderStatus[] = [
    {
      id: 'pending',
      label: 'Request Submitted',
      description: 'Your request has been sent to nearby specialists',
      completed: false,
      active: false,
    },
    {
      id: 'accepted',
      label: 'Request Accepted',
      description: 'The specialist has accepted your booking',
      completed: false,
      active: false,
    },
    {
      id: 'in_transit',
      label: 'Specialist On The Way',
      description: 'The specialist is traveling to your location',
      completed: false,
      active: false,
    },
    {
      id: 'arrived',
      label: 'Specialist Arrived',
      description: 'The specialist has reached your destination',
      completed: false,
      active: false,
    },
    {
      id: 'in_progress',
      label: 'Repair In Progress',
      description: 'Work is currently ongoing on your vehicle',
      completed: false,
      active: false,
    },
    {
      id: 'completed',
      label: 'Service Completed',
      description: 'Repairs have been marked complete by specialist',
      completed: false,
      active: false,
    },
    {
      id: 'verified',
      label: 'Job Verified & Settled',
      description: 'You confirmed completion and settled invoice',
      completed: false,
      active: false,
    },
  ];

  const getStatusFlow = (currStatus: string, orderTimestamps?: any) => {
    const statusMap: Record<string, number> = {
      pending: 0,
      accepted: 1,
      in_transit: 2,
      arrived: 3,
      in_progress: 4,
      completed: 5,
      verified: 6,
      verify_completed: 6,
      cancelled: -1,
      declined: -1,
    };

    const apiStatus = currStatus.toLowerCase();
    let currentStep = statusMap[apiStatus] ?? 0;
    const isVerified = apiStatus === 'verified' || apiStatus === 'verify_completed' || !!orderTimestamps?.verify_completed_at;

    if (isVerified) {
      currentStep = 7;
    } else if (apiStatus === 'completed') {
      currentStep = 6;
    }

    const timestampMap: Record<string, string | null> = {
      pending: orderTimestamps?.requested_at || null,
      accepted: orderTimestamps?.accepted_at || null,
      in_transit: orderTimestamps?.in_transit_at || null,
      arrived: orderTimestamps?.arrived_at || null,
      in_progress: orderTimestamps?.in_progress_at || null,
      completed: orderTimestamps?.completed_at || null,
      verified: orderTimestamps?.verify_completed_at || null,
    };

    return statusFlow.map((status, index) => {
      const timestamp = timestampMap[status.id];
      const isPastStep = currentStep >= 0 && index < currentStep;
      const isCurrentStep = index === currentStep;

      return {
        ...status,
        completed: isPastStep || !!timestamp,
        active: isCurrentStep,
        timestamp: timestamp || null,
      };
    });
  };

  const order: TrackOrderData = (() => {
    if (!orderData?.data) {
      return {
        id: String(orderId || ''),
        mechanic_name: 'Specialist',
        mechanic_id: '',
        mechanic_phone: '',
        service_type: 'Vehicle Service',
        vehicle_make: '',
        vehicle_model: '',
        vehicle_year: 0,
        problem_description: '',
        service_address: '',
        preferred_date: new Date().toISOString(),
        preferred_time_slot: '',
        status: 'pending',
        notes: '',
        schedule: false,
        estimated_cost: null,
        actual_cost: null,
      };
    }

    const request = orderData.data;
    const mechanicName = request.mechanic
      ? `${request.mechanic.first_name || ''} ${request.mechanic.last_name || ''}`.trim() || 'Assigned Specialist'
      : 'Assigned Specialist';

    const makeId = request.vehicle_make;
    const modelId = request.vehicle_model;
    const makeName = getMakeName(makeId);
    let modelName = getModelName(makeId, modelId);
    if (makeName && modelName && modelName.toLowerCase().startsWith(makeName.toLowerCase())) {
      modelName = modelName.slice(makeName.length).trim();
    }

    const mechanicId =
      request.mechanic?.user?.id?.toString() ||
      request.mechanic?.user_id?.toString() ||
      request.mechanic?.id?.toString() ||
      request.mechanic_id?.toString() ||
      '';
    const mechanicPhone = request.mechanic?.phone_number || request.mechanic?.phone || '';

    return {
      id: request.id?.toString() || orderId || '',
      mechanic_name: mechanicName,
      mechanic_id: mechanicId,
      mechanic_phone: mechanicPhone,
      mechanic_image: request.mechanic?.selfie || request.mechanic?.avatar || request.mechanic?.profile_picture || undefined,
      service_type: resolveServiceDisplayName(request, serviceTypes) || (request.problem_description ? 'Vehicle Repair' : 'Repair Service'),
      vehicle_make: makeName,
      vehicle_model: modelName,
      vehicle_year: request.vehicle_year || 0,
      problem_description: request.problem_description || request.description || '',
      service_address: request.service_address || request.address || '',
      preferred_date: request.preferred_date || request.requested_at || new Date().toISOString(),
      preferred_time_slot: request.preferred_time_slot || request.time_slot || '',
      status: request.status || 'pending',
      schedule: !!request.schedule,
      notes: request.notes || '',
      estimated_cost: request.estimated_cost ?? null,
      actual_cost: request.actual_cost ?? null,
      problem_resolutions: request.problem_resolutions || [],
      payment_method: request.payment_method || null,
      payment_status: request.payment_status || null,
      requested_at: request.requested_at || null,
      accepted_at: request.accepted_at || null,
      in_transit_at: request.in_transit_at || null,
      arrived_at: request.arrived_at || null,
      in_progress_at: request.in_progress_at || null,
      started_at: request.started_at || null,
      completed_at: request.completed_at || null,
      cancelled_at: request.cancelled_at || null,
      verify_completed_at: request.verify_completed_at || null,
    };
  })();

  const currentStatus = order.status || 'pending';

  const orderAmount = useMemo(() => {
    const raw =
      orderData?.data?.total_amount ??
      orderData?.data?.actual_cost ??
      orderData?.data?.estimated_cost ??
      orderData?.data?.amount ??
      order.actual_cost ??
      order.estimated_cost;
    const num = parseFloat(String(raw || '0'));
    return !Number.isFinite(num) || num <= 0 ? 0 : num;
  }, [order, orderData]);

  const statusSteps = getStatusFlow(currentStatus, {
    requested_at: order.requested_at,
    accepted_at: order.accepted_at,
    in_transit_at: order.in_transit_at,
    arrived_at: order.arrived_at,
    in_progress_at: order.in_progress_at,
    completed_at: order.completed_at,
    cancelled_at: order.cancelled_at,
    verify_completed_at: order.verify_completed_at,
  });

  const rawPaymentStatus = (
    order.payment_status ||
    orderData?.data?.payment_status ||
    orderData?.data?.order?.payment_status ||
    ''
  ).toString().toLowerCase();

  const isPaid =
    rawPaymentStatus === 'paid' ||
    rawPaymentStatus === 'success' ||
    rawPaymentStatus === 'successful';

  const isAwaitingPayment =
    currentStatus === 'completed' &&
    !isPaid &&
    !order.verify_completed_at &&
    !orderData?.data?.verify_completed_at;

  const isOrderVerified =
    currentStatus === 'verified' ||
    currentStatus === 'verify_completed' ||
    isPaid ||
    !!order.verify_completed_at ||
    !!orderData?.data?.verify_completed_at;

  const previousStatusRef = useRef(currentStatus);
  useEffect(() => {
    if (
      currentStatus === 'completed' &&
      previousStatusRef.current !== 'completed' &&
      !isPaid &&
      !order.verify_completed_at &&
      !orderData?.data?.verify_completed_at
    ) {
      setShowPaymentModal(true);
    }
    previousStatusRef.current = currentStatus;
  }, [currentStatus, isPaid, order.verify_completed_at, orderData?.data?.verify_completed_at]);

  useEffect(() => {
    if (params?.openPayment === 'true' && isAwaitingPayment) {
      setShowPaymentModal(true);
    }
  }, [params?.openPayment, isAwaitingPayment]);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refetch(), refetchProblemResolutions()]);
    setRefreshing(false);
  };

  const handleRespondProblemResolution = async (resolveId: string, action: 'approve' | 'reject') => {
    if (!orderId) return;
    setActiveRespondingResolutionId(resolveId);
    try {
      const res = await respondProblemResolutionMutation.mutateAsync({
        repairId: orderId,
        resolveId,
        action,
      });
      showSuccess(
        action === 'approve' ? 'Add-on Approved' : 'Add-on Declined',
        res?.message ||
          (action === 'approve'
            ? 'Problem resolution approved. Estimated budget updated.'
            : 'You declined the additional repair work.')
      );
    } catch (err: any) {
      showError('Error', getApiErrorMessage(err) || 'Failed to update problem resolution');
    } finally {
      setActiveRespondingResolutionId(null);
    }
  };

  const handleCancel = () => {
    if (currentStatus === 'in_progress') {
      Alert.alert(
        'Repair In Progress',
        'Your specialist is actively working on your vehicle with your verified code. Cancelling now will terminate all ongoing work and may incur diagnostic or labor fees.\n\nAre you sure you want to abort this repair?',
        [
          { text: 'Continue Repair', style: 'cancel' },
          {
            text: 'Yes, Abort Repair',
            style: 'destructive',
            onPress: () => setShowCancelModal(true),
          },
        ]
      );
    } else if (currentStatus === 'in_transit' || currentStatus === 'arrived') {
      Alert.alert(
        'Specialist is on the way!',
        'The specialist is already en route to your location. Are you sure you want to cancel this booking?',
        [
          { text: 'Keep Booking', style: 'cancel' },
          {
            text: 'Yes, Cancel',
            style: 'destructive',
            onPress: () => setShowCancelModal(true),
          },
        ]
      );
    } else {
      setShowCancelModal(true);
    }
  };

  const handleCancelSubmit = async () => {
    if (!selectedCancelReason && !cancelReason.trim()) {
      showError('Reason Required', 'Please select or provide a reason for cancellation.');
      return;
    }

    if (!orderId) {
      showError('Error', 'Order ID is missing. Cannot cancel request.');
      return;
    }

    const finalReason = selectedCancelReason === 'Other' ? cancelReason.trim() : selectedCancelReason;

    cancelRequestMutation.mutate(
      { requestId: orderId, reason: finalReason },
      {
        onSuccess: () => {
          showSuccess('Success', 'Request cancelled successfully');
          setShowCancelModal(false);
          setCancelReason('');
          setSelectedCancelReason('');
          setTimeout(() => {
            router.back();
          }, 1500);
        },
        onError: (err: any) => {
          showError('Error', getApiErrorMessage(err));
        },
      }
    );
  };

  const handleSelectPaymentMethod = async (method: string) => {
    setShowPaymentModal(false);

    if (method === 'cash_on_delivery') {
      setShowCashConfirmModal(true);
      return;
    }

    if (method === 'online') {
      await handleOnlinePayment();
    }
  };

  // Cash on delivery: POST /pay/ confirms cash in hand and marks the repair verified
  const handleConfirmCashPayment = () => {
    if (!orderId) return;

    initiatePaymentMutation.mutate(
      { requestId: orderId, paymentMethod: 'cash_on_delivery' },
      {
        onSuccess: (response) => {
          setShowCashConfirmModal(false);
          showSuccess(
            'Order Completed!',
            response?.message || 'Cash payment recorded and order completed. Please rate your specialist.'
          );
          refetch();
          setTimeout(() => {
            setShowReviewModal(true);
          }, 600);
        },
        onError: (err: any) => {
          setShowCashConfirmModal(false);
          showError('Payment Error', getApiErrorMessage(err));
        },
      }
    );
  };

  // Online: POST /pay/ initializes Paystack and returns an authorization URL
  const handleOnlinePayment = async () => {
    if (!orderId) return;
    setIsInitiatingPayment(true);

    try {
      const response = await initiatePaymentMutation.mutateAsync({
        requestId: orderId,
        paymentMethod: 'online',
        mobileCallbackUrl: 'ogamechanic://payment-callback',
      });

      if (!response.authorizationUrl) {
        showError('Payment Error', response?.message || 'Unable to start payment. Please try again.');
        return;
      }

      useRepairCompletionStore.getState().hideCompletionModal();
      if (orderId) {
        useRepairCompletionStore.getState().dismissOrder(orderId);
      }

      router.push({
        pathname: '/(root)/(screens)/(user)/payment',
        params: {
          paymentUrl: response.authorizationUrl,
          orderId,
          totalAmount: orderAmount.toString(),
          paymentReference: response.reference || '',
          orderType: 'mechanic',
        },
      });
    } catch (err: any) {
      showError('Payment Error', getApiErrorMessage(err));
    } finally {
      setIsInitiatingPayment(false);
    }
  };

  const mechanicTargetId = useMemo(() => {
    const m = orderData?.data?.mechanic;
    return (m?.user?.id || m?.user_id || m?.id || orderData?.data?.mechanic_id || order?.mechanic_id || '')?.toString();
  }, [orderData?.data?.mechanic, orderData?.data?.mechanic_id, order?.mechanic_id]);

  const { data: reviewsResponse, refetch: refetchReviews, isFetched: isReviewsFetched } = useGetMechanicReviews(mechanicTargetId);

  const reviewsList = useMemo(() => {
    if (!reviewsResponse) return [];
    const arr = reviewsResponse?.data || (Array.isArray(reviewsResponse) ? reviewsResponse : []);
    return Array.isArray(arr) ? arr : [];
  }, [reviewsResponse]);

  const userReview = useMemo(() => {
    if (!reviewsList.length) return null;
    return reviewsList.find((r: any) => {
      const rUserId = r.user?.id || r.user_id || (typeof r.user === 'string' && !r.user.includes('@') ? r.user : null);
      const rEmail = r.user?.email || (typeof r.user === 'string' && r.user.includes('@') ? r.user : null);
      const matchesId = currentUserId && rUserId && String(rUserId).toLowerCase() === String(currentUserId).toLowerCase();
      const matchesEmail = currentUserEmail && rEmail && rEmail.toLowerCase() === currentUserEmail.toLowerCase();
      return matchesId || matchesEmail;
    });
  }, [reviewsList, currentUserId, currentUserEmail]);

  // Auto-present Rate Mechanic modal when order is verified/paid and customer has not yet reviewed (Step 8)
  const hasAutoPromptedReviewRef = useRef(false);
  useEffect(() => {
    if (
      isOrderVerified &&
      isReviewsFetched &&
      !userReview &&
      !hasAutoPromptedReviewRef.current
    ) {
      hasAutoPromptedReviewRef.current = true;
      const timer = setTimeout(() => {
        setShowReviewModal(true);
      }, 700);
      return () => clearTimeout(timer);
    }
  }, [isOrderVerified, isReviewsFetched, userReview]);

  // Open review modal immediately if redirected from payment with openReview=true
  useEffect(() => {
    if (params?.openReview === 'true' && !userReview) {
      const timer = setTimeout(() => {
        setShowReviewModal(true);
      }, 450);
      return () => clearTimeout(timer);
    }
  }, [params?.openReview, userReview]);

  const handleReviewSubmit = async (rating: number, comment: string) => {
    const targetMechanicId = mechanicTargetId || order.mechanic_id;

    try {
      if (userReview && targetMechanicId) {
        await updateReviewMutation.mutateAsync({
          mechanicId: targetMechanicId,
          reviewId: userReview.id,
          payload: { rating, comment },
        });
        showSuccess('Review Updated', 'Your review has been updated successfully!');
      } else if (orderId) {
        // Step 7: Rate the repair request directly
        try {
          await rateRepairMutation.mutateAsync({
            repairId: orderId,
            rating,
            comment,
          });
        } catch (rateErr) {
          if (targetMechanicId) {
            await createReviewMutation.mutateAsync({
              mechanicId: targetMechanicId,
              payload: {
                data: {
                  mechanic_id: targetMechanicId,
                  rating,
                  comment,
                },
                requestType: 'inbound',
              },
            });
          } else {
            throw rateErr;
          }
        }
        showSuccess('Review Submitted', 'Thank you for rating your specialist!');
      } else if (targetMechanicId) {
        await createReviewMutation.mutateAsync({
          mechanicId: targetMechanicId,
          payload: {
            data: {
              mechanic_id: targetMechanicId,
              rating,
              comment,
            },
            requestType: 'inbound',
          },
        });
        showSuccess('Review Submitted', 'Thank you for rating your specialist!');
      } else {
        showError('Error', 'Unable to submit review. Request details missing.');
        return;
      }
      setShowReviewModal(false);
      refetchReviews();
      refetch();
    } catch (error: any) {
      showError('Error', getApiErrorMessage(error) || 'Failed to submit review. Please try again.');
      throw error;
    }
  };

  const handleDeleteReview = async () => {
    const targetMechanicId = mechanicTargetId || order.mechanic_id;
    if (!targetMechanicId || !userReview) return;

    try {
      await deleteReviewMutation.mutateAsync({
        mechanicId: targetMechanicId,
        reviewId: userReview.id,
      });
      showSuccess('Review Deleted', 'Your review has been removed.');
      setShowReviewModal(false);
      refetchReviews();
    } catch (error: any) {
      showError('Error', getApiErrorMessage(error) || 'Failed to delete review. Please try again.');
      throw error;
    }
  };

  const handleEdit = () => {
    setShowEditConfirmModal(true);
  };

  const handleConfirmEdit = () => {
    setShowEditConfirmModal(false);
    router.push({
      pathname: routes.orderMechanic,
      params: {
        orderId: orderId || '',
        editMode: 'true',
        mechanicId: order.mechanic_id || '',
      },
    });
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'pending': return 'Pending';
      case 'accepted': return 'Accepted';
      case 'in_transit': return 'On The Way';
      case 'arrived': return 'Arrived';
      case 'in_progress': return 'In Progress';
      case 'completed': return 'Completed';
      case 'verified':
      case 'verify_completed': return 'Verified';
      case 'cancelled': return 'Cancelled';
      case 'declined': return 'Declined';
      default: return status;
    }
  };

  const getOtpDisplayValue = (otp: string | number | undefined): string => {
    if (!otp) return '------';
    const otpStr = otp.toString();
    return otpStr.length >= 6 ? otpStr : otpStr.padStart(6, '0');
  };

  const handleCall = () => {
    setIsContactModalVisible(true);
  };

  const OGA_MECHANIC_PHONE = OGA_MECHANIC_ADMIN_PHONE;

  const performVoiceCall = () => {
    const dialNumber = resolvePhoneWithAdminFallback(order.mechanic_phone);
    Linking.openURL(`tel:${dialNumber}`).catch(() => {
      showError('Error', 'Unable to initiate phone call');
    });
  };

  const performWhatsAppCall = () => {
    const cleanedNumber = formatWhatsAppNumber(resolvePhoneWithAdminFallback(order.mechanic_phone));
    const message = `Hi, I have an active repair request (ID: ${orderId}).`;
    const whatsappUrl = `https://wa.me/${cleanedNumber}?text=${encodeURIComponent(message)}`;
    Linking.canOpenURL(whatsappUrl).then((supported) => {
      if (supported) {
        Linking.openURL(whatsappUrl);
      } else {
        showError('Error', 'WhatsApp is not installed on this device');
      }
    });
  };

  const handleChatMechanic = async () => {
    const mechanicObj = orderData?.data?.mechanic;
    const mechanicUserId =
      mechanicObj?.user?.id ||
      mechanicObj?.user_id ||
      mechanicObj?.id ||
      order?.mechanic_id;

    if (!mechanicUserId) {
      showError('Error', 'Mechanic information is not available to start chat.');
      return;
    }

    try {
      setIsStartingChat(true);
      const mechanicName = order.mechanic_name ||
        (mechanicObj ? `${mechanicObj.first_name || ''} ${mechanicObj.last_name || ''}`.trim() : 'Mechanic');
      const mechanicAvatar = mechanicObj?.selfie || mechanicObj?.avatar || '';
      const mechanicPhone = order.mechanic_phone || mechanicObj?.phone_number || '';

      const roomsResponse = await communicationsAPI.getChatRooms();
      const rooms = extractChatRooms(roomsResponse);

      const existingRoom = rooms.find((room: any) =>
        room.participants?.some((p: any) => String(p.id) === String(mechanicUserId) || String(p.user_id) === String(mechanicUserId)) ||
        String(room.other_participant?.id) === String(mechanicUserId) ||
        String(room.other_participant?.user_id) === String(mechanicUserId) ||
        (mechanicObj?.email && (room.other_participant?.email === mechanicObj.email || room.participants?.some((p: any) => p.email === mechanicObj.email)))
      );

      let roomId: string | null = existingRoom ? existingRoom.id : null;

      if (!roomId) {
        const createResponse = await communicationsAPI.createChatRoom([String(mechanicUserId)]);
        roomId = createResponse?.data?.id || createResponse?.id || createResponse?.data?.room_id || createResponse?.room_id;
      }

      if (roomId) {
        router.push({
          pathname: routes.chatRoom as any,
          params: {
            roomId: roomId,
            participantName: mechanicName,
            participantAvatar: mechanicAvatar,
            participantPhone: mechanicPhone,
            subtitle: "Assigned Specialist",
          }
        });
      } else {
        showError('Error', 'Could not open chat with mechanic. Please try again.');
      }
    } catch (err) {
      console.error('Failed to open chat with mechanic:', err);
      showError('Error', 'Could not connect to mechanic chat. Please check your connection.');
    } finally {
      setIsStartingChat(false);
    }
  };

  const handleOpenArrivalModal = () => {
    const otp = orderData?.data?.otp_code;
    if (otp && orderId) {
      useArrivalCodeStore.getState().showArrivalModal({
        orderId: String(orderId),
        otpCode: String(otp),
        mechanicName: order.mechanic_name || 'Specialist Mechanic',
        mechanicPhone: order.mechanic_phone,
        vehicleSummary: [order.vehicle_year, order.vehicle_make, order.vehicle_model].filter(Boolean).join(' '),
        serviceAddress: order.service_address,
      });
    }
  };

  if (isLoadingData) {
    return (
      <SafeAreaView className="flex-1 bg-slate-50" edges={["top"]}>
        <View className="flex-row items-center justify-between px-5 py-3.5 bg-white border-b border-gray-100">
          <BackArrowBtn />
          <Text className="text-base font-NunitoExtraBold text-gray-900">Track Service</Text>
          <View className="w-10" />
        </View>
        <TrackOrderSkeleton />
      </SafeAreaView>
    );
  }

  if (errorData) {
    return (
      <SafeAreaView className="flex-1 bg-gray-50" edges={["top"]}>
        <View className="flex-row items-center justify-between px-5 py-4 bg-white border-b border-gray-100">
          <BackArrowBtn />
          <Text className="text-lg font-NunitoBold text-gray-900">Track Service</Text>
          <View className="w-10" />
        </View>
        <View className="flex-1 px-5 py-8">
          <AnimatedErrorCard
            emoji="🔧"
            title="Failed to load order"
            message={getApiErrorMessage(errorData)}
            gradientColors={['#FEF2F2', '#FECACA', '#FCA5A5']}
            textColor="text-red-800"
            actionButton={{
              text: "Try Again",
              onPress: () => refetch(),
              backgroundColor: "#DC2626"
            }}
          />
        </View>
      </SafeAreaView>
    );
  }

  const canEdit = ['pending', 'accepted'].includes(currentStatus);
  const canCancel = !['completed', 'verified', 'verify_completed', 'cancelled', 'declined'].includes(currentStatus);
  const isOtpVerified = !!orderData?.data?.is_otp_verified;
  const otpCode = orderData?.data?.otp_code;
  const isLiveTracking = (currentStatus === 'accepted' || currentStatus === 'in_transit' || currentStatus === 'arrived') && serviceLat && serviceLng;

  const getMilestoneIndex = () => {
    switch (currentStatus) {
      case 'pending': return 0;
      case 'accepted':
      case 'in_transit': return 1;
      case 'arrived':
      case 'in_progress': return 2;
      case 'completed':
      case 'verified':
      case 'verify_completed': return 3;
      default: return 0;
    }
  };
  const activeMilestone = getMilestoneIndex();
  const milestoneLabels = ['Requested', 'En Route', 'Repairing', 'Completed'];

  return (
    <SafeAreaView className="flex-1 bg-slate-50" edges={["top"]}>
      {/* Top App Bar */}
      <View className="flex-row items-center justify-between px-5 py-3.5 bg-white border-b border-gray-100/80 shadow-xs z-20">
        <BackArrowBtn
          onPress={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace(routes.home as any);
            }
          }}
        />

        <View className="items-center">
          <Text className="text-base font-NunitoExtraBold text-gray-900 tracking-tight">
            Order Tracking
          </Text>
          <Text className="text-[11px] font-NunitoSemiBold text-gray-400">
            #{String(orderId || '').slice(0, 8).toUpperCase()}
          </Text>
        </View>

        {/* Dynamic Status Badge */}
        <View
          className={`flex-row items-center px-2.5 py-1 rounded-full border ${
            currentStatus === 'pending'
              ? 'bg-amber-50 border-amber-200'
              : currentStatus === 'accepted' || currentStatus === 'in_transit'
              ? 'bg-blue-50 border-blue-200'
              : currentStatus === 'arrived'
              ? 'bg-indigo-50 border-indigo-200'
              : currentStatus === 'in_progress'
              ? 'bg-purple-50 border-purple-200'
              : isOrderVerified || currentStatus === 'completed'
              ? 'bg-emerald-50 border-emerald-200'
              : 'bg-rose-50 border-rose-200'
          }`}
        >
          <View
            className={`w-2 h-2 rounded-full mr-1.5 ${
              currentStatus === 'pending'
                ? 'bg-amber-500'
                : currentStatus === 'accepted' || currentStatus === 'in_transit'
                ? 'bg-blue-600'
                : currentStatus === 'arrived'
                ? 'bg-indigo-600'
                : currentStatus === 'in_progress'
                ? 'bg-purple-600'
                : isOrderVerified || currentStatus === 'completed'
                ? 'bg-emerald-600'
                : 'bg-rose-600'
            }`}
          />
          <Text
            className={`text-[11px] font-NunitoBold ${
              currentStatus === 'pending'
                ? 'text-amber-800'
                : currentStatus === 'accepted' || currentStatus === 'in_transit'
                ? 'text-blue-800'
                : currentStatus === 'arrived'
                ? 'text-indigo-800'
                : currentStatus === 'in_progress'
                ? 'text-purple-800'
                : isOrderVerified || currentStatus === 'completed'
                ? 'text-emerald-800'
                : 'text-rose-800'
            }`}
          >
            {getStatusLabel(currentStatus)}
          </Text>
        </View>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          paddingBottom: isAwaitingPayment
            ? 180
            : (canEdit || canCancel)
            ? Math.max(insets.bottom, 16) + 110
            : Math.max(insets.bottom, 24) + 24,
        }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#D30309']}
            tintColor="#D30309"
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Hero Area */}
        {isLiveTracking ? (
          <TrackLiveMapHero
            serviceLat={serviceLat!}
            serviceLng={serviceLng!}
            mechanicLocation={mechanicLocation}
            currentStatus={currentStatus}
            order={order}
            orderData={orderData}
            isStartingChat={isStartingChat}
            onOpenMaps={openInMaps}
            onCall={handleCall}
            onChat={handleChatMechanic}
            onMechanicProfile={() => {
              if (order.mechanic_id) {
                router.push({
                  pathname: routes.mechanicProfile,
                  params: { mechanicId: order.mechanic_id },
                });
              }
            }}
          />
        ) : currentStatus === 'pending' ? (
          <TrackSearchingHero
            elapsedSeconds={elapsedSeconds}
            onFindAnotherSpecialist={() => {
              Alert.alert(
                'Find Another Specialist?',
                'This will cancel your current request and return you to the specialist discovery map.',
                [
                  { text: 'Keep Waiting', style: 'cancel' },
                  {
                    text: 'Find Another',
                    style: 'destructive',
                    onPress: () => {
                      if (orderId) {
                        cancelRequestMutation.mutate(
                          { requestId: orderId, reason: 'Specialist took too long to respond' },
                          {
                            onSuccess: () => router.replace(routes.findMechanic as any),
                            onError: () => router.replace(routes.findMechanic as any),
                          }
                        );
                      }
                    },
                  },
                ]
              );
            }}
          />
        ) : currentStatus === 'in_progress' ? (
          <TrackActiveRepairHero
            order={order}
            onCall={handleCall}
            onChat={handleChatMechanic}
            isStartingChat={isStartingChat}
          />
        ) : isOrderVerified || currentStatus === 'completed' ? (
          <View className="mx-4 mt-4 bg-gradient-to-br from-emerald-50 via-white to-emerald-50/40 rounded-2xl p-5 border border-emerald-200 shadow-xs mb-3">
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center flex-1">
                <View className="w-12 h-12 rounded-2xl bg-emerald-100 items-center justify-center mr-3 border border-emerald-200">
                  <CheckCircleIconSolid size={26} color="#059669" />
                </View>
                <View className="flex-1">
                  <Text className="text-[10px] font-NunitoBold text-emerald-700 uppercase tracking-widest">
                    {isOrderVerified ? 'Order Settled & Verified' : 'Work Finished'}
                  </Text>
                  <Text className="text-lg font-NunitoExtraBold text-gray-900 leading-tight">
                    {isOrderVerified ? 'Service Complete!' : 'Ready for Payment'}
                  </Text>
                </View>
              </View>

              <View className="px-2.5 py-1 bg-emerald-100 rounded-full border border-emerald-200">
                <Text className="text-[11px] font-NunitoBold text-emerald-800">
                  {isOrderVerified ? 'All Good' : 'Invoice Ready'}
                </Text>
              </View>
            </View>
          </View>
        ) : null}

        {/* Arrival Verification Pass */}
        {(currentStatus === 'accepted' || currentStatus === 'in_transit' || currentStatus === 'arrived') && (
          <TrackArrivalSecurityPass
            isOtpVerified={isOtpVerified}
            otpCode={otpCode}
            isCopied={isCopied}
            onCopy={copyToClipboard}
            onEnlarge={handleOpenArrivalModal}
            getOtpDisplayValue={getOtpDisplayValue}
          />
        )}

        {/* Itemized Problem Resolutions & Add-on Approvals (Step 5.2 & 5.3) */}
        <CustomerProblemResolutionsCard
          resolutions={problemResolutions}
          onRespond={handleRespondProblemResolution}
          isResponding={respondProblemResolutionMutation.isPending}
          activeRespondingId={activeRespondingResolutionId}
          currentEstimate={order.estimated_cost}
          maxAllowedCost={orderData?.data?.max_allowed_cost}
        />

        {/* Milestone Stepper */}
        <TrackMilestoneStepper
          activeMilestone={activeMilestone}
          milestoneLabels={milestoneLabels}
          showDetailedTimeline={showDetailedTimeline}
          onToggleDetailedTimeline={() => setShowDetailedTimeline(!showDetailedTimeline)}
          statusSteps={statusSteps}
        />

        {/* Repair Finished Invoice */}
        {isAwaitingPayment && (
          <TrackInvoiceCard
            order={order}
            orderAmount={orderAmount}
            isPending={initiatePaymentMutation.isPending || isInitiatingPayment}
            onPay={() => setShowPaymentModal(true)}
          />
        )}

        {/* Paid Receipt Summary */}
        {isOrderVerified && (
          <View className="mx-4 mt-4 bg-emerald-50/80 rounded-2xl p-4 border border-emerald-200 flex-row items-center justify-between shadow-2xs">
            <View className="flex-row items-center flex-1 pr-3">
              <View className="w-10 h-10 rounded-2xl bg-emerald-100 items-center justify-center mr-3 border border-emerald-200">
                <CheckCircleIconSolid size={22} color="#059669" />
              </View>
              <View className="flex-1">
                <Text className="text-sm font-NunitoExtraBold text-emerald-950">Payment Settled</Text>
                <Text className="text-xs font-NunitoMedium text-emerald-700 mt-0.5">
                  {order.payment_method === 'cash' ? 'Paid in Cash to Specialist' : 'Paid Online via Gateway'}
                </Text>
              </View>
            </View>
            {orderAmount > 0 && (
              <Text className="text-lg font-NunitoExtraBold text-emerald-800">
                ₦{orderAmount.toLocaleString()}
              </Text>
            )}
          </View>
        )}

        {/* Review Section */}
        {isOrderVerified && (order.mechanic_id || mechanicTargetId || orderId) && (
          <TrackReviewCard
            userReview={userReview}
            order={order}
            isDeleting={deleteReviewMutation.isPending}
            onOpenReviewModal={(rating) => {
              if (rating) setSelectedInitialRating(rating);
              setShowReviewModal(true);
            }}
            onDeleteReview={handleDeleteReview}
          />
        )}

        {/* Vehicle & Booking Hub Details */}
        <TrackBookingDetailsCard
          order={order}
          isAddressCopied={isAddressCopied}
          onCopyAddress={copyAddressToClipboard}
          onOpenMaps={openInMaps}
        />

      </ScrollView>

      {/* ── Floating Bottom Action Bar for Edit / Cancel ── */}
      {!isAwaitingPayment && (canEdit || canCancel) && (
        <View
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            alignItems: 'center',
            paddingBottom: Math.max(insets.bottom, 16) + 10,
          }}
          pointerEvents="box-none"
          className="z-30"
        >
          {/* Backdrop glass gradient fade */}
          <View
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 0,
              height: Math.max(insets.bottom, 16) + 85,
              overflow: 'hidden',
            }}
            pointerEvents="none"
          >
            <LinearGradient
              colors={[
                'rgba(248, 250, 252, 0)',
                'rgba(248, 250, 252, 0.45)',
                'rgba(248, 250, 252, 0.85)',
                'rgba(248, 250, 252, 0.98)',
              ]}
              locations={[0, 0.3, 0.7, 1]}
              style={{ flex: 1 }}
            />
          </View>

          {/* Floating Action Pill */}
          <View
            style={{
              width: '92%',
              backgroundColor: '#FFFFFF',
              borderRadius: 30,
              paddingHorizontal: 10,
              paddingVertical: 8,
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 1 },
              shadowOpacity: 0.05,
              shadowRadius: 5,
              elevation: 2,
              borderWidth: 1,
              borderColor: 'rgba(0, 0, 0, 0.06)',
            }}
          >
            <View className="flex-row gap-3">
              {canEdit && (
                <View className="flex-1">
                  <CustomButton
                    title="Edit Request"
                    onPress={handleEdit}
                    bgVariant="outline"
                    textVariant="outline"
                    className="py-3"
                  />
                </View>
              )}
              {canCancel && (
                <View className="flex-1">
                  <CustomButton
                    title={currentStatus === 'in_progress' ? 'Abort / Cancel Repair' : 'Cancel Request'}
                    onPress={handleCancel}
                    bgVariant={currentStatus === 'in_progress' ? 'outline' : 'danger'}
                    textVariant={currentStatus === 'in_progress' ? 'danger' : 'default'}
                    className="py-3"
                    disabled={cancelRequestMutation.isPending}
                    loading={cancelRequestMutation.isPending}
                  />
                </View>
              )}
            </View>
          </View>
        </View>
      )}

      {/* ── Floating Bottom Action Bar for Payment ── */}
      {isAwaitingPayment && (
        <View
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            alignItems: 'center',
            paddingBottom: Platform.OS === 'ios' ? Math.max(insets.bottom, 24) : 20,
          }}
          pointerEvents="box-none"
          className="z-30"
        >
          {/* Backdrop glass gradient fade */}
          <View
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 0,
              height: Platform.OS === 'ios' ? 140 : 125,
              overflow: 'hidden',
            }}
            pointerEvents="none"
          >
            <LinearGradient
              colors={[
                'rgba(248, 250, 252, 0)',
                'rgba(248, 250, 252, 0.45)',
                'rgba(248, 250, 252, 0.85)',
                'rgba(248, 250, 252, 0.98)',
              ]}
              locations={[0, 0.3, 0.7, 1]}
              style={{ flex: 1 }}
            />
          </View>

          {/* Floating Pill */}
          <View
            style={{
              width: '92%',
              backgroundColor: '#FFFFFF',
              borderRadius: 28,
              paddingHorizontal: 16,
              paddingVertical: 12,
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 1 },
              shadowOpacity: 0.05,
              shadowRadius: 5,
              elevation: 2,
              borderWidth: 1,
              borderColor: 'rgba(0, 0, 0, 0.06)',
            }}
          >
            <View className="flex-row items-center justify-between mb-2.5">
              <View>
                <Text className="text-[10px] font-NunitoBold text-gray-400 uppercase tracking-wider">
                  Total Service Amount
                </Text>
                <Text className="text-xl font-NunitoExtraBold text-emerald-700">
                  ₦{orderAmount > 0 ? orderAmount.toLocaleString() : '0'}
                </Text>
              </View>
              <View className="px-2.5 py-0.5 bg-amber-50 rounded-full border border-amber-200">
                <Text className="text-[11px] font-NunitoBold text-amber-700">Payment Due</Text>
              </View>
            </View>

            <CustomButton
              title={orderAmount > 0 ? `Pay ₦${orderAmount.toLocaleString()} & Complete` : 'Select Payment & Complete'}
              onPress={() => setShowPaymentModal(true)}
              bgVariant="success"
              className="py-3.5"
              disabled={initiatePaymentMutation.isPending || isInitiatingPayment}
              loading={initiatePaymentMutation.isPending || isInitiatingPayment}
            />
          </View>
        </View>
      )}

      {/* Modals & Popups */}
      <MechanicReviewModal
        visible={showReviewModal}
        onClose={() => setShowReviewModal(false)}
        mechanicId={mechanicTargetId || order.mechanic_id || ''}
        mechanicName={order.mechanic_name}
        mechanicImage={order.mechanic_image || orderData?.data?.mechanic?.selfie}
        onSubmit={handleReviewSubmit}
        isLoading={createReviewMutation.isPending || updateReviewMutation.isPending}
        initialRating={userReview?.rating ? Number(userReview.rating) : selectedInitialRating}
        initialComment={userReview?.comment || ''}
        isEdit={!!userReview}
        onDelete={userReview ? handleDeleteReview : undefined}
        isDeleting={deleteReviewMutation.isPending}
      />

      <CustomAlert
        visible={alertVisible}
        title={alertConfig?.title || ''}
        message={alertConfig?.message || ''}
        type={alertConfig?.type || 'info'}
        onClose={hideAlert}
        autoDismiss={alertConfig?.autoDismiss}
        autoDismissDelay={alertConfig?.autoDismissDelay}
      />

      <EditRequestConfirmModal
        visible={showEditConfirmModal}
        onClose={() => setShowEditConfirmModal(false)}
        onConfirm={handleConfirmEdit}
      />

      <CancelRequestModal
        visible={showCancelModal}
        onClose={() => {
          setShowCancelModal(false);
          setSelectedCancelReason('');
          setCancelReason('');
        }}
        onConfirm={handleCancelSubmit}
        cancelReason={cancelReason}
        selectedCancelReason={selectedCancelReason}
        onReasonChange={setCancelReason}
        onSelectedReasonChange={setSelectedCancelReason}
        isLoading={cancelRequestMutation.isPending}
      />

      <ContactSelectionModal
        visible={isContactModalVisible}
        onClose={() => setIsContactModalVisible(false)}
        onVoiceCall={performVoiceCall}
        onWhatsAppCall={performWhatsAppCall}
        phoneNumber={resolvePhoneWithAdminFallback(order.mechanic_phone)}
        storeName={order.mechanic_name || 'Oga Mechanic Specialist'}
      />

      <PaymentMethodModal
        isVisible={showPaymentModal}
        onClose={() => setShowPaymentModal(false)}
        onSelectPayment={handleSelectPaymentMethod}
        totalAmount={orderAmount}
        cashLabel="Cash to Specialist"
        cashSubtitle="Pay directly upon completion"
      />

      <CashPaymentConfirmModal
        visible={showCashConfirmModal}
        onClose={() => setShowCashConfirmModal(false)}
        onConfirm={handleConfirmCashPayment}
        amount={orderAmount}
        mechanicName={order.mechanic_name}
        isLoading={initiatePaymentMutation.isPending}
      />
    </SafeAreaView>
  );
};

export default TrackMechanicOrder;