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
import { SafeAreaView } from "react-native-safe-area-context";
import { CheckIcon, XMarkIcon, ArrowTopRightOnSquareIcon } from "react-native-heroicons/outline";
import { Message, formatMessageTimestamp, isImageUrl, isUrl, isValidImageUri } from "@/utils/chatUtils";

interface ChatMessageProps {
  item: Message;
}

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");

const handleOpenFileUrl = (url?: string) => {
  if (!url) return;
  if (/^https?:\/\//i.test(url)) {
    Linking.openURL(url).catch(() => {});
  }
};

const ChatMessage: React.FC<ChatMessageProps> = React.memo(({ item }) => {
  const [isViewerVisible, setIsViewerVisible] = useState(false);
  const [imageLoading, setImageLoading] = useState(false);
  const [imageError, setImageError] = useState(false);

  // Extract raw text
  const rawText = typeof item.text === 'string'
    ? item.text
    : typeof (item.text as any)?.content === 'string'
    ? (item.text as any).content
    : typeof (item.text as any)?.text === 'string'
    ? (item.text as any).text
    : '';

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
        {isImageMsg && effectiveImageUrl ? (
          <View>
            <TouchableOpacity 
              activeOpacity={0.9}
              onPress={() => setIsViewerVisible(true)}
              className="relative rounded-xl overflow-hidden bg-black/10"
            >
              <Image
                source={{ uri: effectiveImageUrl }}
                className="w-56 h-56 rounded-xl"
                resizeMode="cover"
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
              animationType="fade"
              onRequestClose={() => setIsViewerVisible(false)}
            >
              <SafeAreaView className="flex-1 bg-black justify-between">
                {/* Modal Header */}
                <View className="flex-row items-center justify-between px-5 py-3 bg-black/60">
                  <TouchableOpacity
                    onPress={() => setIsViewerVisible(false)}
                    className="w-10 h-10 rounded-full bg-white/20 items-center justify-center"
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <XMarkIcon size={24} color="#FFFFFF" />
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => handleOpenFileUrl(effectiveImageUrl)}
                    className="flex-row items-center bg-white/20 px-3.5 py-2 rounded-full"
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <Text className="text-white text-xs font-semibold mr-1.5">Open in Browser</Text>
                    <ArrowTopRightOnSquareIcon size={14} color="#FFFFFF" />
                  </TouchableOpacity>
                </View>

                {/* Modal Body */}
                <View className="flex-1 items-center justify-center px-2">
                  <Image
                    source={{ uri: effectiveImageUrl }}
                    style={{ width: SCREEN_WIDTH, height: SCREEN_HEIGHT * 0.75 }}
                    resizeMode="contain"
                  />
                </View>
              </SafeAreaView>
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
          <Text
            className={`text-base leading-6 font-NunitoMedium ${
              effectiveImageUrl ? "mt-2 px-1" : ""
            } ${
              item.isSent ? "text-white" : "text-gray-800"
            }`}
          >
            {displayText}
          </Text>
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
              <Text className="text-[10px] text-red-500 italic">Failed</Text>
            ) : null}
          </View>
        )}
      </View>
    </View>
  );
});

export default ChatMessage;
