import React, { useEffect, useRef } from "react";
import {
  View,
  Animated,
  Image,
  StyleSheet,
  TouchableOpacity,
  StatusBar as RNStatusBar,
  Platform,
  Easing,
} from "react-native";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar as ExpoStatusBar } from "expo-status-bar";
import { LinearGradient } from "expo-linear-gradient";

interface AnimatedSplashProps {
  onAnimationEnd?: () => void;
  isReady?: boolean;
}

export default function AnimatedSplash({ onAnimationEnd, isReady = true }: AnimatedSplashProps) {
  // Exit animation
  const exitOpacity = useRef(new Animated.Value(1)).current;
  const exitScale = useRef(new Animated.Value(1)).current;

  // Calm, confident logo entrance (no bounce, no tilt)
  const logoScale = useRef(new Animated.Value(0.92)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const sheenTranslateX = useRef(new Animated.Value(-130)).current;

  // Minimalist typography reveal
  const titleTranslateY = useRef(new Animated.Value(12)).current;
  const titleOpacity = useRef(new Animated.Value(0)).current;
  const dividerScaleX = useRef(new Animated.Value(0)).current;
  const subtitleOpacity = useRef(new Animated.Value(0)).current;
  const subtitleTranslateY = useRef(new Animated.Value(6)).current;

  // Minimal bottom shimmer bar
  const loaderTranslateX = useRef(new Animated.Value(-28)).current;
  const loaderOpacity = useRef(new Animated.Value(0)).current;

  const loopsRef = useRef<Animated.CompositeAnimation[]>([]);
  const hasTriggeredExit = useRef(false);
  const onAnimationEndRef = useRef(onAnimationEnd);
  onAnimationEndRef.current = onAnimationEnd;

  const stopLoops = () => {
    loopsRef.current.forEach((loop) => loop.stop());
    loopsRef.current = [];
  };

  const triggerExit = () => {
    if (hasTriggeredExit.current) return;
    hasTriggeredExit.current = true;

    stopLoops();
    RNStatusBar.setBarStyle("dark-content", true);

    Animated.parallel([
      Animated.timing(exitOpacity, {
        toValue: 0,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(exitScale, {
        toValue: 1.04,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(() => {
      onAnimationEndRef.current?.();
    });
  };

  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});

    RNStatusBar.setBarStyle("light-content", false);
    if (Platform.OS === "android") {
      RNStatusBar.setTranslucent(true);
      RNStatusBar.setBackgroundColor("transparent", false);
    }

    // 1. Clean damped ease-out entrance for logo + single subtle metallic sheen sweep
    Animated.sequence([
      Animated.parallel([
        Animated.timing(logoScale, {
          toValue: 1,
          duration: 420,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(logoOpacity, {
          toValue: 1,
          duration: 360,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
      Animated.timing(sheenTranslateX, {
        toValue: 140,
        duration: 650,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();

    // 2. Crisp staggered typography reveal
    Animated.sequence([
      Animated.delay(180),
      Animated.parallel([
        Animated.timing(titleTranslateY, {
          toValue: 0,
          duration: 360,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(titleOpacity, {
          toValue: 1,
          duration: 320,
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.timing(dividerScaleX, {
          toValue: 1,
          duration: 300,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(subtitleOpacity, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(subtitleTranslateY, {
          toValue: 0,
          duration: 300,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
    ]).start();

    // 3. Minimal bottom loading bar
    Animated.timing(loaderOpacity, {
      toValue: 1,
      delay: 300,
      duration: 280,
      useNativeDriver: true,
    }).start();

    const loaderLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(loaderTranslateX, {
          toValue: 56,
          duration: 950,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(loaderTranslateX, {
          toValue: -28,
          duration: 0,
          useNativeDriver: true,
        }),
      ])
    );
    loopsRef.current.push(loaderLoop);
    loaderLoop.start();

    const fallbackTimer = setTimeout(() => {
      triggerExit();
    }, 3800);

    return () => {
      clearTimeout(fallbackTimer);
      stopLoops();
    };
  }, []);

  useEffect(() => {
    if (isReady) {
      const readyTimer = setTimeout(() => {
        triggerExit();
      }, 1650);

      return () => clearTimeout(readyTimer);
    }
  }, [isReady]);

  return (
    <Animated.View
      pointerEvents={hasTriggeredExit.current ? "none" : "auto"}
      style={[
        StyleSheet.absoluteFill,
        {
          zIndex: 99999,
          opacity: exitOpacity,
          transform: [{ scale: exitScale }],
        },
      ]}
    >
      <RNStatusBar barStyle="light-content" translucent backgroundColor="transparent" />
      <ExpoStatusBar style="light" />

      <LinearGradient
        colors={["#DC1820", "#C4040A", "#960207"]}
        locations={[0, 0.55, 1]}
        start={{ x: 0.2, y: 0 }}
        end={{ x: 0.8, y: 1 }}
        style={StyleSheet.absoluteFill}
      >
        <TouchableOpacity
          activeOpacity={1}
          onPress={triggerExit}
          style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
        >
          {/* Clean, Confident Logo Card with Single Subtle Sheen Sweep */}
          <Animated.View
            style={{
              width: 96,
              height: 96,
              borderRadius: 26,
              backgroundColor: "#FFFFFF",
              alignItems: "center",
              justifyContent: "center",
              overflow: "hidden",
              shadowColor: "#4A0002",
              shadowOffset: { width: 0, height: 10 },
              shadowOpacity: 0.28,
              shadowRadius: 18,
              elevation: 10,
              opacity: logoOpacity,
              transform: [{ scale: logoScale }],
            }}
          >
            <Image
              source={require("../assets/icons/box_logo.png")}
              style={{ width: 72, height: 72 }}
              resizeMode="contain"
            />
            <Animated.View
              pointerEvents="none"
              style={{
                position: "absolute",
                top: -20,
                bottom: -20,
                width: 34,
                backgroundColor: "rgba(255, 255, 255, 0.45)",
                transform: [{ translateX: sheenTranslateX }, { rotate: "22deg" }],
              }}
            />
          </Animated.View>

          {/* Minimalist Brand Typography */}
          <View style={{ alignItems: "center", marginTop: 24 }}>
            <Animated.Text
              style={{
                fontSize: 24,
                color: "#FFFFFF",
                letterSpacing: 2.2,
                textTransform: "uppercase",
                opacity: titleOpacity,
                transform: [{ translateY: titleTranslateY }],
              }}
              className="font-NunitoExtraBold"
            >
              OGA MECHANIC
            </Animated.Text>

            <Animated.View
              style={{
                width: 34,
                height: 2,
                borderRadius: 1,
                backgroundColor: "rgba(255, 255, 255, 0.4)",
                marginTop: 10,
                marginBottom: 9,
                transform: [{ scaleX: dividerScaleX }],
              }}
            />

            <Animated.Text
              style={{
                fontSize: 11,
                color: "rgba(255, 255, 255, 0.82)",
                letterSpacing: 3,
                textTransform: "uppercase",
                opacity: subtitleOpacity,
                transform: [{ translateY: subtitleTranslateY }],
              }}
              className="font-NunitoBold"
            >
              Everything Automobile
            </Animated.Text>
          </View>
        </TouchableOpacity>

        {/* Minimal bottom loading bar */}
        <Animated.View
          pointerEvents="none"
          style={{
            position: "absolute",
            bottom: Platform.OS === "ios" ? 54 : 40,
            alignSelf: "center",
            opacity: loaderOpacity,
          }}
        >
          <View
            style={{
              width: 56,
              height: 3,
              borderRadius: 99,
              backgroundColor: "rgba(255, 255, 255, 0.22)",
              overflow: "hidden",
            }}
          >
            <Animated.View
              style={{
                width: 24,
                height: 3,
                borderRadius: 99,
                backgroundColor: "rgba(255, 255, 255, 0.9)",
                transform: [{ translateX: loaderTranslateX }],
              }}
            />
          </View>
        </Animated.View>
      </LinearGradient>
    </Animated.View>
  );
}
