import React, { useState } from "react";
import { 
  View, 
  Text, 
  TouchableOpacity, 
  Image, 
  Linking, 
  Modal, 
  ActivityIndicator, 
  Dimensions 
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { CheckIcon, XMarkIcon, ArrowTopRightOnSquareIcon, ChevronRightIcon } from "react-native-heroicons/outline";
import { Message, formatMessageTimestamp, isImageUrl, isUrl, isValidImageUri, parseProductRefMessage } from "@/utils/chatUtils";
import { formatCurrency } from "@/utils/useCurrencyFormatter";
import { routes } from "@/constants/routes";
import { showToast } from "@/utils/toastUtils";
import CachedImage from "@/components/CachedImage";

interface ChatMessageProps {
  item: Message;
  onRetry?: (id: string | number) => void;
}

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");

const handleOpenFileUrl = (url?: string) => {
  if (!url) return;
  if (/^https?:\/\//i.test(url)) {
    Linking.openURL(url).catch(() => {});
  }
};

const ChatMessage: React.FC<ChatMessageProps> = React.memo(({ item, onRetry }) => {
  const insets = useSafeAreaInsets();
  const [isViewerVisible, setIsViewerVisible] = useState(false);
  const [imageLoading, setImageLoading] = useState(false);
  const [imageError, setImageError] = useState(false);

  // Extract raw text & any embedded clickable product reference card
  const rawTextOriginal = typeof item.text === 'string'
    ? item.text
    : typeof (item.text as any)?.content === 'string'
    ? (item.text as any).content
    : typeof (item.text as any)?.text === 'string'
    ? (item.text as any).text
    : '';

  const { productRef, cleanText: rawText } = parseProductRefMessage(rawTextOriginal);

  // Determine effective image URI - must be a valid loadable URI (http/https/data/file, no spaces)
  const candidateUrl = item.fileUrl && isValidImageUri(item.fileUrl)
    ? item.fileUrl
    : isImageUrl(rawText) && isValidImageUri(rawText)
    ? rawText.trim()
    : undefined;

  const effectiveImageUrl = candidateUrl;
  const isImageMsg = (item.messageType === 'image' || isImageUrl(effectiveImageUrl)) && !!effectiveImageUrl;

  // Determine if text should be displayed
  const shouldHideText =
    effectiveImageUrl &&
    (!rawText.trim() ||
      rawText.trim() === effectiveImageUrl.trim() ||
      isUrl(rawText.trim()) ||
      /^sent a(n)? image:/i.test(rawText.trim()) ||
      /^attachment:/i.test(rawText.trim()));

  const displayText = shouldHideText ? '' : rawText;

  const isOnlyImage = !!effectiveImageUrl && isImageMsg && !displayText;

  return (
    <View className={`mb-4 ${item.isSent ? "items-end" : "items-start"}`}>
      <View
        className={`max-w-[82%] rounded-2xl overflow-hidden ${
          item.isSent ? "bg-primary-500" : "bg-gray-200"
        } ${isOnlyImage ? "p-1.5" : "px-3.5 py-2.5"}`}
      >
        {productRef ? (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() =>
              router.push({
                pathname: routes.ProductDetail as any,
                params: { id: productRef.id },
              })
            }
            className={`flex-row items-center rounded-xl p-2.5 mb-2 border ${
              item.isSent
                ? "bg-white/95 border-white/40"
                : "bg-white border-gray-300/70"
            }`}
            style={{ minWidth: 235 }}
          >
            {productRef.image && isValidImageUri(productRef.image) ? (
              <CachedImage
                source={{ uri: productRef.image }}
                style={{ width: 48, height: 48, borderRadius: 8, marginRight: 10, backgroundColor: '#F3F4F6' }}
                contentFit="cover"
                recyclingKey={productRef.id}
              />
            ) : (
              <View className="w-12 h-12 rounded-lg bg-red-50 items-center justify-center mr-2.5">
                <Text className="text-base">🚗</Text>
              </View>
            )}
            <View className="flex-1 mr-1.5">
              <Text className="text-[10px] font-NunitoBold text-[#D30309] uppercase">
                {productRef.category || "Listing"}
              </Text>
              <Text className="text-xs font-NunitoExtraBold text-gray-900" numberOfLines={1}>
                {productRef.name}
              </Text>
              {productRef.price ? (
                <Text
                  className="text-xs font-NunitoExtraBold text-emerald-700 mt-0.5"
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {formatCurrency(productRef.price)}
                </Text>
              ) : null}
            </View>
            <ChevronRightIcon size={15} color="#64748B" />
          </TouchableOpacity>
        ) : null}

        {isImageMsg && effectiveImageUrl ? (
          <View>
            <TouchableOpacity 
              activeOpacity={0.9}
              onPress={() => setIsViewerVisible(true)}
              className="relative rounded-xl overflow-hidden bg-black/10"
            >
              <CachedImage
                source={{ uri: effectiveImageUrl }}
                style={{ width: 224, height: 224, borderRadius: 12 }}
                contentFit="cover"
                recyclingKey={String(item.id)}
                onLoadStart={() => setImageLoading(true)}
                onLoadEnd={() => setImageLoading(false)}
                onError={() => {
                  setImageLoading(false);
                  setImageError(true);
                }}
              />
              {imageLoading && (
                <View className="absolute inset-0 items-center justify-center bg-black/20">
                  <ActivityIndicator size="small" color="#FFFFFF" />
                </View>
              )}
              {imageError && (
                <View className="absolute inset-0 items-center justify-center bg-black/40 p-2">
                  <Text className="text-white text-xs text-center">Failed to load image</Text>
                </View>
              )}
            </TouchableOpacity>

            {/* In-app Full-screen Viewer */}
            <Modal
              visible={isViewerVisible}
              transparent={true}
              statusBarTranslucent={true}
              animationType="fade"
              onRequestClose={() => setIsViewerVisible(false)}
            >
              <View
                className="flex-1 bg-black justify-between"
                style={{
                  paddingTop: Math.max(insets.top, 48),
                  paddingBottom: Math.max(insets.bottom, 20),
                }}
              >
                {/* Modal Header */}
                <View className="flex-row items-center justify-between px-5 py-3 bg-black/60 z-10">
                  <TouchableOpacity
                    onPress={() => setIsViewerVisible(false)}
                    className="w-10 h-10 rounded-full bg-white/20 items-center justify-center"
                    hitSlop={{ top: 14, bottom: 14, left: 14, right: 14 }}
                  >
                    <XMarkIcon size={24} color="#FFFFFF" />
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => handleOpenFileUrl(effectiveImageUrl)}
                    className="flex-row items-center bg-white/20 px-3.5 py-2 rounded-full"
                    hitSlop={{ top: 14, bottom: 14, left: 14, right: 14 }}
                  >
                    <Text className="text-white text-xs font-semibold mr-1.5">Open in Browser</Text>
                    <ArrowTopRightOnSquareIcon size={14} color="#FFFFFF" />
                  </TouchableOpacity>
                </View>

                {/* Modal Body */}
                <View className="flex-1 items-center justify-center px-2">
                  <CachedImage
                    source={{ uri: effectiveImageUrl }}
                    style={{ width: SCREEN_WIDTH, height: SCREEN_HEIGHT * 0.72 }}
                    contentFit="contain"
                  />
                </View>
              </View>
            </Modal>
          </View>
        ) : (item.messageType === "file" || item.messageType === "document") && item.fileUrl ? (
          <TouchableOpacity 
            onPress={() => handleOpenFileUrl(item.fileUrl)}
            className="flex-row items-center bg-black/10 p-2 rounded-xl mb-1"
          >
            <View className="w-8 h-8 bg-black/5 rounded-full items-center justify-center mr-2">
              <Text className="text-sm">📄</Text>
            </View>
            <Text 
              className={`text-sm font-semibold underline flex-1 ${
                item.isSent ? "text-white" : "text-blue-600"
              }`}
              numberOfLines={1}
            >
              Attachment
            </Text>
          </TouchableOpacity>
        ) : null}
        
        {!!displayText && (
          <TouchableOpacity
            activeOpacity={0.95}
            onLongPress={async () => {
              try {
                await Clipboard.setStringAsync(displayText);
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                showToast.info("Copied", "Message copied to clipboard");
              } catch (_) {}
            }}
          >
            <Text
              className={`text-base leading-6 font-NunitoMedium ${
                effectiveImageUrl ? "mt-2 px-1" : ""
              } ${
                item.isSent ? "text-white" : "text-gray-800"
              }`}
            >
              {displayText}
            </Text>
          </TouchableOpacity>
        )}
      </View>
      <View className={`flex-row items-center mt-1 px-2 ${item.isSent ? "justify-end" : "justify-start"}`}>
        <Text className="text-xs text-gray-500 mr-1">{formatMessageTimestamp(item.timestamp)}</Text>
        {item.isSent && (
          <View className="flex-row items-center ml-1">
            {item.status === 'sending' && (
              <Text className="text-[10px] text-gray-400 italic">Sending...</Text>
            )}
            {(item.status === 'read' || item.is_read || item.read) ? (
              <View className="flex-row">
                <CheckIcon size={12} color="#3B82F6" />
                <CheckIcon size={12} color="#3B82F6" style={{ marginLeft: -8 }} />
              </View>
            ) : item.status === 'delivered' ? (
              <View className="flex-row">
                <CheckIcon size={12} color="#9CA3AF" />
                <CheckIcon size={12} color="#9CA3AF" style={{ marginLeft: -8 }} />
              </View>
            ) : item.status === 'sent' ? (
              <CheckIcon size={12} color="#9CA3AF" />
            ) : item.status === 'failed' ? (
              <TouchableOpacity
                onPress={() => onRetry?.(item.id)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text className="text-[10px] text-red-600 font-NunitoBold underline">
                  Failed · Tap to retry
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        )}
      </View>
    </View>
  );
});

export default ChatMessage;
