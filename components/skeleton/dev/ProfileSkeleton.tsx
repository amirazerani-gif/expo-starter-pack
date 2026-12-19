/**
 * components/skeleton/dev/ProfileSkeleton.tsx
 * Loading placeholder for the demo profile form. Example-only.
 */
import { Skeleton } from "@/components/ui/skeleton";
import { controlMetrics, useTheme } from "@/theme";
import React from "react";
import { View } from "react-native";

export function ProfileSkeleton() {
  const { spacing } = useTheme();
  const { height } = controlMetrics("md");
  return (
    <View style={{ gap: spacing.md }}>
      {[0, 1, 2].map((i) => (
        <View key={i} style={{ gap: spacing.xs + 2 }}>
          <Skeleton width={90} />
          <Skeleton height={height} />
        </View>
      ))}
      <Skeleton height={height} />
    </View>
  );
}
