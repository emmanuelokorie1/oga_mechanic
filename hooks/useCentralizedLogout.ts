import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { routes } from '@/constants/routes';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { userAPI } from '@/lib/api/user';
import { useUserStore } from '@/stores/userStore';
import { resetAllSessionStores } from '@/stores/resetSessionStores';
import { secureStorage } from '@/utils/secureStorage';
import { useAuthContext } from '@/contexts/AuthContext';

export const useCentralizedLogout = () => {
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const queryClient = useQueryClient();
  const auth = useAuthContext();

  const logout = async () => {
    if (isLoggingOut) return; // Prevent multiple simultaneous logouts
    
    setIsLoggingOut(true);
    
    try {
      // Get refresh token for API logout (secureStorage first)
      const refreshToken =
        (await secureStorage.getSecureItem('refresh_token')) ||
        (await AsyncStorage.getItem('refresh_token'));
      
      if (refreshToken) {
        try {
          await userAPI.logout({ refresh: refreshToken });
        } catch (_) {}
      }
      
      // Cancel active queries and clear cache
      await queryClient.cancelQueries();
      queryClient.clear();
      
      // Reset all session/role Zustand stores
      resetAllSessionStores();
      useUserStore.getState().logout();

      // Clear all stored auth data (both secure storage and AsyncStorage)
      try {
        await secureStorage.clearAllData();
      } catch (_) {}

      await AsyncStorage.multiRemove([
        'auth_token',
        'refresh_token',
        'user_data',
        'is_logged_in',
        'current_active_role',
        'user_roles_data',
        'switched_account'
      ]);
      await AsyncStorage.setItem('just_logged_out', 'true');
      await auth.checkAuthStatus().catch(() => {});
      
      // Navigate to login page
      router.replace(routes?.signIn as any);
      
    } catch (error) {
      if (__DEV__) {
        console.error('❌ Error during centralized logout:', error);
      }
      
      // Fallback: clear storage and navigate even if everything fails
      await queryClient.cancelQueries().catch(() => {});
      queryClient.clear();
      resetAllSessionStores();
      useUserStore.getState().logout();
      
      try {
        await secureStorage.clearAllData();
        await AsyncStorage.multiRemove([
          'auth_token',
          'refresh_token',
          'user_data',
          'is_logged_in',
          'current_active_role',
          'user_roles_data',
          'switched_account'
        ]);
        await AsyncStorage.setItem('just_logged_out', 'true');
        await auth.checkAuthStatus().catch(() => {});
        router.replace(routes?.signIn as any);
      } catch (_) {}
    } finally {
      setIsLoggingOut(false);
    }
  };

  return {
    logout,
    isLoggingOut,
  };
};
