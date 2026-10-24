import React, { useRef, useEffect } from 'react';
import { View, Animated, Platform } from 'react-native';

const SkeletonItem: React.FC<{ style?: any; className?: string }> = ({ style, className = '' }) => {
  const pulseAnim = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 0.85,
          duration: 900,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0.35,
          duration: 900,
          useNativeDriver: true,
        }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [pulseAnim]);

  return (
    <Animated.View
      style={[{ opacity: pulseAnim }, style]}
      className={`bg-slate-200 ${className}`}
    />
  );
};

export const OrderCardSkeleton = () => {
  return (
    <View
      className="mb-4 bg-white rounded-3xl overflow-hidden border border-slate-200/80"
      style={{
        shadowColor: '#0F172A',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: Platform.OS === 'ios' ? 0.04 : 0.07,
        shadowRadius: 10,
        elevation: 2,
      }}
    >
      {/* Header Bar Skeleton */}
      <View className="bg-slate-50/90 px-4 py-3.5 border-b border-slate-100 flex-row items-center justify-between">
        <View className="flex-1 pr-4">
          <SkeletonItem className="h-4 w-28 rounded-md mb-2" />
          <SkeletonItem className="h-3 w-40 rounded-md" />
        </View>
        <SkeletonItem className="h-6 w-20 rounded-full" />
      </View>

      {/* Connected Route Timeline Skeleton */}
      <View className="p-4 pt-4 pb-2">
        {/* Node 1 */}
        <View className="flex-row items-center">
          <SkeletonItem className="w-10 h-10 rounded-2xl mr-3" />
          <View className="flex-1">
            <SkeletonItem className="h-4 w-44 rounded-md mb-1.5" />
            <SkeletonItem className="h-3 w-28 rounded-md" />
          </View>
        </View>

        {/* Connector Line */}
        <View className="ml-[19px] my-1 h-4 border-l-2 border-dashed border-slate-200" />

        {/* Node 2 */}
        <View className="flex-row items-start">
          <SkeletonItem className="w-10 h-10 rounded-2xl mr-3" />
          <View className="flex-1">
            <SkeletonItem className="h-3.5 w-5/6 rounded-md mb-1.5" />
            <SkeletonItem className="h-3 w-1/2 rounded-md" />
          </View>
        </View>
      </View>

      {/* Footer CTA Skeleton */}
      <View className="px-4 pb-4 pt-2">
        <SkeletonItem className="h-12 w-full rounded-2xl" />
      </View>
    </View>
  );
};

export const OrderListSkeleton: React.FC<{ count?: number }> = ({ count = 3 }) => {
  return (
    <View className="w-full">
      {Array.from({ length: count }).map((_, i) => (
        <OrderCardSkeleton key={i} />
      ))}
    </View>
  );
};

export default OrderListSkeleton;
