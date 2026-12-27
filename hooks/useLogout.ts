import { useMutation, useQueryClient } from '@tanstack/react-query';
import { userAPI, LogoutCredentials } from '@/lib/api/user';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { routes } from '@/constants/routes';
import { useUserStore } from '@/stores/userStore';
import { resetAllSessionStores } from '@/stores/resetSessionStores';
import { secureStorage } from '@/utils/secureStorage';
import { useAuthContext } from '@/contexts/AuthContext';

export const useLogout = () => {
  const queryClient = useQueryClient();
  const auth = useAuthContext();

  const handleLocalCleanup = async () => {
    // 1. Cancel running queries first to prevent 401 refetch storms
    await queryClient.cancelQueries();
    queryClient.clear();

    // 2. Clear all session/role stores
    resetAllSessionStores();
    useUserStore.getState().logout();

    // 3. Clear storage (secure + non-sensitive)
    try {
      await secureStorage.clearAllData();
    } catch (_) {}

    await AsyncStorage.multiRemove([
      'auth_token',
      'refresh_token',
      'user_data',
      'is_logged_in',
      'user_roles_data',
      'current_active_role',
      'switched_account'
    ]).catch(() => {});

    await AsyncStorage.setItem('just_logged_out', 'true');
    await auth.checkAuthStatus().catch(() => {});

    // 4. Navigate to sign-in page
    router.replace(routes?.signIn);
  };

  return useMutation({
    mutationFn: userAPI.logout,
    onSuccess: async () => {
      await handleLocalCleanup();
    },
    onError: async () => {
      await handleLocalCleanup();
    },
  });
};
