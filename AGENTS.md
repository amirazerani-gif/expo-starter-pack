# AGENTS.md

Instructions for coding agents working in this repository. Humans: see README.md and ARCHITECTURE.md; this file is the short version.

## Project

Expo SDK 58 template (React Native 0.88, React 19.3, TypeScript strict, New Architecture, expo-router with typed routes). Typed OpenAPI networking, TanStack Query, zustand, a themed UI kit and a Prism mock backend.

## Commands

- `npx expo start` (add `-c` to clear the cache; env values are baked in at build time). It validates the environment first: see "Environment variables"
- `npm run mock` serves the demo API on port 4010
- `npm run gen:api` regenerates `api/schema.d.ts` from the spec (`OPENAPI_URL` or `openapi/openapi.yaml`)
- `npm run check` runs every project check in one report. It must have no blocking failure before you finish a task (lint is reported, not blocking). `npx tsc --noEmit` is the type-check alone
- `npm run check -- --skip doctor` when offline (expo-doctor needs internet); `--json` writes `check-report.json`
- `npm run cli` lists the script commands; `npm run cli -- help <command>` shows a command's options
- `npm run lang` lists the app languages and checks them; `-- add <code>` and `-- remove <code>` change them (see "Text and languages")
- `npm run configure` removes the example app and the optional features you do not want (`-- --remove social,analytics,advanced-ui --yes` in a script, `-- --dry-run` to preview). The example is always removed by it; there is no separate command (see "dev folders")

## Layout

- `app/`: routes only (layouts, guards, thin route files that re-export a screen). No UI logic here.
- `screens/`: screen implementations. `components/ui/`: the UI kit. `components/navigation/`: tab bar, header, drawer content.
- `api/`: client, `$api`, errors, pagination, type helpers. `api/schema.d.ts` is generated: never edit it.
- `hooks/resources/<dev|prod>/*.r.ts`: one file per API resource. `hooks/core/`: shared hooks.
- `analytics/`: the analytics adapter list. `lib/analytics/`: the `analytics` API and the adapters behind it.
- `social/`: the social login providers list. `lib/social/`: the sign-in adapters behind it.
- `stores/`: zustand stores. `theme/`: tokens, sizes, typography. `lib/queryClient.ts`: the query client and its wiring. `lib/cache/`: the saved (persisted) query cache. `i18n/`: the language list and translation files. `lib/i18n/`: i18next setup, language choice and layout direction.
- Import with the `@/` alias, never long relative paths.

## Naming

- Component and hook files: camelCase (`textArea.tsx`, `usePresence.ts`). Screens: PascalCase (`HomeScreen.tsx`). Resources: `Name.r.ts`.
- Conventional commits: `feat:`, `fix:`, `chore:`, `docs:`, with a short title and `-` bullets.

## Data rules

1. API types come from the schema (`api/types.ts` helpers: `JsonBody`, `ResData`, `ResItem`). Never hand-write an API type.
2. Server data lives in TanStack Query; zustand holds app and UI state only (auth token and status, error). Never copy server data (such as the user) into a store.
3. Components and screens never call `client` or `fetch`. They call resource hooks.
4. Cache keys come from `$api.queryOptions(method, path, init).queryKey`. Never write a key array by hand and never add a key factory.
5. Queries: build `$api.queryOptions(...)` with an **inline** `select: (res) => res.data`, then `useQuery`. A shared generic select helper loses the response type.
6. Mutations are automatic by default: `$api.useMutation(method, path, { onSuccess })`, called as `mutate({ body, params })`. Write one by hand (`useMutation` + `client` + `unwrap`) only when the hook must shape the request or result (login adds `device_name` and stores the token).
7. Mutations invalidate on success; they do not patch the cache. After deleting a record, `removeQueries` for its detail key, then invalidate the list.
8. Errors: the client throws `ApiError` for every non-2xx. Queries are silent unless `meta: { reportErrors: true }`. Mutations toast unless `meta: { skipGlobalError: true }`, which covers 4xx only. Forms set `skipGlobalError` and show `error.fieldErrors` inline.
9. A hook's `error` is typed from the spec and may be `never`: read it as `unknown` and narrow with `isApiError`.
10. A string option that names a spec field (like `pageParamName`) needs a `satisfies QueryParamName<...>` guard.
11. Uploads: `multipart({ field: { uri, name, type } })`.
12. After a schema change, run `npm run gen:api` and fix every type error.
13. The query cache is saved to disk and restored at launch. Every successful query is saved unless it sets `meta: { persist: false }`: set it on queries that return sensitive data (the saved copy is unencrypted). Never write to the cache storage directly: clear it with `clearCache()` from `lib/queryClient.ts` and inspect it with `getCacheInfo()` from `lib/cache/persist.ts`. For data that must always be live, also set `staleTime: 0` and `gcTime: 0` on the query. `gcTime` must stay at or above `CACHE_MAX_AGE` (`lib/cache/persist.ts`), and `CACHE_VERSION` is bumped when a response shape changes.

## UI rules

- Use `components/ui` primitives. Do not use raw `Text` or `Pressable` for something a primitive covers.
- Read colors, radius and spacing from `useTheme()`. Never hard-code a color, a font or a size that a token covers.
- Fonts are global: `theme/typography.ts` (`fontFamilies`, `defaultFamily`, weight roles, sizes). Never write a font family or weight name in a component. Use `<Text size weight family />` and the shortcuts.
- Every control shares one size scale: `size?: "sm" | "md" | "lg"` and `controlMetrics(size)` from `theme/sizes.ts`. Use `CONTROL_BORDER`, `DISABLED_OPACITY` and `PRESSED_OPACITY`; do not invent per-component numbers. Touch targets extend to 44 with `hitSlop`.
- Icons are passed as Ionicons names (`IconName`), not elements.
- Solid and gradient button labels use `palette.white`; other text uses the themed `Text` color.
- Refs to RN components: `React.ComponentRef<typeof TextInput>` (RN 0.87+ types make `TextInput` a function component type; `TextInputRef` lives in `components/ui/field.tsx`).
- Animations use React Native's `Animated` and `usePresence` (`hooks/core/usePresence.ts`) for mount and exit.
- Overlays: `Modal` (center, sheet, fullscreen, drawer), `Dropdown` (also the recipe for a select), `toast` from anywhere. `<ToastHost />` and `<ErrorToastListener />` are mounted once in `app/_layout.tsx`.
- Scrollable screens under the tab bar reserve `insets.bottom + TAB_BAR_CLEARANCE`.
- Lists: use `<List />` from `components/ui/list` for any scrolling collection. Pass the query's state as props (`isLoading`, `isError`, `hasNextPage`, `isFetchingNextPage`, `isFetchNextPageError`) and `refetch` as `onRefresh`; do not use a bare `FlatList`. Use `mode="pages"` for numbered pages.
- Refreshable screens that are not lists use `<RefreshScrollView onRefresh={refetch} />` instead of a bare `ScrollView`. Both it and `List` get their pull to refresh from `hooks/core/useRefreshControl`.
- The UI kit has an essential part and an advanced part (rich text, camera, scanner, media picking, maps). An essential component must never import an advanced one or its packages: `configure` removes the advanced part by deleting files, so such an import would break the type-check. A new advanced file goes in `ADVANCED_FILES` in `scripts/commands/configure/recipes/advancedUi.mjs`.
- Rich text: edit with `<RichTextEditor />` and show HTML with `<RichText />`. Toolbar buttons, font sizes, preset colors, the body size and the tag styles are in `lib/constants/richTextConfig.ts`; change them there, not in the components. The editor never imports an image picker: the screen passes `onPickImage`. The editor's toolbar re-renders only when its `style` prop changes identity, so do not memoize that object. The renderer must know every tag the editor can write (it registers `<font>`); an unknown tag is dropped together with its text.
- Media: pick from the gallery or the file browser with `pickMedia` from `@/lib/media/pickMedia` (`type` is `image`, `video`, `all` or `file`; a function, no permission needed). Use `<CameraModal />` to take photos or video and `<ScannerModal />` to read codes; both only hand the result to the screen through `onCapture` or `onScan`, so do not add upload or lookup logic to them. Camera access goes through `useCameraAccess`.
- Maps: show a map with `<MapDisplay />` and pick a point with `<MapPickerModal />` (`locate`, `search` and `address` are opt-in). Tile server, attribution and zooms are only in `lib/constants/mapConfig.ts`. Position, place search and address lookup are the functions in `lib/location/location.ts`; do not call `expo-location` from a component.
- Loading states: build a screen's placeholder from `<Skeleton />` in `components/skeleton/` and show it while the query `isLoading`. Example skeletons live in `components/skeleton/dev/` and are removed by the strip.
- New component checklist: camelCase file in `components/ui`, `size` from the scale, theme colors, typography from `Text`, disabled and pressed states from the shared constants, forwarded ref if it wraps an input, no data fetching.

## Text and languages

- Never write user-facing text (labels, placeholders, titles, toasts, errors, accessibility labels) in a component. Add a key to `i18n/locales/en.json` **and** to every other locale file in the same change (a missing key is a compile error), then use `const { t } = useTranslation(); t("group.key")`. Outside components use `i18n.t(...)` from `@/lib/i18n`. `useTranslation` comes from `react-i18next`.
- Keys are grouped by area (`common`, `auth`, `nav`, `errors`, `items`, ...). Reuse a `common.*` key before adding a new one. Values with data use interpolation (`{{title}}`), never string concatenation. Plurals use `_one` / `_other` suffixes.
- Languages are configured in `i18n/languages.ts` only. Add or remove one with `npm run lang -- add <code>` / `npm run lang -- remove <code>`, never by hand: the command also creates the locale file and updates `supportedLocales` of the `expo-localization` plugin in `app.json`, and `npm run check` fails if they disagree. A new locale starts as a copy of English: translate its values and keep the keys and `{{placeholders}}`. Change the language with `setLanguage()` or `useLanguage()`, never by calling `i18n.changeLanguage` directly: it also saves the choice and applies the layout direction.
- Layouts must work right-to-left. Use normal row, margin and `left` / `right` styles (they flip by themselves). Anything physical (a measured position, `translateX`, a transform) must reverse when `isRtlLayout()` (`lib/i18n/direction.ts`) is true. Use `Icon` for directional icons, so they mirror.
- The in-app guide, component docs and cache panel are translated too: their keys live under the top-level `dev` key of each locale file. Code samples stay in English.

## Navigation and auth

- Public tabs live in `app/(tabs)`; a tab appears when its screen has a `tabBarIcon` option. The tab bar navigates with `navigateToTab(route.key)` (the route key, not the name).
- `app/(dashboard)/_layout.tsx` is the guard: guests go to login, signed-in users outside `VALID_DASHBOARD_GROUPS` go to `DEFAULT_GROUP`. A new group is a folder with its own `_layout.tsx` plus an entry in `VALID_DASHBOARD_GROUPS`.
- Auth status is `loading | authed | guest`; the root layout holds the splash until it is not `loading`. A 401 on a request that carried a token clears the session; when the status becomes `guest`, `lib/queryClient.ts` cancels queries and clears the cache, in memory and on disk.
- Social login: providers are chosen in `social/providers.ts` only. Every adapter in `lib/social` returns a `SocialCredential` (an ID token), and `useSocialLogin()` sends it to `POST /v1/auth/social`. `<SocialButtons />` never calls the API. A new OpenID provider is another `oidcProvider({...})` entry plus its id in the `provider` enum of `openapi.yaml`; then `npm run gen:api`. Keep `app/+native-intent.ts` ignoring `OAUTH_REDIRECT_PATH`.
- Roles are server state: read them from `useMe()`, never from the auth store.
- Offline never blocks or redirects. Requests (queries and mutations) pause, and `<OfflineBanner />` in `app/_layout.tsx` shows a warning above every header. Read the state with `useIsOffline()`; a paused query has `isPaused` (its `isLoading` is false), so a screen with no data checks `isPaused` instead of treating it as empty. A header or screen that applies `insets.top` must drop it while `useIsOffline()` is true, as `AppHeader` does.

## Analytics

- Call `analytics.track()` from `@/lib/analytics`. Never import `posthog-react-native` or any analytics SDK in app code.
- Choose where events go in `analytics/adapters.ts`. A new adapter implements `AnalyticsAdapter` and reports `isConfigured()` false while it has no keys.
- Send only what is needed. Screen views carry the path, never params or query strings. Never put tokens, emails or other personal data in event properties.
- `useScreenTracking()` is mounted once in the root layout. `analytics.identify()` is called by the app once the user is known.

## Environment variables

- The template validates `EXPO_PUBLIC_*` before bundling. `metro.config.js` runs the check for `expo start`, `expo run:*`, `expo export` (what `eas update` runs), release builds and EAS builds. The rules are in `scripts/commands/env/schema.mjs`.
- A failure prints `Environment check` with the variable and the fix, and the command stops (an EAS build fails in its "Bundle JavaScript" step). That is the validation working: fix the value. Do not bypass it (`SKIP_ENV_CHECK=1`, `npm run env:off`) or loosen the schema to silence it unless the user asks.
- Production bundles (export, `eas update`, release and EAS builds) are stricter: `EXPO_PUBLIC_IS_TESTING=true`, a localhost URL or no variables at all are errors. The values come from the EAS environment being built or published, not from the local `.env`.
- To add a variable: add an entry to `VARS` in `scripts/commands/env/schema.mjs`, read it in code as the literal `process.env.EXPO_PUBLIC_NAME` (Metro only inlines literal reads; `process.env[name]` does not work), and add a line to `.env.example`. `npm run check` fails when the schema and the example disagree.
- Google client IDs (`EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID`) are public but belong to one app, so they ship empty. Anything derived from them that must reach native config (the iOS redirect scheme) goes in `app.config.ts`, never in `app.json`. `app.config.ts` cannot import app files.
- PostHog (`EXPO_PUBLIC_POSTHOG_API_KEY`, `EXPO_PUBLIC_POSTHOG_HOST`) is optional and ships empty. With no key the adapter is skipped and nothing is sent.
- Never commit `scripts/env.config.json` with the validation turned off.

## Scripts

- `scripts/cli.mjs` is the one entry point. A command is a module in `scripts/commands/` that default-exports `async main(argv)` returning the exit code and exports its `help` text; register it in `COMMANDS` in `cli.mjs`.
- A check for `npm run check` is one file in `scripts/commands/check/checks/` that default-exports `{ id, name, command, blocking, expectedMs, run }`, listed in `checks/index.mjs`. `run` returns `passed()`, `failed()` or `couldNotRun()` from `result.mjs`.
- Shared helpers (colours, argument parsing, paths, git) are in `scripts/lib/`. Parse arguments with `parse()` from `lib/args.mjs`.
- Scripts are plain `.mjs` on Node built-ins: no dependencies and no build step. Keep them that way. The one exception is the languages recipe of `configure`, which loads the project's own `typescript` while it runs to read the code it rewrites.
- `scripts/commands/release.mjs` is for maintainers and is not part of the published template.
- `npm run configure` removes optional features using the recipes in `scripts/commands/configure/recipes/`. When you add a file, an import, an environment variable, a package or a doc section that belongs to social login, analytics or the advanced UI kit, add it to that feature's recipe too. Recipe edits are exact: a `find` that no longer matches stops the run, so update it when you change the text it targets.

## The `dev` folders

Everything example-only lives in folders named `dev`: `screens/dev`, `components/dev`, `lib/constants/dev`, `app/(dashboard)/dev`. `hooks/resources/dev` and `stores/dev` are the mock-backend implementations that real projects replace with `prod`. Example-only translations go under the top-level `dev` key of each file in `i18n/locales`, which the strip removes. `npm run configure` removes the example (it refuses to run on a dirty git tree). Do not put anything the real app needs inside the example `dev` folders.

## Before you finish

- `npm run check` has no blocking failure (at minimum `npx tsc --noEmit` is clean).
- No new hard-coded colors, fonts or sizes; no hand-written API types or cache keys.
- Docs (README, ARCHITECTURE.md, `lib/constants/dev/*` text) updated if a convention, path, script or environment variable changed.
- Do not edit `api/schema.d.ts`, `.env` or lock files by hand, and do not run `npm audit fix --force`.