import { useEffect } from "react";
import { Slot } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { useUnreadNotificationCount, usePrimaryUserProfile } from "@/hooks/useUserProfile";
import { useUserStore } from "@/stores/userStore";
import { prefetchShopData } from "@/hooks/useProducts";

const Layout = () => {
  const token = useUserStore((state) => state.accessToken);
  const queryClient = useQueryClient();

  // Mount unread notifications and primary profile queries once so they are cached for all tabs
  useUnreadNotificationCount({ enabled: !!token });
  usePrimaryUserProfile(!!token);

  useEffect(() => {
    // Preload shop products and categories once in the background
    if (token) {
      prefetchShopData(queryClient);
    }
  }, [token, queryClient]);

  return <Slot />;
};

export default Layout;