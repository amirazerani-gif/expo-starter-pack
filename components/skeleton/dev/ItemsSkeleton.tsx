/**
 * components/skeleton/dev/ItemsSkeleton.tsx
 * Loading placeholder for the demo items list. Example-only: removed by
 * strip-example with the rest of the dev folders.
 */
import { Card } from "@/components/ui/card";
import { Skeleton, SkeletonText } from "@/components/ui/skeleton";
import { useTheme } from "@/theme";
import React from "react";
import { View } from "react-native";

export function ItemsSkeleton({ count = 4 }: { count?: number }) {
  const { spacing } = useTheme();
  return (
    <View style={{ gap: spacing.md }}>
      {Array.from({ length: count }, (_, i) => (
        <Card key={i} style={{ gap: spacing.sm }}>
          <Skeleton width="50%" height={18} />
          <SkeletonText lines={2} size="sm" />
          <Skeleton width={80} />
        </Card>
      ))}
    </View>
  );
}
