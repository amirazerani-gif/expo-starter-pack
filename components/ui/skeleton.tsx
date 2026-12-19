/**
 * components/ui/skeleton.tsx
 * ─────────────────────────────────────────────────────────────
 * A shimmering placeholder for content that is still loading.
 *
 *   <Skeleton width="60%" />                  a text-line bar
 *   <Skeleton width={120} height={16} />      any bar
 *   <Skeleton circle height={40} />           a circle (avatar)
 *   <SkeletonText lines={3} size="sm" />      several lines, last one shorter
 *
 * Props   width (default 100%), height (default one line of body text),
 *         circle, radius (a radius token name or a number), style.
 * Colors  from the theme: theme.border as the base, theme.borderStrong as
 *         the moving band.
 * Motion  every skeleton shares one animation clock, so a screen of fifty
 *         blocks runs one animation. It stops when no skeleton is mounted
 *         and when the device asks for reduced motion.
 *
 * Build a screen's loading state from these in components/skeleton.
 * ─────────────────────────────────────────────────────────────
 */
import { scaledFont, useTheme, type TextSize } from "@/theme";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useMemo, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  View,
  type DimensionValue,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from "react-native";

const SHIMMER_MS = 1200;

const progress = new Animated.Value(0);
let users = 0;
let loop: Animated.CompositeAnimation | null = null;

function retainClock() {
  if (users++ > 0) return;
  loop = Animated.loop(
    Animated.timing(progress, {
      toValue: 1,
      duration: SHIMMER_MS,
      easing: Easing.inOut(Easing.ease),
      useNativeDriver: true,
    }),
  );
  loop.start();
}

function releaseClock() {
  if (--users > 0) return;
  loop?.stop();
  loop = null;
  progress.setValue(0);
}

function useReduceMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => alive && setReduce(value))
      .catch(() => {});
    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduce,
    );
    return () => {
      alive = false;
      subscription.remove();
    };
  }, []);
  return reduce;
}

export interface SkeletonProps {
  width?: DimensionValue;
  height?: number;
  circle?: boolean;
  radius?: "xs" | "sm" | "md" | "lg" | "xl" | number;
  style?: StyleProp<ViewStyle>;
}

export function Skeleton({
  width = "100%",
  height,
  circle = false,
  radius: radiusProp,
  style,
}: SkeletonProps) {
  const { theme, radius } = useTheme();
  const reduceMotion = useReduceMotion();
  const [measured, setMeasured] = useState(0);

  useEffect(() => {
    if (reduceMotion) return;
    retainClock();
    return releaseClock;
  }, [reduceMotion]);

  const h = height ?? scaledFont("sm");
  const translateX = useMemo(
    () =>
      progress.interpolate({
        inputRange: [0, 1],
        outputRange: [-measured, measured],
      }),
    [measured],
  );
  const borderRadius = circle
    ? radius.full
    : typeof radiusProp === "number"
      ? radiusProp
      : radius[radiusProp ?? "sm"];
  const band = theme.borderStrong;

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={(e: LayoutChangeEvent) =>
        setMeasured(Math.round(e.nativeEvent.layout.width))
      }
      style={[
        {
          width: circle ? h : width,
          height: h,
          borderRadius,
          backgroundColor: theme.border,
          overflow: "hidden",
        },
        style,
      ]}
    >
      {reduceMotion || measured === 0 ? null : (
        <Animated.View
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            width: measured,
            transform: [{ translateX }],
          }}
        >
          <LinearGradient
            colors={[`${band}00`, band, `${band}00`]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{ flex: 1 }}
          />
        </Animated.View>
      )}
    </View>
  );
}

export interface SkeletonTextProps {
  lines?: number;
  /** A Text size, so the lines match the text they stand in for. */
  size?: TextSize;
  style?: StyleProp<ViewStyle>;
}

export function SkeletonText({
  lines = 3,
  size = "md",
  style,
}: SkeletonTextProps) {
  const { spacing } = useTheme();
  return (
    <View style={[{ gap: spacing.xs + 2 }, style]}>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton
          key={i}
          height={scaledFont(size)}
          width={lines > 1 && i === lines - 1 ? "60%" : "100%"}
        />
      ))}
    </View>
  );
}
