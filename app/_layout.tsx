import { Stack } from "expo-router";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import React, { useEffect } from "react";
import Toast from 'react-native-toast-message';
import customToastConfig from "@/components/toasts/CustomToastConfig";
import Constants from 'expo-constants';
import { setupNotificationListeners } from "@/lib/notifications";
import { useRouter, usePathname } from "expo-router";

// Import your global CSS file
import "../global.css";
import { View, Platform, AppState } from "react-native";
import { StatusBar } from "expo-status-bar";
import { CartProvider } from "@/contexts/CartContext";
import { LocationProvider } from "@/contexts/LocationContext";
import { AuthProvider, useAuthContext } from "@/contexts/AuthContext";
import { AuthEventProvider } from "@/providers/AuthEventProvider";
import { QueryClient, QueryClientProvider, focusManager } from '@tanstack/react-query';
import AnimatedSplash from "../components/AnimatedSplash";
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNotificationWebSocket } from "@/hooks/useNotificationWebSocket";
import GlobalNotificationBanner from "@/components/GlobalNotificationBanner";
import CustomerArrivalCodeModal from "@/components/modals/CustomerArrivalCodeModal";
import CustomerRepairCompletedModal from "@/components/modals/CustomerRepairCompletedModal";
import CustomerAddonRequestedModal from "@/components/modals/CustomerAddonRequestedModal";
import MechanicAddonDecisionModal from "@/components/modals/MechanicAddonDecisionModal";
import MechanicPaymentReceivedModal from "@/components/modals/MechanicPaymentReceivedModal";
import GlobalMechanicOrderBanner from "@/components/modals/GlobalMechanicOrderBanner";
import { useArrivalCodeWatcher } from "@/hooks/useArrivalCodeWatcher";
import { useRepairCompletedWatcher } from "@/hooks/useRepairCompletedWatcher";
import { useMechanicPaymentWatcher } from "@/hooks/useMechanicPaymentWatcher";
import RootErrorBoundary from "@/components/RootErrorBoundary";
import { routes, sellerRoutes } from "@/constants/routes";
import { registerPushNotificationsAndSyncDevice } from "@/services/notificationService";
import { useUserStore } from "@/stores/userStore";
import { installNavigationDoubleTapGuard } from "@/utils/navigationGuard";
import { initSentry, wrapWithSentry } from "@/lib/sentry";

// Initialize Sentry crash, trace & log monitoring before rendering
initSentry();

// Prevent accidental double-taps from pushing the same screen twice anywhere in the app
installNavigationDoubleTapGuard();

// Keep the splash screen visible while we fetch resources
SplashScreen.preventAutoHideAsync();

// Wire TanStack Query focusManager to React Native AppState so refetchOnWindowFocus works properly
focusManager.setEventListener((handleFocus) => {
  const sub = AppState.addEventListener("change", (state) => {
    handleFocus(state === "active");
  });
  return () => sub.remove();
});

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{1,64}$/;
const isValidRouteId = (val: unknown): val is string | number =>
  (typeof val === "string" || typeof val === "number") &&
  SAFE_ID_REGEX.test(String(val));

// Isolated leaf component for pathname-dependent chrome so route transitions never re-render the root tree
function RouteAwareChrome({ showSplash }: { showSplash: boolean }) {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const isWelcome = pathname?.includes("welcome");
  const isDarkScreen =
    isWelcome || pathname?.includes("video-call") || pathname?.includes("voice-call");

  const bottomSpacerColor = showSplash
    ? "#DC2626"
    : isWelcome
    ? "#0F1014"
    : pathname?.includes("video-call") || pathname?.includes("voice-call")
    ? "#000000"
    : "white";

  return (
    <>
      <StatusBar style={showSplash || isDarkScreen ? "light" : "dark"} />
      {Platform.OS === "android" && insets.bottom > 0 && (
        <View
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            height: insets.bottom,
            backgroundColor: bottomSpacerColor,
            borderTopWidth: isDarkScreen || showSplash ? 0 : 1,
            borderTopColor: isDarkScreen || showSplash ? "transparent" : "#F3F4F6",
            zIndex: 1000,
          }}
        />
      )}
    </>
  );
}

// Mounted ONLY while authenticated so guests/login screens never spin up watchers or modals
function AuthenticatedSessionOverlays() {
  useNotificationWebSocket({ enabled: true, triggerPush: true });
  useArrivalCodeWatcher();
  useRepairCompletedWatcher();
  useMechanicPaymentWatcher();

  return (
    <>
      <GlobalNotificationBanner />
      <CustomerArrivalCodeModal />
      <CustomerRepairCompletedModal />
      <CustomerAddonRequestedModal />
      <MechanicAddonDecisionModal />
      <MechanicPaymentReceivedModal />
      <GlobalMechanicOrderBanner />
    </>
  );
}

// Component that handles the main app logic
function AppContent() {
  const auth = useAuthContext();
  const router = useRouter();
  const userStoreToken = useUserStore((state) => state.accessToken);
  const isUserAuthenticated = auth.isAuthenticated || !!userStoreToken;
  const isAuthenticatedRef = React.useRef(isUserAuthenticated);
  isAuthenticatedRef.current = isUserAuthenticated;

  // ── Global Push Device Registration ───────────────────────────────────────
  // Registers device token with /users/notifications/devices/ across all roles (Users, Mechanics, Sellers)
  useEffect(() => {
    if (isUserAuthenticated) {
      registerPushNotificationsAndSyncDevice();
    }
  }, [isUserAuthenticated]);
  // ──────────────────────────────────────────────────────────────────────────

  // ── Global Notification Listener ──────────────────────────────────────────
  useEffect(() => {
    if (Constants.appOwnership === 'expo') {
      return;
    }

    let cancelled = false;
    let staleNotificationId: string | null = null;

    const bootstrap = async () => {
      try {
        const Notifications = require('expo-notifications');
        const lastResponse = await Notifications.getLastNotificationResponseAsync();
        if (lastResponse) {
          staleNotificationId = lastResponse.notification.request.identifier;
        }
      } catch (_) {}

      if (cancelled) return null;

      const handleChatNotification = (data: any) => {
        if (!isAuthenticatedRef.current) return;
        const relatedId = data?.related_object_id || data?.related_id || data?.id || data?.roomId;
        const roomId = data?.roomId || relatedId;
        if (!isValidRouteId(roomId)) return;

        if (data.chatType === 'support' || data.type === 'support_chat') {
          router.push({
            pathname: "/(root)/(screens)/(user)/chat-specialist",
            params: { roomId: String(roomId) },
          } as any);
        } else {
          router.push({
            pathname: "/(root)/(screens)/(user)/chat-room",
            params: {
              roomId: String(roomId),
              participantName: String(data.senderName || data.participantName || "User").slice(0, 80),
            },
          } as any);
        }
      };

      const handleGenericNotification = (data: any) => {
        if (!isAuthenticatedRef.current) return;
        const rawType = String(data?.type || data?.notification_type || '').toLowerCase();
        const relatedType = String(data?.related_object_type || data?.object_type || '').toLowerCase();
        const requestId = data?.request_id || data?.related_object_id || data?.related_id;

        // 1. Chat / support notifications
        if (rawType.includes('chat') || rawType.includes('message') || data?.room_id || data?.roomId) {
          handleChatNotification(data);
          return;
        }

        const titleBodyText = `${data?.title || ''} ${data?.body || ''} ${data?.message || ''}`.toLowerCase();
        const productRequestId = data?.product_request_id || requestId;

        // 2. Product Request (Reverse Marketplace) notifications
        const isProductRequestNew =
          rawType === 'product_request_new' || titleBodyText.includes('new product request');
        const isProductRequestReply =
          rawType === 'product_request_reply' ||
          titleBodyText.includes('seller found your item') ||
          titleBodyText.includes('replied to your request');

        if (isProductRequestNew) {
          if (isValidRouteId(productRequestId)) {
            router.push({
              pathname: sellerRoutes.productRequestDetail as any,
              params: { id: String(productRequestId) },
            });
          } else {
            router.push(sellerRoutes.productRequests as any);
          }
          return;
        }

        if (isProductRequestReply) {
          if (isValidRouteId(productRequestId)) {
            router.push({
              pathname: routes.productRequestDetail as any,
              params: { id: String(productRequestId) },
            });
          } else {
            router.push(routes.myProductRequests as any);
          }
          return;
        }

        // 3. Repair request / extra fault / problem resolution / mechanic job notifications
        const repairOrderId =
          data?.repair_request_id ||
          data?.repair_id ||
          data?.order_id ||
          data?.related_object_id ||
          data?.related_id ||
          data?.id;

        const isRepairNotification =
          rawType.includes('repair') ||
          rawType.includes('resolution') ||
          rawType.includes('fault') ||
          rawType.includes('addon') ||
          rawType.includes('mechanic') ||
          rawType.includes('dispatch') ||
          rawType.includes('arrival') ||
          rawType.includes('otp') ||
          rawType.includes('job') ||
          relatedType.includes('repair') ||
          relatedType.includes('resolution') ||
          titleBodyText.includes('repair') ||
          titleBodyText.includes('fault') ||
          titleBodyText.includes('add-on') ||
          titleBodyText.includes('addon') ||
          titleBodyText.includes('extra work') ||
          titleBodyText.includes('resolution') ||
          titleBodyText.includes('mechanic') ||
          titleBodyText.includes('approval') ||
          Boolean(data?.repair_request_id || data?.repair_id);

        if (isRepairNotification && isValidRouteId(repairOrderId)) {
          // Force fresh data so the new fault approval card appears immediately
          queryClient.invalidateQueries({ queryKey: ['repair-request'] });
          queryClient.invalidateQueries({ queryKey: ['repair-request', String(repairOrderId)] });
          queryClient.invalidateQueries({ queryKey: ['problem-resolutions', String(repairOrderId)] });

          const activeRole = String(
            useUserStore.getState().activeRole ||
            useUserStore.getState().user?.active_role ||
            ''
          ).toLowerCase();

          if (activeRole === 'mechanic') {
            router.push({
              pathname: '/(root)/(screens)/(mechanic)/order-details' as any,
              params: { orderId: String(repairOrderId) },
            });
          } else {
            router.push({
              pathname: routes.trackMechanicOrder as any,
              params: { orderId: String(repairOrderId) },
            });
          }
          return;
        }

        // 4. Explicit notification record ID only (never pass related_object_id as notification ID)
        const notificationRecordId = data?.notification_id;
        if (isValidRouteId(notificationRecordId)) {
          router.push({
            pathname: routes.notificationDetail as any,
            params: { id: String(notificationRecordId) },
          });
        } else {
          router.push(routes.notifications as any);
        }
      };

      return setupNotificationListeners(
        () => {
          if (!isAuthenticatedRef.current) return;
          router.push("/(root)/(tabs)/(mechanic)/home" as any);
        },
        handleChatNotification,
        handleGenericNotification,
        staleNotificationId,
      );
    };

    let subscription: any = null;
    bootstrap()
      .then((sub) => {
        if (cancelled) {
          if (sub && typeof sub.remove === 'function') sub.remove();
        } else {
          subscription = sub;
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      if (subscription && typeof subscription.remove === 'function') {
        subscription.remove();
      }
    };
  }, []);
  // ──────────────────────────────────────────────────────────────────────────

  const [showSplash, setShowSplash] = React.useState(true);
  const handleSplashFinished = React.useCallback(() => {
    setShowSplash(false);
  }, []);

  return (
    <CartProvider>
      <LocationProvider>
        <View className="flex-1 bg-white">
          <RouteAwareChrome showSplash={showSplash} />
          <Stack screenOptions={{ headerShown: false }} initialRouteName="index">
            <Stack.Screen name="index" options={{ headerShown: false }} />
            <Stack.Screen name="(auth)" options={{ headerShown: false }} />
            <Stack.Screen name="(root)" options={{ headerShown: false, gestureEnabled: false }} />
          </Stack>
          <Toast config={customToastConfig} />
          {isUserAuthenticated && !auth.isLoading && <AuthenticatedSessionOverlays />}

          {/* Seamless Root Splash Overlay */}
          {showSplash && (
            <AnimatedSplash
              isReady={!auth.isLoading}
              onAnimationEnd={handleSplashFinished}
            />
          )}
        </View>
      </LocationProvider>
    </CartProvider>
  );
}

// Create a client with optimized defaults and smart retry (never retry 4xx auth/validation/throttle errors)
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30 * 1000,
      gcTime: 10 * 60 * 1000,
      retry: (failureCount, error: any) => {
        const status = error?.response?.status;
        if (status && status >= 400 && status < 500 && status !== 408) {
          return false;
        }
        return failureCount < 2;
      },
      refetchOnMount: true,
      refetchOnWindowFocus: true,
      refetchOnReconnect: true,
      refetchInterval: false,
    },
  },
});

function RootLayout() {
  const [loaded, error] = useFonts({
    "Nunito-Bold": require("../assets/fonts/nunito/Nunito-Bold.ttf"),
    "Nunito-ExtraBold": require("../assets/fonts/nunito/Nunito-ExtraBold.ttf"),
    "Nunito-ExtraLight": require("../assets/fonts/nunito/Nunito-ExtraLight.ttf"),
    "Nunito-Light": require("../assets/fonts/nunito/Nunito-Light.ttf"),
    "Nunito-Medium": require("../assets/fonts/nunito/Nunito-Medium.ttf"),
    "Nunito-Regular": require("../assets/fonts/nunito/Nunito-Regular.ttf"),
    "Nunito-SemiBold": require("../assets/fonts/nunito/Nunito-SemiBold.ttf"),
  });

  useEffect(() => {
    if (loaded || error) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [loaded, error]);

  if (!loaded && !error) {
    return (
      <View style={{ flex: 1, backgroundColor: "#DC2626" }}>
        <StatusBar style="light" />
      </View>
    );
  }

  return (
    <RootErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <AuthEventProvider>
            <AppContent />
          </AuthEventProvider>
        </AuthProvider>
      </QueryClientProvider>
    </RootErrorBoundary>
  );
}

export default wrapWithSentry(RootLayout);