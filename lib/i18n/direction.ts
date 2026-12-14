/**
 * lib/i18n/direction.ts
 * Switches the whole layout between left-to-right and right-to-left.
 *
 * On iOS and Android the direction is fixed when the app starts, so changing
 * it needs a restart: applyDirection() stores the new direction and reports
 * that a restart is needed, and restartApp() performs it. On the web the
 * direction is a document attribute and changes immediately.
 */
import { reloadAppAsync } from "expo";
import { I18nManager, Platform } from "react-native";

/**
 * Applies the direction. Returns true when the app must restart before the
 * layout follows (native only).
 */
export function applyDirection(rtl: boolean): boolean {
  if (Platform.OS === "web") {
    if (typeof document !== "undefined") {
      document.documentElement.dir = rtl ? "rtl" : "ltr";
    }
    return false;
  }

  // Both flags: forceRTL(false) alone leaves a right-to-left device mirrored.
  I18nManager.allowRTL(rtl);
  if (I18nManager.isRTL === rtl) return false;
  I18nManager.forceRTL(rtl);
  return true;
}

/**
 * True while the layout is right-to-left. Use it for things the layout
 * cannot flip by itself, such as an absolute position measured on screen or
 * a slide animation.
 */
export function isRtlLayout(): boolean {
  if (Platform.OS === "web") {
    return typeof document !== "undefined" && document.documentElement.dir === "rtl";
  }
  return I18nManager.isRTL;
}

/** onFail runs when the platform refuses the restart. */
export function restartApp(onFail: () => void): void {
  if (Platform.OS === "web") {
    window.location.reload();
    return;
  }
  reloadAppAsync("language direction changed").catch(onFail);
}
