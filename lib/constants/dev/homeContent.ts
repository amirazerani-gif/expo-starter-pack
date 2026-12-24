/**
 * lib/constants/dev/homeContent.ts
 * All the text of the Home screen outside the component docs. The words
 * are under dev.home.content in i18n/locales. Example-only: safe to delete
 * with the rest of lib/constants/dev.
 */
import type { IconName } from "@/components/ui/icon";
import type { TFunction } from "i18next";

export function getHomeContent(t: TFunction) {
  const HERO = {
    title: "Expo Starter Pack",
    tagline: t("dev.home.content.hero.tagline"),
    tags: [
      "Expo SDK 58",
      "Expo Router",
      "TanStack Query",
      "OpenAPI",
      "TypeScript",
    ],
  };

  const FEATURES: { icon: IconName; title: string; text: string }[] = [
    {
      icon: "cloud-outline",
      title: t("dev.home.content.features.net.title"),
      text: t("dev.home.content.features.net.text"),
    },
    {
      icon: "lock-closed-outline",
      title: t("dev.home.content.features.auth.title"),
      text: t("dev.home.content.features.auth.text"),
    },
    {
      icon: "alert-circle-outline",
      title: t("dev.home.content.features.errors.title"),
      text: t("dev.home.content.features.errors.text"),
    },
    {
      icon: "navigate-outline",
      title: t("dev.home.content.features.nav.title"),
      text: t("dev.home.content.features.nav.text"),
    },
    {
      icon: "color-palette-outline",
      title: t("dev.home.content.features.kit.title"),
      text: t("dev.home.content.features.kit.text"),
    },
    {
      icon: "server-outline",
      title: t("dev.home.content.features.mock.title"),
      text: t("dev.home.content.features.mock.text"),
    },
    {
      icon: "cloud-offline-outline",
      title: t("dev.home.content.features.offline.title"),
      text: t("dev.home.content.features.offline.text"),
    },
    {
      icon: "language-outline",
      title: t("dev.home.content.features.languages.title"),
      text: t("dev.home.content.features.languages.text"),
    },
    {
      icon: "extension-puzzle-outline",
      title: t("dev.home.content.features.addons.title"),
      text: t("dev.home.content.features.addons.text"),
    },
    {
      icon: "construct-outline",
      title: t("dev.home.content.features.tooling.title"),
      text: t("dev.home.content.features.tooling.text"),
    },
  ];

  const QUICK_START: { title: string; text: string; code?: string }[] = [
    {
      title: t("dev.home.content.steps.create.title"),
      text: t("dev.home.content.steps.create.text"),
      code: "npx create-expo-app my-app --template @amirgazerani/expo-starter-pack",
    },
    {
      title: t("dev.home.content.steps.mock.title"),
      text: t("dev.home.content.steps.mock.text"),
      code: "cd my-app\ncp .env.example .env\nnpm install",
    },
    {
      title: t("dev.home.content.steps.run.title"),
      text: t("dev.home.content.steps.run.text"),
      code: "npm run mock\nnpx expo start",
    },
    {
      title: t("dev.home.content.steps.signIn.title"),
      text: t("dev.home.content.steps.signIn.text"),
    },
  ];

  const QUICK_START_NOTE = t("dev.home.content.stepsNote");

  const STRUCTURE = `app/               routes only: layouts, guards, thin route files
  (tabs)/          the public tabs: Home and Data (thin route files)
  (auth)/          login
  (dashboard)/     the signed-in area, guarded by _layout.tsx
    dev/           the demo mini app (example only)
screens/
  dev/             the Home, Data and dashboard screens (example only)
components/
  ui/              the UI kit
  navigation/      tab bar, header, drawer, offline banner, languages
  dev/             the guide's building blocks and examples (example only)
i18n/              languages.ts and the translation files
theme/             tokens, sizes, typography, useTheme()
api/               client, ApiError, types, pagination, generated schema
hooks/
  core/            shared hooks: errors, offline, language, refresh
  resources/       one *.r.ts file per API resource
stores/            auth and error stores
social/            which social logins are offered
analytics/         where analytics events go
lib/
  cache/           the saved query cache
  i18n/            language choice and layout direction
  social/          the sign-in adapters
  analytics/       the analytics API
  constants/dev/   the guide's text (example only)
  queryClient.ts   the query client and its wiring
openapi/           the demo contract served by the mock
scripts/           cli.mjs (npm run cli), commands/, lib/
metro.config.js    checks the env values before anything is bundled`;

  const CUSTOMIZE: { icon: IconName; title: string; text: string }[] = [
    {
      icon: "brush-outline",
      title: t("dev.home.content.customize.rebrand.title"),
      text: t("dev.home.content.customize.rebrand.text"),
    },
    {
      icon: "text-outline",
      title: t("dev.home.content.customize.font.title"),
      text: t("dev.home.content.customize.font.text"),
    },
    {
      icon: "id-card-outline",
      title: t("dev.home.content.customize.name.title"),
      text: t("dev.home.content.customize.name.text"),
    },
    {
      icon: "git-network-outline",
      title: t("dev.home.content.customize.backend.title"),
      text: t("dev.home.content.customize.backend.text"),
    },
    {
      icon: "trash-outline",
      title: t("dev.home.content.customize.remove.title"),
      text: t("dev.home.content.customize.remove.text"),
    },
  ];

  const DEMO_DASHBOARD = {
    title: t("dev.home.content.demo.title"),
    text: t("dev.home.content.demo.text"),
  };

  const SAFE_TO_DELETE = {
    title: t("dev.home.content.delete.title"),
    text: t("dev.home.content.delete.text"),
    paths: `screens/dev/              the Home, Data and dashboard screens
components/dev/           the guide's building blocks and live examples
lib/constants/dev/        the guide's text
app/(dashboard)/dev/      the demo mini app routes`,
    note: t("dev.home.content.delete.note"),
    script: {
      title: t("dev.home.content.delete.scriptTitle"),
      text: t("dev.home.content.delete.scriptText"),
      code: "npm run configure -- --dry-run   # preview only, changes nothing\nnpm run configure                # choose features, preview, confirm, type-check\ngit restore . && git clean -fd   # undo, if you want it back",
      note: t("dev.home.content.delete.scriptNote"),
    },
  };

  const UI_KIT_INTRO = t("dev.home.content.kitIntro");

  const UI_GROUPS: { key: string; title: string; text: string }[] = [
    {
      key: "foundations",
      title: t("dev.home.content.groups.foundations.title"),
      text: t("dev.home.content.groups.foundations.text"),
    },
    {
      key: "controls",
      title: t("dev.home.content.groups.controls.title"),
      text: t("dev.home.content.groups.controls.text"),
    },
    {
      key: "display",
      title: t("dev.home.content.groups.display.title"),
      text: t("dev.home.content.groups.display.text"),
    },
    {
      key: "overlays",
      title: t("dev.home.content.groups.overlays.title"),
      text: t("dev.home.content.groups.overlays.text"),
    },
    {
      key: "advanced",
      title: t("dev.home.content.groups.advanced.title"),
      text: t("dev.home.content.groups.advanced.text"),
    },
  ];

  return {
    HERO,
    FEATURES,
    QUICK_START,
    QUICK_START_NOTE,
    STRUCTURE,
    CUSTOMIZE,
    DEMO_DASHBOARD,
    SAFE_TO_DELETE,
    UI_KIT_INTRO,
    UI_GROUPS,
  };
}
