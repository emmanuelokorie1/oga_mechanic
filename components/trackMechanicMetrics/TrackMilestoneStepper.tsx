import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { ChevronDownIcon, ChevronUpIcon } from 'react-native-heroicons/outline';
import { CheckCircleIcon as CheckCircleIconSolid } from 'react-native-heroicons/solid';
import { OrderStatus } from './types';

interface TrackMilestoneStepperProps {
  activeMilestone: number;
  milestoneLabels: string[];
  showDetailedTimeline: boolean;
  onToggleDetailedTimeline: () => void;
  statusSteps: OrderStatus[];
}

export const TrackMilestoneStepper: React.FC<TrackMilestoneStepperProps> = ({
  activeMilestone,
  milestoneLabels,
  showDetailedTimeline,
  onToggleDetailedTimeline,
  statusSteps,
}) => {
  return (
    <View className="mx-4 mt-4 bg-white rounded-3xl p-5 border border-gray-100 shadow-xs">
      <View className="flex-row items-center justify-between mb-4">
        <Text className="text-sm font-NunitoExtraBold text-gray-900">
          Service Progress
        </Text>
        <TouchableOpacity
          onPress={onToggleDetailedTimeline}
          className="flex-row items-center py-1 px-2 rounded-lg bg-gray-50 active:opacity-70"
        >
          <Text className="text-xs font-NunitoBold text-primary-600 mr-1">
            {showDetailedTimeline ? 'Hide Details' : 'View Log'}
          </Text>
          {showDetailedTimeline ? (
            <ChevronUpIcon size={14} color="#D30309" />
          ) : (
            <ChevronDownIcon size={14} color="#D30309" />
          )}
        </TouchableOpacity>
      </View>

      {/* Stepper Bar */}
      <View className="flex-row items-center justify-between px-2">
        {milestoneLabels.map((lbl, idx) => {
          const isPast = idx < activeMilestone;
          const isCurrent = idx === activeMilestone;
          return (
            <React.Fragment key={lbl}>
              <View className="items-center z-10">
                <View
                  className={`w-8 h-8 rounded-full items-center justify-center border-2 ${
                    isPast
                      ? 'bg-emerald-500 border-emerald-500'
                      : isCurrent
                      ? 'bg-primary-500 border-primary-200 shadow-sm'
                      : 'bg-white border-gray-200'
                  }`}
                >
                  {isPast ? (
                    <CheckCircleIconSolid size={18} color="#FFFFFF" />
                  ) : (
                    <Text
                      className={`text-xs font-NunitoExtraBold ${
                        isCurrent ? 'text-white' : 'text-gray-400'
                      }`}
                    >
                      {idx + 1}
                    </Text>
                  )}
                </View>
                <Text
                  className={`text-[10px] font-NunitoBold mt-1.5 text-center ${
                    isCurrent
                      ? 'text-primary-600'
                      : isPast
                      ? 'text-gray-900'
                      : 'text-gray-400'
                  }`}
                >
                  {lbl}
                </Text>
              </View>

              {idx < milestoneLabels.length - 1 && (
                <View
                  className={`flex-1 h-0.5 mx-1 -mt-4 ${
                    idx < activeMilestone ? 'bg-emerald-500' : 'bg-gray-200'
                  }`}
                />
              )}
            </React.Fragment>
          );
        })}
      </View>

      {/* Expandable Detailed Audit Trail */}
      {showDetailedTimeline && (
        <View className="mt-5 pt-4 border-t border-gray-100">
          <Text className="text-xs font-NunitoBold text-gray-400 uppercase tracking-wider mb-3">
            Timestamp History
          </Text>
          {statusSteps.map((step, index) => (
            <View key={step.id} className="flex-row">
              <View className="items-center mr-3">
                {step.completed ? (
                  <CheckCircleIconSolid size={18} color="#10B981" />
                ) : step.active ? (
                  <View className="w-4.5 h-4.5 rounded-full border-2 border-primary-500 bg-primary-50 items-center justify-center">
                    <View className="w-1.5 h-1.5 rounded-full bg-primary-500" />
                  </View>
                ) : (
                  <View className="w-4.5 h-4.5 rounded-full border-2 border-gray-300 bg-white" />
                )}
                {index < statusSteps.length - 1 && (
                  <View
                    className={`w-0.5 flex-1 my-1 ${
                      step.completed ? 'bg-emerald-500' : 'bg-gray-200'
                    }`}
                    style={{ minHeight: 24 }}
                  />
                )}
              </View>

              <View className="flex-1 pb-2.5">
                <Text
                  className={`text-xs font-NunitoBold ${
                    step.active
                      ? 'text-primary-600'
                      : step.completed
                      ? 'text-gray-900'
                      : 'text-gray-400'
                  }`}
                >
                  {step.label}
                </Text>
                {step.timestamp && (step.completed || step.active) && (
                  <Text className="text-[11px] font-NunitoMedium text-gray-500 mt-0.5">
                    {new Date(step.timestamp).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                      hour12: true,
                    })}
                  </Text>
                )}
              </View>
            </View>
          ))}
        </View>
      )}
    </View>
  );
};

export default TrackMilestoneStepper;
