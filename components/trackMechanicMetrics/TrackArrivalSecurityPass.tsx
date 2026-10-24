import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import {
  ShieldCheckIcon,
  DocumentDuplicateIcon,
  ArrowTopRightOnSquareIcon,
} from 'react-native-heroicons/outline';
import { CheckCircleIcon as CheckCircleIconSolid } from 'react-native-heroicons/solid';

interface TrackArrivalSecurityPassProps {
  isOtpVerified: boolean;
  otpCode: string | number | undefined;
  isCopied: boolean;
  onCopy: (text: string) => void;
  onEnlarge: () => void;
  getOtpDisplayValue: (otp: string | number | undefined) => string;
}

export const TrackArrivalSecurityPass: React.FC<TrackArrivalSecurityPassProps> = ({
  isOtpVerified,
  otpCode,
  isCopied,
  onCopy,
  onEnlarge,
  getOtpDisplayValue,
}) => {
  const displayOtp = getOtpDisplayValue(otpCode);

  return (
    <View className="mx-4 mt-3 bg-white rounded-3xl p-5 border border-indigo-100 shadow-xs">
      <View className="flex-row items-center justify-between pb-3 border-b border-gray-100">
        <View className="flex-row items-center">
          <View className="w-8 h-8 rounded-xl bg-indigo-50 items-center justify-center mr-2.5 border border-indigo-100">
            <ShieldCheckIcon size={18} color="#4F46E5" />
          </View>
          <View>
            <Text className="text-xs font-NunitoExtraBold text-gray-900">
              Arrival Security Pass
            </Text>
            <Text className="text-[10px] font-NunitoMedium text-gray-400">
              {isOtpVerified ? 'Verified by specialist' : 'Share with specialist on arrival'}
            </Text>
          </View>
        </View>

        {isOtpVerified ? (
          <View className="flex-row items-center bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
            <CheckCircleIconSolid size={12} color="#059669" />
            <Text className="text-[10px] font-NunitoBold text-emerald-700 ml-1">VERIFIED</Text>
          </View>
        ) : (
          <View className="bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200">
            <Text className="text-[10px] font-NunitoBold text-amber-700">REQUIRED</Text>
          </View>
        )}
      </View>

      {/* Monospaced Digit Boxes */}
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={onEnlarge}
        className="py-4 items-center"
      >
        <View className="flex-row space-x-2 gap-2">
          {displayOtp.split('').map((digit, i) => (
            <View
              key={i}
              className={`w-11 h-14 ${
                isOtpVerified
                  ? 'bg-emerald-50/70 border-emerald-300'
                  : 'bg-slate-50 border-slate-200 shadow-2xs'
              } border rounded-2xl items-center justify-center`}
            >
              <Text
                className={`text-2xl font-NunitoExtraBold ${
                  isOtpVerified ? 'text-emerald-700' : 'text-gray-900'
                }`}
              >
                {digit}
              </Text>
            </View>
          ))}
        </View>

        {/* Copy & Enlarge actions */}
        <View className="flex-row items-center mt-3.5 space-x-2 gap-2">
          <TouchableOpacity
            onPress={() => onCopy(displayOtp)}
            className={`px-3 py-1.5 rounded-xl border flex-row items-center ${
              isCopied ? 'bg-emerald-50 border-emerald-200' : 'bg-gray-50 border-gray-200'
            }`}
            activeOpacity={0.7}
          >
            <DocumentDuplicateIcon size={14} color={isCopied ? '#059669' : '#4B5563'} />
            <Text className={`text-xs font-NunitoBold ml-1.5 ${isCopied ? 'text-emerald-700' : 'text-gray-700'}`}>
              {isCopied ? 'Copied' : 'Copy Code'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={onEnlarge}
            className="px-3 py-1.5 rounded-xl border border-gray-200 bg-gray-50 flex-row items-center"
            activeOpacity={0.7}
          >
            <ArrowTopRightOnSquareIcon size={14} color="#4B5563" />
            <Text className="text-xs font-NunitoBold text-gray-700 ml-1.5">
              Enlarge Code
            </Text>
          </TouchableOpacity>
        </View>
      </TouchableOpacity>

      <Text className="text-[11px] font-NunitoMedium text-gray-400 text-center px-4">
        {isOtpVerified
          ? 'Your specialist verified this code upon arrival. Work is officially underway.'
          : 'Give this 6-digit PIN to the mechanic once they arrive in person so they can confirm start.'}
      </Text>
    </View>
  );
};

export default TrackArrivalSecurityPass;
