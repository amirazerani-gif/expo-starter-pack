/**
 * hooks/core/useIsOffline.ts
 * True while the device is offline. It reads the same online state that
 * TanStack Query uses to pause requests (wired to NetInfo in
 * lib/queryClient.ts), so what the user sees always matches what the app does:
 * while this is true, queries and mutations wait instead of failing.
 *
 *   const offline = useIsOffline();
 */
import { onlineManager } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";

const subscribe = (onChange: () => void) => onlineManager.subscribe(onChange);
const getOffline = () => !onlineManager.isOnline();
// Static rendering has no connection state: assume online.
const getServerOffline = () => false;

export function useIsOffline() {
  return useSyncExternalStore(subscribe, getOffline, getServerOffline);
}
