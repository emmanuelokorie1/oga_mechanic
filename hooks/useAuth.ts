import { useState, useEffect } from 'react';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { secureStorage } from '@/utils/secureStorage';
import { routes } from '@/constants/routes';
import { userAPI } from '@/lib/api/user';
import { getRoleHomeRoute, normalizeRoleName } from '@/utils/authUtils';
import { ENV_CONFIG } from '@/config/env';
import { resetAllSessionStores } from '@/stores/resetSessionStores';

function decodeJwtPayload(token: string): { exp?: number } | null {
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;
    // Normalize Base64URL (- and _) to standard Base64 (+ and /) with proper padding
    let base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    while (base64.length % 4 !== 0) {
      base64 += '=';
    }
    return JSON.parse(atob(base64));
  } catch {
    return null;
  }
}

interface UserData {
  access_token: string;
  refresh_token: string;
  user_id: string;
  email: string;
  role: string;
  message: string;
  referenceId: string;
}

export const useAuth = () => {
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [userData, setUserData] = useState<UserData | null>(null);
  const [shouldNavigate, setShouldNavigate] = useState(false);
  const [navigationTarget, setNavigationTarget] = useState<string | null>(null);
  const router = useRouter();

  // Check authentication status on app start
  useEffect(() => {
    checkAuthStatus();
  }, []);

  // Handle navigation after auth check is complete
  // router is intentionally excluded from deps — it's a stable singleton in Expo Router
  // and including it caused the effect to re-fire on re-renders.
  useEffect(() => {
    if (shouldNavigate && navigationTarget && !isLoading) {
      
      // Small delay to prevent navigation conflicts
      const timer = setTimeout(() => {
        router.replace(navigationTarget as any);
        setShouldNavigate(false);
        setNavigationTarget(null);
      }, 100);
      
      return () => clearTimeout(timer);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shouldNavigate, navigationTarget, isLoading]);

  const checkAuthStatus = async () => {
    try {
      setIsLoading(true);

      // Batch all startup storage reads in parallel (eliminates sequential cold-start waterfall)
      const [storagePairs, secureAccessToken, secureRefreshToken] = await Promise.all([
        AsyncStorage.multiGet([
          'has_seen_welcome',
          'is_logged_in',
          'auth_token',
          'refresh_token',
          'user_data',
          'current_active_role',
        ]),
        secureStorage.getSecureItem('auth_token'),
        secureStorage.getSecureItem('refresh_token'),
      ]);

      const storageMap = Object.fromEntries(storagePairs);
      const hasSeenWelcome = storageMap['has_seen_welcome'];

      // If first time user, show welcome screen
      if (!hasSeenWelcome) {
        setIsAuthenticated(false);
        setUserData(null);
        setNavigationTarget(routes?.welcome as any);
        return;
      }

      const isLoggedIn = storageMap['is_logged_in'];
      let currentAccessToken = secureAccessToken || storageMap['auth_token'];
      let currentRefreshToken = secureRefreshToken || storageMap['refresh_token'] || '';
      const storedUserData = storageMap['user_data'];

      if (isLoggedIn === 'true' && currentAccessToken && storedUserData) {
        const decoded = decodeJwtPayload(currentAccessToken);
        const isTokenExpired = !decoded?.exp || decoded.exp * 1000 < Date.now();

        if (isTokenExpired) {
          // Attempt a token refresh before giving up
          const refreshResult = await refreshToken();
          if (refreshResult === 'auth_failed') {
            setIsAuthenticated(false);
            setUserData(null);
            setNavigationTarget(routes?.signIn as any || '/sign-in');
            return;
          }
          if (typeof refreshResult === 'string') {
            currentAccessToken = refreshResult;
            currentRefreshToken = (await secureStorage.getSecureItem('refresh_token')) || currentRefreshToken;
          }
          // If 'network_error', keep the user signed in offline with cached data
        }

        const parsedUserData: UserData = JSON.parse(storedUserData);
        setUserData(parsedUserData);
        setIsAuthenticated(true);

        const storedActiveRole = storageMap['current_active_role'];
        const initialRole = storedActiveRole
          ? normalizeRoleName(storedActiveRole)
          : normalizeRoleName(parsedUserData.role);

        // Sync fresh tokens + activeRole to Zustand store immediately
        try {
          const { useUserStore } = await import('@/stores/userStore');
          useUserStore.getState().setTokens(currentAccessToken, currentRefreshToken);
          useUserStore.getState().setUser(parsedUserData as any);
          useUserStore.getState().setActiveRole(initialRole);
        } catch (_) {}

        const targetRoute = getRoleHomeRoute(initialRole);
        setNavigationTarget(targetRoute as any);

        // Refresh active role from server in the background (non-blocking)
        userAPI.getUserRoles().then(async (rolesResponse) => {
          const activeRole = rolesResponse?.data?.active_role;
          if (activeRole) {
            const resolvedRole = normalizeRoleName(activeRole);
            await AsyncStorage.setItem('current_active_role', resolvedRole);
            const { useUserStore } = await import('@/stores/userStore');
            useUserStore.getState().setActiveRole(resolvedRole);
          }
        }).catch((err) => {
          if (__DEV__) {
            console.warn('⚠️ [useAuth] Background role sync warning:', err?.message || err);
          }
        });
      } else {
        setIsAuthenticated(false);
        setUserData(null);
        setNavigationTarget(routes?.signIn as any || '/sign-in');
        setShouldNavigate(false);
      }
    } catch (error) {
      setIsAuthenticated(false);
      setUserData(null);
      setNavigationTarget(routes?.signIn as any || '/sign-in');
      setShouldNavigate(false);
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    try {
      // Get refresh token for API logout
      const storedRefreshToken =
        (await secureStorage.getSecureItem('refresh_token')) ||
        (await AsyncStorage.getItem('refresh_token'));
      
      if (storedRefreshToken) {
        try {
          const { userAPI } = await import('@/lib/api/user');
          await userAPI.logout({ refresh: storedRefreshToken });
        } catch (apiError) {
          // Best-effort: server-side logout failure should not block local cleanup
        }
      }
      
      resetAllSessionStores();

      try {
        await secureStorage.clearAllData();
      } catch (_) {}

      try {
        const { useUserStore } = await import('@/stores/userStore');
        useUserStore.getState().logout();
      } catch (_) {}

      await AsyncStorage.multiRemove([
        'auth_token',
        'refresh_token',
        'user_data',
        'is_logged_in',
        'user_roles_data',
        'current_active_role',
        'switched_account',
      ]);
      await AsyncStorage.setItem('just_logged_out', 'true');
      
      setIsAuthenticated(false);
      setUserData(null);
      
      // Navigate to login
      setNavigationTarget(routes?.signIn as any);
      setShouldNavigate(true);
      
    } catch (error) {
      // Ensure UI reflects logged-out state even if cleanup partially fails
      setIsAuthenticated(false);
      setUserData(null);
    }
  };

  const refreshToken = async (): Promise<string | 'network_error' | 'auth_failed'> => {
    try {
      const storedRefresh =
        (await secureStorage.getSecureItem('refresh_token')) ||
        (await AsyncStorage.getItem('refresh_token'));
      if (!storedRefresh) {
        return 'auth_failed';
      }

      const { BASE_URL } = await import('@/lib/endpoints');
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000);

      let response: Response;
      try {
        response = await fetch(`${BASE_URL}/auth/refresh/`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Api-Key': ENV_CONFIG.API_KEY,
          },
          body: JSON.stringify({ refresh: storedRefresh }),
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timeoutId);
      }

      if (response.status === 400 || response.status === 401 || response.status === 403) {
        await logout();
        return 'auth_failed';
      }

      if (!response.ok) {
        return 'network_error';
      }

      const json = await response.json();
      const payload = json?.data || json || {};
      const newAccess: string | undefined = payload.access || payload.access_token;
      const newRefresh: string = payload.refresh || payload.refresh_token || storedRefresh;

      if (newAccess) {
        await secureStorage.setSecureItem('auth_token', newAccess);
        await secureStorage.setSecureItem('refresh_token', newRefresh);
        await AsyncStorage.multiRemove(['auth_token', 'refresh_token']).catch(() => {});
        try {
          const { useUserStore } = await import('@/stores/userStore');
          useUserStore.getState().setTokens(newAccess, newRefresh);
        } catch (_) {}
        return newAccess;
      }
      return 'auth_failed';
    } catch (error) {
      // Offline / network timeout — do NOT wipe session or log user out
      return 'network_error';
    }
  };

  // Utility function to reset welcome screen flag (for testing)
  const resetWelcomeFlag = async () => {
    try {
      await AsyncStorage.removeItem('has_seen_welcome');
      console.log('✅ Welcome screen flag reset - user will see welcome screen on next app start');
    } catch (error) {
      console.error('❌ Error resetting welcome flag:', error);
    }
  };

  return {
    isLoading,
    isAuthenticated,
    userData,
    logout,
    refreshToken,
    checkAuthStatus,
    shouldNavigate,
    navigationTarget,
    resetWelcomeFlag, // For testing purposes
  };
};
