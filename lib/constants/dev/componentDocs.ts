/**
 * lib/constants/dev/componentDocs.ts
 * The documentation text of every UI kit entry on the Home screen: title,
 * import line, description and signature. Translated text is under dev.docs. The live examples live in
 * components/dev/componentDemos.tsx, keyed by the same `id`.
 * Example-only: safe to delete with the rest of lib/constants/dev.
 *
 * To document a new component: add an entry here, and a demo with the same
 * id in components/dev/componentDemos.tsx.
 */
import type { ComponentDoc } from "@/components/dev/docSection";
import type { TFunction } from "i18next";

export const getComponentDocs = (t: TFunction): ComponentDoc[] => [
  // ─── Foundations ──────────────────────────────────────────────
  {
    id: "theme",
    group: "foundations",
    title: t("dev.docs.theme.title"),
    import: 'import { useTheme } from "@/theme";',
    description: t("dev.docs.theme.description"),
    signature: `const { theme, isDark, radius, spacing } = useTheme();

theme.primary  secondary  success  warning  error  info
theme.background  surface  border  textPrimary  textSecondary
radius   xs 6 · sm 10 · md 14 · lg 20 · xl 28 · full
spacing  xs 4 · sm 8 · md 16 · lg 24 · xl 32 · xxl 48`,
  },
  {
    id: "text",
    group: "foundations",
    title: t("dev.docs.text.title"),
    import: 'import { Text } from "@/components/ui/text";',
    description: t("dev.docs.text.description"),
    signature: `<Text
  size?:   "xs" | "sm" | "md" | "lg" | "xl" | "xxl"     // default "md"
  weight?: "regular" | "medium" | "semibold" | "bold"
  family?: a key of fontFamilies                       // default family
  medium? semibold? bold?                              // weight shortcuts
  dim?     inverse?                                    // secondary / on primary
  style?                                               // color, fontSize override
/>`,
  },
  {
    id: "sizes",
    group: "foundations",
    title: t("dev.docs.sizes.title"),
    import: 'import { controlMetrics, CONTROL_BORDER } from "@/theme";',
    description: t("dev.docs.sizes.description"),
    signature: `size?: "sm" | "md" | "lg"                  // default "md"

controlMetrics(size) -> { height, font, paddingX, icon, gap, hitSlop }
CONTROL_BORDER 1 · DISABLED_OPACITY 0.5 · PRESSED_OPACITY 0.8`,
  },

  // ─── Controls ─────────────────────────────────────────────────
  {
    id: "button",
    group: "controls",
    title: "Button",
    import: 'import { Button } from "@/components/ui/button";',
    description: t("dev.docs.button.description"),
    signature: `<Button
  title: string
  onPress: () => void
  variant?: "solid" | "outline" | "ghost" | "gradient"   // default "solid"
  size?:    "sm" | "md" | "lg"                           // default "md"
  loading? loadingTitle? disabled?
  fullWidth?: boolean                                    // default true
  leftIcon? rightIcon?: IconName
  labelColor? gradientColors? style?
/>`,
  },
  {
    id: "input",
    group: "controls",
    title: "Input",
    import: 'import { Input } from "@/components/ui/input";',
    description: t("dev.docs.input.description"),
    signature: `<Input
  label? hint? error?: string
  size?: "sm" | "md" | "lg"
  disabled?: boolean
  leftIcon? rightIcon?: IconName
  onRightIconPress?: () => void
  showPasswordToggle?: boolean
  containerStyle?
  ...TextInputProps
/>`,
  },
  {
    id: "textArea",
    group: "controls",
    title: "TextArea",
    import: 'import { TextArea } from "@/components/ui/textArea";',
    description: t("dev.docs.textArea.description"),
    signature: `<TextArea
  label? hint? error?: string
  size? disabled?
  rows?: number                              // default 4
  containerStyle?
  ...TextInputProps
/>`,
  },
  {
    id: "switch",
    group: "controls",
    title: "Switch",
    import: 'import { Switch } from "@/components/ui/switch";',
    description: t("dev.docs.switch.description"),
    signature: `<Switch
  value: boolean
  onValueChange: (value: boolean) => void
  label? hint? error?: string
  disabled? style?
/>`,
  },
  {
    id: "checkbox",
    group: "controls",
    title: "Checkbox",
    import: 'import { Checkbox } from "@/components/ui/checkbox";',
    description: t("dev.docs.checkbox.description"),
    signature: `<Checkbox
  checked: boolean
  onChange: (checked: boolean) => void
  label? hint? error?: string
  indeterminate? disabled?
  size?: "sm" | "md" | "lg"
  style?
/>`,
  },
  {
    id: "radioGroup",
    group: "controls",
    title: "RadioGroup",
    import: 'import { RadioGroup } from "@/components/ui/radioGroup";',
    description: t("dev.docs.radioGroup.description"),
    signature: `<RadioGroup<T extends string | number>
  options: { label, value: T, hint?, disabled? }[]
  value: T | null | undefined
  onChange: (value: T) => void
  label? hint? error?: string
  direction?: "vertical" | "horizontal"      // default "vertical"
  size? disabled? containerStyle?
/>`,
  },
  {
    id: "chip",
    group: "controls",
    title: "Chip",
    import: 'import { Chip } from "@/components/ui/chip";',
    description: t("dev.docs.chip.description"),
    signature: `<Chip
  label: string
  selected? disabled?
  onPress?: () => void
  onRemove?: () => void                      // shows a close icon
  leftIcon?: IconName
  size?: "sm" | "md" | "lg"
  style?
/>`,
  },
  {
    id: "socialButtons",
    group: "controls",
    title: "SocialButtons",
    import: 'import { SocialButtons } from "@/components/ui/socialButtons";',
    description: t("dev.docs.socialButtons.description"),
    signature: `<SocialButtons
  onCredential: (credential: SocialCredential) => void
  onError?: (error: unknown) => void
  disabled?: boolean
/>`,
  },
  {
    id: "otpInput",
    group: "controls",
    title: "OtpInput",
    import: 'import { OtpInput } from "@/components/ui/otpInput";',
    description: t("dev.docs.otpInput.description"),
    signature: `<OtpInput
  value: string
  onChange: (value: string) => void
  onComplete?: (value: string) => void
  length?: number  size?: "sm" | "md" | "lg"
  secure?: boolean  numeric?: boolean
  label? hint? error? disabled? autoFocus?
/>`,
  },


  // ─── Display ──────────────────────────────────────────────────
  {
    id: "card",
    group: "display",
    title: "Card",
    import: 'import { Card } from "@/components/ui/card";',
    description: t("dev.docs.card.description"),
    signature: `<Card
  bg?: string                                // default theme.surface
  gradient?: [string, string, ...string[]]
  gradientStart? gradientEnd?: { x, y }
  bordered?: boolean                         // default true
  padding?: number                           // default spacing.md
  style?
  ...ViewProps
/>`,
  },
  {
    id: "icon",
    group: "display",
    title: "Icon",
    import: 'import { Icon, type IconName } from "@/components/ui/icon";',
    description: t("dev.docs.icon.description"),
    signature: `<Icon
  name: IconName
  size?: number                              // default 18
  color?: string                             // default theme.textPrimary
/>`,
  },
  {
    id: "badge",
    group: "display",
    title: "Badge",
    import: 'import { Badge } from "@/components/ui/badge";',
    description: t("dev.docs.badge.description"),
    signature: `<Badge
  label?: string
  count?: number   max?: number              // default 99
  dot?: boolean                              // a circle, no text
  leftIcon?: IconName
  tone?:    "neutral" | "primary" | "success" | "warning" | "error" | "info"
  variant?: "soft" | "solid" | "outline"     // default "soft"
  size?:    "sm" | "md" | "lg"
  style?
/>`,
  },
  {
    id: "avatar",
    group: "display",
    title: "Avatar",
    import: 'import { Avatar } from "@/components/ui/avatar";',
    description: t("dev.docs.avatar.description"),
    signature: `<Avatar
  name?: string | null                       // for the initials
  uri?: string | null                        // the image
  size?: "sm" | "md" | "lg" | "xl" | number  // 28 36 48 64, default "md"
  status?: "online" | "away" | "busy" | "offline"
  style?
/>`,
  },
  {
    id: "skeleton",
    group: "display",
    title: "Skeleton",
    import:
      'import { Skeleton, SkeletonText } from "@/components/ui/skeleton";',
    description: t("dev.docs.skeleton.description"),
    signature: `<Skeleton width? height? circle? radius? style? />
<SkeletonText lines?: number  size?: TextSize />`,
  },
  {
    id: "list",
    group: "display",
    title: "List",
    import: 'import { List } from "@/components/ui/list";',
    description: t("dev.docs.list.description"),
    signature: `<List
  data  renderItem  keyExtractor
  isLoading?  isError?  onRefresh?: () => Promise<unknown>
  skeleton?  empty?  emptyTitle?  header?  itemHeight?
  // infinite (default)
  hasNextPage?  isFetchingNextPage?  isFetchNextPageError?  onLoadMore
  // or manual pages
  mode="pages"  page  pageCount  onPageChange  isPageLoading?
/>`,
  },
  {
    id: "refreshScrollView",
    group: "display",
    title: "RefreshScrollView",
    import:
      'import { RefreshScrollView } from "@/components/ui/refreshScrollView";',
    description: t("dev.docs.refreshScrollView.description"),
    signature: `<RefreshScrollView
  onRefresh?: () => void | Promise<unknown>
  ...ScrollView props
/>`,
  },

  // ─── Overlays ─────────────────────────────────────────────────
  {
    id: "dropdown",
    group: "overlays",
    title: "Dropdown",
    import:
      'import { Dropdown, DropdownItem, useDropdown } from "@/components/ui/dropdown";',
    description: t("dev.docs.dropdown.description"),
    signature: `<Dropdown
  label? leftIcon? size? fullWidth? triggerStyle?   // the default trigger
  trigger?: ({ open, toggle }) => ReactNode         // or your own
  align?: "left" | "right"                          // default "left"
  panelWidth?: number | "trigger"
  maxHeight?: number                                // default 320
  placement?: "auto" | "bottom" | "top"
  closeOnBackdropPress? disabled? onOpenChange? panelStyle?
>
  {node | (close) => node}
</Dropdown>

<DropdownItem label icon? selected? destructive? disabled?
              keepOpen? onPress? />                 // closes the panel by default
useDropdown() -> { close }                          // for custom rows`,
  },
  {
    id: "modal",
    group: "overlays",
    title: "Modal",
    import: 'import { Modal } from "@/components/ui/modal";',
    description: t("dev.docs.modal.description"),
    signature: `<Modal
  visible: boolean
  onClose: () => void
  variant?: "center" | "sheet" | "fullscreen" | "drawer"   // default "center"
  drawerSide?: "left" | "right"                            // drawer only
  drawerWidth?: number                                     // percent, default 80
  title?: string
  showHeader?: boolean                                     // default true
  showBackdrop?: boolean                                   // default true
  closeOnBackdropPress?: boolean                           // default true
  contentPadding?: number                                  // default spacing.md
  style?
>
  {children}
</Modal>`,
  },
  {
    id: "toast",
    group: "overlays",
    title: "Toast",
    import: 'import { toast, ToastHost } from "@/components/ui/toast";',
    description: t("dev.docs.toast.description"),
    signature: `toast.success(title, message?, extra?)
toast.error(title, message?, extra?)
toast.warning(title, message?, extra?)
toast.info(title, message?, extra?)
toast.show({ title, message?, type?, ...extra })
toast.dismiss(id?)

extra: {
  details?: string[]                         // more lines, three shown
  meta?: string                              // a badge, e.g. "422"
  action?: { label, onPress }
  duration?: number                          // ms, default 3500, 0 = sticky
}`,
  },

  // ─── Advanced ─────────────────────────────────────────────────
  {
    id: "richTextEditor",
    group: "advanced",
    title: "RichTextEditor",
    import: 'import { RichTextEditor } from "@/components/ui/richTextEditor";',
    description: t("dev.docs.richTextEditor.description"),
    signature: `<RichTextEditor
  value: string                       // the starting HTML
  onChange: (html: string) => void
  onFocus? onBlur? label? hint? error? placeholder? disabled?
  minHeight?: number                  // default 140
  onPickImage?: () => Promise<{ base64: string; mimeType?: string } | null>
  scrollViewRef?: RefObject<ScrollView | null>
  containerStyle?
/>
ref: { focus(), blur(), setContent(html) }

// buttons, font sizes, colors, body size
lib/constants/richTextConfig.ts`,
  },
  {
    id: "pickMedia",
    group: "advanced",
    title: "pickMedia",
    import: 'import { pickMedia } from "@/lib/media/pickMedia";',
    description: t("dev.docs.pickMedia.description"),
    signature: `const assets = await pickMedia({
  type?: "image" | "video" | "all" | "file"   // default "image"
  multiple?: boolean  limit?: number  // limit 0 = no limit (not for files)
  quality?: number                    // 0 to 1, default 0.8
  base64?: boolean                    // images only
  maxDuration?: number                // video, seconds
  mimeTypes?: string[]                // files only, default any
})  // MediaAsset[]  ([] if cancelled)

MediaAsset { uri, type: "image" | "video" | "file", width?, height?,
             mimeType?, fileName?, fileSize?, duration?, base64? }`,
  },
  {
    id: "mapDisplay",
    group: "advanced",
    title: "MapDisplay",
    import: 'import { MapDisplay } from "@/components/ui/mapDisplay";',
    description: t("dev.docs.mapDisplay.description"),
    signature: `<MapDisplay
  pin?: { lat, lng } | null
  center?: { lat, lng }               // default: the pin
  zoom?: number
  height?: number | "fill"            // default 200
  interactive?: boolean               // drag and zoom, default false
  editable?: boolean                  // tap or drag moves the pin
  onPinChange?: (point) => void
  pinColor?: string                   // default theme.primary
  ref: { flyTo(lat, lng) }
/>

// tile server, attribution, zooms: lib/constants/mapConfig.ts`,
  },
  {
    id: "richText",
    group: "advanced",
    title: "RichText",
    import: 'import { RichText } from "@/components/ui/richText";',
    description: t("dev.docs.richText.description"),
    signature: `<RichText
  html: string
  horizontalPadding?: number          // default 0
/>

// tag styles, fonts, renderer props
lib/constants/richTextConfig.ts`,
  },
  {
    id: "cameraModal",
    group: "advanced",
    title: "CameraModal",
    import: 'import { CameraModal } from "@/components/ui/cameraModal";',
    description: t("dev.docs.cameraModal.description"),
    signature: `<CameraModal
  visible onClose
  onCapture: (assets: MediaAsset[]) => void
  modes?: ("photo" | "video")[]       // default ["photo"]
  facing?: "back" | "front"           // default "back"
  allowFlip?: boolean                 // default true
  gallery?: boolean                   // default false
  galleryMultiple?: boolean           // default false
  preview?: boolean                   // retake or confirm, default false
  maxDuration?: number                // seconds, default 60
  quality?: number                    // 0 to 1, default 0.8
  closeOnCapture?: boolean            // default true
/>

// needs the expo-camera plugin in app.json (new native build)`,
  },
  {
    id: "scannerModal",
    group: "advanced",
    title: "ScannerModal",
    import: 'import { ScannerModal } from "@/components/ui/scannerModal";',
    description: t("dev.docs.scannerModal.description"),
    signature: `<ScannerModal
  visible onClose
  onScan: (result: { data: string; type: string }) => void
  variant?: "qr" | "barcode"          // default "qr"
  barcodeTypes?: BarcodeType[]        // override the formats
  closeOnScan?: boolean               // default true
  title? hint?
/>

// needs the expo-camera plugin in app.json (new native build)`,
  },
  {
    id: "mapPickerModal",
    group: "advanced",
    title: "MapPickerModal",
    import: 'import { MapPickerModal } from "@/components/ui/mapPickerModal";',
    description: t("dev.docs.mapPickerModal.description"),
    signature: `<MapPickerModal
  visible onClose
  onConfirm: (place: { lat, lng, address? }) => void
  initial?: { lat, lng }              // the pin starts here
  locate?: boolean                    // locate-me button, default false
  search?: boolean                    // search box, default false
  address?: boolean                   // look up an address, default false
  title?: string  pinColor?: string
/>

// locate, search and address need the expo-location plugin (new native build)`,
  },
];
