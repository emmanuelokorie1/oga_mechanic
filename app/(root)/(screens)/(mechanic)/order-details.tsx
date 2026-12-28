
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { View, Text, ScrollView, RefreshControl, TouchableOpacity, Linking, Platform, Alert, ActivityIndicator } from 'react-native';
import Toast from 'react-native-toast-message';
import { useNotificationStore } from '@/stores/notificationStore';
import { SafeAreaView } from 'react-native-safe-area-context';
import { communicationsAPI, extractChatRooms } from '@/lib/api/communications';
import * as Clipboard from 'expo-clipboard';
import * as Location from 'expo-location';
import { useLocalSearchParams, router } from 'expo-router';
import BackArrowBtn from '@/components/BackArrowBtn';
import ContactSelectionModal from '@/components/modals/ContactSelectionModal';
import { formatWhatsAppNumber, resolvePhoneWithAdminFallback } from '@/utils/phoneUtils';
import VINSearchModal from '@/components/modals/VINSearchModal';
import VINCheckCard from '@/components/VINCheckCard';
import LoadingSpinner from '@/components/LoadingSpinner';
import AnimatedErrorCard from '@/components/AnimatedErrorCard';
import CustomAlert from '@/components/CustomAlert';
import MechanicActionConfirmationModal, { MechanicActionType } from '@/components/modals/MechanicActionConfirmationModal';
import MechanicCancelRequestModal from '@/components/modals/MechanicCancelRequestModal';
import JobCompletedModal from '@/components/modals/JobCompletedModal';
import JobCompletionFormModal from '@/components/modals/JobCompletionFormModal';
import AddProblemResolutionModal from '@/components/modals/AddProblemResolutionModal';
import MechanicOTPVerificationModal from '@/components/modals/MechanicOTPVerificationModal';
import { useMechanicPaymentReceivedStore } from '@/stores/mechanicPaymentReceivedStore';
import { useCustomAlert } from '@/hooks/useCustomAlert';
import {
  useRepairRequestDetail,
  useAcceptRepairRequest,
  useDeclineRepairRequest,
  useUpdateRepairRequestStatus,
  useCancelRepairRequest,
  useUpdateRepairRequest,
  useVerifyRepairRequestOtp,
  useProblemResolutions,
  useAddProblemResolution,
  useCompleteRepairJob,
  useVerifyRepairPayment,
} from '@/hooks/useRepairRequests';
import { useVehicleMakes } from '@/hooks/useVehicleMakes';
import { getErrorMessage, getApiErrorMessage } from '@/utils/errorMessages';
import { routes } from '@/constants/routes';
import {
  CalendarIcon,
  MapPinIcon,
  ClockIcon,
  XCircleIcon,
  ClipboardDocumentIcon,
  CalendarDaysIcon,
  ShieldCheckIcon,
  PhoneIcon,
  ChatBubbleLeftRightIcon,
  WrenchScrewdriverIcon,
  PlusIcon,
  TagIcon,
} from 'react-native-heroicons/outline';
import StatusBanner from './mechanicRepairPages/StatusBanner';
import OrderMapView from './mechanicRepairPages/OrderMapView';
import CustomerInfoCard from './mechanicRepairPages/CustomerInfoCard';
import VehicleServiceDetails from './mechanicRepairPages/VehicleServiceDetails';
import BottomActionButtons from './mechanicRepairPages/BottomActionButtons';
import OrderTimeline from './mechanicRepairPages/OrderTimeline';

const MechanicOrderDetails = () => {
  const params = useLocalSearchParams();
  const orderId = useMemo(() => Array.isArray(params?.orderId) ? params?.orderId[0] : (params?.orderId as string | undefined), [params?.orderId]);

  const [refreshing, setRefreshing] = useState(false);
  const [cancelModalVisible, setCancelModalVisible] = useState(false);
  const [isContactModalVisible, setIsContactModalVisible] = useState(false);
  const [isVinModalVisible, setIsVinModalVisible] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [selectedCancelReason, setSelectedCancelReason] = useState('');
  const [actionModalVisible, setActionModalVisible] = useState(false);
  const [actionType, setActionType] = useState<MechanicActionType | null>(null);
  const [jobCompletedModalVisible, setJobCompletedModalVisible] = useState(false);
  const [completionFormVisible, setCompletionFormVisible] = useState(false);
  const [addProblemResolutionModalVisible, setAddProblemResolutionModalVisible] = useState(false);
  const [isFinishingJob, setIsFinishingJob] = useState(false);
  const [otpModalVisible, setOtpModalVisible] = useState(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [isVerifyingPayment, setIsVerifyingPayment] = useState(false);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [isStartingChat, setIsStartingChat] = useState(false);
  const { showSuccess, showError, showWarning, visible, alertConfig, hideAlert } = useCustomAlert();

  // Copy to clipboard state
  const [isCopied, setIsCopied] = useState(false);
  const copyTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Location tracking state
  const [mechanicLocation, setMechanicLocation] = useState<{ latitude: number, longitude: number } | null>(null);
  const locationSubscription = useRef<Location.LocationSubscription | null>(null);

  // Fetch repair request detail from API with smart status-aware polling
  const {
    data: orderData,
    isLoading: isLoadingData,
    error: errorData,
    refetch
  } = useRepairRequestDetail(orderId);

  // Fetch itemized problem resolutions (add-ons) - only eligible once accepted
  const isResolutionsEligible = !!orderId && !!orderData?.data && orderData.data.status !== 'pending';
  const {
    data: problemResolutions = [],
    isLoading: isLoadingResolutions,
    refetch: refetchResolutions,
  } = useProblemResolutions(orderId, isResolutionsEligible);

  // Fetch vehicle makes to resolve make/model names
  const { data: vehicleMakes } = useVehicleMakes();

  const request = orderData?.data;
  const customer = request?.customer;
  const status = request?.status || 'pending';

  // Mutations for accepting/declining requests & job management
  const acceptRequestMutation = useAcceptRepairRequest();
  const declineRequestMutation = useDeclineRepairRequest();
  const updateStatusMutation = useUpdateRepairRequestStatus();
  const cancelRequestMutation = useCancelRepairRequest();
  const updateRepairRequestMutation = useUpdateRepairRequest();
  const verifyOtpMutation = useVerifyRepairRequestOtp();
  const addProblemResolutionMutation = useAddProblemResolution();
  const completeRepairJobMutation = useCompleteRepairJob();
  const verifyPaymentMutation = useVerifyRepairPayment();

  const isIdLike = (val: string | number | undefined | null): boolean => {
    if (!val) return false;
    const str = String(val).trim();
    return /^\d+$/.test(str) || /^[0-9a-fA-F-]{16,}$/.test(str);
  };

  // Helper function to get make name from ID or string
  const getMakeName = (makeId: string | number) => {
    if (!makeId) return '';
    if (typeof makeId === 'string' && !isIdLike(makeId)) return makeId;
    if (!vehicleMakes) return typeof makeId === 'string' ? makeId : '';
    const make = vehicleMakes.find(
      (m) => m.id.toString() === makeId.toString() || m.name?.toLowerCase() === makeId.toString().toLowerCase()
    );
    return make?.name || (typeof makeId === 'string' && !isIdLike(makeId) ? makeId : '');
  };

  // Helper function to get model name from ID or string
  const getModelName = (makeId: string | number, modelId: string | number) => {
    if (!modelId) return '';
    let name = '';
    if (typeof modelId === 'string' && !isIdLike(modelId)) {
      name = modelId;
    } else if (vehicleMakes) {
      const make = vehicleMakes.find(
        (m) => m.id.toString() === makeId?.toString() || m.name?.toLowerCase() === makeId?.toString().toLowerCase()
      );
      const model = make?.models?.find(
        (m) => m.id.toString() === modelId.toString() || m.name?.toLowerCase() === modelId.toString().toLowerCase()
      );
      name = model?.name || (typeof modelId === 'string' && !isIdLike(modelId) ? modelId : '');
    }
    // Clean up if model already includes make name (e.g. "Mitsubishi MITSUBISHI Montero Sport")
    const makeStr = getMakeName(makeId);
    if (makeStr && name && name.toLowerCase().startsWith(makeStr.toLowerCase())) {
      name = name.slice(makeStr.length).trim();
    }
    return name;
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refetch(), refetchResolutions()]);
    setRefreshing(false);
  };

  // Track location when in transit
  useEffect(() => {
    let isMounted = true;

    const startTracking = async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          showError('Permission Denied', 'Location permission is required for live tracking.');
          return;
        }

        // Initial location with fallback to last known if current fails
        let location;
        try {
          location = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          });
        } catch (err) {
          console.warn('Failed to get current position, trying last known:', err);
          location = await Location.getLastKnownPositionAsync({});
        }

        if (isMounted && location) {
          setMechanicLocation({
            latitude: location.coords.latitude,
            longitude: location.coords.longitude,
          });
        }

        // Watch location if in transit
        if (orderData?.data?.status === 'in_transit') {
          try {
            const sub = await Location.watchPositionAsync(
              {
                accuracy: Location.Accuracy.Balanced,
                timeInterval: 10000,
                distanceInterval: 10,
              },
              (location) => {
                if (isMounted) {
                  setMechanicLocation({
                    latitude: location.coords.latitude,
                    longitude: location.coords.longitude,
                  });
                }
              }
            );
            // Prevent native GPS watcher leak if screen unmounted while watchPositionAsync was resolving
            if (!isMounted) {
              sub.remove();
            } else {
              locationSubscription.current = sub;
            }
          } catch (err) {
            if (__DEV__) console.error('Error starting location watch:', err);
          }
        }
      } catch (error) {
        if (__DEV__) console.error('General location error:', error);
      }
    };

    if (orderId && (orderData?.data?.status === 'accepted' || orderData?.data?.status === 'in_transit')) {
      startTracking();
    }

    return () => {
      isMounted = false;
      if (locationSubscription.current) {
        locationSubscription.current.remove();
        locationSubscription.current = null;
      }
    };
  }, [orderId, orderData?.data?.status]);

  const handleCall = () => {
    setIsContactModalVisible(true);
  };

  const performVoiceCall = () => {
    const phoneNumber = resolvePhoneWithAdminFallback(customer?.phone_number);
    Linking.openURL(`tel:${phoneNumber}`).catch(() => {
      showError('Error', 'Unable to initiate phone call');
    });
  };

  const performWhatsAppCall = () => {
    const cleanedNumber = formatWhatsAppNumber(resolvePhoneWithAdminFallback(customer?.phone_number));
    const message = `Hi, I'm a mechanic from Oga Mechanic. I'm assigned to your active repair request. Please connect with me.`;
    const whatsappUrl = `https://wa.me/${cleanedNumber}?text=${encodeURIComponent(message)}`;
    Linking.canOpenURL(whatsappUrl).then(supported => {
      if (supported) {
        Linking.openURL(whatsappUrl);
      } else {
        showError('Error', 'WhatsApp is not installed on this device');
      }
    });
  };

  const handleChatCustomer = async () => {
    const customerUserId =
      customer?.user?.id ||
      customer?.user_id ||
      customer?.id ||
      request?.customer_id ||
      request?.user_id;

    if (!customerUserId) {
      showError('Error', 'Customer information is not available to start chat.');
      return;
    }

    try {
      setIsStartingChat(true);
      const customerName = customer?.first_name
        ? `${customer.first_name} ${customer.last_name || ''}`.trim()
        : 'Customer';
      const customerAvatar = customer?.avatar || customer?.profile_picture || '';
      const customerPhone = customer?.phone_number || '';

      // Check existing rooms first
      const roomsResponse = await communicationsAPI.getChatRooms();
      const rooms = extractChatRooms(roomsResponse);

      const existingRoom = rooms.find((room: any) =>
        room.participants?.some((p: any) => String(p.id) === String(customerUserId) || String(p.user_id) === String(customerUserId)) ||
        String(room.other_participant?.id) === String(customerUserId) ||
        String(room.other_participant?.user_id) === String(customerUserId) ||
        (customer?.email && (room.other_participant?.email === customer.email || room.participants?.some((p: any) => p.email === customer.email)))
      );

      let roomId: string | null = existingRoom ? existingRoom.id : null;

      if (!roomId) {
        const createResponse = await communicationsAPI.createChatRoom([String(customerUserId)]);
        roomId = createResponse?.data?.id || createResponse?.id || createResponse?.data?.room_id || createResponse?.room_id;
      }

      if (roomId) {
        router.push({
          pathname: routes.chatRoom as any,
          params: {
            roomId: roomId,
            participantName: customerName,
            participantAvatar: customerAvatar,
            participantPhone: customerPhone,
            subtitle: "Customer",
          }
        });
      } else {
        showError('Error', 'Could not open chat room with customer. Please try again.');
      }
    } catch (err) {
      console.error('❌ Failed to open chat with customer:', err);
      showError('Error', 'Could not connect to customer chat. Please check your connection.');
    } finally {
      setIsStartingChat(false);
    }
  };

  const getStatusLabel = (status: string) => {
    if (status === 'completed' || status === 'verify_completed') {
      return (status === 'verify_completed' || request?.verify_completed_at) ? 'Job Verified' : 'Awaiting Verification';
    }
    switch (status) {
      case 'pending':
        return 'New Request';
      case 'accepted':
        return 'Accepted';
      case 'in_transit':
        return 'In Transit';
      case 'arrived':
        return 'Arrived';
      case 'in_progress':
        return 'In Progress';
      case 'cancelled':
        return 'Cancelled';
      case 'declined':
        return 'Declined';
      default:
        return status.charAt(0).toUpperCase() + status.slice(1).replace('_', ' ');
    }
  };

  const getOtpDisplayValue = (otp: string | number | undefined): string => {
    if (!otp) return '------';
    const otpStr = otp.toString();
    return otpStr.length >= 6 ? otpStr : otpStr.padStart(6, '0');
  };

  const handleVerifyOtp = async (otp: string | number) => {
    if (!orderId) return;

    setIsVerifyingOtp(true);
    setOtpError(null);

    try {
      await verifyOtpMutation.mutateAsync({
        requestId: orderId,
        otpCode: otp.toString()
      });

      setIsVerifyingOtp(false);
      setOtpModalVisible(false);
      Toast.show({
        type: 'success',
        text1: 'Code Verified ✅',
        text2: 'Customer arrival confirmed. Repair is now in progress.',
      });
      useNotificationStore.getState().showNotification(
        'Code Verified ✅',
        'Customer arrival confirmed. Repair is now in progress.',
        'success',
        { related_object_id: orderId, status: 'in_progress' }
      );
      await refetch();
    } catch (error: any) {
      setIsVerifyingOtp(false);
      const errorMessage = getApiErrorMessage(error);
      setOtpError(errorMessage || 'Invalid verification code. Please ask the customer for the correct 6-digit code.');
    }
  };

  const handleBypassOtp = () => {
    if (!orderId) return;

    Alert.alert(
      'Arrival Verification Required',
      'The backend requires the 6-digit arrival code provided by the client to transition the repair to in progress. Please ask the customer to display their arrival code.',
      [{ text: 'OK' }]
    );
  };

  const handleMechanicVerifyPayment = async () => {
    if (!orderId) return;
    setIsVerifyingPayment(true);
    try {
      const res = await verifyPaymentMutation.mutateAsync({
        repairId: orderId,
        reference: request?.payment_reference || undefined,
      });

      Toast.show({
        type: 'success',
        text1: 'Payment Verified! ✅',
        text2: res?.message || 'Customer online payment verified.',
      });

      useMechanicPaymentReceivedStore.getState().showPaymentReceivedModal({
        orderId: String(orderId),
        amount: request?.actual_cost || request?.estimated_cost || 0,
        customerName: customer?.first_name ? `${customer.first_name} ${customer.last_name || ''}`.trim() : undefined,
        vehicleSummary: [makeName, modelName].filter(Boolean).join(' ').trim(),
        paymentMethod: 'Paystack Online',
      });

      await refetch();
    } catch (err: any) {
      showError(
        'Verification Pending',
        getApiErrorMessage(err) || 'Customer has not completed online payment yet.'
      );
    } finally {
      setIsVerifyingPayment(false);
    }
  };

  const formatDate = (dateString: string | null | undefined) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const formatTime = (timeSlot: string | null | undefined) => {
    if (!timeSlot) return 'N/A';
    return timeSlot.charAt(0).toUpperCase() + timeSlot.slice(1);
  };

  const formatDateTime = (dateString: string | null | undefined) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  };

  // Copy address to clipboard
  const copyToClipboard = async (text: string) => {
    try {
      if (!text || text.trim() === '') {
        return;
      }
      await Clipboard.setStringAsync(text);
      setIsCopied(true);

      // Clear any existing timeout
      if (copyTimeoutRef.current) {
        clearTimeout(copyTimeoutRef.current);
      }

      // Reset after 3 seconds
      copyTimeoutRef.current = setTimeout(() => {
        setIsCopied(false);
      }, 3000);
    } catch (error) {
      console.error('Failed to copy to clipboard:', error);
    }
  };

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (copyTimeoutRef.current) {
        clearTimeout(copyTimeoutRef.current);
      }
    };
  }, []);

  // Open address in maps
  const openInMaps = async (address: string) => {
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
      } catch (error) {
        Linking.openURL(webUrl);
      }
    } else {
      const androidUrl = `geo:0,0?q=${encodedAddress}`;
      Linking.openURL(androidUrl).catch(() => {
        Linking.openURL(webUrl);
      });
    }
  };

  // Add to calendar
  const addToCalendar = (date: string, timeSlot: string, address: string, serviceType: string) => {
    const eventDate = new Date(date);
    const title = encodeURIComponent(`Repair Job - ${serviceType}`);
    const location = encodeURIComponent(address || 'Customer Location');
    const details = encodeURIComponent(`Scheduled repair job. Time slot: ${timeSlot}`);
    const startDate = eventDate.toISOString().replace(/-|:|\.\d\d\d/g, '');
    const endDate = new Date(eventDate.getTime() + 2 * 60 * 60 * 1000).toISOString().replace(/-|:|\.\d\d\d/g, '');
    const calendarUrl = `https://www.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${startDate}/${endDate}&details=${details}&location=${location}&sf=true&output=xml`;
    Linking.openURL(calendarUrl).catch(() => {
      showError('Error', 'Unable to open calendar');
    });
  };

  const openActionConfirmation = (action: MechanicActionType) => {
    setActionType(action);
    setActionModalVisible(true);
  };

  const handleConfirmAction = async () => {
    if (!orderId || !actionType) return;

    try {
      if (actionType === 'accept') {
        await acceptRequestMutation.mutateAsync(orderId);
        setActionModalVisible(false);
        setActionType(null);
        Toast.show({
          type: 'success',
          text1: 'Request Accepted',
          text2: 'Repair request accepted successfully.',
        });
      } else if (actionType === 'decline') {
        await declineRequestMutation.mutateAsync(orderId);
        setActionModalVisible(false);
        setActionType(null);
      } else if (actionType === 'in_progress') {
        setActionModalVisible(false);
        setActionType(null);
        if (!request?.is_otp_verified) {
          setTimeout(() => setOtpModalVisible(true), 350);
        } else {
          await refetch();
          Toast.show({
            type: 'success',
            text1: 'In Progress',
            text2: 'Repair job is in progress.',
          });
        }
        return;
      } else {
        // Show job completion form instead of immediate update for completed status
        if (actionType === 'completed') {
          setActionModalVisible(false);
          setActionType(null);
          setTimeout(() => setCompletionFormVisible(true), 350);
          return;
        }

        // Status updates: in_transit, arrived
        await updateStatusMutation.mutateAsync({ requestId: orderId, status: actionType });
        setActionModalVisible(false);
        setActionType(null);
        const statusLabel = actionType === 'in_transit' ? 'On The Way 🚗' : actionType === 'arrived' ? 'Arrived at Location 📍' : 'Status Updated';
        const statusMsg = actionType === 'in_transit' ? 'Transit started. Heading to customer location.' : actionType === 'arrived' ? 'Arrival confirmed. Ask customer for 6-digit OTP.' : 'Status updated successfully.';
        Toast.show({
          type: 'success',
          text1: statusLabel,
          text2: statusMsg,
        });
        useNotificationStore.getState().showNotification(
          statusLabel,
          statusMsg,
          'order',
          { related_object_id: orderId, status: actionType }
        );

        // Arrival confirmed → go straight to customer OTP entry after action modal dismisses
        if (actionType === 'arrived' && !request?.is_otp_verified) {
          setOtpError(null);
          setTimeout(() => setOtpModalVisible(true), 350);
        }
      }
    } catch (error: any) {
      refetch();

      const apiData = error?.response?.data;
      const rawApiMsg =
        (typeof apiData?.message === 'string' ? apiData.message : null) ||
        (typeof apiData?.detail === 'string' ? apiData.detail : null) ||
        (typeof apiData?.error === 'string' ? apiData.error : null) ||
        (Array.isArray(apiData?.non_field_errors) ? String(apiData.non_field_errors[0]) : null) ||
        (typeof error?.message === 'string' ? error.message : '');

      const lowerMsg = (rawApiMsg || '').toLowerCase();
      const status = error?.response?.status;

      // Truly taken or cancelled orders
      const isAlreadyTaken =
        lowerMsg.includes('already accepted') ||
        lowerMsg.includes('already taken') ||
        lowerMsg.includes('accepted by another') ||
        lowerMsg.includes('assigned to another') ||
        lowerMsg.includes('already assigned') ||
        lowerMsg.includes('no longer available') ||
        (lowerMsg.includes('cancelled') && !lowerMsg.includes('cancellation')) ||
        status === 404 ||
        status === 410;

      if (actionType === 'accept' && isAlreadyTaken) {
        showError('Request Unavailable', 'This repair request was already accepted by another specialist or cancelled.');
      } else {
        try {
          const errorMessage = getApiErrorMessage(error);
          showError(actionType === 'accept' ? 'Cannot Accept Request' : 'Action Failed', rawApiMsg || errorMessage);
        } catch (alertError) {
          console.error('Error displaying error message:', alertError);
          showError('Action failed', 'An error occurred. Please try again.');
        }
      }
    }
  };

  const handleCancelActionModal = () => {
    setActionModalVisible(false);
    setActionType(null);
  };

  const isActionPending = () => {
    return acceptRequestMutation.isPending ||
      declineRequestMutation.isPending ||
      updateStatusMutation.isPending;
  };

  const handleCancelRequest = async () => {
    const reason = selectedCancelReason === 'Other' ? cancelReason.trim() : selectedCancelReason;

    if (!orderId || !reason) {
      showWarning('Validation', 'Please select a reason for cancellation.');
      return;
    }

    try {
      await cancelRequestMutation.mutateAsync({ requestId: orderId, reason });
      setCancelModalVisible(false);
      setCancelReason('');
      setSelectedCancelReason('');
      Toast.show({
        type: 'success',
        text1: 'Job Cancelled',
        text2: 'The repair request has been cancelled successfully.',
      });
    } catch (error: any) {
      const errorMessage = getApiErrorMessage(error);
      Toast.show({
        type: 'error',
        text1: 'Cancellation Failed',
        text2: errorMessage || 'An error occurred. Please try again.',
      });
    }
  };

  const handleCloseCancelModal = () => {
    setCancelModalVisible(false);
    setCancelReason('');
    setSelectedCancelReason('');
  };

  const handleFinalizeJob = async (actualCost: number) => {
    if (!orderId) return;

    setIsFinishingJob(true);
    try {
      await completeRepairJobMutation.mutateAsync({
        requestId: orderId,
        actualCost,
      });

      setCompletionFormVisible(false);
      setTimeout(() => setJobCompletedModalVisible(true), 350);
      refetch();
    } catch (error: any) {
      const errorMessage = getApiErrorMessage(error);
      const isVarianceError =
        errorMessage.toLowerCase().includes('variance') ||
        errorMessage.toLowerCase().includes('exceeds the maximum') ||
        errorMessage.toLowerCase().includes('problem resolution');

      if (isVarianceError) {
        Alert.alert(
          'Cost Limit Exceeded',
          errorMessage,
          [
            {
              text: 'Submit Add-on for Approval',
              onPress: () => {
                setCompletionFormVisible(false);
                setTimeout(() => setAddProblemResolutionModalVisible(true), 350);
              },
            },
            {
              text: 'Adjust Cost',
              style: 'cancel',
            },
          ]
        );
      } else {
        Toast.show({
          type: 'error',
          text1: 'Completion Failed',
          text2: errorMessage || 'An error occurred while finalizing repair.',
        });
      }
    } finally {
      setIsFinishingJob(false);
    }
  };

  const handleAddProblemResolution = async (description: string, additionalCost: number) => {
    if (!orderId) return;

    try {
      await addProblemResolutionMutation.mutateAsync({
        repairId: orderId,
        description,
        additionalCost,
      });
      setAddProblemResolutionModalVisible(false);
      Toast.show({
        type: 'success',
        text1: 'Add-on Submitted ✅',
        text2: 'Your itemized resolution was submitted and is awaiting customer approval.',
      });
    } catch (error: any) {
      const errorMessage = getApiErrorMessage(error);
      Toast.show({
        type: 'error',
        text1: 'Submission Failed',
        text2: errorMessage || 'Could not submit add-on. Please try again.',
      });
    }
  };

  if (isLoadingData) {
    return (
      <SafeAreaView className="flex-1 bg-white" edges={["top"]}>
        <View className="flex-row items-center justify-between px-5 py-4 bg-white border-b border-gray-100">
          <BackArrowBtn />
          <Text className="text-xl font-NunitoBold text-gray-900">
            Order Details
          </Text>
          <View className="w-12" />
        </View>
        <View className="flex-1 items-center justify-center">
          <LoadingSpinner 
            size="large" 
            message="Loading order details..." 
            subMessage="Please wait while we retrieve the order info" 
          />
        </View>
      </SafeAreaView>
    );
  }

  if (errorData || !orderData?.data) {
    return (
      <SafeAreaView className="flex-1 bg-gray-50" edges={["top"]}>
        <View className="flex-row items-center justify-between px-5 py-4 bg-white border-b border-gray-100">
          <BackArrowBtn />
          <Text className="text-xl font-NunitoBold text-gray-900">
            Order Details
          </Text>
          <View className="w-12" />
        </View>
        <View className="flex-1 items-center justify-center px-4">
          <AnimatedErrorCard
            emoji="🔧"
            title="Unable to load order details"
            message={errorData ? "Failed to fetch order details. Please try again." : "Order details not found."}
            gradientColors={['#FEF2F2', '#FECACA', '#FCA5A5']}
            textColor="text-red-800"
            actionButton={{
              text: "Retry",
              onPress: () => refetch(),
              backgroundColor: "#DC2626"
            }}
          />
        </View>
      </SafeAreaView>
    );
  }

  const makeName = getMakeName(request.vehicle_make);
  const modelName = getModelName(request.vehicle_make, request.vehicle_model);
  const orderNumber = request?.order_number || (orderId ? `#${orderId.slice(-6).toUpperCase()}` : '');

  return (
    <SafeAreaView className="flex-1 bg-gray-50" edges={["top"]}>
      {/* Header */}
      <View className="flex-row items-center justify-between px-5 py-3.5 bg-white border-b border-gray-100">
        <BackArrowBtn />
        <View className="items-center">
          <Text className="text-lg font-NunitoExtraBold text-gray-900">
            Order Details
          </Text>
          {orderNumber ? (
            <Text className="text-xs font-NunitoSemiBold text-gray-400">
              {orderNumber}
            </Text>
          ) : null}
        </View>
        <View className="w-10" />
      </View>

      <ScrollView
        className="flex-1"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#D30309']}
            tintColor="#D30309"
          />
        }
      >
        <View className="px-5 py-4">
          <StatusBanner
            status={status}
            request={request}
            getStatusLabel={getStatusLabel}
          />

          <OrderMapView
            status={status}
            request={request}
            mechanicLocation={mechanicLocation}
          />

          <CustomerInfoCard
            customer={customer}
            status={status}
            onCall={handleCall}
            onChat={handleChatCustomer}
            isStartingChat={isStartingChat}
          />

          <VehicleServiceDetails
            request={request}
            makeName={makeName}
            modelName={modelName}
          />

          {/* Mechanic VIN Diagnostic & Recall Check */}
          <VINCheckCard
            vin={request?.vehicle_vin || request?.user_vehicle?.vin}
            badgeText="DIAGNOSTIC INTELLIGENCE"
            title="VIN Specs, Recalls & Common Faults"
            subtitle="Scan or enter VIN to check engine specs & known issues"
            actionLabel={request?.vehicle_vin || request?.user_vehicle?.vin ? "Inspect" : "Search"}
            onPress={() => setIsVinModalVisible(true)}
            className="mb-4"
          />

          {/* Customer Arrival Verification */}
          {(status === 'accepted' || status === 'in_transit' || status === 'arrived') && (
            <View className="bg-white rounded-2xl p-4 mb-4 shadow-sm border border-gray-100">
              <View className="flex-row items-center justify-between mb-3">
                <View className="flex-row items-center">
                  <View className={`w-10 h-10 rounded-xl items-center justify-center mr-3 border ${
                    request?.is_otp_verified 
                      ? 'bg-emerald-50 border-emerald-200' 
                      : status === 'arrived' 
                      ? 'bg-amber-50 border-amber-200' 
                      : 'bg-gray-100 border-gray-200'
                  }`}>
                    <ShieldCheckIcon size={20} color={request?.is_otp_verified ? '#059669' : status === 'arrived' ? '#D97706' : '#6B7280'} />
                  </View>
                  <View>
                    <Text className="text-base font-NunitoExtraBold text-gray-900">
                      {request?.is_otp_verified 
                        ? 'Arrival Verified' 
                        : status === 'arrived' 
                        ? 'Customer Code Required' 
                        : 'Arrival Verification'}
                    </Text>
                    <Text className="text-[11px] font-NunitoMedium text-gray-400">
                      {request?.is_otp_verified 
                        ? 'Client security checkpoint cleared' 
                        : 'Ask customer for 6-digit security code'}
                    </Text>
                  </View>
                </View>
                {request?.is_otp_verified && (
                  <View className="bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                    <Text className="text-[10px] font-NunitoBold text-emerald-700">VERIFIED</Text>
                  </View>
                )}
              </View>

              {request?.is_otp_verified ? (
                <View className="bg-emerald-50/60 border border-emerald-100 rounded-xl p-3 items-center">
                  <Text className="text-xs font-NunitoBold text-emerald-800 text-center">
                    Arrival confirmed and verified with client.
                  </Text>
                  <Text className="text-[11px] font-NunitoMedium text-emerald-600 text-center mt-0.5">
                    Vehicle inspection and repair work are officially authorized.
                  </Text>
                </View>
              ) : status === 'arrived' ? (
                <View className="bg-amber-50/70 border border-amber-200 rounded-xl p-3 items-center">
                  <Text className="text-xs font-NunitoBold text-amber-900 text-center">
                    Client Verification Required
                  </Text>
                  <Text className="text-[11px] font-NunitoMedium text-amber-800 text-center mt-1 leading-4">
                    Ask the customer for the 6-digit verification code displayed on their phone before starting work.
                  </Text>
                  <TouchableOpacity
                    onPress={() => setOtpModalVisible(true)}
                    activeOpacity={0.8}
                    className="mt-3 w-full bg-emerald-600 rounded-xl py-3 flex-row items-center justify-center shadow-xs"
                  >
                    <ShieldCheckIcon size={18} color="#FFFFFF" />
                    <Text className="text-white font-NunitoExtraBold text-xs ml-2">
                      Enter Customer 6-Digit Code
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View className="bg-gray-50/80 border border-gray-100 rounded-xl p-3">
                  <Text className="text-[11px] font-NunitoMedium text-gray-500 text-center leading-4">
                    Once you arrive at the vehicle location and confirm arrival, you will request and enter the customer's 6-digit security code.
                  </Text>
                </View>
              )}
            </View>
          )}

          {/* Schedule Card */}
          <View className="bg-white rounded-2xl p-4 mb-4 border border-gray-200">
            <View className="flex-row items-center justify-between mb-3 pb-3 border-b border-gray-100">
              <View className="flex-row items-center">
                <View className="w-10 h-10 bg-gray-100 rounded-xl items-center justify-center mr-3">
                  <CalendarIcon size={20} color="#1F2937" />
                </View>
                <View>
                  <Text className="text-base font-NunitoExtraBold text-gray-900">
                    Appointment Schedule
                  </Text>
                  <Text className="text-[11px] font-NunitoMedium text-gray-400">
                    Client requested booking slot
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                onPress={() => addToCalendar(
                  request.preferred_date || request.requested_at,
                  request.preferred_time_slot,
                  request.service_address,
                  request.service_type || 'Repair'
                )}
                className="flex-row items-center bg-gray-900 px-3 py-2 rounded-xl shadow-xs"
              >
                <CalendarDaysIcon size={14} color="#FFFFFF" />
                <Text className="text-xs font-NunitoBold text-white ml-1.5">
                  Calendar
                </Text>
              </TouchableOpacity>
            </View>

            <View className="bg-gray-50/80 rounded-xl p-3 border border-gray-100">
              <Text className="text-base font-NunitoExtraBold text-gray-900">
                {formatDate(request.preferred_date || request.requested_at)}
              </Text>
              <View className="flex-row items-center mt-1.5">
                <ClockIcon size={15} color="#6B7280" />
                <Text className="text-xs font-NunitoBold text-gray-600 ml-1.5">
                  {formatTime(request.preferred_time_slot)} Window
                </Text>
              </View>
            </View>
          </View>

          {/* Service Address Card */}
          <View className="bg-white rounded-2xl p-4 mb-4 border border-gray-200">
            <View className="flex-row items-center mb-3">
              <View className="w-10 h-10 bg-gray-100 rounded-xl items-center justify-center mr-3">
                <MapPinIcon size={20} color="#1F2937" />
              </View>
              <View>
                <Text className="text-base font-NunitoExtraBold text-gray-900">
                  Service Location
                </Text>
                <Text className="text-[11px] font-NunitoMedium text-gray-400">
                  Customer premises / meeting point
                </Text>
              </View>
            </View>

            <View className="bg-gray-50/80 rounded-xl p-3 mb-3 border border-gray-100">
              <Text className="text-sm font-NunitoSemiBold text-gray-800 leading-5">
                {request.service_address || 'No address provided'}
              </Text>
            </View>

            {request.service_address && (
              <View className="flex-row gap-2">
                <TouchableOpacity
                  onPress={() => openInMaps(request.service_address)}
                  className="flex-1 flex-row items-center justify-center bg-gray-900 py-3 rounded-xl shadow-xs"
                >
                  <MapPinIcon size={16} color="#FFFFFF" />
                  <Text className="text-xs font-NunitoBold text-white ml-2">
                    Open in Maps
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => copyToClipboard(request.service_address)}
                  className={`flex-row items-center justify-center ${isCopied ? 'bg-emerald-50 border border-emerald-200' : 'bg-gray-100'} px-4 py-3 rounded-xl`}
                >
                  {isCopied ? (
                    <Text className="text-xs font-NunitoBold text-emerald-700">
                      Copied
                    </Text>
                  ) : (
                    <>
                      <ClipboardDocumentIcon size={16} color="#4B5563" />
                      <Text className="text-xs font-NunitoBold text-gray-700 ml-1.5">
                        Copy
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            )}
          </View>

          <OrderTimeline
            request={request}
            status={status}
            formatDateTime={formatDateTime}
          />

          {/* Itemized Add-ons & Extra Faults (Step 5) */}
          <View className="bg-white rounded-2xl p-4 mb-4 border border-gray-200">
            <View className="flex-row items-center justify-between mb-3 pb-3 border-b border-gray-100">
              <View className="flex-row items-center flex-1 pr-2">
                <View className="w-10 h-10 bg-amber-50 rounded-xl items-center justify-center mr-3 border border-amber-200">
                  <WrenchScrewdriverIcon size={20} color="#D97706" />
                </View>
                <View className="flex-1">
                  <Text className="text-base font-NunitoExtraBold text-gray-900">
                    Itemized Add-ons & Faults
                  </Text>
                  <Text className="text-[11px] font-NunitoMedium text-gray-400">
                    Customer-approved extra repairs & budget
                  </Text>
                </View>
              </View>

              {status === 'in_progress' && (
                <TouchableOpacity
                  onPress={() => setAddProblemResolutionModalVisible(true)}
                  className="flex-row items-center bg-amber-600 px-3 py-1.5 rounded-xl shadow-xs"
                >
                  <PlusIcon size={14} color="#FFFFFF" />
                  <Text className="text-xs font-NunitoBold text-white ml-1">
                    Add Fault
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            {/* List of Problem Resolutions */}
            {problemResolutions && problemResolutions.length > 0 ? (
              <View className="space-y-2.5">
                {problemResolutions.map((res: any, idx: number) => {
                  const isApproved = res.status === 'approved';
                  const isPending = res.status === 'pending';
                  const isRejected = res.status === 'rejected';

                  return (
                    <View
                      key={res.id || idx}
                      className="bg-gray-50/80 border border-gray-100 rounded-xl p-3"
                    >
                      <View className="flex-row items-start justify-between">
                        <View className="flex-1 pr-2">
                          <Text className="text-xs font-NunitoBold text-gray-900 leading-4">
                            {res.description}
                          </Text>
                          {res.created_at ? (
                            <Text className="text-[10px] font-NunitoRegular text-gray-400 mt-1">
                              {formatDateTime(res.created_at)}
                            </Text>
                          ) : null}
                        </View>

                        <View className="items-end">
                          <Text className="text-sm font-NunitoExtraBold text-gray-900">
                            +₦{parseFloat(String(res.additional_cost || 0)).toLocaleString()}
                          </Text>
                          <View
                            className={`px-2 py-0.5 rounded-full mt-1 ${
                              isApproved
                                ? 'bg-emerald-100'
                                : isPending
                                ? 'bg-amber-100'
                                : 'bg-red-100'
                            }`}
                          >
                            <Text
                              className={`text-[9px] font-NunitoBold uppercase ${
                                isApproved
                                  ? 'text-emerald-800'
                                  : isPending
                                  ? 'text-amber-800'
                                  : 'text-red-800'
                              }`}
                            >
                              {isApproved
                                ? 'Approved'
                                : isPending
                                ? 'Awaiting Approval'
                                : 'Declined'}
                            </Text>
                          </View>
                        </View>
                      </View>
                    </View>
                  );
                })}
              </View>
            ) : status === 'in_progress' ? (
              <View className="bg-amber-50/60 border border-dashed border-amber-200 rounded-xl p-3 items-center">
                <Text className="text-xs font-NunitoBold text-amber-900 mb-0.5">
                  No Extra Add-ons Yet
                </Text>
                <Text className="text-[11px] font-NunitoMedium text-amber-700 text-center leading-4 mb-2.5">
                  Discovered additional faults or parts needed? Submit an add-on for customer approval to expand the allowed budget ceiling.
                </Text>
                <TouchableOpacity
                  onPress={() => setAddProblemResolutionModalVisible(true)}
                  className="flex-row items-center bg-white border border-amber-300 px-3.5 py-1.5 rounded-lg shadow-xs"
                >
                  <PlusIcon size={14} color="#D97706" />
                  <Text className="text-xs font-NunitoBold text-amber-800 ml-1.5">
                    Submit Itemized Add-on
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              <Text className="text-xs font-NunitoMedium text-gray-400 italic">
                No additional faults recorded for this repair.
              </Text>
            )}
          </View>

          {/* Cost Information */}
          <View className="bg-white rounded-2xl p-4 mb-4 border border-gray-200">
            <View className="flex-row items-center justify-between mb-3 pb-3 border-b border-gray-100">
              <View className="flex-row items-center">
                <View className="w-10 h-10 bg-emerald-50 rounded-xl items-center justify-center mr-3 border border-emerald-100">
                  <Text className="text-lg font-NunitoExtraBold text-emerald-700">₦</Text>
                </View>
                <View>
                  <Text className="text-base font-NunitoExtraBold text-gray-900">
                    Payment & Settlement
                  </Text>
                  <Text className="text-[11px] font-NunitoMedium text-gray-400">
                    Pricing & payout breakdown
                  </Text>
                </View>
              </View>

              <View className={`px-2.5 py-1 rounded-full ${
                (status === 'verify_completed' || request.verify_completed_at)
                  ? 'bg-emerald-50 border border-emerald-200'
                  : status === 'completed'
                  ? 'bg-amber-50 border border-amber-200'
                  : 'bg-gray-100'
              }`}>
                <Text className={`text-[10px] font-NunitoBold uppercase ${
                  (status === 'verify_completed' || request.verify_completed_at)
                    ? 'text-emerald-700'
                    : status === 'completed'
                    ? 'text-amber-800'
                    : 'text-gray-600'
                }`}>
                  {(status === 'verify_completed' || request.verify_completed_at)
                    ? 'Settled'
                    : status === 'completed'
                    ? 'Review Pending'
                    : 'Estimated'}
                </Text>
              </View>
            </View>

            <View className="bg-emerald-50/70 border border-emerald-100 rounded-xl p-3 mb-3">
              <Text className="text-[10px] font-NunitoBold text-emerald-800 uppercase tracking-wider">
                {request.actual_cost ? 'Final Agreed Repair Value' : 'Total Repair Value'}
              </Text>
              {request.actual_cost ? (
                <Text className="text-2xl font-NunitoExtraBold text-emerald-800 mt-1">
                  ₦{parseFloat(request.actual_cost).toLocaleString()}
                </Text>
              ) : request.estimated_cost ? (
                <Text className="text-2xl font-NunitoExtraBold text-emerald-800 mt-1">
                  ₦{parseFloat(request.estimated_cost).toLocaleString()}
                </Text>
              ) : (
                <Text className="text-sm font-NunitoBold text-emerald-700 mt-1">
                  Awaiting formal diagnostic estimate
                </Text>
              )}


            </View>

            <View className="bg-gray-50/80 border border-gray-100 rounded-xl p-3">
              <View className="flex-row items-center mb-1.5">
                <View className={`px-2 py-0.5 rounded-md mr-2 ${request.payment_method === 'cash' ? 'bg-amber-100' : 'bg-blue-100'}`}>
                  <Text className={`text-[10px] font-NunitoBold ${request.payment_method === 'cash' ? 'text-amber-800' : 'text-blue-800'}`}>
                    {request.payment_method === 'cash' ? 'CASH ON DELIVERY' : 'ONLINE (PAYSTACK)'}
                  </Text>
                </View>
              </View>
              <Text className="text-xs font-NunitoMedium text-gray-600 leading-4">
                {(status === 'verify_completed' || request.verify_completed_at)
                  ? (request.payment_method === 'cash'
                      ? 'Customer paid directly in cash. Platform commission was automatically deducted from your wallet.'
                      : 'Payment processed securely via Paystack. Net earnings have been credited to your mechanic wallet.')
                  : status === 'completed'
                  ? 'Customer is reviewing completed work. Wallet will be credited upon verification.'
                  : 'Settlement takes place immediately upon customer inspection & OTP completion.'}
              </Text>

              {status === 'completed' && !request?.verify_completed_at && (
                <TouchableOpacity
                  onPress={handleMechanicVerifyPayment}
                  disabled={isVerifyingPayment}
                  activeOpacity={0.8}
                  className={`mt-3 flex-row items-center justify-center bg-emerald-600 rounded-xl py-3 px-4 shadow-sm ${
                    isVerifyingPayment ? 'opacity-60' : ''
                  }`}
                >
                  {isVerifyingPayment ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <ShieldCheckIcon size={18} color="#FFFFFF" />
                      <Text className="text-white font-NunitoExtraBold text-xs ml-2">
                        Verify Customer Payment
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Cancellation Reason */}
          {request.cancellation_reason && (
            <View className="bg-gray-50 rounded-2xl p-4 mb-4 border border-gray-200">
              <View className="flex-row items-center mb-3">
                <View className="w-8 h-8 bg-gray-200 rounded-full items-center justify-center mr-2">
                  <XCircleIcon size={18} color="#374151" />
                </View>
                <Text className="text-base font-NunitoBold text-gray-900">
                  Cancellation Reason
                </Text>
              </View>
              <Text className="text-sm font-NunitoMedium text-gray-700 leading-5">
                {request.cancellation_reason}
              </Text>
            </View>
          )}

          {/* Bottom spacing for floating actions dock */}
          <View className="h-[100px]" />
        </View>
      </ScrollView>


      {/* Action Buttons */}
      <BottomActionButtons
        status={status}
        request={request}
        openActionConfirmation={openActionConfirmation}
        setCancelModalVisible={setCancelModalVisible}
        setOtpModalVisible={setOtpModalVisible}
        acceptRequestMutation={acceptRequestMutation}
        declineRequestMutation={declineRequestMutation}
        updateStatusMutation={updateStatusMutation}
        cancelRequestMutation={cancelRequestMutation}
        onOpenAddResolution={() => setAddProblemResolutionModalVisible(true)}
        onVerifyPayment={handleMechanicVerifyPayment}
        isVerifyingPayment={isVerifyingPayment}
      />

      {/* OTP Verification Modal */}
      <MechanicOTPVerificationModal
        visible={otpModalVisible}
        onClose={() => setOtpModalVisible(false)}
        onVerify={handleVerifyOtp}
        onBypass={handleBypassOtp}
        isVerifying={isVerifyingOtp}
        error={otpError}
      />

      {/* Cancel Modal */}
      <MechanicCancelRequestModal
        visible={cancelModalVisible}
        onClose={handleCloseCancelModal}
        onConfirm={handleCancelRequest}
        cancelReason={cancelReason}
        selectedCancelReason={selectedCancelReason}
        onReasonChange={setCancelReason}
        onSelectedReasonChange={setSelectedCancelReason}
        isLoading={cancelRequestMutation.isPending}
      />

      {/* Job Completion Form Modal (Step 5.4) */}
      <JobCompletionFormModal
        visible={completionFormVisible}
        onClose={() => setCompletionFormVisible(false)}
        onSubmit={handleFinalizeJob}
        isLoading={isFinishingJob || completeRepairJobMutation.isPending}
        currentEstimatedCost={request?.estimated_cost}
        maxAllowedCost={request?.max_allowed_cost}
        onOpenAddResolution={() => setAddProblemResolutionModalVisible(true)}
      />

      {/* Add Problem Resolution Modal (Step 5.1) */}
      <AddProblemResolutionModal
        visible={addProblemResolutionModalVisible}
        onClose={() => setAddProblemResolutionModalVisible(false)}
        onSubmit={handleAddProblemResolution}
        isLoading={addProblemResolutionMutation.isPending}
        currentEstimatedCost={request?.estimated_cost}
        maxAllowedCost={request?.max_allowed_cost}
      />

      {/* Action Confirmation Modal */}
      <MechanicActionConfirmationModal
        visible={actionModalVisible}
        actionType={actionType}
        onConfirm={handleConfirmAction}
        onCancel={handleCancelActionModal}
        isLoading={isActionPending()}
      />

      {/* Job Success Modal */}
      <JobCompletedModal
        visible={jobCompletedModalVisible}
        onClose={() => setJobCompletedModalVisible(false)}
        amount={
          request?.actual_cost ||
          request?.estimated_cost ||
          request?.total_amount ||
          request?.final_cost ||
          request?.amount
        }
        orderNumber={orderNumber}
        vehicleSummary={[makeName, modelName].filter(Boolean).join(' ').trim()}
      />

      <CustomAlert
        visible={visible}
        title={alertConfig?.title || 'Alert'}
        message={alertConfig?.message || ''}
        type={alertConfig?.type || 'info'}
        onClose={hideAlert}
      />

      <ContactSelectionModal
        visible={isContactModalVisible}
        onClose={() => setIsContactModalVisible(false)}
        onVoiceCall={performVoiceCall}
        onWhatsAppCall={performWhatsAppCall}
        phoneNumber={resolvePhoneWithAdminFallback(customer?.phone_number)}
        storeName={customer?.first_name ? `${customer.first_name} ${customer.last_name || ''}`.trim() : 'Customer'}
      />

      <VINSearchModal
        isVisible={isVinModalVisible}
        onClose={() => setIsVinModalVisible(false)}
        initialVin={request?.vehicle_vin || request?.user_vehicle?.vin}
      />
    </SafeAreaView>
  );
};

export default MechanicOrderDetails;
