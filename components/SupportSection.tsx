import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Linking,
  Modal,
  TouchableWithoutFeedback,
} from 'react-native';
import { router } from 'expo-router';
import { ChevronRightIcon } from 'react-native-heroicons/outline';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Details } from '@/constants/data';
import { routes } from '@/constants/routes';
import { formatPhoneNumber, formatWhatsAppNumber } from '@/utils/phoneUtils';
import { showToast } from '@/utils/toastUtils';

type PendingAction = {
  title: string;
  message: string;
  confirmLabel: string;
  icon: 'phone' | 'whatsapp' | 'email';
  accentColor: string;
  onConfirm: () => void;
} | null;

const SupportSection: React.FC = () => {
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);

  const handleChatSupport = () => {
    router.push(routes.supportSuggestions as any);
  };

  const handlePhoneCall = () => {
    const dialNumber = formatPhoneNumber(Details.phone);
    setPendingAction({
      title: 'Call Support',
      message: `You are about to place a voice call to Oga Mechanic Support (${Details.phoneDisplay}).`,
      confirmLabel: 'Call Now',
      icon: 'phone',
      accentColor: '#65C466',
      onConfirm: () => {
        Linking.openURL(`tel:${dialNumber}`).catch(() => {
          showToast.error('Unable to open phone dialer');
        });
      },
    });
  };

  const handleWhatsApp = () => {
    const waDigits = formatWhatsAppNumber(Details.whatsapp || Details.phone);
    const message = encodeURIComponent('Hello Oga Mechanic Support, I need assistance.');
    const url = `https://wa.me/${waDigits}?text=${message}`;
    setPendingAction({
      title: 'Open WhatsApp',
      message: `You will leave the app to chat with Oga Mechanic Support (${Details.phoneDisplay}) on WhatsApp.`,
      confirmLabel: 'Open WhatsApp',
      icon: 'whatsapp',
      accentColor: '#25D366',
      onConfirm: () => {
        Linking.canOpenURL(url)
          .then((supported) => {
            if (supported) {
              Linking.openURL(url);
            } else {
              showToast.error('WhatsApp is not installed on this device');
            }
          })
          .catch(() => {
            showToast.error('Unable to open WhatsApp');
          });
      },
    });
  };

  const handleEmail = () => {
    const subject = encodeURIComponent('Oga Mechanic Support');
    setPendingAction({
      title: 'Send an Email',
      message: `You will leave the app to compose an email to ${Details.email}.`,
      confirmLabel: 'Open Email',
      icon: 'email',
      accentColor: '#4F46E5',
      onConfirm: () => {
        Linking.openURL(`mailto:${Details.email}?subject=${subject}`).catch(() => {
          showToast.error('No email app available on this device');
        });
      },
    });
  };

  const items = [
    {
      key: 'chat',
      title: 'Chat Support',
      subtitle: 'Visit Support Center & live chat',
      icon: 'headset' as const,
      bg: '#D30309',
      onPress: handleChatSupport,
    },
    {
      key: 'phone',
      title: Details.phoneDisplay,
      subtitle: 'Voice call support',
      icon: 'phone' as const,
      bg: '#65C466',
      onPress: handlePhoneCall,
    },
    {
      key: 'whatsapp',
      title: Details.phoneDisplay,
      subtitle: 'Message us on WhatsApp',
      icon: 'whatsapp' as const,
      bg: '#25D366',
      onPress: handleWhatsApp,
    },
    {
      key: 'email',
      title: Details.email,
      subtitle: 'Send us an email',
      icon: 'email' as const,
      bg: '#4F46E5',
      onPress: handleEmail,
    },
  ];

  return (
    <View>
      <Text className="text-sm font-NunitoBold text-gray-500 uppercase my-3 ml-1">
        Support
      </Text>
      <View className="bg-white rounded-3xl px-5 py-2 shadow-sm border border-gray-100/50">
        {items.map((item, idx) => (
          <TouchableOpacity
            key={item.key}
            onPress={item.onPress}
            activeOpacity={0.7}
            className={`flex-row items-center justify-between py-3.5 ${
              idx < items.length - 1 ? 'border-b border-gray-100' : ''
            }`}
          >
            <View className="flex-row items-center gap-4 flex-1">
              <View
                className="w-10 h-10 rounded-full items-center justify-center"
                style={{ backgroundColor: item.bg }}
              >
                <MaterialCommunityIcons name={item.icon} size={20} color="#FFFFFF" />
              </View>
              <View className="flex-1">
                <Text className="text-base font-NunitoBold text-gray-800" numberOfLines={1}>
                  {item.title}
                </Text>
                <Text className="text-xs font-NunitoMedium text-gray-400" numberOfLines={1}>
                  {item.subtitle}
                </Text>
              </View>
            </View>
            <ChevronRightIcon size={18} color="#9CA3AF" />
          </TouchableOpacity>
        ))}
      </View>

      {/* Custom Confirmation Modal */}
      <Modal
        visible={!!pendingAction}
        transparent
        statusBarTranslucent
        animationType="fade"
        onRequestClose={() => setPendingAction(null)}
      >
        <TouchableWithoutFeedback onPress={() => setPendingAction(null)}>
          <View
            className="flex-1 items-center justify-center px-6"
            style={{ backgroundColor: 'rgba(15, 23, 42, 0.55)' }}
          >
            <TouchableWithoutFeedback>
              <View
                className="w-full max-w-[340px] bg-white rounded-3xl p-6 items-center"
                style={{
                  shadowColor: '#000',
                  shadowOffset: { width: 0, height: 12 },
                  shadowOpacity: 0.2,
                  shadowRadius: 24,
                  elevation: 12,
                }}
              >
                {pendingAction && (
                  <>
                    <View
                      className="w-14 h-14 rounded-2xl items-center justify-center mb-4"
                      style={{ backgroundColor: `${pendingAction.accentColor}1A` }}
                    >
                      <MaterialCommunityIcons
                        name={pendingAction.icon}
                        size={28}
                        color={pendingAction.accentColor}
                      />
                    </View>

                    <Text className="text-lg font-NunitoExtraBold text-slate-900 text-center">
                      {pendingAction.title}
                    </Text>

                    <Text className="text-sm font-NunitoMedium text-slate-500 text-center mt-2 leading-5">
                      {pendingAction.message}
                    </Text>

                    <View className="flex-row gap-3 w-full mt-6">
                      <TouchableOpacity
                        activeOpacity={0.75}
                        onPress={() => setPendingAction(null)}
                        className="flex-1 py-3.5 rounded-2xl bg-slate-100 items-center justify-center"
                      >
                        <Text className="text-sm font-NunitoBold text-slate-700">
                          Cancel
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() => {
                          const action = pendingAction.onConfirm;
                          setPendingAction(null);
                          action();
                        }}
                        className="flex-1 py-3.5 rounded-2xl items-center justify-center"
                        style={{ backgroundColor: pendingAction.accentColor }}
                      >
                        <Text className="text-sm font-NunitoBold text-white">
                          {pendingAction.confirmLabel}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </>
                )}
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </View>
  );
};

export default React.memo(SupportSection);
