/**
 * hooks/core/useCameraAccess.ts
 * ─────────────────────────────────────────────────────────────
 * The camera permission state, as the CameraModal and ScannerModal need it.
 * (CameraModal asks for the microphone itself, only when video is used.)
 *
 *   const access = useCameraAccess();
 *   if (access.loading) return null;
 *   if (!access.granted) {
 *     return <CameraPermissionPrompt ... onRequest={access.request}
 *                                    canAskAgain={access.canAskAgain} />;
 *   }
 *
 * Returns  granted      everything asked for is allowed
 *          loading      the saved status has not been read yet
 *          canAskAgain  false once the system will not show its dialog again;
 *                       the user must use the settings
 *          request()    shows the system dialog
 * ─────────────────────────────────────────────────────────────
 */
import { useCameraPermissions } from "expo-camera";

export function useCameraAccess() {
  const [camera, requestCamera] = useCameraPermissions();

  const loading = camera === null;
  const granted = !!camera?.granted;
  const canAskAgain = camera === null || camera.granted || camera.canAskAgain;

  return { granted, loading, canAskAgain, request: requestCamera };
}
