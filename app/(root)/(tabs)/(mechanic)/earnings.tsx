import React, { useState, useMemo, useCallback } from "react";
import { View, Text, ScrollView, TouchableOpacity, RefreshControl, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { LAYOUT } from "@/constants/units";
import { LinearGradient } from "expo-linear-gradient";
import { EyeIcon, EyeSlashIcon } from "react-native-heroicons/outline";
import { NairaCurrency } from "@/utils/useCurrencyFormatter";
import WithdrawFundsModal from "@/components/modals/WithdrawFundsModal";
import { router } from "expo-router";
import { mechanicRoutes } from "@/constants/routes";
import AnimatedPageContainer from "@/components/AnimatedPageContainer";
import { useWallet, useEarnings } from "@/hooks/useUserProfile";
import { useRepairRequests, useMechanicAnalytics } from "@/hooks/useRepairRequests";
import { WalletTransaction } from "@/lib/api/user";
import { format, isValid } from "date-fns";

const formatTransactionDate = (dateString?: string): string => {
  if (!dateString) return "";
  try {
    const d = new Date(dateString);
    if (!isValid(d)) return "";
    return format(d, "MMM dd, yyyy - h:mm a");
  } catch {
    return "";
  }
};

const TransactionRow = React.memo(({ item }: { item: WalletTransaction }) => {
  const rawAmount =
    typeof item.amount === "string"
      ? parseFloat(item.amount)
      : item.amount || 0;
  const amount = isNaN(rawAmount) ? 0 : rawAmount;
  const title =
    item.description ||
    item.reference ||
    (item.id ? `Ref: ${String(item.id).slice(0, 8)}` : "Transaction");

  return (
    <View className="flex-row items-center justify-between py-4 border-b border-gray-100">
      <View className="flex-1 mr-3">
        <Text className="font-NunitoBold text-gray-900 mb-1" numberOfLines={1}>
          {title}
        </Text>
        <Text className="text-sm text-gray-600 font-NunitoMedium">
          {formatTransactionDate(item.created_at)}
        </Text>
      </View>
      <NairaCurrency
        value={amount}
        className="text-lg font-NunitoBold text-gray-900"
      />
    </View>
  );
});

const MechanicEarnings = () => {
  const [showBalance, setShowBalance] = useState(true);
  const [showWithdrawModal, setShowWithdrawModal] = useState(false);

  const {
    data: walletResponse,
    isLoading: isWalletLoading,
    refetch: refetchWallet,
    isRefetching: isWalletRefetching,
  } = useWallet();

  const {
    data: earningsResponse,
    isLoading: isEarningsLoading,
    refetch: refetchEarnings,
    isRefetching: isEarningsRefetching,
  } = useEarnings();

  const {
    data: repairRequestsRes,
    isLoading: isRepairsLoading,
    refetch: refetchRepairs,
    isRefetching: isRepairsRefetching,
  } = useRepairRequests();

  const isLoading = isWalletLoading || isEarningsLoading || isRepairsLoading;

  const walletData = walletResponse?.data;

  // Fallback to completed repair jobs when /users/wallet/ does not include transactions
  const transactions: WalletTransaction[] = useMemo(() => {
    if (walletData?.transactions && walletData.transactions.length > 0) {
      return walletData.transactions;
    }

    const rawList: any[] = Array.isArray(repairRequestsRes)
      ? repairRequestsRes
      : Array.isArray((repairRequestsRes as any)?.data?.results)
      ? (repairRequestsRes as any).data.results
      : Array.isArray((repairRequestsRes as any)?.results)
      ? (repairRequestsRes as any).results
      : Array.isArray((repairRequestsRes as any)?.data)
      ? (repairRequestsRes as any).data
      : [];

    const completed = rawList.filter((r: any) => {
      const s = (r.status || '').toLowerCase();
      const hasVerifiedFlag =
        s === 'verify_completed' ||
        s === 'verified' ||
        !!r.verify_completed_at ||
        r.is_paid === true ||
        (r.payment_status || '').toLowerCase() === 'paid' ||
        (r.payment_status || '').toLowerCase() === 'success';

      return hasVerifiedFlag;
    });

    return completed.map((job: any) => {
      const rawCost = job.actual_cost || job.estimated_cost || 0;
      const numCost = typeof rawCost === 'string' ? parseFloat(rawCost) : rawCost;
      const vehicleDesc = [job.vehicle_make, job.vehicle_model].filter(Boolean).join(' ');
      const title = vehicleDesc
        ? `Repair: ${vehicleDesc}`
        : job.problem_description
        ? `${job.problem_description.slice(0, 32)}...`
        : 'Completed Repair Job';

      return {
        id: String(job.id),
        amount: isNaN(numCost) ? 0 : numCost,
        type: 'credit' as const,
        status: job.status,
        description: title,
        created_at: job.verify_completed_at || job.completed_at || job.updated_at || job.created_at || new Date().toISOString(),
        reference: job.payment_reference || `JOB-${String(job.id).slice(0, 8)}`,
      };
    });
  }, [walletData?.transactions, repairRequestsRes]);

  const totalBalance = useMemo(() => {
    if (!walletData?.balance) return 0;
    const parsed =
      typeof walletData.balance === "string"
        ? parseFloat(walletData.balance)
        : walletData.balance;
    return isNaN(parsed) ? 0 : parsed;
  }, [walletData?.balance]);

  const {
    data: analyticsResponse,
    refetch: refetchAnalytics,
  } = useMechanicAnalytics();

  const mechanicEarnings = earningsResponse?.data?.mechanic_earnings;
  const pendingEarned = useMemo(() => {
    const val = parseFloat(mechanicEarnings?.pending_earnings || "0");
    return isNaN(val) ? 0 : val;
  }, [mechanicEarnings?.pending_earnings]);

  const analyticsSummary = analyticsResponse?.data?.summary || analyticsResponse?.summary || {};
  const completedTasks =
    analyticsSummary.completed_repair_requests != null
      ? Number(analyticsSummary.completed_repair_requests)
      : mechanicEarnings?.completed_tasks || 0;

  const [isManualRefreshing, setIsManualRefreshing] = useState(false);

  const refetch = useCallback(async () => {
    setIsManualRefreshing(true);
    try {
      await Promise.all([refetchWallet(), refetchEarnings(), refetchRepairs(), refetchAnalytics()]);
    } finally {
      setIsManualRefreshing(false);
    }
  }, [refetchWallet, refetchEarnings, refetchRepairs, refetchAnalytics]);

  // Categorize transactions (memoized)
  const { todayTransactions, yesterdayTransactions, otherTransactions } =
    useMemo(() => {
      const today = new Date().toDateString();
      const yesterday = new Date(Date.now() - 86400000).toDateString();

      const todayList: WalletTransaction[] = [];
      const yesterdayList: WalletTransaction[] = [];
      const otherList: WalletTransaction[] = [];

      transactions.forEach((t) => {
        try {
          const d = new Date(t.created_at);
          if (isValid(d)) {
            const dateStr = d.toDateString();
            if (dateStr === today) {
              todayList.push(t);
              return;
            }
            if (dateStr === yesterday) {
              yesterdayList.push(t);
              return;
            }
          }
        } catch {}
        otherList.push(t);
      });

      return {
        todayTransactions: todayList,
        yesterdayTransactions: yesterdayList,
        otherTransactions: otherList,
      };
    }, [transactions]);

  return (
    <SafeAreaView className="flex-1 bg-white" edges={["top"]}>
      <StatusBar style="dark" />

      {/* Clean Fixed Header */}
      <View className="px-5 py-3 bg-white border-b border-gray-100 flex-row items-center justify-center">
        <Text className="text-xl font-NunitoBold text-gray-900 text-center">
          Earnings
        </Text>
      </View>

      <AnimatedPageContainer animationType="fadeInDown" duration={500} className="flex-1 bg-gray-50">
        <ScrollView
          className="flex-1 bg-gray-50"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingBottom: LAYOUT.SCROLL_PADDING_BOTTOM,
          }}
          refreshControl={
            <RefreshControl
              refreshing={isManualRefreshing}
              onRefresh={refetch}
              tintColor="#B91C1C"
              colors={["#B91C1C"]}
            />
          }
        >
          <View className="px-5 py-6">
            {/* Balance Card */}
            <LinearGradient
              colors={["#991B1B", "#B91C1C", "#DC2626"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{ borderRadius: 16 }}
              className="rounded-2xl py-8 mb-6"
            >
              <Text className="text-white text-sm font-NunitoMedium mb-2 mt-4 text-center">
                Available balance
              </Text>
              <View className="flex-row items-center justify-center mb-6">
                {showBalance ? (
                  <NairaCurrency
                    value={totalBalance}
                    className="text-white text-3xl font-NunitoBold"
                  />
                ) : (
                  <Text className="text-white text-3xl font-NunitoBold">
                    ₦******
                  </Text>
                )}
                <TouchableOpacity
                  onPress={() => setShowBalance(!showBalance)}
                  className="ml-3 p-1"
                  activeOpacity={0.7}
                >
                  {showBalance ? (
                    <EyeIcon size={20} color="white" />
                  ) : (
                    <EyeSlashIcon size={20} color="white" />
                  )}
                </TouchableOpacity>
              </View>

              <View className="flex-row items-center justify-center w-full px-6 mb-4">
                <TouchableOpacity
                  onPress={() => setShowWithdrawModal(true)}
                  className="flex-row items-center justify-center w-full border border-white/80 rounded-[.4rem] py-2.5 active:bg-white/10"
                  activeOpacity={0.8}
                >
                  <Text className="text-white font-NunitoBold text-xs">
                    Withdraw
                  </Text>
                </TouchableOpacity>
              </View>
            </LinearGradient>

            {/* Summary Cards */}
            <View className="flex-row justify-between my-4">
              <View className="bg-white p-4 rounded-xl border border-gray-200 w-[48%]">
                <Text className="text-gray-500 text-xs font-NunitoMedium mb-1">
                  Pending Earnings
                </Text>
                <NairaCurrency
                  value={pendingEarned}
                  className="text-gray-900 text-lg font-NunitoBold"
                />
              </View>
              <View className="bg-white p-4 rounded-xl border border-gray-200 w-[48%]">
                <Text className="text-gray-500 text-xs font-NunitoMedium mb-1">
                  Completed Jobs
                </Text>
                <Text className="text-gray-900 text-lg font-NunitoBold">
                  {completedTasks}
                </Text>
              </View>
            </View>

            {/* Earnings Header */}
            <View className="flex-row items-center justify-between my-4">
              <Text className="text-lg font-NunitoBold text-gray-900">
                Earnings
              </Text>
              <TouchableOpacity
                onPress={() => router.push(mechanicRoutes?.WithdrawalHistory)}
                activeOpacity={0.7}
              >
                <Text className="text-red-600 font-NunitoBold">
                  View withdrawals
                </Text>
              </TouchableOpacity>
            </View>

            {/* Earnings List */}
            {transactions.length === 0 && !isLoading ? (
              <View className="items-center justify-center py-12">
                <Text className="text-gray-500 font-NunitoMedium text-center">
                  No earnings yet
                </Text>
                <Text className="text-gray-400 font-NunitoRegular text-sm text-center mt-2">
                  Complete repair jobs to start earning
                </Text>
              </View>
            ) : (
              <>
                {/* Today Section */}
                {todayTransactions.length > 0 && (
                  <>
                    <Text className="text-base font-NunitoBold text-gray-900 mb-4">
                      Today
                    </Text>
                    {todayTransactions.map((earning, index) => (
                      <TransactionRow
                        key={`today-${earning.id || index}`}
                        item={earning}
                      />
                    ))}
                  </>
                )}

                {/* Yesterday Section */}
                {yesterdayTransactions.length > 0 && (
                  <>
                    <Text className="text-base font-NunitoBold text-gray-900 mb-4 mt-6">
                      Yesterday
                    </Text>
                    {yesterdayTransactions.map((earning, index) => (
                      <TransactionRow
                        key={`yesterday-${earning.id || index}`}
                        item={earning}
                      />
                    ))}
                  </>
                )}

                {/* Older Transactions Section */}
                {otherTransactions.length > 0 && (
                  <>
                    <Text className="text-base font-NunitoBold text-gray-900 mb-4 mt-6">
                      Previous
                    </Text>
                    {otherTransactions.map((earning, index) => (
                      <TransactionRow
                        key={`other-${earning.id || index}`}
                        item={earning}
                      />
                    ))}
                  </>
                )}

                {isLoading && (
                  <View className="py-10">
                    <ActivityIndicator size="small" color="#B91C1C" />
                  </View>
                )}
              </>
            )}
          </View>
        </ScrollView>
      </AnimatedPageContainer>

      {/* Withdraw Funds Modal */}
      <WithdrawFundsModal
        isVisible={showWithdrawModal}
        onClose={() => setShowWithdrawModal(false)}
        availableBalance={totalBalance}
      />
    </SafeAreaView>
  );
};

export default MechanicEarnings;
