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

export const TrackOrderSkeleton = () => {
  return (
    <View className="flex-1 w-full pt-2">
      {/* Hero Map / Radar Placeholder */}
      <View className="mx-4 mb-4 bg-white rounded-3xl p-5 border border-slate-100 shadow-xs">
        <View className="items-center py-4">
          <SkeletonItem className="w-16 h-16 rounded-full mb-4" />
          <SkeletonItem className="h-5 w-48 rounded-lg mb-2" />
          <SkeletonItem className="h-3.5 w-64 rounded-md mb-4" />
          <SkeletonItem className="h-7 w-40 rounded-full" />
        </View>
      </View>

      {/* Stepper Placeholder */}
      <View className="mx-4 mb-4 bg-white rounded-3xl p-5 border border-slate-100 shadow-xs">
        <View className="flex-row items-center justify-between mb-4">
          <SkeletonItem className="h-4 w-32 rounded-md" />
          <SkeletonItem className="h-4 w-16 rounded-md" />
        </View>
        <View className="flex-row items-center justify-between px-2">
          {[0, 1, 2, 3].map((idx) => (
            <React.Fragment key={idx}>
              <View className="items-center">
                <SkeletonItem className="w-8 h-8 rounded-full" />
                <SkeletonItem className="h-2.5 w-12 rounded-md mt-2" />
              </View>
              {idx < 3 && <SkeletonItem className="flex-1 h-0.5 mx-2 -mt-4" />}
            </React.Fragment>
          ))}
        </View>
      </View>

      {/* Details Card Placeholder */}
      <View className="mx-4 bg-white rounded-3xl p-5 border border-slate-100 shadow-xs">
        <SkeletonItem className="h-4 w-44 rounded-md mb-4" />
        <View className="p-3.5 bg-slate-50 rounded-2xl mb-3">
          <SkeletonItem className="h-4 w-3/4 rounded-md mb-2" />
          <SkeletonItem className="h-3 w-1/2 rounded-md" />
        </View>
        <View className="p-3.5 bg-slate-50 rounded-2xl">
          <SkeletonItem className="h-4 w-28 rounded-md mb-2" />
          <SkeletonItem className="h-3 w-full rounded-md" />
        </View>
      </View>
    </View>
  );
};

export default TrackOrderSkeleton;
