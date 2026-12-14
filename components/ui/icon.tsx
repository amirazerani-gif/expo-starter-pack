/**
 * components/ui/icon.tsx
 * Ionicons with theme defaults, plus the IconName type used by every
 * component that takes an icon prop (Button, Input, ...).
 *
 *   <Icon name="mail-outline" size={18} />
 *
 * Icons that point left or right (arrow-back, chevron-forward, ...) are
 * mirrored in right-to-left layouts, so "forward" always points the way the
 * user reads.
 */
import { isRtlLayout } from "@/lib/i18n/direction";
import { useTheme } from "@/theme";
import { Ionicons } from "@expo/vector-icons";
import type React from "react";

export type IconName = React.ComponentProps<typeof Ionicons>["name"];

type IconProps = {
  name: IconName;
  size?: number;
  /** Defaults to the primary text color. */
  color?: string;
};

const DIRECTIONAL = /(^|-)(back|forward)(-|$)/;

export function Icon({ name, size = 18, color }: IconProps) {
  const { theme } = useTheme();
  const mirrored = DIRECTIONAL.test(name) && isRtlLayout();
  return (
    <Ionicons
      name={name}
      size={size}
      color={color ?? theme.textPrimary}
      style={mirrored ? { transform: [{ scaleX: -1 }] } : undefined}
    />
  );
}
