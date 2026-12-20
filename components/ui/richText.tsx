/**
 * components/ui/richText.tsx
 * ─────────────────────────────────────────────────────────────
 * Renders an HTML string (what RichTextEditor produces, or what your
 * backend sends) as native text.
 *
 *   <RichText html={post.body} />
 *   <RichText html={post.body} horizontalPadding={32} />
 *
 * Props   html              the HTML to render
 *         horizontalPadding total horizontal padding around it, so images and
 *                           blocks fit the width (default 0)
 * Style   tag styles, fonts and the body size live in
 *         lib/constants/richTextConfig.ts. Fonts come from fontFamilies
 *         (theme/typography.ts), so changing the app font changes this too.
 * Links   open through Linking. Shown blue (theme.info) and underlined.
 * Shows   bold, italic, underline, strike-through, lists, links, images,
 *         text color, font size and text alignment. Also understands
 *         <font color size>, which the editor writes, and scales the line
 *         height of text that has its own font size.
 * Engine  richTextEngineProps passes the options that react-native-render-html
 *         can no longer default under React 19. Keep it.
 * Note    the HTML is shown as received. Do not render HTML from a source
 *         you do not trust.
 * ─────────────────────────────────────────────────────────────
 */
import {
  getRichTextTagStyles,
  richTextDomVisitors,
  richTextElementModels,
  richTextEngineProps,
  richTextRenderersProps,
  richTextSystemFonts,
} from "@/lib/constants/richTextConfig";
import { useTheme } from "@/theme";
import React, { useMemo } from "react";
import { useWindowDimensions } from "react-native";
import RenderHtml from "react-native-render-html";

export interface RichTextProps {
  html: string;
  horizontalPadding?: number;
}

export function RichText({ html, horizontalPadding = 0 }: RichTextProps) {
  const { theme } = useTheme();
  const { width } = useWindowDimensions();

  const tagsStyles = useMemo(
    () =>
      getRichTextTagStyles({
        textPrimary: theme.textPrimary,
        textSecondary: theme.textSecondary,
        primary: theme.primary,
        link: theme.info,
        border: theme.border,
      }),
    [
      theme.textPrimary,
      theme.textSecondary,
      theme.primary,
      theme.info,
      theme.border,
    ],
  );
  const source = useMemo(() => ({ html }), [html]);

  return (
    <RenderHtml
      {...richTextEngineProps}
      contentWidth={width - horizontalPadding}
      source={source}
      tagsStyles={tagsStyles}
      customHTMLElementModels={richTextElementModels}
      domVisitors={richTextDomVisitors}
      systemFonts={richTextSystemFonts}
      renderersProps={richTextRenderersProps}
      defaultTextProps={{ allowFontScaling: false }}
      enableExperimentalBRCollapsing
      enableExperimentalMarginCollapsing
    />
  );
}
