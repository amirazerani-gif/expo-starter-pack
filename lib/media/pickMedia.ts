/**
 * lib/media/pickMedia.ts
 * ─────────────────────────────────────────────────────────────
 * Opens the system gallery and returns what the user chose, in one shape
 * (MediaAsset) on every platform. No permission is needed: the system picker
 * only hands over what the user selects.
 *
 *   const [photo] = await pickMedia({ type: "image" });
 *   const many = await pickMedia({ type: "all", multiple: true, limit: 5 });
 *   if (!photo) return;                       // the user cancelled
 *
 * Options  type         "image" | "video" | "all"   (default "image")
 *          multiple     allow more than one         (default false)
 *          limit        most items when multiple; 0 or unset is no limit
 *          quality      0 to 1, images              (default 0.8)
 *          base64       add base64 to images        (default false)
 *          maxDuration  seconds, videos on iOS only; longer videos are cut
 * Returns  the chosen items, or [] when the user cancels.
 * Use      the CameraModal's gallery button calls this. For the rich text
 *          editor's onPickImage, ask for base64:
 *
 *   onPickImage={async () => {
 *     const [image] = await pickMedia({ type: "image", base64: true });
 *     return image?.base64
 *       ? { base64: image.base64, mimeType: image.mimeType }
 *       : null;
 *   }}
 *
 * Native   needs expo-image-picker (a native build after installing it).
 * ─────────────────────────────────────────────────────────────
 */
import type { MediaAsset } from "@/lib/media/types";
import * as ImagePicker from "expo-image-picker";

export interface PickMediaOptions {
  type?: "image" | "video" | "all";
  multiple?: boolean;
  limit?: number;
  quality?: number;
  base64?: boolean;
  maxDuration?: number;
}

const MEDIA_TYPES: Record<
  NonNullable<PickMediaOptions["type"]>,
  ImagePicker.MediaType[]
> = {
  image: ["images"],
  video: ["videos"],
  all: ["images", "videos"],
};

/** Turns the picker's asset into a MediaAsset. */
export function toMediaAsset(asset: ImagePicker.ImagePickerAsset): MediaAsset {
  const video = asset.type === "video" || asset.type === "pairedVideo";
  return {
    uri: asset.uri,
    type: video ? "video" : "image",
    width: asset.width,
    height: asset.height,
    mimeType: asset.mimeType,
    fileName: asset.fileName ?? undefined,
    fileSize: asset.fileSize,
    duration: asset.duration ? asset.duration / 1000 : undefined,
    base64: !video && asset.base64 ? asset.base64 : undefined,
  };
}

export async function pickMedia({
  type = "image",
  multiple = false,
  limit,
  quality = 0.8,
  base64 = false,
  maxDuration,
}: PickMediaOptions = {}): Promise<MediaAsset[]> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: MEDIA_TYPES[type],
    allowsMultipleSelection: multiple,
    selectionLimit: multiple ? (limit ?? 0) : 1,
    quality,
    base64,
    videoMaxDuration: maxDuration,
  });

  if (result.canceled) return [];
  return result.assets.map(toMediaAsset);
}
