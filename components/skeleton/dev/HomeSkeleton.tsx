/**
 * components/skeleton/dev/HomeSkeleton.tsx
 * Loading placeholder for the demo dashboard's profile card. Example-only.
 */
import { Skeleton } from "@/components/ui/skeleton";
import { useTheme } from "@/theme";
import React from "react";
import { View } from "react-native";

export function HomeSkeleton() {
  const { spacing } = useTheme();
  return (
    <View
      style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}
    >
      <Skeleton circle height={44} />
      <View style={{ flex: 1, gap: spacing.xs + 2 }}>
        <Skeleton width="45%" height={16} />
        <Skeleton width="70%" />
      </View>
    </View>
  );
}
