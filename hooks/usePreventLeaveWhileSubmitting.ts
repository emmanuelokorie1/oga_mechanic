import { useCallback, useEffect, useRef } from 'react';
import { BackHandler } from 'react-native';
import { useNavigation } from 'expo-router';
import { showToast } from '@/utils/toastUtils';

interface PreventLeaveOptions {
  /** Toast title when user tries to leave mid-request */
  title?: string;
  /** Toast message when user tries to leave mid-request */
  message?: string;
}

/**
 * Prevents accidental navigation away (iOS swipe-back, header Back button,
 * and Android hardware Back) while an upload or POST submission is in flight.
 *
 * Call `allowLeave()` right before an intentional programmatic redirect
 * (e.g. `router.replace(...)` or `router.back()` inside `onSuccess`) so the
 * hook never blocks your own post-submit navigation.
 */
export const usePreventLeaveWhileSubmitting = (
  isSubmitting: boolean,
  options?: PreventLeaveOptions
) => {
  const navigation = useNavigation();
  const isSubmittingRef = useRef(isSubmitting);
  const bypassRef = useRef(false);
  const lastToastAtRef = useRef(0);

  const title = options?.title ?? 'Please wait';
  const message = options?.message ?? 'Your request is still in progress.';

  useEffect(() => {
    isSubmittingRef.current = isSubmitting;
    if (!isSubmitting) {
      bypassRef.current = false;
    }
  }, [isSubmitting]);

  const notifyBlocked = useCallback(() => {
    const now = Date.now();
    if (now - lastToastAtRef.current < 2000) return;
    lastToastAtRef.current = now;
    showToast.info(title, message);
  }, [title, message]);

  const allowLeave = useCallback(() => {
    bypassRef.current = true;
  }, []);

  // Disable iOS swipe-back gesture while submitting
  useEffect(() => {
    try {
      navigation.setOptions({ gestureEnabled: !isSubmitting });
    } catch {
      // Some navigators (e.g. tab screens) ignore gestureEnabled
    }
    return () => {
      try {
        navigation.setOptions({ gestureEnabled: true });
      } catch {}
    };
  }, [navigation, isSubmitting]);

  // Block navigation removal (header Back, router.back(), swipe-back)
  useEffect(() => {
    const unsubscribe = navigation.addListener('beforeRemove', (e: any) => {
      if (!isSubmittingRef.current || bypassRef.current) {
        return;
      }
      e.preventDefault();
      notifyBlocked();
    });
    return unsubscribe;
  }, [navigation, notifyBlocked]);

  // Block Android hardware Back button
  useEffect(() => {
    if (!isSubmitting) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!isSubmittingRef.current || bypassRef.current) {
        return false;
      }
      notifyBlocked();
      return true;
    });
    return () => sub.remove();
  }, [isSubmitting, notifyBlocked]);

  return { allowLeave };
};
