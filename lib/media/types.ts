/**
 * lib/media/types.ts
 * What every media source of the template returns: pickMedia (gallery and
 * files), and the CameraModal for both a captured photo or video and a
 * gallery pick.
 */
export type MediaKind = "image" | "video" | "file";

export interface MediaAsset {
  /** A file URI. On native it is a temporary file; copy it to keep it. */
  uri: string;
  type: MediaKind;
  /** Images and videos only. */
  width?: number;
  /** Images and videos only. */
  height?: number;
  mimeType?: string;
  fileName?: string;
  /** Size in bytes, when the source reports it. */
  fileSize?: number;
  /** Length in seconds. Videos picked from the gallery only. */
  duration?: number;
  /** The image as base64, without a data: prefix. Only when asked for. */
  base64?: string;
}
