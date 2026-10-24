import React, { useState, useMemo } from 'react';
import { View, Text, ScrollView, TouchableOpacity, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import BackArrowBtn from '@/components/BackArrowBtn';
import { router, useLocalSearchParams } from 'expo-router';
import { routes } from '@/constants/routes';
import LoadingSpinner from '@/components/LoadingSpinner';
import AnimatedErrorCard from '@/components/AnimatedErrorCard';
import { getApiErrorMessage } from '@/utils/errorMessages';
import { useUserRepairRequests } from '@/hooks/useRepairRequests';
import { useVehicleMakes } from '@/hooks/useVehicleMakes';
import { useServiceTypes } from '@/hooks/useServiceTypes';
import { resolveServiceDisplayName, isIdLike } from '@/utils/serviceUtils';
import MechanicOrderCard, { MechanicOrder } from '@/components/cards/MechanicOrderCard';
import OrderListSkeleton from '@/components/skeletons/OrderListSkeleton';
import { WrenchScrewdriverIcon, PlusIcon } from 'react-native-heroicons/outline';

type TabStatus = 'all' | 'pending' | 'accepted' | 'in_progress' | 'completed' | 'cancelled';

const MyMechanicOrders = () => {
  const [refreshing, setRefreshing] = useState(false);
  const params = useLocalSearchParams<{ status?: string }>();

  // Active tab state
  const activeTab: TabStatus = (params.status as TabStatus) || 'all';

  // Fetch repair requests
  const statusParam = activeTab === 'all' ? undefined : activeTab;
  const { 
    data: ordersData, 
    isLoading, 
    error, 
    refetch 
  } = useUserRepairRequests(statusParam);

  // Fetch all orders unfiltered to accurately populate tab badges
  const { data: allOrdersData } = useUserRepairRequests(undefined);

  // Vehicle makes and service types
  const { data: vehicleMakes } = useVehicleMakes();
  const { serviceTypes } = useServiceTypes();

  const getMakeName = (makeId: string | number) => {
    if (!makeId) return '';
    if (typeof makeId === 'string' && !isIdLike(makeId)) return makeId;
    if (!vehicleMakes) return '';
    const make = vehicleMakes.find(
      (m) => m.id.toString() === makeId.toString() || m.name?.toLowerCase() === makeId.toString().toLowerCase()
    );
    return make?.name || '';
  };

  const getModelName = (makeId: string | number, modelId: string | number) => {
    if (!modelId) return '';
    if (typeof modelId === 'string' && !isIdLike(modelId)) return modelId;
    if (!vehicleMakes) return '';
    const make = vehicleMakes.find(
      (m) => m.id.toString() === makeId?.toString() || m.name?.toLowerCase() === makeId?.toString().toLowerCase()
    );
    const model = make?.models?.find(
      (m) => m.id.toString() === modelId.toString() || m.name?.toLowerCase() === modelId.toString().toLowerCase()
    );
    return model?.name || '';
  };

  // Transform raw data to MechanicOrder items
  const transformOrders = (data: any): MechanicOrder[] => {
    try {
      if (!data) return [];
      const ordersArray = data?.data || (Array.isArray(data) ? data : []);
      if (!Array.isArray(ordersArray)) return [];

      return ordersArray.map((request: any) => {
        const mechanicName = request.mechanic
          ? `${request.mechanic.first_name || ''} ${request.mechanic.last_name || ''}`.trim() || 'Unknown Mechanic'
          : 'Unknown Mechanic';

        return {
          id: request.id?.toString() || '',
          mechanicName: mechanicName,
          mechanicImage: request.mechanic?.selfie || request.mechanic_image || undefined,
          serviceType: resolveServiceDisplayName(request, serviceTypes),
          vehicleMake: getMakeName(request.vehicle_make),
          vehicleModel: getModelName(request.vehicle_make, request.vehicle_model),
          vehicleYear: request.vehicle_year || 0,
          problemDescription: request.problem_description || request.description || '',
          serviceAddress: request.service_address || request.address || '',
          preferredDate: request.preferred_date || request.requested_at || '',
          preferredTimeSlot: request.preferred_time_slot || request.time_slot || '',
          status: (request.status || 'pending') as MechanicOrder['status'],
          createdAt: request.requested_at || request.created_at || request.createdAt || '',
          schedule: !!request.schedule,
          notes: request.notes || undefined,
          estimatedCost: request.estimated_cost ?? null,
        };
      });
    } catch {
      return [];
    }
  };

  const orders = useMemo(() => transformOrders(ordersData), [ordersData, vehicleMakes, serviceTypes]);
  const allOrders = useMemo(() => transformOrders(allOrdersData), [allOrdersData, vehicleMakes, serviceTypes]);

  // Compute tab counts
  const tabCounts = useMemo(() => {
    const counts: Record<TabStatus, number> = {
      all: allOrders.length,
      pending: allOrders.filter(o => o.status === 'pending').length,
      accepted: allOrders.filter(o => o.status === 'accepted' || o.status === 'in_transit' || o.status === 'arrived').length,
      in_progress: allOrders.filter(o => o.status === 'in_progress').length,
      completed: allOrders.filter(o => ['completed', 'verified', 'verify_completed'].includes(o.status)).length,
      cancelled: allOrders.filter(o => ['cancelled', 'declined'].includes(o.status)).length,
    };
    return counts;
  }, [allOrders]);

  const handleTabChange = (tab: TabStatus) => {
    router.setParams({ status: tab });
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  const tabList: { id: TabStatus; label: string }[] = [
    { id: 'all', label: 'All Orders' },
    { id: 'pending', label: 'Pending' },
    { id: 'accepted', label: 'En Route' },
    { id: 'in_progress', label: 'In Progress' },
    { id: 'completed', label: 'Completed' },
    { id: 'cancelled', label: 'Cancelled' },
  ];

  return (
    <SafeAreaView className="flex-1 bg-white" edges={["top"]}>
      {/* ── Top Header ──── */}
      <View className="px-5 py-3.5 flex-row items-center justify-between border-b border-gray-100">
        <BackArrowBtn
          onPress={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace(routes.services as any);
            }
          }}
        />
        <View className="flex-1 items-center">
          <Text className="text-lg font-NunitoExtraBold text-gray-900 tracking-tight">
            Repair History
          </Text>
          <Text className="text-[10px] font-NunitoBold text-gray-400 uppercase tracking-widest mt-0.5">
            Manage your service requests
          </Text>
        </View>
        <TouchableOpacity
          onPress={() => router.push(routes.findMechanic as any)}
          className="w-10 h-10 rounded-full bg-slate-50 items-center justify-center border border-gray-100 active:scale-95"
          activeOpacity={0.8}
        >
          <PlusIcon size={18} color="#0F172A" />
        </TouchableOpacity>
      </View>

      {/* ── Modern Pill Filter Tabs ──── */}
      <View className="py-2.5 bg-white border-b border-slate-100">
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16 }}
          className="flex-row"
        >
          {tabList.map((tab) => {
            const isSelected = activeTab === tab.id;
            const count = tabCounts[tab.id];

            return (
              <TouchableOpacity
                key={tab.id}
                onPress={() => handleTabChange(tab.id)}
                className={`mr-2 px-4 py-2 rounded-full flex-row items-center ${
                  isSelected
                    ? 'bg-[#D30309] shadow-sm'
                    : 'bg-slate-100 border border-slate-200/70'
                }`}
                activeOpacity={0.8}
              >
                <Text
                  className={`text-xs font-NunitoBold ${
                    isSelected ? 'text-white' : 'text-slate-600'
                  }`}
                >
                  {tab.label}
                </Text>

                {count > 0 && (
                  <View
                    className={`ml-1.5 px-1.5 py-0.5 rounded-full ${
                      isSelected ? 'bg-white/25' : 'bg-white border border-slate-200/60'
                    }`}
                  >
                    <Text
                      className={`text-[10px] font-NunitoExtraBold ${
                        isSelected ? 'text-white' : 'text-slate-600'
                      }`}
                    >
                      {count}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* ── Order List ──── */}
      <ScrollView
        className="flex-1 bg-slate-50/60"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#D30309']}
            tintColor="#D30309"
          />
        }
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 }}
      >
        <View className="px-4 pt-3.5">
          {isLoading ? (
            <OrderListSkeleton count={3} />
          ) : error ? (
            <AnimatedErrorCard
              emoji="🔧"
              title="System sync failed"
              message={getApiErrorMessage(error)}
              gradientColors={['#FFFFFF', '#F9FAFB']}
              textColor="text-gray-900"
              actionButton={{
                text: "Retry Connection",
                onPress: refetch,
                backgroundColor: "#111827",
              }}
            />
          ) : orders.length === 0 ? (
            <View className="items-center justify-center py-20 px-8">
              <View className="w-20 h-20 bg-slate-100 rounded-3xl items-center justify-center mb-4 border border-slate-200/80">
                <WrenchScrewdriverIcon size={36} color="#94A3B8" />
              </View>
              <Text className="text-lg font-NunitoExtraBold text-gray-900 mb-1.5">
                No Orders Found
              </Text>
              <Text className="text-gray-400 text-center font-NunitoMedium text-xs leading-5 max-w-xs mb-6">
                {activeTab === 'all'
                  ? 'Your repair history is currently empty. Book a certified specialist whenever your car needs assistance.'
                  : `You don't have any ${activeTab.replace('_', ' ')} requests right now.`}
              </Text>
              <TouchableOpacity
                onPress={() => router.push(routes.findMechanic as any)}
                className="bg-[#D30309] px-6 py-3 rounded-2xl shadow-sm flex-row items-center active:scale-95"
                activeOpacity={0.85}
              >
                <PlusIcon size={16} color="#FFFFFF" />
                <Text className="text-white font-NunitoBold text-xs ml-1.5">
                  Book a Specialist
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View>
              <View className="flex-row items-center justify-between mb-3 px-1">
                <Text className="text-xs font-NunitoBold text-slate-500">
                  Showing {orders.length} {activeTab === 'all' ? 'total' : activeTab.replace('_', ' ')} {orders.length === 1 ? 'order' : 'orders'}
                </Text>
              </View>

              {orders.map((order) => (
                <MechanicOrderCard key={order.id} order={order} />
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default MyMechanicOrders;