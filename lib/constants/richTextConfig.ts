/**
 * lib/constants/richTextConfig.ts
 * ─────────────────────────────────────────────────────────────
 * The one file to edit to change the rich text editor and renderer.
 *
 *   RICH_TEXT_BODY_SIZE    body text size (px) in the editor and the renderer
 *   RICH_TEXT_FONT_SIZES   sizes in the editor's font size menu
 *   RICH_TEXT_COLORS       preset text colors in the editor's color picker
 *   RICH_TEXT_TOOLBAR      the buttons of the editor toolbar, in order
 *   richTextEngineProps    the renderer options that must be passed
 *                          explicitly (see the note on that constant)
 *   getRichTextTagStyles   how the renderer styles each HTML tag
 *   richTextElementModels  tags the renderer learns (<font>, which the editor
 *                          writes for colored and resized selections)
 *   richTextDomVisitors    keeps line height in step with a custom font size
 *   richTextSystemFonts    fonts the renderer may use (built from fontFamilies)
 *
 * Toolbar ids: bold, italic, underline, bullets, alignLeft, alignCenter,
 * alignRight, image, link, color, clear. "image" only shows when the editor
 * gets an `onPickImage`.
 *
 * Links are blue and underlined (the `link` color, theme.info).
 *
 * Colors of the editor content are saved in the HTML, so they are plain hex
 * values, not theme tokens. Theme colors are used for the chrome (toolbar,
 * borders) and for text with no color applied.
 * ─────────────────────────────────────────────────────────────
 */
import { fontFamilies, fontFamilyOf, palette, typography } from "@/theme";
import { Platform } from "react-native";
import {
  defaultSystemFonts,
  HTMLContentModel,
  HTMLElementModel,
  type DomVisitorCallbacks,
  type HTMLElementModelRecord,
  type MixedStyleRecord,
} from "react-native-render-html";

export type RichTextToolbarAction =
  | "bold"
  | "italic"
  | "underline"
  | "bullets"
  | "alignLeft"
  | "alignCenter"
  | "alignRight"
  | "image"
  | "link"
  | "color"
  | "clear";

export const RICH_TEXT_BODY_SIZE = 14;

export const RICH_TEXT_FONT_SIZES = [12, 14, 16, 18, 20, 24, 28, 32];

export const RICH_TEXT_COLORS: string[] = [
  palette.black,
  palette.error,
  palette.info,
  palette.success,
  palette.warning,
];

export const RICH_TEXT_TOOLBAR: RichTextToolbarAction[] = [
  "bold",
  "italic",
  "underline",
  "bullets",
  "alignLeft",
  "alignCenter",
  "alignRight",
  "image",
  "link",
  "color",
  "clear",
];

/** Every font file name of every family, so the renderer can use them all. */
export const richTextSystemFonts = [
  ...defaultSystemFonts,
  ...Object.values(fontFamilies).flatMap((family) => Object.values(family)),
];

/**
 * Options of the renderer that its own defaults used to provide.
 *
 * react-native-render-html declares its defaults through `defaultProps`, and
 * React 19 ignores `defaultProps` on function components. Without these, the
 * renderer silently turns off user agent styles (so <u> is not underlined) and
 * inline CSS (so style="color: …" and style="text-align: …" are dropped).
 * They are passed explicitly by <RichText />. Do not remove them.
 */
export const richTextEngineProps = {
  emSize: RICH_TEXT_BODY_SIZE,
  baseStyle: { fontSize: RICH_TEXT_BODY_SIZE },
  enableUserAgentStyles: true,
  enableCSSInlineProcessing: true,
  htmlParserOptions: { decodeEntities: true },
  ignoredDomTags: [] as string[],
  ignoredStyles: [] as never[],
  classesStyles: {},
  fallbackFonts: {
    "sans-serif": Platform.select({ ios: "system", default: "sans-serif" }),
    monospace: Platform.select({ ios: "Menlo", default: "monospace" }),
    serif: Platform.select({ ios: "Times New Roman", default: "serif" }),
  },
};

const lineHeightFor = (size: number) =>
  Math.round(size * typography.lineHeight);

/** The sizes of the legacy size attribute (1 to 7) of <font>, in px. */
const LEGACY_FONT_SIZES = [10, 13, 16, 18, 24, 32, 48];

/**
 * The renderer ignores tags it does not know, together with their text.
 * Browsers and the editor's WebView write <font color size>, so it is
 * registered here.
 */
export const richTextElementModels: HTMLElementModelRecord = {
  font: HTMLElementModel.fromCustomModel({
    tagName: "font",
    contentModel: HTMLContentModel.mixed,
    getMixedUAStyles: ({ attributes }) => {
      const px = LEGACY_FONT_SIZES[Number(attributes.size) - 1];
      return {
        ...(attributes.color ? { color: attributes.color } : null),
        ...(px ? { fontSize: px, lineHeight: lineHeightFor(px) } : null),
      };
    },
  }),
};

const INLINE_FONT_SIZE = /font-size\s*:\s*(\d+(?:\.\d+)?)px/i;

/**
 * A fixed line height is inherited as it is, so text with a larger font size
 * would be cropped by the body's line height. Every element with a font size
 * of its own gets a line height of the same proportion.
 */
export const richTextDomVisitors: DomVisitorCallbacks = {
  onElement(element) {
    const style = element.attribs?.style;
    if (!style || /line-height/i.test(style)) return;
    const match = INLINE_FONT_SIZE.exec(style);
    if (!match) return;
    element.attribs.style = `${style.replace(/;?\s*$/, ";")} line-height: ${lineHeightFor(Number(match[1]))}px;`;
  },
};

export interface RichTextColors {
  textPrimary: string;
  textSecondary: string;
  primary: string;
  /** Links. <RichText /> passes theme.info, the template's blue. */
  link: string;
  border: string;
}

export function getRichTextTagStyles(colors: RichTextColors): MixedStyleRecord {
  const lineHeight = lineHeightFor(RICH_TEXT_BODY_SIZE);
  const strong = {
    fontFamily: fontFamilyOf("semibold"),
    color: colors.textPrimary,
  };
  return {
    body: {
      fontFamily: fontFamilyOf(),
      fontSize: RICH_TEXT_BODY_SIZE,
      color: colors.textPrimary,
      lineHeight,
    },
    p: { marginBottom: 8 },
    strong,
    b: strong,
    em: { fontStyle: "italic" },
    i: { fontStyle: "italic" },
    // Underline and strike-through follow the text color. They are set here as
    // well as by the renderer's own tag styles so they never depend on them.
    u: { textDecorationLine: "underline" },
    ins: { textDecorationLine: "underline" },
    s: { textDecorationLine: "line-through" },
    strike: { textDecorationLine: "line-through" },
    del: { textDecorationLine: "line-through" },
    a: {
      color: colors.link,
      textDecorationLine: "underline",
      textDecorationColor: colors.link,
    },
    ul: { paddingLeft: 18, marginBottom: 8 },
    ol: { paddingLeft: 18, marginBottom: 8 },
    li: {
      marginBottom: 4,
      lineHeight,
      fontFamily: fontFamilyOf(),
      fontSize: RICH_TEXT_BODY_SIZE,
      color: colors.textPrimary,
    },
    blockquote: {
      borderLeftWidth: 3,
      borderLeftColor: colors.primary,
      paddingLeft: 12,
      paddingVertical: 6,
      marginVertical: 8,
      fontStyle: "italic",
      color: colors.textSecondary,
    },
    hr: { marginVertical: 12, backgroundColor: colors.border, height: 1 },
  };
}

export const richTextRenderersProps = {
  ul: { enableExperimentalRtl: false },
  ol: { enableExperimentalRtl: false },
};
