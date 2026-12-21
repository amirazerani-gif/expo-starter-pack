/**
 * lib/media/pickMedia.ts
 * ─────────────────────────────────────────────────────────────
 * One function to pick images, videos or files. It returns what the user
 * chose in one shape (MediaAsset) on every platform. No permission is
 * needed: the system picker only hands over what the user selects.
 *
 *   const [photo] = await pickMedia({ type: "image" });
 *   const many = await pickMedia({ type: "all", multiple: true, limit: 5 });
 *   const [pdf] = await pickMedia({ type: "file", mimeTypes: ["application/pdf"] });
 *   if (!photo) return;                       // the user cancelled
 *
 * Options  type         "image" | "video" | "all" | "file"  (default "image")
 *                       image, video and all open the photo gallery ("all"
 *                       is images and videos); file opens the system file
 *                       browser.
 *          multiple     allow more than one         (default false)
 *          limit        most items when multiple; 0 or unset is no limit.
 *                       Not applied to files: the file browser has no limit,
 *                       so slice the result.
 *          quality      0 to 1, images              (default 0.8)
 *          base64       add base64 to images        (default false)
 *          maxDuration  seconds, videos on iOS only; longer videos are cut
 *          mimeTypes    files only: which types can be chosen, such as
 *                       ["application/pdf"] or ["image/*"]. Default: any.
 * Returns  the chosen items, or [] when the user cancels. A file has
 *          type "file", a fileName, fileSize and mimeType, and no size in
 *          pixels. Its uri is a copy in the app's cache.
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
 * Native   needs expo-image-picker for the gallery and expo-document-picker
 *          for files (a native build after installing them).
 * ─────────────────────────────────────────────────────────────
 */
import type { MediaAsset } from "@/lib/media/types";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";

export interface PickMediaOptions {
  type?: "image" | "video" | "all" | "file";
  multiple?: boolean;
  limit?: number;
  quality?: number;
  base64?: boolean;
  maxDuration?: number;
  mimeTypes?: string[];
}

const MEDIA_TYPES: Record<
  Exclude<NonNullable<PickMediaOptions["type"]>, "file">,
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

function toFileAsset(asset: DocumentPicker.DocumentPickerAsset): MediaAsset {
  return {
    uri: asset.uri,
    type: "file",
    mimeType: asset.mimeType,
    fileName: asset.name,
    fileSize: asset.size,
  };
}

export async function pickMedia({
  type = "image",
  multiple = false,
  limit,
  quality = 0.8,
  base64 = false,
  maxDuration,
  mimeTypes,
}: PickMediaOptions = {}): Promise<MediaAsset[]> {
  if (type === "file") {
    const result = await DocumentPicker.getDocumentAsync({
      type: mimeTypes && mimeTypes.length > 0 ? mimeTypes : "*/*",
      multiple,
      copyToCacheDirectory: true,
    });
    if (result.canceled) return [];
    return result.assets.map(toFileAsset);
  }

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
