/**
 * scripts/commands/configure/recipes/advancedUi.mjs
 * What it takes to remove the advanced UI kit: the components that need a
 * WebView, native modules or device permissions (rich text, camera and
 * scanner, media picking, maps), their helpers, their packages and
 * `app.json` plugins, their translations and their docs.
 *
 * The essential kit never imports any of these files, so removing them is a
 * deletion. When you add a file to the advanced kit, add it to ADVANCED_FILES.
 */
const ADVANCED_FILES = [
  "components/ui/cameraModal.tsx",
  "components/ui/cameraPermissionPrompt.tsx",
  "components/ui/mediaPreview.tsx",
  "components/ui/scannerModal.tsx",
  "components/ui/mapDisplay.tsx",
  "components/ui/mapPickerModal.tsx",
  "components/ui/richText.tsx",
  "components/ui/richTextEditor.tsx",
  "components/ui/richTextLinkDialog.tsx",
  "hooks/core/useCameraAccess.ts",
  "lib/constants/mapConfig.ts",
  "lib/constants/richTextConfig.ts",
];

const ADVANCED_DIRS = ["lib/media", "lib/location", "lib/map"];

/** Locale namespaces only the advanced components use. */
const ADVANCED_LOCALE_KEYS = ["richText", "media", "map"];

/**
 * Packages only the advanced components need. react-hook-form, zod and
 * @hookform/resolvers stay: they are the template's form libraries, and the
 * link dialog only happens to use them.
 */
const ADVANCED_PACKAGES = [
  "expo-camera",
  "expo-image-picker",
  "expo-video",
  "expo-document-picker",
  "expo-location",
  "react-native-webview",
  "react-native-pell-rich-editor",
  "react-native-render-html",
];

export default {
  id: "advanced-ui",
  label: "Advanced UI kit",
  hint: "rich text, camera and scanner, media picking, maps",
  leftover:
    /RichText|CameraModal|ScannerModal|MapDisplay|MapPickerModal|pickMedia|MediaAsset|useCameraAccess|mapConfig|expo-camera|expo-image-picker|expo-video|expo-document-picker|expo-location|react-native-webview|pell-rich-editor|render-html|lib\/(media|location|map)\//i,

  remove(plan) {
    const what = "Remove the advanced UI kit";

    for (const p of ADVANCED_FILES) {
      if (plan.has(p)) plan.remove(p);
      else plan.warnings.push(`${p} was already gone.`);
    }
    for (const dir of ADVANCED_DIRS) {
      if ([...plan.state.keys()].some((p) => p.startsWith(`${dir}/`)))
        plan.removeTree(dir);
      else plan.warnings.push(`${dir}/ was already gone.`);
    }

    for (const p of [...plan.state.keys()]) {
      if (!/^i18n\/locales\/[^/]+\.json$/.test(p)) continue;
      plan.json(
        p,
        (locale) => {
          for (const key of ADVANCED_LOCALE_KEYS) delete locale[key];
        },
        what,
      );
    }

    plan.dropPackages(ADVANCED_PACKAGES);

    // expo-doctor no longer needs to skip the renderer once it is gone.
    plan.json(
      "package.json",
      (pkg) => {
        const check = pkg.expo?.doctor?.reactNativeDirectoryCheck;
        if (!check?.exclude) return;
        check.exclude = check.exclude.filter(
          (name) => !ADVANCED_PACKAGES.includes(name),
        );
        if (!check.exclude.length) delete pkg.expo;
      },
      what,
    );

    plan.docSection("README.md", "Advanced components", 3);
    for (const [re, label] of [
      [/^ {2}media\/\s+pickMedia/, "the media/ line of the project tree"],
      [/^ {2}location\/\s+Current position/, "the location/ line"],
      [/^ {2}map\/\s+The HTML page of the maps/, "the map/ line"],
    ])
      plan.docLines("README.md", re, label);
    plan.docLines(
      "README.md",
      /^\| `expo-camera`, `expo-image-picker`/,
      "the advanced UI dependency row",
    );
    plan.docSection("ARCHITECTURE.md", "Advanced components (optional)", 4);
    for (const [re, label] of [
      [/^- The UI kit has an essential part/, "the essential and advanced rule"],
      [/^- Rich text: edit with/, "the rich text rule"],
      [/^- Media: pick from the gallery/, "the media rule"],
      [/^- Maps: show a map with/, "the maps rule"],
    ])
      plan.docLines("AGENTS.md", re, label);
  },
};
