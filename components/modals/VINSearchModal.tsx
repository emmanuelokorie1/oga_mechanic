import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  TextInput,
  Image,
  ScrollView,
  ActivityIndicator,
  Linking,
  KeyboardAvoidingView,
  Platform,
  Share,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { CameraView, useCameraPermissions, BarcodeScanningResult } from "expo-camera";
import { WebView } from "react-native-webview";
import { isAllowedPaymentUrl } from "@/utils/urlSecurity";
import {
  XMarkIcon,
  WrenchScrewdriverIcon,
  ShieldCheckIcon,
  ExclamationTriangleIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  ChevronRightIcon,
  ChevronLeftIcon,
  InformationCircleIcon,
  ArrowTopRightOnSquareIcon,
  ShareIcon,
  ClipboardDocumentIcon,
  QrCodeIcon,
  ArrowPathIcon,
  ClockIcon as ClockOutlineIcon,
  SparklesIcon,
  TrashIcon,
  EnvelopeIcon,
  ChatBubbleLeftRightIcon,
  DevicePhoneMobileIcon,
  EllipsisHorizontalCircleIcon,
} from "react-native-heroicons/outline";
import {
  CheckBadgeIcon,
  ClockIcon,
  ExclamationCircleIcon,
  CheckCircleIcon,
} from "react-native-heroicons/solid";
import CustomButton from "../CustomButton";
import { router } from "expo-router";
import { routes } from "@/constants/routes";
import { RepairHistoryItem } from "@/lib/api/products";
import {
  BackendVINHistoryItem,
  cleanVIN,
  ComponentIssueStat,
  deleteUnpaidVINSearch,
  extractVINFromBarcode,
  fetchFreeVINReport,
  fetchMyVINReports,
  formatVINReportForShare,
  FreeVINReport,
  initiateVINPayment,
  normalizeBackendPaidReport,
  OwnerComplaintItem,
  PremiumVINHistory,
  QUICK_SAMPLE_VINS,
  SafetyRecallItem,
  SpecCategoryGroup,
  validateVIN,
  verifyVINPayment,
} from "@/utils/vinHistoryService";

interface VINSearchModalProps {
  isVisible: boolean;
  onClose: () => void;
  initialVin?: string;
}

type ReportTab = "overview" | "repairs" | "recalls" | "issues";

const statusConfig: Record<
  string,
  { label: string; bg: string; text: string; color: string; icon: any }
> = {
  pending: {
    label: "Pending",
    bg: "bg-amber-50",
    text: "text-amber-700",
    color: "#B45309",
    icon: ClockIcon,
  },
  arrived: {
    label: "In Progress",
    bg: "bg-blue-50",
    text: "text-blue-700",
    color: "#1D4ED8",
    icon: InformationCircleIcon,
  },
  verify_completed: {
    label: "Verify Completed",
    bg: "bg-indigo-50",
    text: "text-indigo-700",
    color: "#4338CA",
    icon: CheckBadgeIcon,
  },
  completed: {
    label: "Completed",
    bg: "bg-emerald-50",
    text: "text-emerald-700",
    color: "#059669",
    icon: CheckBadgeIcon,
  },
  cancelled: {
    label: "Cancelled",
    bg: "bg-red-50",
    text: "text-red-700",
    color: "#DC2626",
    icon: ExclamationCircleIcon,
  },
};

const formatDate = (dateStr?: string) => {
  if (!dateStr) return "N/A";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

const formatRelativeTime = (iso: string) => {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatDate(iso);
};

const OgaRepairCard: React.FC<{ repair: RepairHistoryItem }> = ({ repair }) => {
  const [expanded, setExpanded] = useState(false);
  const status = statusConfig[repair.status?.toLowerCase()] || {
    label: repair.status || "Recorded",
    bg: "bg-gray-100",
    text: "text-gray-700",
    color: "#374151",
    icon: InformationCircleIcon,
  };
  const StatusIcon = status.icon;

  return (
    <View className="mb-3 bg-white rounded-2xl border border-gray-200/80 overflow-hidden">
      <TouchableOpacity
        onPress={() => setExpanded((prev) => !prev)}
        activeOpacity={0.75}
        className="p-4 flex-row items-center justify-between"
      >
        <View className="flex-1 pr-3">
          <View className="flex-row items-center mb-1.5">
            <View
              className={`px-2 py-0.5 rounded-full ${status.bg} flex-row items-center mr-2`}
            >
              <StatusIcon size={12} color={status.color} />
              <Text className={`text-[10px] font-NunitoBold ml-1 ${status.text}`}>
                {status.label}
              </Text>
            </View>
            <Text className="text-[11px] text-gray-400 font-NunitoMedium">
              {formatDate(repair.requested_at)}
            </Text>
          </View>
          <Text className="text-sm font-NunitoBold text-gray-900 capitalize">
            {(repair.service_type || "Vehicle Repair").replace(/_/g, " ")}
          </Text>
        </View>
        {expanded ? (
          <ChevronUpIcon size={18} color="#9CA3AF" />
        ) : (
          <ChevronDownIcon size={18} color="#9CA3AF" />
        )}
      </TouchableOpacity>

      {expanded && (
        <View className="px-4 pb-4 pt-3 border-t border-gray-100 bg-gray-50/60">
          <Text className="text-[10px] text-gray-400 font-NunitoBold uppercase tracking-wider mb-1">
            Reported Issue
          </Text>
          <Text className="text-xs text-gray-700 font-NunitoMedium leading-5 mb-3">
            {repair.problem_description || "No description provided."}
          </Text>

          {repair.problem_resolutions && repair.problem_resolutions.length > 0 && (
            <View className="bg-white p-3 rounded-xl border border-gray-100 mb-2">
              <Text className="text-[10px] text-gray-400 font-NunitoBold uppercase tracking-wider mb-1.5">
                Mechanic Resolution
              </Text>
              {repair.problem_resolutions.map((res, idx) => (
                <View key={res.id || idx} className="flex-row items-start mb-1.5">
                  <View className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 mr-2" />
                  <Text className="flex-1 text-xs text-gray-700 font-NunitoMedium leading-5">
                    {res.description}
                  </Text>
                </View>
              ))}
            </View>
          )}

          {repair.service_address ? (
            <Text className="text-[11px] text-gray-400 font-NunitoMedium mt-1">
              {repair.service_address}
            </Text>
          ) : null}
        </View>
      )}
    </View>
  );
};

const RecallCard: React.FC<{ recall: SafetyRecallItem }> = ({ recall }) => {
  const [expanded, setExpanded] = useState(false);

  return (
    <View className="mb-3 bg-white rounded-2xl border border-amber-200/80 overflow-hidden">
      <TouchableOpacity
        onPress={() => setExpanded((prev) => !prev)}
        activeOpacity={0.75}
        className="p-4 flex-row items-start justify-between"
      >
        <View className="flex-1 pr-3">
          <View className="flex-row items-center flex-wrap gap-1.5 mb-1.5">
            <View className="bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md">
              <Text className="text-[10px] font-NunitoBold text-amber-800">
                #{recall.campaignNumber}
              </Text>
            </View>
            {recall.reportReceivedDate ? (
              <Text className="text-[11px] text-gray-400 font-NunitoMedium">
                {recall.reportReceivedDate}
              </Text>
            ) : null}
            {(recall.parkIt || recall.parkOutSide) && (
              <View className="bg-red-50 border border-red-200 px-2 py-0.5 rounded-md">
                <Text className="text-[10px] font-NunitoBold text-red-700">
                  Urgent Risk
                </Text>
              </View>
            )}
          </View>
          <Text
            className="text-sm font-NunitoBold text-gray-900"
            numberOfLines={expanded ? undefined : 2}
          >
            {recall.component}
          </Text>
        </View>
        {expanded ? (
          <ChevronUpIcon size={18} color="#9CA3AF" />
        ) : (
          <ChevronDownIcon size={18} color="#9CA3AF" />
        )}
      </TouchableOpacity>

      {expanded && (
        <View className="px-4 pb-4 pt-3 border-t border-gray-100 bg-amber-50/30">
          {recall.summary ? (
            <View className="mb-2.5">
              <Text className="text-[10px] font-NunitoBold text-gray-400 uppercase tracking-wider mb-1">
                Summary
              </Text>
              <Text className="text-xs text-gray-700 font-NunitoMedium leading-5">
                {recall.summary}
              </Text>
            </View>
          ) : null}
          {recall.consequence ? (
            <View className="mb-2.5">
              <Text className="text-[10px] font-NunitoBold text-red-600 uppercase tracking-wider mb-1">
                Safety Consequence
              </Text>
              <Text className="text-xs text-gray-700 font-NunitoMedium leading-5">
                {recall.consequence}
              </Text>
            </View>
          ) : null}
          {recall.remedy ? (
            <View className="bg-white p-3 rounded-xl border border-gray-100">
              <Text className="text-[10px] font-NunitoBold text-emerald-700 uppercase tracking-wider mb-1">
                Manufacturer Fix
              </Text>
              <Text className="text-xs text-gray-700 font-NunitoMedium leading-5">
                {recall.remedy}
              </Text>
            </View>
          ) : null}
        </View>
      )}
    </View>
  );
};

const SpecRow: React.FC<{
  label: string;
  value?: string;
  isLast?: boolean;
  multiline?: boolean;
}> = ({ label, value, isLast = false, multiline = false }) => (
  <View
    className={`flex-row items-start justify-between py-3 ${
      isLast ? "" : "border-b border-gray-100"
    }`}
  >
    <Text className="text-xs text-gray-500 font-NunitoMedium flex-1 pr-3">
      {label}
    </Text>
    <Text
      className="text-xs text-gray-900 font-NunitoBold text-right flex-1"
      numberOfLines={multiline ? undefined : 2}
    >
      {value && value.trim() ? value : "—"}
    </Text>
  </View>
);

const SpecCategoryAccordion: React.FC<{
  group: SpecCategoryGroup;
  defaultExpanded?: boolean;
}> = ({ group, defaultExpanded = false }) => {
  const [expanded, setExpanded] = useState(defaultExpanded);

  return (
    <View className="mb-3 bg-white rounded-2xl border border-gray-200/80 overflow-hidden">
      <TouchableOpacity
        onPress={() => setExpanded((prev) => !prev)}
        activeOpacity={0.75}
        className="px-4 py-3.5 flex-row items-center justify-between"
      >
        <Text className="text-sm font-NunitoBold text-gray-900 flex-1 pr-2">
          {group.category}
        </Text>
        <View className="flex-row items-center">
          <View className="bg-gray-100 px-2.5 py-0.5 rounded-full mr-2">
            <Text className="text-[11px] font-NunitoBold text-gray-600">
              {group.items.length}
            </Text>
          </View>
          {expanded ? (
            <ChevronUpIcon size={17} color="#9CA3AF" />
          ) : (
            <ChevronDownIcon size={17} color="#9CA3AF" />
          )}
        </View>
      </TouchableOpacity>

      {expanded && (
        <View className="px-4 pb-2 border-t border-gray-100 bg-[#F8F9FA]/60">
          {group.items.map((item, idx) => (
            <SpecRow
              key={`${item.label}-${idx}`}
              label={item.label}
              value={item.value}
              isLast={idx === group.items.length - 1}
              multiline={item.value.length > 40}
            />
          ))}
        </View>
      )}
    </View>
  );
};

const ComplaintReportCard: React.FC<{ item: OwnerComplaintItem; showComponent?: boolean }> = ({
  item,
  showComponent = false,
}) => {
  const [showFull, setShowFull] = useState(false);
  const isLong = (item.summary || "").length > 180;

  return (
    <TouchableOpacity
      activeOpacity={isLong ? 0.75 : 1}
      onPress={() => isLong && setShowFull((prev) => !prev)}
      className="mb-2.5 bg-white rounded-xl p-3.5 border border-gray-200/80"
    >
      <View className="flex-row items-center justify-between mb-1.5">
        <Text
          className="text-xs font-NunitoBold text-gray-900 flex-1 pr-2 capitalize"
          numberOfLines={1}
        >
          {showComponent
            ? item.components.toLowerCase()
            : `Report #${item.odiNumber || "NHTSA"}`}
        </Text>
        <Text className="text-[10px] text-gray-400 font-NunitoMedium">
          {item.dateOfIncident || item.dateComplaintFiled || "Recorded"}
        </Text>
      </View>

      {(item.crash || item.fire) && (
        <View className="flex-row gap-1.5 mb-2">
          {item.crash && (
            <View className="bg-red-50 border border-red-200 px-2 py-0.5 rounded-md">
              <Text className="text-[10px] font-NunitoBold text-red-700">
                Crash Reported
              </Text>
            </View>
          )}
          {item.fire && (
            <View className="bg-orange-50 border border-orange-200 px-2 py-0.5 rounded-md">
              <Text className="text-[10px] font-NunitoBold text-orange-700">
                Fire Reported
              </Text>
            </View>
          )}
        </View>
      )}

      <Text
        className="text-xs text-gray-600 font-NunitoMedium leading-5"
        numberOfLines={showFull ? undefined : 4}
      >
        {item.summary}
      </Text>

      {isLong && (
        <Text className="text-[11px] font-NunitoExtraBold text-[#D30309] mt-1.5">
          {showFull ? "Show less" : "Read full report"}
        </Text>
      )}
    </TouchableOpacity>
  );
};

const ProblemAreaAccordion: React.FC<{
  stat: ComponentIssueStat;
  fallbackComplaints: OwnerComplaintItem[];
  defaultExpanded?: boolean;
}> = ({ stat, fallbackComplaints, defaultExpanded = false }) => {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [visibleCount, setVisibleCount] = useState(6);

  const matchedReports =
    stat.reports && stat.reports.length > 0
      ? stat.reports
      : fallbackComplaints.filter((c) =>
          c.components.toLowerCase().includes(stat.component.toLowerCase())
        );

  const displayedReports = matchedReports.slice(0, visibleCount);
  const remainingCount = matchedReports.length - displayedReports.length;

  return (
    <View className="mb-3 bg-white rounded-2xl border border-gray-200/80 overflow-hidden">
      <TouchableOpacity
        onPress={() => setExpanded((prev) => !prev)}
        activeOpacity={0.75}
        className="px-4 py-3.5 flex-row items-center justify-between"
      >
        <Text
          className="text-sm font-NunitoBold text-gray-900 capitalize flex-1 pr-3"
          numberOfLines={1}
        >
          {stat.component.toLowerCase()}
        </Text>
        <View className="flex-row items-center">
          <View className="bg-red-50 px-2.5 py-0.5 rounded-full mr-2">
            <Text className="text-[11px] font-NunitoExtraBold text-[#D30309]">
              {stat.count} reports
            </Text>
          </View>
          {expanded ? (
            <ChevronUpIcon size={17} color="#9CA3AF" />
          ) : (
            <ChevronDownIcon size={17} color="#9CA3AF" />
          )}
        </View>
      </TouchableOpacity>

      {expanded && (
        <View className="px-3.5 pt-2.5 pb-2 border-t border-gray-100 bg-[#F8F9FA]">
          {displayedReports.length > 0 ? (
            <>
              {displayedReports.map((item, idx) => (
                <ComplaintReportCard key={item.odiNumber || idx} item={item} />
              ))}
              {remainingCount > 0 ? (
                <TouchableOpacity
                  onPress={() => setVisibleCount((prev) => prev + 10)}
                  activeOpacity={0.75}
                  className="bg-white border border-gray-200 rounded-xl py-2.5 items-center mt-1 mb-1"
                >
                  <Text className="text-xs font-NunitoExtraBold text-gray-800">
                    Load more reports ({remainingCount} more)
                  </Text>
                </TouchableOpacity>
              ) : stat.count > matchedReports.length ? (
                <Text className="text-[11px] text-gray-400 font-NunitoMedium text-center pb-1.5">
                  Showing {matchedReports.length} of {stat.count} reported issues
                </Text>
              ) : null}
            </>
          ) : (
            <Text className="text-xs text-gray-500 font-NunitoMedium pb-2.5 px-1">
              Tap the refresh icon at the top right to load detailed reports for this category.
            </Text>
          )}
        </View>
      )}
    </View>
  );
};

const VINSearchModal: React.FC<VINSearchModalProps> = ({
  isVisible,
  onClose,
  initialVin,
}) => {
  const [vin, setVin] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [report, setReport] = useState<FreeVINReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ReportTab>("overview");
  const [copiedVin, setCopiedVin] = useState(false);
  const [isShareSheetOpen, setIsShareSheetOpen] = useState(false);
  const [copiedFullReport, setCopiedFullReport] = useState(false);

  // Recent checks & purchased reports from Django backend (/my-reports/)
  const [recentChecks, setRecentChecks] = useState<BackendVINHistoryItem[]>([]);
  const [isLoadingRecents, setIsLoadingRecents] = useState(false);
  const [showAllRecents, setShowAllRecents] = useState(false);

  // Paid VIN History + Paystack WebView state
  const [premiumHistory, setPremiumHistory] = useState<PremiumVINHistory | null>(null);
  const [isLoadingPremium, setIsLoadingPremium] = useState(false);
  const [isVerifyingPayment, setIsVerifyingPayment] = useState(false);
  const [premiumError, setPremiumError] = useState<string | null>(null);
  const [paystackSession, setPaystackSession] = useState<{
    url: string;
    reference: string;
    amount: number;
    vin: string;
  } | null>(null);
  const [pendingVerifyRef, setPendingVerifyRef] = useState<{
    vin: string;
    reference: string;
  } | null>(null);
  const hasHandledPaystackCallbackRef = useRef(false);

  // Camera VIN Barcode Scanner state
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const hasScannedRef = useRef(false);

  const autoRanInitialVinRef = useRef<string | null>(null);
  const searchRequestIdRef = useRef(0);

  const loadBackendRecents = async () => {
    setIsLoadingRecents(true);
    try {
      const list = await fetchMyVINReports(false, 20);
      setRecentChecks(list);
    } finally {
      setIsLoadingRecents(false);
    }
  };

  useEffect(() => {
    if (isVisible) {
      loadBackendRecents();
      if (initialVin && autoRanInitialVinRef.current !== initialVin) {
        const cleaned = cleanVIN(initialVin);
        if (cleaned) {
          setVin(cleaned);
          if (validateVIN(cleaned).valid) {
            autoRanInitialVinRef.current = initialVin;
            handleSubmit(cleaned);
          }
        }
      }
    } else {
      autoRanInitialVinRef.current = null;
    }
  }, [isVisible, initialVin]);

  const handleSubmit = async (
    vinOverride?: string,
    prefetchedPaidReport?: PremiumVINHistory | null
  ) => {
    const candidate = vinOverride ?? vin;
    const validation = validateVIN(candidate);
    if (!validation.valid) {
      setError(validation.error || "Invalid VIN.");
      return;
    }

    const requestId = ++searchRequestIdRef.current;
    setVin(validation.clean);
    setIsLoading(true);
    setError(null);
    setPremiumError(null);
    setPendingVerifyRef(null);

    try {
      const result = await fetchFreeVINReport(validation.clean);
      if (requestId !== searchRequestIdRef.current) return;
      setReport(result);
      setPremiumHistory(result.paidReport || prefetchedPaidReport || null);
      setActiveTab(
        result.ogaRepairHistory.length > 0 || result.isPaid ? "repairs" : "overview"
      );
      loadBackendRecents();
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {}
    } catch (err: any) {
      if (requestId !== searchRequestIdRef.current) return;
      setError(err?.message || "Could not verify this VIN. Please try again.");
    } finally {
      if (requestId === searchRequestIdRef.current) {
        setIsLoading(false);
      }
    }
  };

  const handleOpenRecent = (item: BackendVINHistoryItem) => {
    const normalized =
      item.is_paid && item.paid_report
        ? normalizeBackendPaidReport(item.paid_report)
        : null;
    handleSubmit(item.vin, normalized);
  };

  const handleRemoveRecent = async (vinToRemove: string) => {
    try {
      await deleteUnpaidVINSearch(vinToRemove);
      setRecentChecks((prev) => prev.filter((item) => item.vin !== vinToRemove));
    } catch (err: any) {
      setError(err?.message || "Could not delete this VIN search.");
    }
  };

  const handlePasteFromClipboard = async () => {
    try {
      const text = await Clipboard.getStringAsync();
      if (!text) return;
      const cleaned = cleanVIN(text).slice(0, 17);
      setVin(cleaned);
      setError(null);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {}
  };

  const handleCopyVin = async () => {
    if (!report) return;
    try {
      await Clipboard.setStringAsync(report.vin);
      setCopiedVin(true);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setTimeout(() => setCopiedVin(false), 1800);
    } catch {}
  };

  const handleShareReport = () => {
    if (!report) return;
    setCopiedFullReport(false);
    setIsShareSheetOpen(true);
  };

  const getShareText = () => {
    if (!report) return "";
    return formatVINReportForShare(report, premiumHistory);
  };

  const handleShareWhatsApp = async () => {
    const text = encodeURIComponent(getShareText());
    setIsShareSheetOpen(false);
    const appUrl = `whatsapp://send?text=${text}`;
    const webUrl = `https://wa.me/?text=${text}`;
    try {
      const canOpen = await Linking.canOpenURL(appUrl);
      await Linking.openURL(canOpen ? appUrl : webUrl);
    } catch {
      Linking.openURL(webUrl).catch(() => {});
    }
  };

  const handleShareEmail = async () => {
    const subject = encodeURIComponent(`Oga Mechanic VIN Report — ${vehicleTitle}`);
    const body = encodeURIComponent(getShareText());
    setIsShareSheetOpen(false);
    try {
      await Linking.openURL(`mailto:?subject=${subject}&body=${body}`);
    } catch {}
  };

  const handleShareSMS = async () => {
    const body = encodeURIComponent(getShareText());
    const sep = Platform.OS === "ios" ? "&" : "?";
    setIsShareSheetOpen(false);
    try {
      await Linking.openURL(`sms:${sep}body=${body}`);
    } catch {}
  };

  const handleCopyFullReport = async () => {
    try {
      await Clipboard.setStringAsync(getShareText());
      setCopiedFullReport(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setTimeout(() => {
        setCopiedFullReport(false);
        setIsShareSheetOpen(false);
      }, 900);
    } catch {}
  };

  const handleShareSystem = async () => {
    setIsShareSheetOpen(false);
    setTimeout(async () => {
      try {
        await Share.share({
          message: getShareText(),
          title: `Oga Mechanic VIN Report — ${vehicleTitle}`,
        });
      } catch {}
    }, 250);
  };

  const handleOpenScanner = async () => {
    hasScannedRef.current = false;
    if (!cameraPermission?.granted) {
      const res = await requestCameraPermission();
      if (!res.granted) {
        setError("Camera permission is needed to scan VIN barcodes.");
        return;
      }
    }
    setIsScannerOpen(true);
  };

  const handleBarcodeScanned = (result: BarcodeScanningResult) => {
    if (hasScannedRef.current || !result?.data) return;
    const extracted = extractVINFromBarcode(result.data);
    if (extracted) {
      hasScannedRef.current = true;
      setIsScannerOpen(false);
      setVin(extracted);
      setError(null);
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {}
      handleSubmit(extracted);
    }
  };

  const handleVerifyPayment = async (targetVin: string, reference: string) => {
    setIsVerifyingPayment(true);
    setPremiumError(null);
    setPendingVerifyRef({ vin: targetVin, reference });

    try {
      const verified = await verifyVINPayment(targetVin, reference);
      setPremiumHistory(verified.paidReport);
      setPendingVerifyRef(null);
      setReport((prev) =>
        prev ? { ...prev, isPaid: true, paidReport: verified.paidReport } : prev
      );
      loadBackendRecents();
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {}
    } catch (err: any) {
      setPremiumError(
        err?.message || "Payment received, but verification failed. Tap Retry to verify."
      );
    } finally {
      setIsVerifyingPayment(false);
    }
  };

  const handleRunPremiumCheck = async () => {
    if (!report) return;
    setPremiumError(null);
    setIsLoadingPremium(true);

    try {
      const initResult = await initiateVINPayment(report.vin);

      if (initResult.alreadyPaid && initResult.paidReport) {
        setPremiumHistory(initResult.paidReport);
        setReport((prev) =>
          prev ? { ...prev, isPaid: true, paidReport: initResult.paidReport || null } : prev
        );
        loadBackendRecents();
        try {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } catch {}
        return;
      }

      if (initResult.authorizationUrl && initResult.reference) {
        if (!isAllowedPaymentUrl(initResult.authorizationUrl)) {
          setPremiumError("Invalid payment URL returned by server. Please try again.");
          return;
        }
        hasHandledPaystackCallbackRef.current = false;
        setPaystackSession({
          url: initResult.authorizationUrl,
          reference: initResult.reference,
          amount: initResult.amount || report.reportPrice || 3000,
          vin: report.vin,
        });
      }
    } catch (err: any) {
      setPremiumError(err?.message || "Could not start Paystack payment. Please try again.");
    } finally {
      setIsLoadingPremium(false);
    }
  };

  const handlePaystackCallbackUrl = (url: string): boolean => {
    if (!paystackSession || hasHandledPaystackCallbackRef.current) return false;
    const lower = url.toLowerCase();

    if (lower.startsWith("ogamechanic://vin-payment-callback")) {
      hasHandledPaystackCallbackRef.current = true;
      const queryString = url.split("?")[1] || "";
      const searchParams = new URLSearchParams(queryString);
      const refFromUrl =
        searchParams.get("reference") || searchParams.get("trxref") || paystackSession.reference;
      const statusFromUrl = (searchParams.get("status") || "").toLowerCase();
      const sessionVin = paystackSession.vin;

      setPaystackSession(null);

      if (statusFromUrl === "cancelled" || statusFromUrl === "failed") {
        setPremiumError("Payment was cancelled. You were not charged.");
        return true;
      }

      handleVerifyPayment(sessionVin, refFromUrl);
      return true;
    }

    return false;
  };

  const handleViewListing = () => {
    if (!report?.marketplaceMatch?.listing) return;
    const id = report.marketplaceMatch.listing.id;
    onClose();
    router.push({
      pathname: routes.ProductDetail as any,
      params: { id },
    });
  };

  const handleBookInspection = () => {
    const vinToPass = report?.vin || cleanVIN(vin);
    const makeToPass = report?.specs?.make || "";
    const modelToPass = report?.specs?.model || "";
    const yearToPass = report?.specs?.modelYear || "";
    const noteToPass = vehicleTitle && vehicleTitle !== "Vehicle Report"
      ? `Vehicle inspection before purchase for ${vehicleTitle}`
      : "Vehicle inspection before purchase";

    onClose();
    router.push({
      pathname: routes.findMechanic as any,
      params: {
        vin: vinToPass,
        make: makeToPass,
        model: modelToPass,
        year: yearToPass,
        note: noteToPass,
      },
    });
  };

  const handleOpenNigeriaCustoms = () => {
    Linking.openURL("https://cvms.nigeriatradehub.gov.ng/").catch(() => {});
  };

  const handleBackToSearch = () => {
    setReport(null);
    setError(null);
    setActiveTab("overview");
    setPremiumHistory(null);
    setPremiumError(null);
    setPendingVerifyRef(null);
    setPaystackSession(null);
  };

  const handleClose = () => {
    setIsScannerOpen(false);
    setPaystackSession(null);
    handleBackToSearch();
    setVin("");
    onClose();
  };

  const cleanedLength = cleanVIN(vin).length;
  const isReady = cleanedLength === 17 && validateVIN(vin).valid;
  const progressPercent = Math.min(100, Math.round((cleanedLength / 17) * 100));

  const vehicleTitle = report?.specs
    ? [report.specs.modelYear, report.specs.make, report.specs.model]
        .filter(Boolean)
        .join(" ")
    : report?.marketplaceMatch?.listing?.name || "Vehicle Report";

  const visibleRecents = showAllRecents ? recentChecks : recentChecks.slice(0, 3);

  // --------------------------------------------------------------------------
  // Tab Renderers
  // --------------------------------------------------------------------------

  const renderOverviewTab = () => {
    if (!report) return null;
    const { specs, marketplaceMatch } = report;

    return (
      <View>
        {marketplaceMatch?.listing && (
          <View className="mb-4 bg-white rounded-2xl p-4 border border-emerald-200">
            <View className="flex-row items-center mb-2.5">
              <CheckBadgeIcon size={16} color="#059669" />
              <Text className="text-xs font-NunitoExtraBold text-emerald-700 ml-1.5">
                Available on Oga Mechanic Marketplace
              </Text>
            </View>
            <View className="flex-row items-center">
              <Image
                source={{
                  uri:
                    marketplaceMatch.listing.images?.[0]?.image ||
                    "https://via.placeholder.com/150",
                }}
                className="w-16 h-16 rounded-xl bg-gray-100"
                resizeMode="cover"
              />
              <View className="ml-3 flex-1">
                <Text
                  className="text-sm font-NunitoBold text-gray-900"
                  numberOfLines={2}
                >
                  {marketplaceMatch.listing.name}
                </Text>
                <Text className="text-base font-NunitoExtraBold text-emerald-700 mt-0.5">
                  ₦{parseFloat(marketplaceMatch.listing.price || "0").toLocaleString()}
                </Text>
              </View>
              <TouchableOpacity
                onPress={handleViewListing}
                className="bg-gray-900 px-3.5 py-2 rounded-xl"
              >
                <Text className="text-white text-xs font-NunitoBold">View</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Clean Specification Sheet */}
        <View className="bg-white rounded-2xl px-4 py-2 border border-gray-200/80 mb-4">
          <Text className="text-xs font-NunitoExtraBold text-gray-400 uppercase tracking-wider pt-2 pb-1">
            Key Specifications
          </Text>
          {specs ? (
            <>
              <SpecRow label="Make" value={specs.make} />
              <SpecRow label="Model" value={specs.model} />
              <SpecRow label="Model Year" value={specs.modelYear} />
              <SpecRow label="Trim / Series" value={specs.trim || specs.series} />
              <SpecRow label="Engine" value={specs.engineSummary} />
              <SpecRow label="Transmission" value={specs.transmission} />
              <SpecRow label="Drive Type" value={specs.driveType} />
              <SpecRow label="Fuel Type" value={specs.fuelType} />
              <SpecRow label="Body Style" value={specs.bodyClass || specs.vehicleType} />
              <SpecRow
                label="Manufactured In"
                value={[specs.plantCity, specs.plantCountry].filter(Boolean).join(", ")}
                isLast
              />
            </>
          ) : (
            <Text className="text-xs text-gray-500 font-NunitoMedium py-3">
              Factory specs could not be decoded for this VIN.
            </Text>
          )}
        </View>

        {/* Full Factory Specifications Accordions (All 40-60+ free NHTSA fields) */}
        {specs?.groupedSpecs && specs.groupedSpecs.length > 0 && (
          <View className="mb-4">
            <Text className="text-[11px] font-NunitoExtraBold text-gray-400 uppercase tracking-wider mb-2.5 ml-1">
              Full Factory Details (Free)
            </Text>
            {specs.groupedSpecs.map((group) => (
              <SpecCategoryAccordion key={group.category} group={group} />
            ))}
          </View>
        )}

        {/* Nigeria Customs Duty Verification Link */}
        <TouchableOpacity
          onPress={handleOpenNigeriaCustoms}
          activeOpacity={0.75}
          className="bg-white rounded-2xl p-4 border border-gray-200/80 flex-row items-center justify-between"
        >
          <View className="flex-1 pr-3">
            <Text className="text-xs font-NunitoExtraBold text-gray-900">
              Verify Nigeria Customs Duty (CVMS)
            </Text>
            <Text className="text-[11px] text-gray-500 font-NunitoMedium mt-0.5">
              Confirm customs duty payment for Tokunbo / imported vehicles
            </Text>
          </View>
          <View className="w-8 h-8 rounded-full bg-gray-100 items-center justify-center">
            <ArrowTopRightOnSquareIcon size={15} color="#374151" />
          </View>
        </TouchableOpacity>
      </View>
    );
  };

  const renderRepairsTab = () => {
    if (!report) return null;

    return (
      <View>
        {/* Oga Mechanic Verified Repairs */}
        <View className="flex-row items-center justify-between mb-3">
          <View className="flex-row items-center">
            <WrenchScrewdriverIcon size={16} color="#D30309" />
            <Text className="text-sm font-NunitoExtraBold text-gray-900 ml-2">
              Oga Mechanic Service Logs
            </Text>
          </View>
          <Text className="text-xs font-NunitoBold text-gray-400">
            {report.ogaRepairHistory.length} total
          </Text>
        </View>

        {report.ogaRepairHistory.length > 0 ? (
          report.ogaRepairHistory.map((item) => (
            <OgaRepairCard key={item.id} repair={item} />
          ))
        ) : (
          <View className="bg-white rounded-2xl p-4 border border-gray-200/80 mb-4">
            <Text className="text-xs font-NunitoBold text-gray-900 mb-1">
              No Oga Mechanic repairs logged yet
            </Text>
            <Text className="text-xs text-gray-500 font-NunitoMedium leading-5">
              This VIN has no recorded repair visits on Oga Mechanic yet. Tap below after checking to book a physical pre-purchase inspection.
            </Text>
          </View>
        )}

        {/* Full Accident, Title, Auction & Overseas Repair History */}
        <View className="mt-2 bg-white rounded-2xl p-4 border border-gray-200/90">
          <View className="flex-row items-center justify-between mb-2">
            <View className="flex-row items-center">
              <View className="w-8 h-8 rounded-xl bg-gray-100 items-center justify-center mr-2.5">
                <ShieldCheckIcon size={17} color="#111827" />
              </View>
              <View>
                <Text className="text-sm font-NunitoExtraBold text-gray-900">
                  Full Vehicle History
                </Text>
                <Text className="text-[11px] text-gray-500 font-NunitoMedium">
                  Title, accidents, auctions & odometer
                </Text>
              </View>
            </View>
          </View>

          {!premiumHistory && (
            <>
              <View className="flex-row flex-wrap justify-between my-3">
                {[
                  "Salvage & Flood Title",
                  "Accident Records",
                  "Auction Crash Photos",
                  "Odometer & Theft",
                ].map((label) => (
                  <View
                    key={label}
                    className="w-[48.5%] bg-[#F8F9FA] rounded-xl px-3 py-2 mb-2 border border-gray-100 flex-row items-center"
                  >
                    <View className="w-1.5 h-1.5 rounded-full bg-gray-400 mr-2" />
                    <Text className="text-[11px] font-NunitoSemiBold text-gray-700" numberOfLines={1}>
                      {label}
                    </Text>
                  </View>
                ))}
              </View>

              <TouchableOpacity
                onPress={handleRunPremiumCheck}
                disabled={isLoadingPremium || isVerifyingPayment}
                activeOpacity={0.85}
                className="bg-gray-900 rounded-xl py-3.5 px-4 items-center justify-center flex-row"
              >
                {isLoadingPremium || isVerifyingPayment ? (
                  <>
                    <ActivityIndicator size="small" color="#FFFFFF" />
                    <Text className="text-white text-xs font-NunitoBold ml-2">
                      {isVerifyingPayment
                        ? "Verifying Payment & Loading Report..."
                        : "Opening Secure Paystack Checkout..."}
                    </Text>
                  </>
                ) : (
                  <Text className="text-white text-xs font-NunitoExtraBold">
                    Unlock Full Report — ₦{(report.reportPrice || 3000).toLocaleString()}
                  </Text>
                )}
              </TouchableOpacity>
            </>
          )}

          {pendingVerifyRef && !premiumHistory && !isVerifyingPayment && (
            <TouchableOpacity
              onPress={() =>
                handleVerifyPayment(pendingVerifyRef.vin, pendingVerifyRef.reference)
              }
              activeOpacity={0.8}
              className="mt-2.5 bg-emerald-50 border border-emerald-200 rounded-xl py-2.5 px-4 items-center"
            >
              <Text className="text-xs font-NunitoExtraBold text-emerald-800">
                Already Paid? Retry Payment Verification
              </Text>
            </TouchableOpacity>
          )}

          {premiumError && (
            <View className="mt-3 bg-red-50 rounded-xl p-3 border border-red-100">
              <Text className="text-xs text-red-700 font-NunitoMedium leading-4">
                {premiumError}
              </Text>
            </View>
          )}

          {premiumHistory && (
            <View className="mt-3 pt-3 border-t border-gray-100">
              {/* Risk Summary Pills */}
              <View className="flex-row flex-wrap gap-2 mb-3.5">
                <View
                  className={`px-2.5 py-1 rounded-full border ${
                    premiumHistory.hasSalvageOrFlood
                      ? "bg-red-50 border-red-200"
                      : "bg-emerald-50 border-emerald-200"
                  }`}
                >
                  <Text
                    className={`text-[11px] font-NunitoBold ${
                      premiumHistory.hasSalvageOrFlood ? "text-red-700" : "text-emerald-700"
                    }`}
                  >
                    {premiumHistory.titleStatus}
                  </Text>
                </View>
                <View
                  className={`px-2.5 py-1 rounded-full border ${
                    premiumHistory.hasAccidentRecord
                      ? "bg-amber-50 border-amber-200"
                      : "bg-emerald-50 border-emerald-200"
                  }`}
                >
                  <Text
                    className={`text-[11px] font-NunitoBold ${
                      premiumHistory.hasAccidentRecord ? "text-amber-800" : "text-emerald-700"
                    }`}
                  >
                    {premiumHistory.accidents.length} Accident(s)
                  </Text>
                </View>
                <View
                  className={`px-2.5 py-1 rounded-full border ${
                    premiumHistory.hasTheftRecord
                      ? "bg-red-50 border-red-200"
                      : "bg-emerald-50 border-emerald-200"
                  }`}
                >
                  <Text
                    className={`text-[11px] font-NunitoBold ${
                      premiumHistory.hasTheftRecord ? "text-red-700" : "text-emerald-700"
                    }`}
                  >
                    {premiumHistory.hasTheftRecord ? "Theft Alert" : "Not Stolen"}
                  </Text>
                </View>
                <View
                  className={`px-2.5 py-1 rounded-full border ${
                    premiumHistory.hasOdometerIssue
                      ? "bg-red-50 border-red-200"
                      : "bg-emerald-50 border-emerald-200"
                  }`}
                >
                  <Text
                    className={`text-[11px] font-NunitoBold ${
                      premiumHistory.hasOdometerIssue ? "text-red-700" : "text-emerald-700"
                    }`}
                  >
                    {premiumHistory.hasOdometerIssue ? "Odometer Alert" : "Odometer OK"}
                  </Text>
                </View>
              </View>

              {/* Auction Records + Photos */}
              {premiumHistory.auctionRecords.length > 0 && (
                <View className="mb-3">
                  <Text className="text-[11px] font-NunitoExtraBold text-gray-500 uppercase tracking-wider mb-2">
                    Auction History ({premiumHistory.auctionRecords.length})
                  </Text>
                  {premiumHistory.auctionRecords.map((auc, idx) => (
                    <View
                      key={idx}
                      className="bg-[#F8F9FA] rounded-xl p-3 mb-2 border border-gray-200/80"
                    >
                      <Text className="text-xs font-NunitoBold text-gray-900">
                        {auc.auctionName} {auc.saleDate ? `• ${auc.saleDate}` : ""}
                      </Text>
                      {auc.primaryDamage ? (
                        <Text className="text-[11px] text-red-600 font-NunitoSemiBold mt-0.5">
                          Damage: {auc.primaryDamage}
                          {auc.secondaryDamage ? `, ${auc.secondaryDamage}` : ""}
                        </Text>
                      ) : null}
                      <Text className="text-[11px] text-gray-600 font-NunitoMedium mt-0.5">
                        {[
                          auc.condition ? `Status: ${auc.condition}` : "",
                          auc.odometer ? `Odometer: ${auc.odometer}` : "",
                          auc.salePrice ? `Sale: ${auc.salePrice}` : "",
                        ]
                          .filter(Boolean)
                          .join(" • ")}
                      </Text>

                      {auc.photos.length > 0 && (
                        <ScrollView
                          horizontal
                          showsHorizontalScrollIndicator={false}
                          className="mt-2.5"
                        >
                          {auc.photos.slice(0, 8).map((photoUrl, pIdx) => (
                            <Image
                              key={pIdx}
                              source={{ uri: photoUrl }}
                              className="w-24 h-20 rounded-lg mr-2 bg-gray-200"
                              resizeMode="cover"
                            />
                          ))}
                        </ScrollView>
                      )}
                    </View>
                  ))}
                </View>
              )}

              {/* Accidents */}
              {premiumHistory.accidents.length > 0 && (
                <View className="mb-3">
                  <Text className="text-[11px] font-NunitoExtraBold text-gray-500 uppercase tracking-wider mb-1.5">
                    Accident Records
                  </Text>
                  {premiumHistory.accidents.map((acc, idx) => (
                    <View key={idx} className="bg-[#F8F9FA] rounded-xl p-3 mb-2 border border-gray-200/80">
                      <Text className="text-xs font-NunitoBold text-gray-900">
                        {acc.date || "Recorded Incident"}{" "}
                        {acc.location ? `• ${acc.location}` : ""}
                      </Text>
                      {acc.description || acc.damageArea ? (
                        <Text className="text-[11px] text-gray-600 font-NunitoMedium mt-0.5">
                          {[acc.damageArea, acc.severity, acc.description]
                            .filter(Boolean)
                            .join(" — ")}
                        </Text>
                      ) : null}
                    </View>
                  ))}
                </View>
              )}

              {/* Overseas Service / Repair Logs */}
              {premiumHistory.serviceRecords.length > 0 && (
                <View className="mb-3">
                  <Text className="text-[11px] font-NunitoExtraBold text-gray-500 uppercase tracking-wider mb-1.5">
                    Overseas Service Logs ({premiumHistory.serviceRecords.length})
                  </Text>
                  {premiumHistory.serviceRecords.slice(0, 8).map((svc, idx) => (
                    <View key={idx} className="bg-[#F8F9FA] rounded-xl p-3 mb-1.5 border border-gray-200/80">
                      <Text className="text-xs font-NunitoBold text-gray-900">
                        {svc.date || "Service Visit"}{" "}
                        {svc.mileage ? `• ${svc.mileage} mi` : ""}
                      </Text>
                      <Text className="text-[11px] text-gray-600 font-NunitoMedium mt-0.5">
                        {svc.description}
                      </Text>
                    </View>
                  ))}
                </View>
              )}

              {/* Odometer Readings */}
              {premiumHistory.odometerRecords.length > 0 && (
                <View>
                  <Text className="text-[11px] font-NunitoExtraBold text-gray-500 uppercase tracking-wider mb-1.5">
                    Odometer History
                  </Text>
                  {premiumHistory.odometerRecords.slice(0, 6).map((odo, idx) => (
                    <View
                      key={idx}
                      className="flex-row justify-between py-2 border-b border-gray-100"
                    >
                      <Text className="text-[11px] text-gray-600 font-NunitoMedium">
                        {odo.date || "Recorded"} {odo.source ? `(${odo.source})` : ""}
                      </Text>
                      <Text className="text-[11px] text-gray-900 font-NunitoBold">
                        {odo.mileage} {odo.unit || "mi"}
                      </Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          )}
        </View>
      </View>
    );
  };

  const renderRecallsTab = () => {
    if (!report) return null;

    if (report.recalls.length === 0) {
      return (
        <View className="bg-white rounded-2xl p-6 border border-emerald-200 items-center">
          <View className="w-12 h-12 rounded-full bg-emerald-50 items-center justify-center mb-2.5">
            <ShieldCheckIcon size={26} color="#059669" />
          </View>
          <Text className="text-sm font-NunitoExtraBold text-gray-900">
            No Open Safety Recalls
          </Text>
          <Text className="text-xs text-gray-500 font-NunitoMedium text-center mt-1 leading-5">
            No manufacturer safety recalls were returned by NHTSA for {vehicleTitle}.
          </Text>
        </View>
      );
    }

    return (
      <View>
        <Text className="text-xs text-gray-500 font-NunitoMedium mb-3">
          Official safety recalls for {vehicleTitle}. Tap any item to view risk & fix details.
        </Text>
        {report.recalls.map((recall, idx) => (
          <RecallCard key={`${recall.campaignNumber}-${idx}`} recall={recall} />
        ))}
      </View>
    );
  };

  const renderIssuesTab = () => {
    if (!report) return null;

    if (report.complaints.length === 0) {
      return (
        <View className="bg-white rounded-2xl p-6 border border-gray-200/80 items-center">
          <InformationCircleIcon size={28} color="#9CA3AF" />
          <Text className="text-sm font-NunitoBold text-gray-900 mt-2">
            No Major Owner Complaints
          </Text>
          <Text className="text-xs text-gray-500 font-NunitoMedium text-center mt-1">
            No NHTSA owner mechanical complaints were found for this model year.
          </Text>
        </View>
      );
    }

    return (
      <View>
        {report.topComplaintComponents.length > 0 ? (
          <View>
            <Text className="text-xs text-gray-500 font-NunitoMedium mb-3">
              Tap any problem area below to inspect owner reports. Tap a report to read it in full.
            </Text>
            {report.topComplaintComponents.map((stat, idx) => (
              <ProblemAreaAccordion
                key={stat.component}
                stat={stat}
                fallbackComplaints={report.complaints}
                defaultExpanded={idx === 0}
              />
            ))}
          </View>
        ) : (
          <View>
            <Text className="text-[11px] font-NunitoExtraBold text-gray-400 uppercase tracking-wider mb-2.5 ml-1">
              Recent Owner Mechanical Reports
            </Text>
            {report.complaints.map((item, idx) => (
              <ComplaintReportCard
                key={item.odiNumber || idx}
                item={item}
                showComponent
              />
            ))}
          </View>
        )}
      </View>
    );
  };

  // --------------------------------------------------------------------------
  // Camera VIN Barcode Scanner View
  // --------------------------------------------------------------------------
  const renderScanner = () => (
    <View className="flex-1 bg-black">
      <CameraView
        style={{ flex: 1 }}
        facing="back"
        barcodeScannerSettings={{
          barcodeTypes: ["code39", "code128", "qr", "datamatrix", "pdf417"],
        }}
        onBarcodeScanned={handleBarcodeScanned}
      >
        <SafeAreaView className="flex-1 justify-between">
          <View className="flex-row items-center justify-between px-5 pt-4">
            <Text className="text-white text-base font-NunitoExtraBold">
              Scan VIN Barcode
            </Text>
            <TouchableOpacity
              onPress={() => setIsScannerOpen(false)}
              className="w-9 h-9 bg-black/60 rounded-full items-center justify-center"
            >
              <XMarkIcon size={20} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          {/* Viewfinder Frame */}
          <View className="items-center px-8">
            <View className="w-full h-36 rounded-2xl border-2 border-white/90 bg-black/15 items-center justify-center">
              <View className="w-4/5 h-[1.5px] bg-[#D30309]" />
            </View>
            <Text className="text-white/90 text-xs font-NunitoSemiBold text-center mt-4 leading-5">
              Point at the VIN barcode on the driver&apos;s door frame or lower windshield.
            </Text>
          </View>

          <View className="px-6 pb-8">
            <TouchableOpacity
              onPress={() => setIsScannerOpen(false)}
              className="bg-white/15 border border-white/30 py-3.5 rounded-xl items-center"
            >
              <Text className="text-white text-xs font-NunitoBold">
                Enter VIN Manually Instead
              </Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </CameraView>
    </View>
  );

  // --------------------------------------------------------------------------
  // Paystack Checkout WebView
  // --------------------------------------------------------------------------
  const renderPaystackCheckout = () => {
    if (!paystackSession) return null;
    return (
      <SafeAreaView className="flex-1 bg-white">
        <View className="flex-row items-center justify-between px-5 py-3.5 border-b border-gray-100">
          <View>
            <Text className="text-sm font-NunitoExtraBold text-gray-900">
              Paystack Checkout
            </Text>
            <Text className="text-[11px] text-gray-500 font-NunitoMedium">
              Full VIN Report • ₦{paystackSession.amount.toLocaleString()}
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => {
              // Preserve payment reference so users who paid via USSD/bank transfer before closing can still verify
              setPendingVerifyRef({
                vin: paystackSession.vin,
                reference: paystackSession.reference,
              });
              setPaystackSession(null);
              setPremiumError(
                "Payment window closed. If you already completed payment, tap Retry Payment Verification below."
              );
            }}
            className="w-9 h-9 bg-gray-100 rounded-full items-center justify-center"
          >
            <XMarkIcon size={18} color="#374151" />
          </TouchableOpacity>
        </View>

        <WebView
          source={{ uri: paystackSession.url }}
          originWhitelist={["https://*", "ogamechanic://*"]}
          sharedCookiesEnabled={false}
          thirdPartyCookiesEnabled={false}
          startInLoadingState
          renderLoading={() => (
            <View className="absolute inset-0 items-center justify-center bg-white">
              <ActivityIndicator size="large" color="#D30309" />
              <Text className="text-xs text-gray-500 font-NunitoMedium mt-3">
                Loading Paystack checkout...
              </Text>
            </View>
          )}
          onShouldStartLoadWithRequest={(req) => {
            if (req?.url && handlePaystackCallbackUrl(req.url)) {
              return false;
            }
            return true;
          }}
          onNavigationStateChange={(navState) => {
            if (navState?.url) {
              handlePaystackCallbackUrl(navState.url);
            }
          }}
        />
      </SafeAreaView>
    );
  };

  // --------------------------------------------------------------------------
  // Main Modal Shell (Classy Full-Height Page Sheet)
  // --------------------------------------------------------------------------
  return (
    <Modal
      visible={isVisible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleClose}
    >
      {isScannerOpen ? (
        renderScanner()
      ) : paystackSession ? (
        renderPaystackCheckout()
      ) : (
        <SafeAreaView className="flex-1 bg-[#F8F9FA]">
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : undefined}
            className="flex-1"
          >
            {/* Top Navigation Bar */}
            <View className="flex-row items-center justify-between px-5 py-3.5 bg-white border-b border-gray-100">
              {report ? (
                <TouchableOpacity
                  onPress={handleBackToSearch}
                  className="flex-row items-center py-1 pr-2"
                >
                  <ChevronLeftIcon size={20} color="#111827" />
                  <Text className="text-sm font-NunitoBold text-gray-900 ml-1">
                    VIN Check
                  </Text>
                </TouchableOpacity>
              ) : (
                <Text className="text-base font-NunitoExtraBold text-gray-900">
                  VIN Check
                </Text>
              )}

              <View className="flex-row items-center gap-2">
                {report && (
                  <>
                    <TouchableOpacity
                      onPress={() => handleSubmit(report.vin)}
                      disabled={isLoading}
                      className="w-9 h-9 bg-gray-100 rounded-full items-center justify-center"
                    >
                      <ArrowPathIcon size={17} color="#374151" />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={handleShareReport}
                      className="w-9 h-9 bg-gray-100 rounded-full items-center justify-center"
                    >
                      <ShareIcon size={17} color="#374151" />
                    </TouchableOpacity>
                  </>
                )}
                <TouchableOpacity
                  onPress={handleClose}
                  className="w-9 h-9 bg-gray-100 rounded-full items-center justify-center"
                >
                  <XMarkIcon size={18} color="#374151" />
                </TouchableOpacity>
              </View>
            </View>

            {/* Body */}
            {report ? (
              <View className="flex-1">
                <ScrollView
                  className="flex-1"
                  contentContainerStyle={{ padding: 20, paddingBottom: 28 }}
                  showsVerticalScrollIndicator={false}
                >
                  {/* Signature Dark Hero Vehicle Card */}
                  <View className="bg-[#111827] rounded-3xl p-5 mb-4">
                    <Text className="text-xl font-NunitoExtraBold text-white">
                      {vehicleTitle}
                    </Text>
                    {report.specs?.trim || report.specs?.engineSummary !== "N/A" ? (
                      <Text className="text-xs text-gray-400 font-NunitoMedium mt-1">
                        {[
                          report.specs?.trim,
                          report.specs?.engineSummary !== "N/A"
                            ? report.specs?.engineSummary
                            : "",
                          report.specs?.transmission,
                        ]
                          .filter(Boolean)
                          .join(" • ")}
                      </Text>
                    ) : null}

                    {/* 1-Tap Copy VIN Chip */}
                    <TouchableOpacity
                      onPress={handleCopyVin}
                      activeOpacity={0.75}
                      className="self-start mt-3 bg-white/10 border border-white/15 rounded-xl px-3 py-1.5 flex-row items-center"
                    >
                      <Text className="text-xs font-NunitoBold text-white tracking-widest mr-2">
                        {report.vin}
                      </Text>
                      {copiedVin ? (
                        <CheckCircleIcon size={15} color="#34D399" />
                      ) : (
                        <ClipboardDocumentIcon size={14} color="#9CA3AF" />
                      )}
                    </TouchableOpacity>

                    {/* 3 Clean Health Metrics */}
                    <View className="flex-row mt-4 pt-4 border-t border-white/10">
                      <View className="flex-1">
                        <Text className="text-lg font-NunitoExtraBold text-white">
                          {report.ogaRepairHistory.length}
                        </Text>
                        <Text className="text-[11px] text-gray-400 font-NunitoMedium">
                          Oga Repairs
                        </Text>
                      </View>
                      <View className="flex-1 border-l border-white/10 pl-3">
                        <Text
                          className={`text-lg font-NunitoExtraBold ${
                            report.recalls.length > 0
                              ? "text-amber-400"
                              : "text-emerald-400"
                          }`}
                        >
                          {report.recalls.length}
                        </Text>
                        <Text className="text-[11px] text-gray-400 font-NunitoMedium">
                          Safety Recalls
                        </Text>
                      </View>
                      <View className="flex-1 border-l border-white/10 pl-3">
                        <Text className="text-lg font-NunitoExtraBold text-white">
                          {report.complaints.length}
                        </Text>
                        <Text className="text-[11px] text-gray-400 font-NunitoMedium">
                          Known Issues
                        </Text>
                      </View>
                    </View>
                  </View>

                  {/* iOS-Style Segmented Control */}
                  <View className="flex-row bg-gray-200/70 p-1 rounded-2xl mb-4">
                    {(
                      [
                        { key: "overview", label: "Overview" },
                        { key: "repairs", label: "Repairs" },
                        { key: "recalls", label: `Recalls` },
                        { key: "issues", label: `Issues` },
                      ] as Array<{ key: ReportTab; label: string }>
                    ).map((tab) => {
                      const isActive = activeTab === tab.key;
                      return (
                        <TouchableOpacity
                          key={tab.key}
                          onPress={() => setActiveTab(tab.key)}
                          className={`flex-1 py-2.5 rounded-xl items-center ${
                            isActive ? "bg-white" : ""
                          }`}
                          style={
                            isActive
                              ? {
                                  shadowColor: "#000",
                                  shadowOffset: { width: 0, height: 1 },
                                  shadowOpacity: 0.06,
                                  shadowRadius: 3,
                                  elevation: 1,
                                }
                              : undefined
                          }
                        >
                          <Text
                            className={`text-xs font-NunitoBold ${
                              isActive ? "text-gray-900" : "text-gray-500"
                            }`}
                          >
                            {tab.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {/* Active Tab Content */}
                  {activeTab === "overview" && renderOverviewTab()}
                  {activeTab === "repairs" && renderRepairsTab()}
                  {activeTab === "recalls" && renderRecallsTab()}
                  {activeTab === "issues" && renderIssuesTab()}
                </ScrollView>

                {/* Sticky Footer */}
                <View className="px-5 py-3.5 bg-white border-t border-gray-100">
                  <CustomButton
                    title="Book a Mechanic to Inspect"
                    onPress={handleBookInspection}
                  />
                </View>
              </View>
            ) : (
              /* Clean Search View */
              <ScrollView
                className="flex-1"
                contentContainerStyle={{ padding: 20, paddingBottom: 36 }}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                {/* Hero Input Card */}
                <View className="bg-white rounded-3xl p-5 border border-gray-200/80 mb-5">
                  <Text className="text-xl font-NunitoExtraBold text-gray-900 mb-1">
                    Verify any car before you buy
                  </Text>
                  <Text className="text-xs text-gray-500 font-NunitoMedium leading-5 mb-4">
                    Enter or scan the 17-character chassis number (VIN) for specs, Oga Mechanic repair history, recalls, and accident checks.
                  </Text>

                  {/* Input Box */}
                  <View className="bg-[#F8F9FA] border border-gray-200 rounded-2xl px-4 py-1 flex-row items-center">
                    <TextInput
                      value={vin}
                      onChangeText={(t) => {
                        setVin(cleanVIN(t));
                        setError(null);
                      }}
                      placeholder="Enter 17-character VIN"
                      placeholderTextColor="#9CA3AF"
                      maxLength={17}
                      className="flex-1 py-3.5 text-[15px] font-NunitoExtraBold text-gray-900 tracking-widest"
                      autoCapitalize="characters"
                      autoCorrect={false}
                      editable={!isLoading}
                    />
                    <Text
                      className={`text-xs font-NunitoBold ml-2 ${
                        isReady ? "text-emerald-600" : "text-gray-400"
                      }`}
                    >
                      {cleanedLength}/17
                    </Text>
                  </View>

                  {/* Subtle Progress Bar */}
                  <View className="h-1 bg-gray-100 rounded-full overflow-hidden mt-2 mb-3.5">
                    <View
                      style={{ width: `${progressPercent}%` }}
                      className={`h-full rounded-full ${
                        isReady ? "bg-emerald-500" : "bg-gray-900"
                      }`}
                    />
                  </View>

                  {/* Paste & Scan Quick Actions */}
                  <View className="flex-row gap-2.5 mb-4">
                    <TouchableOpacity
                      onPress={handlePasteFromClipboard}
                      disabled={isLoading}
                      className="flex-1 flex-row items-center justify-center bg-gray-100 py-2.5 rounded-xl"
                    >
                      <ClipboardDocumentIcon size={16} color="#374151" />
                      <Text className="text-xs font-NunitoBold text-gray-700 ml-1.5">
                        Paste VIN
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={handleOpenScanner}
                      disabled={isLoading}
                      className="flex-1 flex-row items-center justify-center bg-gray-100 py-2.5 rounded-xl"
                    >
                      <QrCodeIcon size={16} color="#374151" />
                      <Text className="text-xs font-NunitoBold text-gray-700 ml-1.5">
                        Scan Barcode
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {error ? (
                    <View className="flex-row items-center bg-red-50 border border-red-100 rounded-xl px-3 py-2.5 mb-3.5">
                      <ExclamationTriangleIcon size={16} color="#DC2626" />
                      <Text className="text-red-600 text-xs font-NunitoSemiBold ml-2 flex-1">
                        {error}
                      </Text>
                    </View>
                  ) : null}

                  <CustomButton
                    title={isLoading ? "Checking Vehicle..." : "Check Vehicle History"}
                    onPress={() => handleSubmit()}
                    disabled={cleanedLength === 0 || isLoading}
                  />

                  {isLoading && (
                    <View className="flex-row items-center justify-center mt-3">
                      <ActivityIndicator size="small" color="#D30309" />
                      <Text className="text-xs text-gray-500 font-NunitoMedium ml-2">
                        Decoding specs, repair history & recalls...
                      </Text>
                    </View>
                  )}
                </View>

                 {/* Quick Sample VINs */}
                {/* <View className="mb-5">
                  <Text className="text-xs font-NunitoExtraBold text-gray-400 uppercase tracking-wider mb-2.5 px-1">
                    Try a Sample VIN
                  </Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    {QUICK_SAMPLE_VINS.map((sample) => (
                      <TouchableOpacity
                        key={sample.vin}
                        onPress={() => handleSubmit(sample.vin)}
                        disabled={isLoading}
                        className="bg-white px-3.5 py-2.5 rounded-xl border border-gray-200/80 mr-2"
                      >
                        <Text className="text-xs font-NunitoBold text-gray-800">
                          {sample.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View> */}

                {/* Recent VIN Checks & Purchased Reports (Synced from Backend) */}
                {recentChecks.length > 0 && (
                  <View className="mb-5">
                    <View className="flex-row items-center justify-between mb-2.5 px-1">
                      <View className="flex-row items-center">
                        <ClockOutlineIcon size={15} color="#6B7280" />
                        <Text className="text-xs font-NunitoExtraBold text-gray-500 uppercase tracking-wider ml-1.5">
                          Recent Checks & Reports
                        </Text>
                      </View>
                      {isLoadingRecents && (
                        <ActivityIndicator size="small" color="#9CA3AF" />
                      )}
                    </View>

                    {visibleRecents.map((item) => (
                      <TouchableOpacity
                        key={item.id || item.vin}
                        onPress={() => handleOpenRecent(item)}
                        activeOpacity={0.75}
                        className="bg-white rounded-2xl p-4 mb-2.5 border border-gray-200/80 flex-row items-center justify-between"
                      >
                        <View className="flex-1 pr-3">
                          <View className="flex-row items-center">
                            <Text
                              className="text-sm font-NunitoExtraBold text-gray-900"
                              numberOfLines={1}
                            >
                              {item.vehicle_title ||
                                [item.year, item.make, item.model].filter(Boolean).join(" ") ||
                                "Vehicle Check"}
                            </Text>
                            {item.is_paid && (
                              <View className="bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full ml-2">
                                <Text className="text-[9px] font-NunitoExtraBold text-emerald-700">
                                  Unlocked
                                </Text>
                              </View>
                            )}
                          </View>
                          <Text className="text-xs text-gray-500 font-NunitoSemiBold tracking-wider mt-0.5">
                            {item.vin}
                          </Text>
                          <Text className="text-[11px] text-gray-400 font-NunitoMedium mt-0.5">
                            {formatRelativeTime(item.checked_at)}
                            {item.is_paid ? " • Full history unlocked" : " • Free check"}
                          </Text>
                        </View>
                        <View className="flex-row items-center gap-2">
                          {!item.is_paid && (
                            <TouchableOpacity
                              onPress={() => handleRemoveRecent(item.vin)}
                              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                              className="p-1"
                            >
                              <TrashIcon size={15} color="#9CA3AF" />
                            </TouchableOpacity>
                          )}
                          <ChevronRightIcon size={16} color="#9CA3AF" />
                        </View>
                      </TouchableOpacity>
                    ))}

                    {recentChecks.length > 3 && (
                      <TouchableOpacity
                        onPress={() => setShowAllRecents((prev) => !prev)}
                        className="items-center py-1.5"
                      >
                        <Text className="text-xs font-NunitoBold text-gray-500">
                          {showAllRecents
                            ? "Show less"
                            : `Show all (${recentChecks.length})`}
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                )}
              </ScrollView>
            )}
          </KeyboardAvoidingView>

          {/* Classy Share Options Sheet Overlay */}
          {isShareSheetOpen && report && (
            <View className="absolute inset-0 bg-black/45 justify-end">
              <TouchableOpacity
                className="flex-1"
                activeOpacity={1}
                onPress={() => setIsShareSheetOpen(false)}
              />
              <View className="bg-white rounded-t-3xl px-5 pt-5 pb-8">
                <View className="flex-row items-center justify-between mb-1">
                  <Text className="text-base font-NunitoExtraBold text-gray-900">
                    Share Vehicle Report
                  </Text>
                  <TouchableOpacity
                    onPress={() => setIsShareSheetOpen(false)}
                    className="w-8 h-8 rounded-full bg-gray-100 items-center justify-center"
                  >
                    <XMarkIcon size={16} color="#4B5563" />
                  </TouchableOpacity>
                </View>
                <Text className="text-xs text-gray-500 font-NunitoMedium mb-4">
                  {vehicleTitle} • {report.vin}
                </Text>

                {/* Primary Share Grid */}
                <View className="flex-row justify-between mb-4">
                  <TouchableOpacity
                    onPress={handleShareWhatsApp}
                    activeOpacity={0.75}
                    className="items-center flex-1"
                  >
                    <View className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 items-center justify-center mb-1.5">
                      <ChatBubbleLeftRightIcon size={22} color="#059669" />
                    </View>
                    <Text className="text-[11px] font-NunitoBold text-gray-800">
                      WhatsApp
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={handleShareEmail}
                    activeOpacity={0.75}
                    className="items-center flex-1"
                  >
                    <View className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-200 items-center justify-center mb-1.5">
                      <EnvelopeIcon size={22} color="#2563EB" />
                    </View>
                    <Text className="text-[11px] font-NunitoBold text-gray-800">
                      Email
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={handleShareSMS}
                    activeOpacity={0.75}
                    className="items-center flex-1"
                  >
                    <View className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-200 items-center justify-center mb-1.5">
                      <DevicePhoneMobileIcon size={22} color="#4F46E5" />
                    </View>
                    <Text className="text-[11px] font-NunitoBold text-gray-800">
                      SMS
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={handleShareSystem}
                    activeOpacity={0.75}
                    className="items-center flex-1"
                  >
                    <View className="w-12 h-12 rounded-2xl bg-gray-100 border border-gray-200 items-center justify-center mb-1.5">
                      <EllipsisHorizontalCircleIcon size={22} color="#374151" />
                    </View>
                    <Text className="text-[11px] font-NunitoBold text-gray-800">
                      More Apps
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Copy Full Report Row */}
                <TouchableOpacity
                  onPress={handleCopyFullReport}
                  activeOpacity={0.8}
                  className={`flex-row items-center justify-center py-3.5 rounded-2xl border ${
                    copiedFullReport
                      ? "bg-emerald-50 border-emerald-200"
                      : "bg-gray-50 border-gray-200"
                  }`}
                >
                  {copiedFullReport ? (
                    <>
                      <CheckCircleIcon size={18} color="#059669" />
                      <Text className="text-xs font-NunitoExtraBold text-emerald-700 ml-2">
                        Full Report Copied to Clipboard!
                      </Text>
                    </>
                  ) : (
                    <>
                      <ClipboardDocumentIcon size={18} color="#111827" />
                      <Text className="text-xs font-NunitoExtraBold text-gray-900 ml-2">
                        Copy Full Formatted Report
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          )}
        </SafeAreaView>
      )}
    </Modal>
  );
};

export default VINSearchModal;
