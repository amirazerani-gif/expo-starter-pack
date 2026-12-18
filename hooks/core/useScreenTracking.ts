/**
 * hooks/core/useScreenTracking.ts
 * Sends a screen view whenever the route changes. Mounted once in the root
 * layout. Only the path is sent, never the query string or params.
 */
import { analytics } from "@/lib/analytics";
import { usePathname } from "expo-router";
import { useEffect } from "react";

export function useScreenTracking() {
  const pathname = usePathname();
  useEffect(() => {
    analytics.screen(pathname);
  }, [pathname]);
}
