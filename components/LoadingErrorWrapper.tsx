import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { InboxIcon, ArrowPathIcon } from 'react-native-heroicons/outline';
import LoadingSpinner from './LoadingSpinner';
import ErrorBoundary from './ErrorBoundary';

interface LoadingErrorWrapperProps {
  isLoading: boolean;
  error?: any;
  onRetry?: () => void;
  loadingMessage?: string;
  loadingSubMessage?: string;
  showConnectionStatus?: boolean;
  showTroubleshooting?: boolean;
  compact?: boolean;
  children: React.ReactNode;
  emptyState?: React.ReactNode;
  isEmpty?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  className?: string;
}

/**
 * A comprehensive wrapper component that handles loading, error, and empty states
 * with high-tier micro-interactions and sensible fallbacks.
 */
const LoadingErrorWrapper: React.FC<LoadingErrorWrapperProps> = ({
  isLoading,
  error,
  onRetry,
  loadingMessage = "Loading...",
  loadingSubMessage = "Please wait while we fetch your data",
  showConnectionStatus = true,
  showTroubleshooting = true,
  compact = false,
  children,
  emptyState,
  isEmpty = false,
  emptyTitle = "No Data Found",
  emptyDescription = "There are no records available to display right now.",
  className = '',
}) => {
  // Show loading state
  if (isLoading && !error) {
    return (
      <View className={`flex-1 items-center justify-center bg-white ${className}`}>
        <LoadingSpinner
          message={loadingMessage}
          subMessage={loadingSubMessage}
          size={compact ? 'small' : 'medium'}
          variant={compact ? 'inline' : 'default'}
          logoSize={compact ? 24 : 36}
        />
      </View>
    );
  }

  // Show error state
  if (error) {
    return (
      <View className={`flex-1 justify-center ${compact ? 'py-4' : 'px-4 py-8'} ${className}`}>
        <ErrorBoundary
          error={error}
          onRetry={onRetry}
          showConnectionStatus={showConnectionStatus}
          showTroubleshooting={showTroubleshooting}
          compact={compact}
        />
      </View>
    );
  }

  // Show empty state
  if (isEmpty) {
    if (emptyState) {
      return (
        <View className={`flex-1 ${className}`}>
          {emptyState}
        </View>
      );
    }

    // Default premium empty state
    return (
      <View className={`flex-1 items-center justify-center p-8 bg-white ${className}`}>
        <View className="w-16 h-16 rounded-2xl bg-gray-50 border border-gray-100 items-center justify-center mb-4 shadow-xs">
          <InboxIcon size={32} color="#9CA3AF" />
        </View>
        
        <Text className="text-base font-NunitoExtraBold text-gray-900 text-center tracking-tight">
          {emptyTitle}
        </Text>
        
        <Text className="text-xs font-NunitoMedium text-gray-500 text-center max-w-[260px] leading-5 mt-1">
          {emptyDescription}
        </Text>

        {onRetry && (
          <TouchableOpacity
            onPress={onRetry}
            activeOpacity={0.8}
            className="mt-5 px-4 py-2.5 rounded-xl bg-gray-900 flex-row items-center shadow-xs"
          >
            <ArrowPathIcon size={14} color="#FFFFFF" />
            <Text className="text-xs font-NunitoBold text-white ml-2">
              Refresh
            </Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }

  // Show content
  return (
    <View className={className}>
      {children}
    </View>
  );
};

export default LoadingErrorWrapper;

