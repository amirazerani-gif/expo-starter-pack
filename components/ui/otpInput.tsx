/**
 * components/ui/otpInput.tsx
 * ─────────────────────────────────────────────────────────────
 * A verification-code input: one box per character.
 *
 *   const [code, setCode] = useState("");
 *   <OtpInput label="Code" value={code} onChange={setCode}
 *             length={6} onComplete={(c) => verify(c)} error={error} />
 *
 * Props   value, onChange (controlled), onComplete (fires once when the last
 *         character is entered), length (default 6), size (sm | md | lg),
 *         secure (show dots), numeric (default true; false allows letters),
 *         label, hint, error, disabled, autoFocus, containerStyle.
 *         The ref points at the hidden TextInput.
 * Input   one hidden field receives all typing, so deleting, pasting a whole
 *         code and the keyboard's SMS autofill work as in any input.
 * Layout  the boxes stay left to right in right-to-left languages, because a
 *         code is read that way. Box size follows controlMetrics(size).
 * ─────────────────────────────────────────────────────────────
 */
import {
  CONTROL_BORDER,
  DISABLED_OPACITY,
  controlMetrics,
  useTheme,
  type ControlSize,
  type TextSize,
} from "@/theme";
import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { Field, type TextInputRef } from "./field";
import { Text } from "./text";

export interface OtpInputProps {
  value: string;
  onChange: (value: string) => void;
  onComplete?: (value: string) => void;
  length?: number;
  size?: ControlSize;
  secure?: boolean;
  numeric?: boolean;
  label?: string;
  hint?: string;
  error?: string;
  disabled?: boolean;
  autoFocus?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
}

const TEXT_SIZE: Record<ControlSize, TextSize> = {
  sm: "md",
  md: "lg",
  lg: "xl",
};

function Caret({ height, color }: { height: number; color: string }) {
  const [opacity] = useState(() => new Animated.Value(1));
  useEffect(() => {
    const blink = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
      ]),
    );
    blink.start();
    return () => blink.stop();
  }, [opacity]);
  return (
    <Animated.View
      style={{ width: 2, height, backgroundColor: color, opacity }}
    />
  );
}

export const OtpInput = React.forwardRef<TextInputRef, OtpInputProps>(
  function OtpInput(
    {
      value,
      onChange,
      onComplete,
      length = 6,
      size = "md",
      secure = false,
      numeric = true,
      label,
      hint,
      error,
      disabled = false,
      autoFocus = false,
      containerStyle,
    },
    ref,
  ) {
    const { theme, radius } = useTheme();
    const m = controlMetrics(size);
    const [focused, setFocused] = useState(false);
    const completed = useRef(false);
    const boxHeight = m.height * 1.6;
    const boxWidth = m.height * 1.3;
    const active = Math.min(value.length, length - 1);

    useEffect(() => {
      if (value.length < length) completed.current = false;
    }, [value, length]);

    const handleChange = (text: string) => {
      const next = (numeric ? text.replace(/\D/g, "") : text).slice(0, length);
      onChange(next);
      if (next.length === length && !completed.current) {
        completed.current = true;
        onComplete?.(next);
      }
    };

    return (
      <Field
        label={label}
        hint={hint}
        error={error}
        containerStyle={containerStyle}
      >
        <View
          style={{
            height: boxHeight,
            opacity: disabled ? DISABLED_OPACITY : 1,
          }}
        >
          <View
            pointerEvents="none"
            style={{
              flexDirection: "row",
              justifyContent: "center",
              gap: m.gap,
              direction: "ltr",
            }}
          >
            {Array.from({ length }, (_, i) => {
              const char = value[i];
              const isActive = focused && !disabled && i === active;
              return (
                <View
                  key={i}
                  style={{
                    width: boxWidth,
                    height: boxHeight,
                    alignItems: "center",
                    justifyContent: "center",
                    borderWidth: CONTROL_BORDER,
                    borderRadius: radius.sm,
                    backgroundColor: theme.surface,
                    borderColor: error
                      ? theme.error
                      : isActive
                        ? theme.primary
                        : char
                          ? theme.borderStrong
                          : theme.border,
                  }}
                >
                  {char ? (
                    <Text size={TEXT_SIZE[size]} semibold>
                      {secure ? "•" : char}
                    </Text>
                  ) : isActive ? (
                    <Caret height={m.height * 0.7} color={theme.primary} />
                  ) : null}
                </View>
              );
            })}
          </View>
          <TextInput
            ref={ref}
            value={value}
            onChangeText={handleChange}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            editable={!disabled}
            autoFocus={autoFocus}
            caretHidden
            selection={{ start: value.length, end: value.length }}
            keyboardType={numeric ? "number-pad" : "default"}
            autoCapitalize={numeric ? "none" : "characters"}
            autoCorrect={false}
            textContentType="oneTimeCode"
            autoComplete="sms-otp"
            accessibilityLabel={label}
            style={[StyleSheet.absoluteFill, { opacity: 0 }]}
          />
        </View>
      </Field>
    );
  },
);
