/**
 * components/ui/richTextEditor.tsx
 * ─────────────────────────────────────────────────────────────
 * A rich text editor for forms. It runs in a WebView (react-native-pell-rich-
 * editor) and produces an HTML string. Show that HTML with <RichText />.
 *
 *   const [html, setHtml] = useState("");
 *   <RichTextEditor label="Description" value={html} onChange={setHtml}
 *                   placeholder="Write something" error={error} />
 *
 *   // inside a form screen, so the caret stays above the keyboard
 *   const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
 *   <RefreshScrollView ref={scrollRef}>
 *     <RichTextEditor scrollViewRef={scrollRef} ... />
 *   </RefreshScrollView>
 *
 *   // images: the editor does not pick them, you do
 *   <RichTextEditor onPickImage={async () => {
 *     const result = await ImagePicker.launchImageLibraryAsync({
 *       mediaTypes: ["images"], quality: 0.6, base64: true });
 *     const asset = result.assets?.[0];
 *     return asset?.base64
 *       ? { base64: asset.base64, mimeType: asset.mimeType ?? undefined }
 *       : null;
 *   }} ... />
 *
 * Props   value        the starting HTML. After mount the editor owns the
 *                      content; use the ref's setContent to replace it
 *         onChange     called with the HTML on every edit
 *         onFocus, onBlur, label, hint, error, placeholder, disabled,
 *         minHeight (default 140), containerStyle
 *         onPickImage  returns { base64, mimeType? } or null. The image
 *                      button shows only when this is passed
 *         scrollViewRef  the ScrollView that hosts the editor. Needed only
 *                      for the caret to scroll above the keyboard
 * Ref     { focus(), blur(), setContent(html) }
 * Config  toolbar buttons, font sizes, preset colors and the body size are in
 *         lib/constants/richTextConfig.ts
 * Style   a font size or color picked with text selected changes the
 *         selection; picked with only a caret, it applies to what you type
 *         next, even if you leave the editor (to use the size menu, say) and
 *         tap back at the same spot. Tapping somewhere else starts from that
 *         spot's own style.
 * Look    border, radius, label and error follow Input; the toolbar uses the
 *         theme colors. The WebView writes in the system font, so the editor
 *         looks slightly different from <RichText />, which uses the app font.
 * Images  are inserted as base64 inside the HTML, which makes it large. In a
 *         real app, upload the image in onPickImage and return nothing, or
 *         swap the src before saving.
 * Native  needs react-native-pell-rich-editor and react-native-webview, so a
 *         new native build after installing them.
 * ─────────────────────────────────────────────────────────────
 */
import { Dropdown, DropdownItem } from "@/components/ui/dropdown";
import { Field, useFieldBox } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { Input } from "@/components/ui/input";
import { RichTextLinkDialog } from "@/components/ui/richTextLinkDialog";
import {
  RICH_TEXT_BODY_SIZE,
  RICH_TEXT_COLORS,
  RICH_TEXT_FONT_SIZES,
  RICH_TEXT_TOOLBAR,
  type RichTextToolbarAction,
} from "@/lib/constants/richTextConfig";
import { isRtlLayout } from "@/lib/i18n/direction";
import { useTheme } from "@/theme";
import React, {
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import {
  Pressable,
  View,
  type ScrollView,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import {
  RichEditor,
  RichToolbar,
  actions,
} from "react-native-pell-rich-editor";

export interface RichTextImage {
  base64: string;
  /** Default image/jpeg. */
  mimeType?: string;
}

export interface RichTextEditorRef {
  focus: () => void;
  blur: () => void;
  /** Replaces the whole content. */
  setContent: (html: string) => void;
}

export interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  onFocus?: () => void;
  onBlur?: () => void;
  label?: string;
  hint?: string;
  error?: string;
  placeholder?: string;
  disabled?: boolean;
  minHeight?: number;
  onPickImage?: () => Promise<RichTextImage | null>;
  scrollViewRef?: React.RefObject<React.ComponentRef<typeof ScrollView> | null>;
  containerStyle?: StyleProp<ViewStyle>;
}

const TOOLBAR_HEIGHT = 44;
const ITEM_SIZE = 32;
const ICON_SIZE = 18;
const SWATCH_SIZE = 24;
const CARET_CLEARANCE = 120;
const IMAGE_SCROLL_DELAY = 350;
const COLOR_TOGGLE = "colorToggle";
const HEX = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;

const TOOLBAR_ACTIONS: Record<RichTextToolbarAction, string> = {
  bold: actions.setBold,
  italic: actions.setItalic,
  underline: actions.setUnderline,
  bullets: actions.insertBulletsList,
  alignLeft: actions.alignLeft,
  alignCenter: actions.alignCenter,
  alignRight: actions.alignRight,
  image: actions.insertImage,
  link: actions.insertLink,
  color: COLOR_TOGGLE,
  clear: actions.removeFormat,
};

// Runs inside the WebView.
//
// With a selection, the style is applied to it. With only a caret there is
// nothing to style yet, so a "holder" is put at the caret: a span with a
// zero-width space, and the caret goes inside it. Whatever is typed next lands
// in the span and carries the style.
//
// The holder has to survive the editor losing focus. The size menu is a modal,
// which takes focus away from the WebView, and a WebView may drop or move its
// selection when that happens. So a small piece of state lives in the page:
//   last  the last caret seen inside the editor, restored when the selection
//         is gone by the time a style is picked
//   span  the holder that has not been typed into yet. When the caret comes
//         back to the spot where the holder is (a tap on the same place), it
//         is moved inside the holder. A caret anywhere else drops the holder.
// The final 'input' event makes the library save the selection and report the
// new HTML.
const styleRuntime = `
    var ZWSP = '\\u200B';
    var root = document.querySelector('[contenteditable="true"]');
    if (!root) return;

    var isHolder = function(span) {
      return !!span && span.isConnected && span.textContent === ZWSP;
    };
    var touches = function(range, span) {
      var node = range.startContainer;
      var offset = range.startOffset;
      if (span.contains(node)) return true;
      if (node === span.parentNode) {
        var index = Array.prototype.indexOf.call(node.childNodes, span);
        return offset === index || offset === index + 1;
      }
      if (node.nodeType === 3 && node === span.previousSibling) {
        return offset === node.length;
      }
      if (node.nodeType === 3 && node === span.nextSibling) {
        return offset === 0;
      }
      return false;
    };
    var enter = function(span) {
      var caret = document.createRange();
      caret.setStart(span.firstChild, 1);
      caret.collapse(true);
      var current = window.getSelection();
      current.removeAllRanges();
      current.addRange(caret);
    };

    var state = window.__richTextStyle;
    if (!state) {
      state = window.__richTextStyle = { span: null, last: null };
      document.addEventListener('selectionchange', function() {
        var current = window.getSelection();
        if (!current.rangeCount) return;
        var range = current.getRangeAt(0);
        if (!root.contains(range.commonAncestorContainer)) return;
        state.last = range.cloneRange();
        var span = state.span;
        if (!span) return;
        if (!isHolder(span)) { state.span = null; return; }
        if (!range.collapsed || span.contains(range.startContainer)) return;
        if (touches(range, span)) {
          enter(span);
        } else {
          span.parentNode.removeChild(span);
          state.span = null;
        }
      });
    }
`;

// Starts the caret tracking when the editor loads, so the last caret is known
// even if the WebView loses its selection before the first style is picked.
const trackCaretScript = `
  (function() {
${styleRuntime}
  })();
`;

const applyStyleScript = (
  property: "fontSize" | "color",
  value: string,
  onSelection: string,
) => `
  (function() {
${styleRuntime}
    var selection = window.getSelection();
    var range = selection.rangeCount ? selection.getRangeAt(0) : null;
    if (!range || !root.contains(range.commonAncestorContainer)) {
      var saved = state.last && root.contains(state.last.commonAncestorContainer)
        ? state.last.cloneRange()
        : null;
      root.focus();
      if (saved) {
        selection.removeAllRanges();
        selection.addRange(saved);
      } else {
        selection.selectAllChildren(root);
        selection.collapseToEnd();
      }
      range = selection.getRangeAt(0);
    }

    if (!range.collapsed) {
      ${onSelection}
    } else {
      var holder = isHolder(state.span) && touches(range, state.span)
        ? state.span
        : null;
      if (!holder) {
        var node = range.startContainer;
        var parent = node.nodeType === 3 ? node.parentNode : node;
        if (parent.tagName === 'SPAN' && parent.textContent === ZWSP) {
          holder = parent;
        }
      }
      if (!holder) {
        holder = document.createElement('span');
        holder.appendChild(document.createTextNode(ZWSP));
        range.insertNode(holder);
      }
      holder.style.${property} = '${value}';
      state.span = holder;
      enter(holder);
    }
    root.dispatchEvent(new Event('input', { bubbles: true }));
  })();
`;

const fontSizeScript = (px: number) =>
  applyStyleScript(
    "fontSize",
    `${px}px`,
    `
      document.execCommand('fontSize', false, '7');
      var fontElements = document.getElementsByTagName('font');
      for (var i = 0; i < fontElements.length; i++) {
        if (fontElements[i].size === '7') {
          fontElements[i].removeAttribute('size');
          fontElements[i].style.fontSize = '${px}px';
        }
      }
    `,
  );

const colorScript = (color: string) =>
  applyStyleScript(
    "color",
    color,
    `document.execCommand('foreColor', false, '${color}');`,
  );

// The zero-width spaces and the empty spans left by a style that was set but
// never typed with are editor bookkeeping, so they stay out of the saved HTML.
const cleanHtml = (html: string) => {
  let out = html.replace(/\u200B/g, "");
  let previous: string;
  do {
    previous = out;
    out = out.replace(/<span style="[^"]*"><\/span>/g, "");
  } while (out !== previous);
  return out;
};

// execCommand does not fire 'input', so the library's height recalculation
// never runs for an inserted image. Firing it from the image's onload (not
// right after the insert) also avoids measuring before the image has decoded.
const buildImageHtml = (mime: string, base64: string) => `
<img
  src="data:${mime};base64,${base64}"
  style="max-width: 100%; height: auto; display: block; margin-top: 8px; border-radius: 8px;"
  onload="this.dispatchEvent(new Event('input', { bubbles: true }));"
/><br/>
`;

export const RichTextEditor = React.forwardRef<
  RichTextEditorRef,
  RichTextEditorProps
>(function RichTextEditor(
  {
    value,
    onChange,
    onFocus,
    onBlur,
    label,
    hint,
    error,
    placeholder,
    disabled = false,
    minHeight = 140,
    onPickImage,
    scrollViewRef,
    containerStyle,
  },
  ref,
) {
  const { theme, radius, spacing } = useTheme();
  const { t } = useTranslation();
  const editorRef = useRef<RichEditor>(null);
  const containerRef = useRef<React.ComponentRef<typeof View>>(null);
  const heightRef = useRef(minHeight);
  const scrollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [focused, setFocused] = useState(false);
  const [editorHeight, setEditorHeight] = useState(minHeight);
  const [linkOpen, setLinkOpen] = useState(false);
  const [fontSize, setFontSize] = useState<number>(RICH_TEXT_BODY_SIZE);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [color, setColor] = useState<string | null>(null);
  const [hexInput, setHexInput] = useState("");

  const box = useFieldBox({ error, focused, disabled });
  const hasImage = !!onPickImage;
  const hexValid = HEX.test(hexInput.trim());
  const rtl = isRtlLayout();

  useImperativeHandle(
    ref,
    () => ({
      focus: () => editorRef.current?.focusContentEditor(),
      blur: () => editorRef.current?.blurContentEditor(),
      setContent: (html) => editorRef.current?.setContentHTML(html),
    }),
    [],
  );

  useEffect(
    () => () => {
      if (scrollTimer.current) clearTimeout(scrollTimer.current);
    },
    [],
  );

  const toolbarActions = useMemo(
    () =>
      RICH_TEXT_TOOLBAR.filter((id) => id !== "image" || hasImage).map(
        (id) => TOOLBAR_ACTIONS[id],
      ),
    [hasImage],
  );

  const editorStyle = useMemo(
    () => ({
      backgroundColor: theme.surface,
      color: theme.textPrimary,
      placeholderColor: theme.textTertiary,
      contentCSSText: `
        font-size: ${RICH_TEXT_BODY_SIZE}px;
        padding: 12px;
        font-family: -apple-system, sans-serif;
        min-height: ${minHeight}px;
        direction: ${rtl ? "rtl" : "ltr"};
      `,
    }),
    [theme.surface, theme.textPrimary, theme.textTertiary, minHeight, rtl],
  );

  // Scrolls the host ScrollView so a Y offset inside the editor's WebView is
  // visible above the keyboard. Used for caret tracking and after an image.
  const scrollToEditorOffset = (offsetInEditor: number) => {
    const scroll = scrollViewRef?.current;
    const container = containerRef.current;
    if (!scroll || !container) return;

    container.measureLayout(
      scroll,
      (_x, containerY) => {
        scroll.scrollTo({
          y: Math.max(containerY + offsetInEditor - CARET_CLEARANCE, 0),
          animated: true,
        });
      },
      () => {},
    );
  };

  const handleHeightChange = (height: number) => {
    const next = Math.max(minHeight, height);
    heightRef.current = next;
    // Ignore sub-pixel jitter.
    setEditorHeight((prev) => (Math.abs(next - prev) > 1 ? next : prev));
  };

  const handleAddImage = async () => {
    if (!onPickImage) return;
    const image = await onPickImage();
    if (!image?.base64) return;

    editorRef.current?.insertHTML(
      buildImageHtml(image.mimeType ?? "image/jpeg", image.base64),
    );
    if (scrollTimer.current) clearTimeout(scrollTimer.current);
    scrollTimer.current = setTimeout(
      () => scrollToEditorOffset(heightRef.current),
      IMAGE_SCROLL_DELAY,
    );
  };

  const applyFontSize = (px: number) => {
    setFontSize(px);
    editorRef.current?.commandDOM(fontSizeScript(px));
    editorRef.current?.focusContentEditor();
  };

  const applyColor = (value: string) => {
    const hex = value.trim();
    if (!HEX.test(hex)) return;
    const valid = hex.startsWith("#") ? hex : `#${hex}`;
    editorRef.current?.commandDOM(colorScript(valid));
    editorRef.current?.focusContentEditor();
    setColor(valid);
    setPickerOpen(false);
    setHexInput("");
  };

  const swatchColor = color ?? theme.textPrimary;
  const showPicker = pickerOpen && !disabled;

  return (
    <Field
      label={label}
      hint={hint}
      error={error}
      containerStyle={containerStyle}
    >
      <View
        ref={containerRef}
        collapsable={false}
        style={[box, { flexDirection: "column", overflow: "hidden" }]}
      >
        {/* The toolbar re-renders only when `style` changes identity, so this
            object is created on every render on purpose: it keeps the color
            indicator current. Do not memoize it. */}
        <RichToolbar
          editor={editorRef}
          actions={toolbarActions}
          disabled={disabled}
          iconMap={{
            [COLOR_TOGGLE]: () => (
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 2,
                  paddingHorizontal: 6,
                  paddingVertical: 4,
                  borderRadius: radius.full,
                  borderWidth: 1,
                  borderColor: theme.border,
                  backgroundColor: pickerOpen
                    ? theme.backgroundSecondary
                    : "transparent",
                }}
              >
                <View
                  style={{
                    width: 12,
                    height: 12,
                    borderRadius: 6,
                    backgroundColor: swatchColor,
                    borderWidth: 1,
                    borderColor: theme.borderStrong,
                  }}
                />
                <Icon
                  name={pickerOpen ? "chevron-up" : "chevron-down"}
                  size={12}
                  color={theme.textSecondary}
                />
              </View>
            ),
          }}
          colorToggle={() => setPickerOpen((open) => !open)}
          onPressAddImage={handleAddImage}
          onInsertLink={() => setLinkOpen(true)}
          style={{
            backgroundColor: theme.background,
            borderBottomWidth: 1,
            borderBottomColor: theme.border,
            height: TOOLBAR_HEIGHT,
            paddingTop: (TOOLBAR_HEIGHT - ITEM_SIZE) / 2,
          }}
          flatContainerStyle={{ paddingHorizontal: spacing.sm }}
          itemStyle={{
            minWidth: ITEM_SIZE,
            height: ITEM_SIZE,
            borderRadius: radius.xs,
            alignItems: "center",
            justifyContent: "center",
            marginRight: 6,
          }}
          iconTint={theme.textSecondary}
          selectedIconTint={theme.textInverse}
          disabledIconTint={theme.textTertiary}
          selectedButtonStyle={{
            backgroundColor: theme.primary,
            borderRadius: radius.xs,
          }}
          unselectedButtonStyle={{ backgroundColor: "transparent" }}
          iconSize={ICON_SIZE}
        />

        {showPicker ? (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: spacing.sm,
              backgroundColor: theme.background,
              paddingHorizontal: spacing.md,
              paddingVertical: spacing.sm,
              borderBottomWidth: 1,
              borderBottomColor: theme.border,
            }}
          >
            {RICH_TEXT_COLORS.map((c) => (
              <Pressable
                key={c}
                onPress={() => applyColor(c)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={`${t("richText.textColor")} ${c}`}
                style={{
                  width: SWATCH_SIZE,
                  height: SWATCH_SIZE,
                  borderRadius: SWATCH_SIZE / 2,
                  backgroundColor: c,
                  borderWidth: 1,
                  borderColor: theme.borderStrong,
                }}
              />
            ))}

            <View
              style={{
                width: 1,
                height: 20,
                backgroundColor: theme.border,
                marginHorizontal: spacing.xs,
              }}
            />

            <View
              style={{
                flex: 1,
                flexDirection: "row",
                alignItems: "center",
                gap: spacing.xs,
              }}
            >
              <Input
                size="sm"
                containerStyle={{ flex: 1 }}
                value={hexInput}
                onChangeText={setHexInput}
                placeholder="#HEX"
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={7}
                returnKeyType="done"
                onSubmitEditing={() => applyColor(hexInput)}
                accessibilityLabel={t("richText.textColor")}
              />
              <Pressable
                onPress={() => applyColor(hexInput)}
                disabled={!hexValid}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={t("richText.applyColor")}
                accessibilityState={{ disabled: !hexValid }}
              >
                <Icon
                  name="checkmark"
                  size={ICON_SIZE}
                  color={hexValid ? theme.primary : theme.textTertiary}
                />
              </Pressable>
            </View>
          </View>
        ) : null}

        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            paddingHorizontal: spacing.sm,
            paddingVertical: spacing.xs,
            backgroundColor: theme.background,
            borderBottomWidth: 1,
            borderBottomColor: theme.border,
          }}
        >
          <Dropdown
            size="sm"
            leftIcon="text-outline"
            label={`${fontSize}px`}
            panelWidth={140}
            disabled={disabled}
          >
            {RICH_TEXT_FONT_SIZES.map((px) => (
              <DropdownItem
                key={px}
                label={`${px}px`}
                selected={px === fontSize}
                onPress={() => applyFontSize(px)}
              />
            ))}
          </Dropdown>
        </View>

        <RichEditor
          ref={editorRef}
          initialContentHTML={value}
          editorInitializedCallback={() =>
            editorRef.current?.commandDOM(trackCaretScript)
          }
          onChange={(html) => onChange(cleanHtml(html))}
          onFocus={() => {
            setFocused(true);
            onFocus?.();
          }}
          onBlur={() => {
            setFocused(false);
            onBlur?.();
          }}
          placeholder={placeholder}
          disabled={disabled}
          onHeightChange={handleHeightChange}
          onCursorPosition={scrollToEditorOffset}
          editorStyle={editorStyle}
          style={{ minHeight, height: editorHeight }}
          scrollEnabled={false}
        />
      </View>

      <RichTextLinkDialog
        visible={linkOpen}
        onClose={() => setLinkOpen(false)}
        onInsert={(title, url) => editorRef.current?.insertLink(title, url)}
      />
    </Field>
  );
});
