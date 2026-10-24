import React from 'react';
import { View, Text, TouchableOpacity, Image, Platform } from 'react-native';
import { router } from 'expo-router';
import { routes } from '@/constants/routes';
import Ionicons from '@expo/vector-icons/Ionicons';
import { isIdLike } from '@/utils/serviceUtils';
import {
  MapPinIcon,
  ChevronRightIcon,
  CalendarIcon,
  UserIcon,
  ClockIcon,
} from 'react-native-heroicons/outline';
import { CheckBadgeIcon as CheckBadgeIconSolid } from 'react-native-heroicons/solid';

export interface MechanicOrder {
  id: string;
  orderNumber?: string;
  mechanicName: string;
  mechanicImage?: string;
  serviceType: string;
  vehicleMake: string;
  vehicleModel: string;
  vehicleYear: number;
  problemDescription: string;
  serviceAddress: string;
  preferredDate: string;
  preferredTimeSlot: string;
  status: 'pending' | 'accepted' | 'in_transit' | 'arrived' | 'in_progress' | 'completed' | 'verify_completed' | 'cancelled' | string;
  createdAt: string;
  schedule?: boolean;
  notes?: string;
  estimatedCost?: string | number | null;
  eta?: string;
}

interface MechanicOrderCardProps {
  order: MechanicOrder;
  onPress?: (orderId: string) => void;
}

const MechanicOrderCard: React.FC<MechanicOrderCardProps> = ({ order, onPress }) => {
  const estimatedCostValue =
    order.estimatedCost != null && !Number.isNaN(Number(order.estimatedCost))
      ? Number(order.estimatedCost)
      : null;

  const orderNumberStr =
    order.orderNumber ||
    (order.id?.length > 6 ? order.id.slice(-5) : order.id) ||
    '17899';

  const isPending =
    order.status === 'pending' &&
    (!order.mechanicName || order.mechanicName === 'Unknown Mechanic');

  const vehicleParts = [
    order.vehicleYear > 0 ? order.vehicleYear : null,
    order.vehicleMake,
    order.vehicleModel,
  ].filter(Boolean);
  const vehicleSummary = vehicleParts.join(' ');

  const formattedServiceType =
    order.serviceType && !isIdLike(order.serviceType)
      ? order.serviceType.replace(/_/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase())
      : 'General Service';

  const getStatusBadgeConfig = (status: string) => {
    const normalized = (status || 'pending').toLowerCase();
    switch (normalized) {
      case 'pending':
        return {
          label: 'Pending',
          bg: 'bg-amber-50',
          text: 'text-amber-800',
          border: 'border-amber-200',
          dot: 'bg-amber-500',
        };
      case 'accepted':
      case 'in_transit':
        return {
          label: normalized === 'accepted' ? 'Accepted' : 'On The Way',
          bg: 'bg-blue-50',
          text: 'text-blue-800',
          border: 'border-blue-200',
          dot: 'bg-blue-600',
        };
      case 'arrived':
        return {
          label: 'Arrived',
          bg: 'bg-indigo-50',
          text: 'text-indigo-800',
          border: 'border-indigo-200',
          dot: 'bg-indigo-600',
        };
      case 'in_progress':
        return {
          label: 'In Progress',
          bg: 'bg-purple-50',
          text: 'text-purple-800',
          border: 'border-purple-200',
          dot: 'bg-purple-600',
        };
      case 'completed':
      case 'verify_completed':
      case 'verified':
        return {
          label: 'Completed',
          bg: 'bg-emerald-50',
          text: 'text-emerald-800',
          border: 'border-emerald-200',
          dot: 'bg-emerald-600',
        };
      case 'cancelled':
      case 'declined':
        return {
          label: normalized === 'declined' ? 'Declined' : 'Cancelled',
          bg: 'bg-rose-50',
          text: 'text-rose-800',
          border: 'border-rose-200',
          dot: 'bg-rose-500',
        };
      default:
        return {
          label: status
            .replace(/_/g, ' ')
            .replace(/\b\w/g, (l: string) => l.toUpperCase()),
          bg: 'bg-slate-100',
          text: 'text-slate-800',
          border: 'border-slate-200',
          dot: 'bg-slate-400',
        };
    }
  };

  const statusBadge = getStatusBadgeConfig(order.status);

  const formatEtaOrTime = () => {
    if (order.eta) return order.eta;
    if (order.status === 'in_transit') return '~10 - 15 mins';
    if (order.status === 'arrived') return 'At location';
    if (order.status === 'in_progress') return 'Repair ongoing';
    if (order.createdAt) {
      const d = new Date(order.createdAt);
      if (!isNaN(d.getTime())) {
        return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
      }
    }
    return '4:24 PM';
  };

  const etaString = formatEtaOrTime();

  const handlePress = () => {
    if (onPress) {
      onPress(order.id);
    } else {
      router.push({
        pathname: routes.trackMechanicOrder,
        params: {
          orderId: order.id,
        },
      });
    }
  };

  return (
    <TouchableOpacity
      className="mb-4 overflow-hidden"
      activeOpacity={0.92}
      onPress={handlePress}
      style={{
        shadowColor: '#0F172A',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: Platform.OS === 'ios' ? 0.06 : 0.09,
        shadowRadius: 10,
        elevation: 3,
      }}
    >
      <View className="bg-white rounded-3xl overflow-hidden border border-slate-200/80">
        {/* ── Top Header Bar ──── */}
        <View className="bg-slate-50/90 px-4 py-3.5 border-b border-slate-100">
          <View className="flex-row items-center justify-between">
            <Text
              className="text-slate-900 font-NunitoExtraBold text-base tracking-tight flex-1 mr-2"
              numberOfLines={1}
            >
              Order #{orderNumberStr}
            </Text>

            {/* Status Badge */}
            <View className={`px-2.5 py-1 rounded-full border ${statusBadge.bg} ${statusBadge.border} flex-row items-center shrink-0`}>
              <View className={`w-1.5 h-1.5 rounded-full ${statusBadge.dot} mr-1.5`} />
              <Text className={`text-[11px] font-NunitoBold ${statusBadge.text}`}>
                {statusBadge.label}
              </Text>
            </View>
          </View>

          {/* Subtitle: Service Type & ETA / Timestamp */}
          <View className="flex-row items-center justify-between mt-1">
            <View className="flex-row items-center flex-1 pr-2">
              <Text
                className="text-slate-600 font-NunitoBold text-xs"
                numberOfLines={1}
              >
                {formattedServiceType}
              </Text>
              <Text className="text-slate-300 mx-1.5">•</Text>
              <Text
                className="text-slate-400 font-NunitoMedium text-[11px]"
                numberOfLines={1}
              >
                E.T.A | {etaString}
              </Text>
            </View>

            {estimatedCostValue != null && (
              <Text className="text-emerald-700 font-NunitoExtraBold text-xs">
                ₦{estimatedCostValue.toLocaleString()}
              </Text>
            )}
          </View>
        </View>

        {/* ── Connected Journey Route ──── */}
        <View className="p-4 pt-3.5 pb-2">
          {/* Node 1: Specialist & Vehicle */}
          <View className="flex-row items-center">
            <View className="w-10 h-10 rounded-2xl bg-slate-100 border border-slate-200/80 items-center justify-center mr-3 overflow-hidden">
              {order.mechanicImage ? (
                <Image
                  source={{ uri: order.mechanicImage }}
                  className="w-full h-full"
                  resizeMode="cover"
                />
              ) : isPending ? (
                <ClockIcon size={18} color="#D97706" />
              ) : (
                <Ionicons name="person" size={17} color="#475569" />
              )}
            </View>
            <View className="flex-1">
              <Text
                className="text-slate-900 font-NunitoBold text-[13.5px] leading-tight"
                numberOfLines={1}
              >
                {isPending
                  ? 'Finding nearest specialist...'
                  : (order.mechanicName || 'Assigned Specialist')}
              </Text>

              {/* Vehicle Pill */}
              <View className="flex-row items-center mt-1">
                <Ionicons name="car-sport" size={12} color="#64748B" style={{ marginRight: 4 }} />
                <Text className="text-slate-500 font-NunitoMedium text-xs" numberOfLines={1}>
                  {vehicleSummary || 'Vehicle Service'}
                </Text>
              </View>
            </View>
          </View>

          {/* Continuous Connected Route Line */}
          <View className="ml-[19px] my-1 h-4 border-l-2 border-dashed border-slate-300" />

          {/* Node 2: Breakdown Location */}
          <View className="flex-row items-start">
            <View className="w-10 h-10 rounded-2xl bg-red-50 border border-red-100 items-center justify-center mr-3 mt-0.5">
              <MapPinIcon size={18} color="#D30309" />
            </View>
            <View className="flex-1">
              <Text
                className="text-slate-800 font-NunitoBold text-[12.5px] leading-4.5"
                numberOfLines={2}
              >
                {order.serviceAddress || 'Customer Breakdown Location'}
              </Text>
              {order.problemDescription ? (
                <Text className="text-slate-400 font-NunitoMedium text-[11px] mt-0.5" numberOfLines={1}>
                  Reported issue: <Text className="text-slate-600 font-NunitoSemiBold">{order.problemDescription}</Text>
                </Text>
              ) : null}
            </View>
          </View>

          {/* Schedule Banner if scheduled */}
          {order.schedule && order.preferredDate ? (
            <View className="mt-3 bg-blue-50/70 border border-blue-200/60 rounded-xl px-3 py-2 flex-row items-center">
              <CalendarIcon size={14} color="#2563EB" />
              <Text className="text-blue-900 font-NunitoBold text-xs ml-1.5">
                Scheduled: {new Date(order.preferredDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                {order.preferredTimeSlot ? ` • ${order.preferredTimeSlot}` : ''}
              </Text>
            </View>
          ) : null}
        </View>

        {/* ── Footer CTA Button ──── */}
        <View className="px-4 pb-4 pt-1">
          <TouchableOpacity
            activeOpacity={0.88}
            onPress={handlePress}
            className="bg-[#D30309] rounded-2xl py-3.5 items-center justify-center flex-row shadow-sm active:bg-[#B30207]"
          >
            <Text className="text-white font-NunitoExtraBold text-sm tracking-wide mr-1.5">
              View order details
            </Text>
            <ChevronRightIcon size={15} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>
    </TouchableOpacity>
  );
};

export default MechanicOrderCard;