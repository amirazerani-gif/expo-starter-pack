/**
 * scripts/commands/configure/recipes/i18n.mjs
 * What it takes to remove the languages: every `t("key")` in the source
 * becomes its English text, the translation setup, the language switcher and
 * the layout-direction code go, and so do the locale files, the `lang`
 * command and its check, the i18next packages and the docs.
 *
 * It runs after every other recipe (`last`), so the files they delete are not
 * converted and the text they patch is still in its original form. The
 * conversion itself is in scripts/lib/inlineText.mjs.
 *
 * The app is left-to-right only. The few places that reversed for a
 * right-to-left layout (drawer slide, dropdown position, icon mirroring, the
 * rich text editor) are patched to their left-to-right form.
 */
import { flattenMessages, inlineTranslations } from "../../../lib/inlineText.mjs";
import { PlanError } from "../../../lib/plan.mjs";

const LOCALES = "i18n/locales";

export default {
  id: "i18n",
  label: "Languages",
  hint: "English and Arabic, the language picker, right-to-left support",
  leftover:
    /i18next|useTranslation|react-i18next|expo-localization|@\/lib\/i18n|@\/i18n|useLanguage|LanguageSwitcher|isRtlLayout|npm run lang\b/,
  last: true,

  remove(plan) {
    const what = "Remove the languages";

    // The English text, read before the locale files go.
    const english = plan.read(`${LOCALES}/en.json`);
    if (english === undefined)
      throw new PlanError(`${what}: ${LOCALES}/en.json was not found.`);
    const messages = flattenMessages(JSON.parse(english));
    const text = (key) => {
      if (messages[key] === undefined)
        throw new PlanError(`${what}: "${key}" is not in en.json.`);
      return messages[key];
    };

    // ─── Code that used the language layer ────────────────────
    plan.patch(
      "app/_layout.tsx",
      [
        { find: 'import { syncStartupDirection } from "@/lib/i18n";\n' },
        { find: 'import { useSystemLanguageSync } from "@/hooks/core/useLanguage";\n' },
        {
          find: "  useEffect(() => {\n    syncStartupDirection();\n  }, []);\n\n",
        },
        { find: "  useSystemLanguageSync();\n" },
      ],
      what,
    );

    plan.patch(
      "api/client.ts",
      [
        { find: 'import i18n from "@/lib/i18n";\n' },
        {
          find: /^ \*  - sends Accept-Language with the app language[^\n]*\n \*    in it[^\n]*\n/m,
        },
        { find: '    request.headers.set("Accept-Language", i18n.language);\n' },
      ],
      what,
    );

    plan.patch(
      "lib/queryClient.ts",
      [
        { find: 'import i18n from "@/lib/i18n";\n' },
        {
          find: /\/\/ ─── Language change ─+\n\/\/ The API answers[\s\S]*?\ni18n\.on\("languageChanged", \(\) => \{\n {2}void queryClient\.invalidateQueries\(\);\n\}\);\n\n/,
        },
      ],
      what,
    );

    plan.patch(
      "components/navigation/drawerContent.tsx",
      [
        {
          find: 'import { LanguageSwitcher } from "@/components/navigation/languageSwitcher";\n',
        },
        { find: " *   Language  the language switcher.\n" },
        {
          find: "      <View style={{ height: 1, backgroundColor: theme.border }} />\n\n      <LanguageSwitcher />\n\n",
        },
      ],
      what,
    );

    plan.patch(
      "components/ui/modal.tsx",
      [
        { find: 'import { isRtlLayout } from "@/lib/i18n/direction";\n' },
        {
          find: /left \(default\) \| right {3}\(drawer only; the start\n \*\s+or end edge, so "left" opens on the right in a\n \*\s+right-to-left layout\)/,
          replace: "left (default) | right   (drawer only)",
        },
        {
          find: /\n +\/\/ The drawer sits at the start edge[^\n]*\n +\/\/ the right in a right-to-left layout\./,
        },
        {
          find: /\(drawerSide === "left"\) !== isRtlLayout\(\)\n\s+\? -drawerPx\n\s+: drawerPx,/,
          replace: 'drawerSide === "left" ? -drawerPx : drawerPx,',
        },
      ],
      what,
    );

    plan.patch(
      "components/ui/dropdown.tsx",
      [
        { find: 'import { isRtlLayout } from "@/lib/i18n/direction";\n' },
        {
          find: "    // `left` and `right` swap in a right-to-left layout, but the anchor is\n    // measured in screen coordinates, so use the opposite edge there.\n",
        },
        {
          find: "      ...(isRtlLayout() ? { right: win.width - left - w } : { left }),\n",
          replace: "      left,\n",
        },
      ],
      what,
    );

    plan.patch(
      "components/ui/icon.tsx",
      [
        { find: 'import { isRtlLayout } from "@/lib/i18n/direction";\n' },
        {
          find: /\n \*\n \* Icons that point left or right[^\n]*\n \* mirrored[^\n]*\n \* user reads\./,
        },
        { find: /const DIRECTIONAL = [^\n]*\n\n/ },
        { find: "  const mirrored = DIRECTIONAL.test(name) && isRtlLayout();\n" },
        {
          find: "      style={mirrored ? { transform: [{ scaleX: -1 }] } : undefined}\n",
        },
      ],
      what,
    );

    if (plan.has("components/ui/richTextEditor.tsx")) {
      plan.patch(
        "components/ui/richTextEditor.tsx",
        [
          { find: 'import { isRtlLayout } from "@/lib/i18n/direction";\n' },
          { find: "  const rtl = isRtlLayout();\n" },
          { find: '        direction: ${rtl ? "rtl" : "ltr"};\n' },
          {
            find: "theme.textTertiary, minHeight, rtl],",
            replace: "theme.textTertiary, minHeight],",
          },
        ],
        what,
      );
    }

    // Error titles are keys of the locale files: write the text in place.
    plan.patch(
      "hooks/core/useErrorListener.ts",
      [
        { find: 'import i18n from "@/lib/i18n";\n' },
        { find: 'import type { ParseKeys } from "i18next";\n' },
        {
          find: " * Titles are translation keys (errors.*Title in i18n/locales).\n",
        },
        {
          find: "{ titleKey: ParseKeys; type: ToastType }",
          replace: "{ title: string; type: ToastType }",
        },
        ...[
          "validation",
          "auth",
          "forbidden",
          "notFound",
          "server",
          "network",
          "unknown",
        ].map((name) => ({
          find: `titleKey: "errors.${name}Title"`,
          replace: `title: ${JSON.stringify(text(`errors.${name}Title`))}`,
        })),
        { find: "title: i18n.t(config.titleKey)", replace: "title: config.title" },
      ],
      what,
    );

    plan.patch(
      "stores/core/error.store.ts",
      [
        {
          find: " * Messages are translated when the error happens, in the current language.\n * A `message` sent by the server is shown as is (the API client sends\n * Accept-Language so the server can translate it).\n",
          replace: " * A `message` sent by the server is shown as is.\n",
        },
      ],
      what,
    );

    // ─── Files and folders ────────────────────────────────────
    plan.removeTree("i18n");
    plan.removeTree("lib/i18n");
    plan.removeTree("scripts/commands/lang");
    for (const p of [
      "hooks/core/useLanguage.ts",
      "components/navigation/languageSwitcher.tsx",
      "scripts/commands/check/checks/languages.mjs",
    ])
      plan.remove(p);

    // ─── The `lang` command and its check ─────────────────────
    plan.patch(
      "scripts/cli.mjs",
      [
        {
          find: /  \{\n {4}name: "lang",\n[\s\S]*?\n {2}\},\n/,
        },
      ],
      what,
    );
    plan.patch(
      "scripts/commands/check/checks/index.mjs",
      [
        { find: 'import languages from "./languages.mjs";\n' },
        {
          find: "[tsc, env, languages, lint, doctor]",
          replace: "[tsc, env, lint, doctor]",
        },
      ],
      what,
    );
    plan.patch(
      "package.json",
      [{ find: /\n {4}"lang": "node scripts\/cli\.mjs lang",/ }],
      what,
    );

    // ─── Every t("key") becomes its English text ──────────────
    inlineTranslations(plan, messages);

    // ─── Packages and the expo-localization plugin ────────────
    plan.dropPackages(["i18next", "react-i18next", "expo-localization"]);

    // ─── Docs ─────────────────────────────────────────────────
    plan.docLines("README.md", /^- \*\*Multiple languages\.\*\*/, "the Languages bullet");
    plan.docSection("README.md", "Languages", 2);
    plan.docReplace(
      "README.md",
      ", offline banner, language switcher",
      ", offline banner",
      "the language switcher in the project tree",
    );
    plan.docReplace(
      "README.md",
      "useIsOffline, useLanguage)",
      "useIsOffline)",
      "useLanguage in the project tree",
    );
    plan.docLines(
      "README.md",
      /^ {2}i18n\/\s+i18next setup|^i18n\/\s+Translations:/,
      "the i18n/ line of the project tree",
    );
    plan.docLines("README.md", /^\| `npm run lang` \|/, "the lang command row");
    plan.docLines("README.md", /^\| `languages` \|/, "the languages check row");
    plan.docLines(
      "README.md",
      /^\| `i18next`, `react-i18next`, `expo-localization` \|/,
      "the i18next dependency row",
    );

    plan.docLines(
      "ARCHITECTURE.md",
      /^- \*\*Language switcher\*\*/,
      "the language switcher bullet",
    );
    plan.docReplace(
      "ARCHITECTURE.md",
      "A list of links, the language switcher, and an account section",
      "A list of links and an account section",
      "the language switcher in the drawer content bullet",
    );
    plan.docSection("ARCHITECTURE.md", /^Internationalization/, 2);
    for (const [re, label] of [
      [/^ {4}lang\/\s+the app languages/, "the lang/ line of the scripts tree"],
      [/^ {6}config\.mjs\s+reads and edits languages\.ts/, "the lang config line"],
      [/^ {6}index\.mjs\s+the `lang` command/, "the lang index line"],
      [/^\| Add text \|/, "the Add text row"],
      [/^\| Add or remove a language \|/, "the language row"],
      [/^\| Switch language from code \|/, "the switch language row"],
      [/^\| Position or animate something physically/, "the right-to-left row"],
    ])
      plan.docLines("ARCHITECTURE.md", re, label);
    plan.docReplace(
      "ARCHITECTURE.md",
      "`env`, `languages`, `doctor`",
      "`env`, `doctor`",
      "the languages check in the blocking list",
    );

    plan.docLines("AGENTS.md", /^- `npm run lang` lists/, "the lang command bullet");
    plan.docReplace(
      "AGENTS.md",
      " `i18n/`: the language list and translation files. `lib/i18n/`: i18next setup, language choice and layout direction.",
      "",
      "the i18n layout entries",
    );
    for (const [re, label] of [
      [/^- Never write user-facing text/, "the translation rule"],
      [/^- Keys are grouped by area/, "the keys rule"],
      [/^- Languages are configured in/, "the languages rule"],
      [/^- Layouts must work right-to-left/, "the right-to-left rule"],
      [/^- The in-app guide, component docs/, "the guide language rule"],
    ])
      plan.docLines("AGENTS.md", re, label);
    plan.docReplace(
      "AGENTS.md",
      "## Text and languages\n\n",
      "## Text\n\n- User-facing text is written directly in the components, in English. The project has no translation layer: `npm run configure` removed it. If you need several languages later, add i18next yourself and move the text into locale files.\n",
      "the Text and languages heading",
    );
    plan.docReplace(
      "AGENTS.md",
      " Example-only translations go under the top-level `dev` key of each file in `i18n/locales`, which the strip removes.",
      "",
      "the example translations sentence",
    );
  },
};
