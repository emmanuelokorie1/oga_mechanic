import React from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { PencilSquareIcon, TrashIcon, SparklesIcon } from 'react-native-heroicons/outline';
import { StarIcon, CheckCircleIcon as CheckCircleIconSolid } from 'react-native-heroicons/solid';
import { TrackOrderData } from './types';

interface TrackReviewCardProps {
  userReview: any;
  order: TrackOrderData;
  isDeleting: boolean;
  onOpenReviewModal: (initialRating?: number) => void;
  onDeleteReview: () => void;
}

export const TrackReviewCard: React.FC<TrackReviewCardProps> = ({
  userReview,
  order,
  isDeleting,
  onOpenReviewModal,
  onDeleteReview,
}) => {
  if (userReview) {
    return (
      <View className="mx-4 mt-4 bg-white rounded-3xl p-5 border border-gray-100 shadow-xs">
        <View className="flex-row items-center justify-between pb-3.5 border-b border-gray-100 mb-3.5">
          <View className="flex-row items-center flex-1 pr-2">
            <View className="w-10 h-10 rounded-2xl bg-emerald-50 items-center justify-center mr-3 border border-emerald-100">
              <CheckCircleIconSolid size={20} color="#059669" />
            </View>
            <View className="flex-1">
              <View className="flex-row items-center">
                <Text className="text-base font-NunitoExtraBold text-gray-900 mr-2">Your Review</Text>
                <View className="px-2 py-0.5 bg-emerald-50 rounded-full border border-emerald-200">
                  <Text className="text-[10px] font-NunitoBold text-emerald-700">Verified</Text>
                </View>
              </View>
              <Text className="text-xs font-NunitoMedium text-gray-400 mt-0.5">
                {userReview.created_at
                  ? new Date(userReview.created_at).toLocaleDateString(undefined, {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                    })
                  : 'Submitted'}
              </Text>
            </View>
          </View>

          {/* Edit & Delete Actions */}
          <View className="flex-row items-center">
            <TouchableOpacity
              onPress={() => onOpenReviewModal()}
              className="px-3 py-1.5 bg-gray-50 rounded-xl border border-gray-200 flex-row items-center active:scale-95"
              activeOpacity={0.7}
            >
              <PencilSquareIcon size={14} color="#374151" />
              <Text className="text-xs font-NunitoBold text-gray-700 ml-1">Edit</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                Alert.alert(
                  'Delete Review',
                  'Are you sure you want to delete your review?',
                  [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Delete', style: 'destructive', onPress: onDeleteReview },
                  ]
                );
              }}
              disabled={isDeleting}
              className="p-1.5 bg-red-50 rounded-xl border border-red-100 ml-2 active:scale-95"
              activeOpacity={0.7}
            >
              {isDeleting ? (
                <ActivityIndicator size="small" color="#DC2626" />
              ) : (
                <TrashIcon size={15} color="#DC2626" />
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* Rating score */}
        <View className="flex-row items-center justify-between mb-3 bg-amber-50/60 p-3 rounded-2xl border border-amber-200/60">
          <View className="flex-row items-center">
            <View className="flex-row items-center mr-2.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <StarIcon
                  key={star}
                  size={18}
                  color={star <= Number(userReview.rating || 0) ? '#F59E0B' : '#E2E8F0'}
                />
              ))}
            </View>
            <Text className="text-base font-NunitoExtraBold text-gray-900">
              {Number(userReview.rating || 0).toFixed(1)}
            </Text>
          </View>

          <View className="px-2.5 py-1 bg-white rounded-full border border-amber-200/80">
            <Text className="text-[11px] font-NunitoBold text-amber-800">
              {Number(userReview.rating) >= 5
                ? 'Exceptional ⭐️'
                : Number(userReview.rating) >= 4
                ? 'Very Good 👍'
                : Number(userReview.rating) >= 3
                ? 'Good 🙂'
                : 'Fair 😐'}
            </Text>
          </View>
        </View>

        {userReview.comment ? (
          <View className="bg-gray-50/80 p-3 rounded-2xl border border-gray-100">
            <Text className="text-xs font-NunitoMedium text-gray-700 leading-5 italic">
              "{userReview.comment}"
            </Text>
          </View>
        ) : null}
      </View>
    );
  }

  // Not yet reviewed: prompt to review
  return (
    <View className="mx-4 mt-4 bg-gradient-to-br from-amber-500/10 via-white to-red-500/5 rounded-3xl p-5 border border-amber-200 shadow-xs">
      <View className="flex-row items-center mb-3">
        <View className="w-10 h-10 rounded-2xl bg-amber-500/10 items-center justify-center mr-3 border border-amber-300/40">
          <SparklesIcon size={20} color="#D97706" />
        </View>
        <View className="flex-1">
          <Text className="text-sm font-NunitoExtraBold text-gray-900">
            Rate Your Experience
          </Text>
          <Text className="text-xs font-NunitoMedium text-gray-500 mt-0.5">
            Help others choose the right specialist
          </Text>
        </View>
      </View>

      {/* 5-Star Tap Row */}
      <View className="bg-white rounded-2xl p-3 border border-gray-100 flex-row items-center justify-around mb-3.5 shadow-2xs">
        {[1, 2, 3, 4, 5].map((star) => (
          <TouchableOpacity
            key={star}
            activeOpacity={0.7}
            onPress={() => onOpenReviewModal(star)}
            className="p-1 items-center active:scale-95"
          >
            <StarIcon size={30} color="#E2E8F0" />
            <Text className="text-[10px] font-NunitoBold text-gray-400 mt-1">{star}★</Text>
          </TouchableOpacity>
        ))}
      </View>

      <TouchableOpacity
        onPress={() => onOpenReviewModal(5)}
        activeOpacity={0.85}
        className="bg-primary-500 py-3.5 px-5 rounded-2xl flex-row items-center justify-center shadow-xs"
      >
        <StarIcon size={16} color="#FFFFFF" />
        <Text className="text-white font-NunitoBold text-sm ml-2">
          Write a Review
        </Text>
      </TouchableOpacity>
    </View>
  );
};

export default TrackReviewCard;
