/**
 * hooks/core/useErrorListener.tsx
 * Displays errors published to the error store as toasts. Mount
 * <ErrorToastListener /> once, inside the root layout, next to <ToastHost />.
 *
 * To change how an error type looks (title, toast style), edit ERROR_CONFIG.
 * Titles are translation keys (errors.*Title in lib/i18n/locales).
 * Server and network errors stay on screen longer than the rest. The message,
 * the extra validation lines and the HTTP status badge come from the error.
 */
import { toast, type ToastType } from "@/components/ui/toast";
import i18n from "@/lib/i18n";
import { useErrorStore, type ErrorType } from "@/stores/core/error.store";
import type { ParseKeys } from "i18next";
import { useEffect } from "react";

const ERROR_CONFIG: Record<
  ErrorType,
  { titleKey: ParseKeys; type: ToastType }
> = {
  validation: { titleKey: "errors.validationTitle", type: "warning" },
  auth: { titleKey: "errors.authTitle", type: "warning" },
  forbidden: { titleKey: "errors.forbiddenTitle", type: "warning" },
  not_found: { titleKey: "errors.notFoundTitle", type: "info" },
  server: { titleKey: "errors.serverTitle", type: "error" },
  network: { titleKey: "errors.networkTitle", type: "error" },
  unknown: { titleKey: "errors.unknownTitle", type: "error" },
};

export function ErrorToastListener() {
  const error = useErrorStore((s) => s.error);

  useEffect(() => {
    if (!error) return;
    const config = ERROR_CONFIG[error.type] ?? ERROR_CONFIG.unknown;

    // `message` already holds the first validation error: list the rest.
    const rest = error.validationErrors
      ? Object.values(error.validationErrors).flat().slice(1)
      : [];

    toast.show({
      type: config.type,
      title: i18n.t(config.titleKey),
      message: error.message,
      details: rest.length > 0 ? rest : undefined,
      meta: error.status !== null ? String(error.status) : undefined,
      duration:
        error.type === "server" || error.type === "network" ? 5000 : 3500,
    });
    useErrorStore.getState().clearError();
  }, [error]);

  return null;
}
