import React, { useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, Image, Animated } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { sellerRoutes } from '@/constants/routes';
import { ProductRequestItem } from '@/lib/api/productRequests';

interface ProductRequestCarouselCardProps {
  requests: ProductRequestItem[];
  totalCount?: number;
}

const ProductRequestCarouselCard: React.FC<ProductRequestCarouselCardProps> = ({
  requests,
  totalCount,
}) => {
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 0.25,
          duration: 750,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 750,
          useNativeDriver: true,
        }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [pulseAnim]);

  if (!requests || requests.length === 0) return null;

  const count = totalCount ?? requests.length;
  const isMultiple = count > 1;
  const primary = requests[0];

  const bgImage = primary.images?.[0];
  const vehicleEyebrow = [
    primary.vehicle_year,
    primary.vehicle_make,
    primary.vehicle_model,
    primary.category?.name,
  ]
    .filter(Boolean)
    .join(' • ')
    .toUpperCase();

  const budgetTag =
    primary.budget_min || primary.budget_max
      ? `₦${Number(primary.budget_min || 0).toLocaleString()}${
          primary.budget_max ? `–₦${Number(primary.budget_max).toLocaleString()}` : '+'
        }`
      : 'OPEN';

  const handlePress = () => {
    if (isMultiple) {
      router.push(sellerRoutes.productRequests as any);
    } else {
      router.push({
        pathname: sellerRoutes.productRequestDetail as any,
        params: { id: primary.id },
      });
    }
  };

  return (
    <TouchableOpacity
      activeOpacity={0.9}
      onPress={handlePress}
      style={{
        width: '100%',
        height: 170,
        backgroundColor: '#0F172A',
        borderRadius: 20,
        borderWidth: 1,
        borderColor: '#1E293B',
        overflow: 'hidden',
      }}
    >
      {/* Subtle background image or automotive watermark */}
      {bgImage ? (
        <Image
          source={{ uri: bgImage }}
          style={{
            position: 'absolute',
            width: '100%',
            height: '100%',
            opacity: 0.35,
          }}
          resizeMode="cover"
        />
      ) : (
        <MaterialCommunityIcons
          name="car-search"
          size={130}
          color="rgba(255,255,255,0.06)"
          style={{ position: 'absolute', right: -10, top: 10 }}
        />
      )}

      {/* Top gradient */}
      <LinearGradient
        colors={['rgba(0,0,0,0.6)', 'transparent']}
        style={{ position: 'absolute', top: 0, width: '100%', height: 50 }}
      />

      {/* Bottom rich gradient for crisp legibility */}
      <LinearGradient
        colors={['transparent', 'rgba(15, 23, 42, 0.78)', 'rgba(15, 23, 42, 0.98)']}
        style={{ position: 'absolute', bottom: 0, width: '100%', height: 110 }}
      />

      <View style={{ flex: 1, justifyContent: 'space-between', padding: 14 }}>
        {/* Top Row: Pulsing Red Badge + Right Status Pill */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View
            style={{
              backgroundColor: 'rgba(211, 3, 9, 0.92)',
              paddingHorizontal: 9,
              paddingVertical: 4,
              borderRadius: 8,
              flexDirection: 'row',
              alignItems: 'center',
            }}
          >
            <Animated.View
              style={{
                width: 5,
                height: 5,
                backgroundColor: '#FFFFFF',
                borderRadius: 2.5,
                marginRight: 5,
                opacity: pulseAnim,
              }}
            />
            <Text
              style={{
                fontSize: 9,
                color: '#FFFFFF',
                fontFamily: 'NunitoExtraBold',
                textTransform: 'uppercase',
                letterSpacing: 0.5,
              }}
            >
              {isMultiple ? `${count} BUYER REQUESTS` : 'BUYER REQUEST'}
            </Text>
          </View>

          <View
            style={{
              backgroundColor: 'rgba(255, 255, 255, 0.12)',
              borderWidth: 1,
              borderColor: 'rgba(255, 255, 255, 0.2)',
              paddingHorizontal: 10,
              paddingVertical: 4,
              borderRadius: 9,
            }}
          >
            <Text
              style={{
                fontSize: 10,
                color: '#FFFFFF',
                fontFamily: 'NunitoBold',
                letterSpacing: 0.4,
              }}
            >
              {budgetTag}
            </Text>
          </View>
        </View>

        {/* Bottom Row: Eyebrow + Request Title + Red View CTA */}
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text
              style={{
                fontSize: 10,
                color: '#94A3B8',
                fontFamily: 'NunitoBold',
                letterSpacing: 0.6,
                marginBottom: 3,
              }}
              numberOfLines={1}
            >
              {vehicleEyebrow || 'MARKETPLACE REQUEST'}
            </Text>
            <Text
              style={{
                fontSize: 16,
                color: '#FFFFFF',
                fontFamily: 'NunitoExtraBold',
                lineHeight: 21,
              }}
              numberOfLines={2}
            >
              {primary.title}
            </Text>
          </View>

          <View
            style={{
              backgroundColor: '#D30309',
              paddingHorizontal: 14,
              paddingVertical: 8,
              borderRadius: 999,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 4,
            }}
          >
            <Text
              style={{
                fontSize: 12,
                color: '#FFFFFF',
                fontFamily: 'NunitoExtraBold',
              }}
            >
              {isMultiple ? 'View All' : 'View'}
            </Text>
            <MaterialCommunityIcons name="arrow-right" size={13} color="#FFFFFF" />
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
};

export default ProductRequestCarouselCard;
