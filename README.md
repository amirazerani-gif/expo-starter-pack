# Expo Starter Pack

A production-ready Expo starter with a public tab interface, an auth-gated dashboard, a typed data layer and a themed UI kit: **OpenAPI-generated types + TanStack Query hooks**, with Zustand reserved for app and UI state.

> Built on **Expo SDK 58** (React Native 0.88, React 19.3) with the **New Architecture**. It ships with a local mock backend, so it runs end to end before you have a server.

https://github.com/user-attachments/assets/0da3b438-e002-47d4-9123-2e1707458351

```bash
npx create-expo-app my-app --template @amirgazerani/expo-starter-pack
```

---

## What's Included

- **Typed networking.** One `openapi-fetch` client plus `openapi-react-query`. Request and response types, and every cache key, are derived from your OpenAPI spec. Nothing is written by hand.
- **Resource hooks.** One file per API resource in `hooks/resources/`. Screens call hooks and render.
- **Caching built in.** TanStack Query handles caching, expiry, refetch on focus and reconnect, retries and pagination.
- **Works offline.** While the device is offline the app stays usable: requests pause instead of failing, screens keep their saved data, and a warning strip above the header says so. See [Offline Mode](#offline-mode).
- **Multiple languages.** English and Arabic ship (left-to-right and right-to-left), with a language picker in the menu, the device language as the default, typed translation keys, and one command to add or remove a language. See [Languages](#languages).
- **Analytics.** One `analytics.track()` call with adapters behind it. PostHog ships wired in and sends nothing until you add a key. See [Analytics](#analytics).
- **Social login.** Google and Apple sign-in, configured in one file and one `.env`; more OpenID providers are a few lines of config. See [Social Login](#social-login).
- **Persisted cache.** The cache is saved to disk and restored at launch, so screens show their last data instantly after the app is closed and opened again. It is wiped on sign-out and can be cleared from code. See [Persisted Cache](#persisted-cache).
- **Auth.** A small Zustand store owns the token (persisted in SecureStore). A route guard protects the `(dashboard)` group, and an expired token signs the user out automatically.
- **Global error handling.** One `ApiError` type, one error store and toasts, with per-request flags for screens that show errors inline.
- **Navigation shell.** A floating tab bar with a menu panel, a header with an account entry, and a guarded dashboard.
- **UI kit and theme.** Token-based theme with light and dark mode, one size scale, one place to set the font, and a full set of documented components (buttons, inputs, switches, dropdowns, modals, toasts and more). See [The UI Kit](#the-ui-kit).
- **Mock backend.** `npm run mock` serves the demo contract with Prism, so login, items and profile work immediately.
- **Environment validation.** The `EXPO_PUBLIC_*` values are checked before anything is bundled, so a leftover placeholder, a typo or a forgotten variable stops with a clear message instead of failing at runtime or shipping pointing at the wrong server. See [Environment Validation](#environment-validation).
- **Project checks and CI.** `npm run check` runs the type-check, environment check, lint, `expo-doctor` and more in one report, and a GitHub Actions workflow runs it on every push to `main` and every pull request. See [Project Checks and CI](#project-checks-and-ci).
- **One CLI for the scripts.** `npm run cli` lists them. They are plain Node files you can open and change. See [Commands](#commands).
- **A guide inside the app.** The Home and Data tabs document the template with live examples, and the demo dashboard shows every data pattern working. Remove all of it with one command.

## Requirements

- Node 22.13 or newer
- An iOS simulator, an Android emulator, a device with a development build, or Expo Go if it supports SDK 58
- For Android native builds: JDK 17 and `ANDROID_HOME` set (a newer JDK can break the Gradle build)

## Quick Start (with the mock backend)

```bash
npx create-expo-app my-app --template @amirgazerani/expo-starter-pack
cd my-app
cp .env.example .env        # then set EXPO_PUBLIC_API_DEV_URL (see below)
npm install

npm run mock                # terminal 1: mock API on port 4010
npx expo start              # terminal 2: the app
```

In `.env`, set `EXPO_PUBLIC_API_DEV_URL` to `http://<your-LAN-IP>:4010` so a physical phone can reach the mock (the file lists the emulator and simulator addresses too). Then sign in with any non-empty login and password and you land on the demo dashboard. `npx expo start` checks these values first and stops with a message if one is still a placeholder (see [Environment Validation](#environment-validation)).

The mock returns canned responses and stores nothing: any credentials work, and created or edited items are not saved. It exists so you can see the architecture working.

> Prefer GitHub? `gh repo create my-app --template amirazerani-gif/expo-starter-pack --clone --private` works too. A repository created this way keeps the template's own identity: in `app.json`, change `name`, `slug`, `scheme`, `ios.bundleIdentifier` and `android.package`, and delete `extra.eas` (run `eas init` to link your own EAS project). Keep the Android package name in the `scheme` array, because Google sign-in returns to it.

## Removing the Example

Everything that exists only to teach lives in folders named `dev`: the Home and Data screens, the demo dashboard, the guide's components and its text. When you are ready to build your own app, run:

```bash
npm run configure -- --dry-run   # preview, changes nothing
npm run configure                # checklist, preview, confirm, apply, type-check
```

It deletes the example, removes the resources nothing uses afterwards, and leaves a Hello world Home screen and a Hello dashboard behind. It refuses to run unless your git working tree is clean, so `git restore . && git clean -fd` undoes it. (The `--` passes the flag through npm to the script.) Projects created with the template start with a clean tree, because `create-expo-app` makes the first commit.

`configure` also asks which optional features to keep: **languages** (English and Arabic, the language picker and right-to-left support), **social login**, **analytics** and the **advanced UI kit** (rich text, camera and scanner, media picking and maps; tick to keep, untick to remove). Removing the languages leaves an English-only, left-to-right app: every `t("key")` in the code is replaced by its English text (a text with a value becomes a template string), and the locale files, the language picker, the `lang` command and its check, the layout-direction code and the i18next packages go. The type-check afterwards confirms nothing was missed. A removed feature takes its files, its packages, its `app.json` entries, its `.env` variables and its documentation with it. Each package is checked against the code that is left, so a package another file still imports is kept. In a script, pass `--remove i18n,social,analytics,advanced-ui --yes`. It runs `npm install` itself when packages were removed (`--skip-install` to skip it), so the lockfile matches. Afterwards, rebuild the native app. The example app is always removed too; there is no separate command for it.

Afterwards, README.md, ARCHITECTURE.md and AGENTS.md still describe the example: update them for your app.

## Connecting Your Own Backend

The template assumes a Laravel-style JSON API (`{ message, data }` envelopes, `meta` pagination, 422 validation errors). Adapting it takes these steps.

**1. Point the app at your server.** In `.env`:

```dotenv
EXPO_PUBLIC_API_BASE_URL=https://api.yourapp.com/api     # production root, including any /api prefix
EXPO_PUBLIC_API_DEV_URL=https://staging.yourapp.com/api  # dev / staging root
EXPO_PUBLIC_IS_TESTING=true                              # true -> dev URL, false -> production URL
```

Restart with `npx expo start -c`; environment values are baked in at build time, and they are checked before the app bundles (see [Environment Validation](#environment-validation)).

**2. Generate types from your spec.** Set `OPENAPI_URL` to your backend's OpenAPI document (a URL or a file path), then run:

```bash
npm run gen:api
```

This rewrites `api/schema.d.ts`. Your backend must publish an OpenAPI 3 spec (for Laravel, packages such as Scramble or L5-Swagger produce one). Re-run the command whenever the API changes, and TypeScript points at every call that no longer matches.

**3. Replace the demo resources.** The files in `hooks/resources/dev/` target the mock contract (`/v1/auth/login`, `/v1/me`, `/v1/items`). Create your own in `hooks/resources/prod/` with the same pattern, using your real paths. The recipe is in [ARCHITECTURE.md](./ARCHITECTURE.md#adding-a-resource).

**4. Move the auth store.** Create `stores/prod/auth.store.ts` (copy `stores/dev/auth.store.ts` and adjust it if your login returns more than a token), then update every import of the dev store. List them with:

```bash
git grep -n "stores/dev/auth.store"
```

Do the same for `hooks/resources/dev` imports (`git grep -n "resources/dev"`): the header, the drawer and the login screen read the dev auth and user hooks.

**5. Adjust the shape helpers if your API differs.**
- Different envelope: edit `unwrap` in `api/client.ts` and the `select` in your hooks.
- Different pagination (cursor, offset): edit `api/pagination.ts`, the only file that knows the paging shape.
- Different error body: edit `ErrorBody` and `fieldErrors` in `api/errors.ts`.
- Different auth rules: edit the middleware in `api/client.ts` (the header and the sign-out status).

**6. Replace the sample screens.** Point the login fields at your credentials, and build your own dashboard group (or run `npm run configure` to start from an empty one).

## Environment Validation

A wrong environment value is the classic "works on my machine" failure, and the worst version of it ships to users pointing at the wrong server. The template checks the values before anything is bundled.

**What it checks** (the rules live in `scripts/commands/env/schema.mjs`):

| Problem | Result |
|---|---|
| `EXPO_PUBLIC_IS_TESTING` is not exactly `true` or `false` (for example `True`) | Error: the app would silently use the production URL |
| `EXPO_PUBLIC_IS_TESTING` is missing | Warning: it is treated as `false` |
| The URL in use is missing, empty or still a placeholder from `.env.example` | Error |
| The URL in use is not a valid `http(s)` URL | Error |
| `localhost` while testing | Warning: a physical phone cannot reach it |
| `http://` in production mode | Warning |

Only the URL the app will use is checked (`EXPO_PUBLIC_API_DEV_URL` while testing, `EXPO_PUBLIC_API_BASE_URL` otherwise), so the placeholder production URL in `.env.example` does not block development.

**Production bundles are stricter.** Release builds, EAS builds and `expo export` (what `eas update` runs) are production bundles, and a mistake there reaches users. In them `EXPO_PUBLIC_IS_TESTING=true`, a `localhost` URL and a completely empty environment are all errors.

**Where it runs.** Automatically, from `metro.config.js`, before every command that bakes the values into the app:

- `npx expo start` and `npm start`
- `npx expo run:android` and `npx expo run:ios`
- `npx expo export`, which is what `eas update` runs
- release builds, and EAS builds (they fail in the "Bundle JavaScript" step)
- `npm run check`

Values are read the way Expo reads them, first match wins: shell variables, `.env.<mode>.local`, `.env.local`, `.env.<mode>`, `.env`. For an EAS build or update, that means the variables of the EAS environment you build or publish with.

```bash
npm run check:env                        # validate now
npm run check:env -- --mode production   # validate as a release build would
npm run env:off                          # turn the validation off
npm run env:on                           # turn it back on (the default)
npm run env:status                       # show whether it is on
```

`env:off` saves the setting in `scripts/env.config.json`. Commit that file and the validation is off for everyone, CI and EAS builds included, so only do it on purpose. For a single run, set `SKIP_ENV_CHECK=1` instead (Windows cmd: `set SKIP_ENV_CHECK=1` first).

**Add a variable.** Add an entry to `VARS` in `scripts/commands/env/schema.mjs`, read it in code as the literal `process.env.EXPO_PUBLIC_NAME` (Metro only inlines variables written out in full), and add a line to `.env.example`. `npm run check` fails when the schema and `.env.example` disagree.

**Limits.** It checks that values are well formed, not that they point at the right server. It runs when a command starts, so editing `.env` while the dev server runs does not re-run it.

> **Using an AI assistant?** Tell it the project uses this template and point it at [AGENTS.md](./AGENTS.md). A failing "Environment check" is the validation doing its job: the message names the variable and the fix. Ask the assistant to correct the value, not to turn the check off.

## Project Checks and CI

`npm run check` runs these checks in parallel and prints one report:

| Check | What it runs | If it fails |
|---|---|---|
| `tsc` | The type-check | Fails the run |
| `env` | The environment validation, plus a test that `.env.example` lists every variable of the schema | Fails the run |
| `languages` | The language list, the locale files and `app.json` agree | Fails the run |
| `doctor` | `expo-doctor` (needs internet access) | Fails the run |
| `lint` | eslint with `eslint-config-expo` | Reported, does not fail the run |

Lint is reported but never blocks, so it cannot stop a pipeline. Every check always runs: one failing never hides the others.

```bash
npm run check
npm run check -- --skip doctor     # offline
npm run check -- --only tsc,env    # just these
npm run check -- --json            # also write check-report.json
npm run check -- --strict          # lint becomes blocking too
```

The exit code is 0 when no blocking check failed, 1 when one found problems, and 2 for bad usage or when a blocking check could not run (for example `expo-doctor` without internet). In an interactive terminal you see a progress bar per check; the percentages are estimates from the previous run, because the tools report no progress. A check that hangs is stopped after 180 seconds and shown with its last output (`CHECK_TIMEOUT_SECONDS` changes the limit). `--json` writes the full report, with every issue, to `check-report.json` (git-ignored).

**CI.** `.github/workflows/ci.yml` runs `npm run check` on every push to `main` and every pull request. It annotates the files with their problems (errors for blocking checks, warnings for lint), writes a summary on the run page and uploads `check-report.json` as an artifact. It installs with `npm ci` when a `package-lock.json` is committed, so commit the lockfile.

`expo-doctor` compares your dependencies with the versions Expo currently expects for your SDK, so it starts failing when Expo publishes patch updates. `npx expo install --check` lists them and `npx expo install --fix` applies them.

## EAS Builds

`eas.json` has three build profiles: `development`, `preview` and `production`. Run `eas init` first to link the project to your own EAS account. The `development` profile builds a development client, so EAS asks to install `expo-dev-client` the first time. Set your `EXPO_PUBLIC_*` variables in the matching EAS environment, because `.env` is not uploaded.

## Persisted Cache

Server data survives closing the app. The TanStack Query cache is saved to disk after every change and restored when the app starts, so a screen shows its last data immediately and refreshes it in the background when it is older than `staleTime` (60 seconds). Refetch on focus and reconnect, pull-to-refresh and invalidation work exactly as before.

Three parts, each in `lib/cache/`:

- the **cache** is the QueryClient's memory, as before
- the **persister** saves a snapshot of it to storage (at most once per second) and loads it back at launch
- the **storage** is a small key-value box: a SQLite store (`expo-sqlite`) on iOS and Android, `localStorage` on the web

SQLite is used instead of AsyncStorage because the cache is saved as one value, and AsyncStorage on Android cannot read a single value larger than 2 MB (6 MB in total). `expo-sqlite` is a native module: rebuild your development build after adding it.

Resource hooks do not change. A hook never touches the storage or a key: every successful query is saved unless it opts out.

**Keeping a query out of the saved cache.** Set `persist: false` in the query's `meta`, in the shared options function so every use of the key agrees. It sits next to `reportErrors` and is typed.

```ts
export const meOptions = () =>
  $api.queryOptions("get", "/v1/me", undefined, {
    select: (res) => res.data,
    meta: { reportErrors: true, persist: false }, // not written to disk
  });
```

| You want | Write this |
|---|---|
| Normal data, kept across launches | Nothing: this is the default |
| Not written to disk, still reused during the session | `meta: { persist: false }` |
| Always live: never reuse old data at all | `meta: { persist: false }` plus `staleTime: 0` and `gcTime: 0` |

`persist: false` only keeps the response off the disk: it is still held in memory (the default `gcTime` is 7 days, see below), so add `gcTime: 0` for sensitive or fast-changing data. The saved copy is stored unencrypted, unlike the token in SecureStore, so use `persist: false` for responses you would not want sitting unencrypted on the phone (personal or payment data, or anything that returns a secret). Mutations are never saved, so the token a login returns never reaches the disk.

**Invalidation and removal need no extra code.** They change the cache, and the next snapshot replaces the saved one:

```ts
// marked stale, refetched if a screen shows it, and saved
queryClient.invalidateQueries({
  queryKey: $api.queryOptions("get", "/v1/items").queryKey,
});
// gone from memory and, within a second, from disk
queryClient.removeQueries({ queryKey: itemOptions(id).queryKey });
```

An invalidated query is saved as stale and refetches when a screen uses it after the next launch.

**Clearing the cache.** `clearCache()` cancels in-flight queries, empties the cache and deletes the saved copy at once:

```ts
import { clearCache } from "@/lib/queryClient";

await clearCache(); // memory and disk
```

It runs by itself when the session ends (logout, an expired token, or a launch with no token), so no data survives to the next user. Data from a guest session is therefore not kept across launches.

**Looking inside the cache.**

```ts
import { getCacheInfo } from "@/lib/cache/persist";
import { queryClient } from "@/lib/queryClient";

// In memory
queryClient.getQueryCache().getAll();                 // every query held
queryClient.getQueryData(key);                        // the data of one
queryClient.getQueryState(key);                       // status, dataUpdatedAt, isInvalidated

// On disk
const info = await getCacheInfo(queryClient);
// { inMemory, saved, savedQueries, savedHashes, savedSize, savedAt }
```

`savedHashes` holds the `queryHash` of each saved query, so `query.queryHash` tells you whether a given query is on disk. `savedSize` is in characters and `savedAt` in milliseconds since the epoch. `useIsRestoring()` from `@tanstack/react-query` is `true` while the saved cache loads at launch; queries wait for it, so screens rarely need it.

**The Cache panel.** Sign in and open the demo dashboard home: the Cache card is a live window onto all of this. A dark list shows every query in memory with its age, whether it is fresh or stale, and whether it is on disk; below it are the totals for the saved copy (queries, size, last saved), a Clear cache button and a Reload app button. Open Items, watch its row appear and turn "on disk", tap Reload app and the rows return before any screen asks for data: that is the restore. The panel is example-only and goes with `npm run configure`; `getCacheInfo()` stays.

**Settings** (all in `lib/cache/persist.ts` unless noted):

| I want to... | Do this |
|---|---|
| Change how long data is kept | `CACHE_MAX_AGE` (default 7 days) |
| Discard old caches after a response shape changes | Bump `CACHE_VERSION` |
| Change how often the cache is written | `throttleTime` in `createAsyncStoragePersister` (default 1 second) |
| Use another storage | Edit `lib/cache/storage.ts`: any object with `getItem`, `setItem` and `removeItem` |

Keep `gcTime` at `CACHE_MAX_AGE` or higher. `lib/queryClient.ts` sets it for you: with TanStack's 5 minute default, unused queries are garbage collected and dropped from the saved cache.

## Offline Mode

The app never blocks the user when the connection drops. While the device is offline:

- a warning strip, "You are offline. New data is not available until you reconnect.", shows above the header of every screen, in every route group, and disappears when the connection returns
- queries pause instead of failing, so there are no error toasts, and they resume by themselves on reconnect
- screens keep showing the data they already have, including data restored from the [saved cache](#persisted-cache) after a restart
- mutations (a form submit, a delete) wait too and run when the connection returns, so a form submitted offline stays pending until then

"Offline" means no connection, or a connection with no internet: it is checked against the `reachabilityUrl` in `lib/queryClient.ts`, and it is the same state TanStack Query uses to pause requests, so what the user sees always matches what the app does.

A screen with no data yet cannot show an error, because nothing failed. Its query is paused: `isLoading` is `false` and `isPaused` is `true`. Say why it is empty:

```tsx
const { items, isLoading, isPaused } = useItems();

// ListEmptyComponent
isLoading ? <ActivityIndicator /> : isPaused ? <Text>Offline. Items load when the connection returns.</Text> : <Text>No items yet.</Text>
```

To react to the state anywhere else, use the hook:

```tsx
import { useIsOffline } from "@/hooks/core/useIsOffline";

const offline = useIsOffline(); // true while offline
```

| I want to... | Do this |
|---|---|
| Change the banner's text, icon or colors | `components/navigation/offlineBanner.tsx` |
| Remove the banner | Delete `<OfflineBanner />` from `app/_layout.tsx` |
| Change what counts as online | `NetInfo.configure` and the listener, both in `lib/queryClient.ts` (configure must stay above the listener) |

The banner covers the status-bar area itself, and `AppHeader` drops its own top inset while the banner shows (it reads `useIsOffline()`), so the area is padded once. A screen that adds its own top inset should do the same.

## Social Login

Google and Apple sign-in are built in. The app signs in with the provider on the device, gets an **ID token**, and sends it to one backend endpoint, which answers with your own token exactly like a normal login. After that the app behaves the same as email login.

| Provider | How | Platforms |
|---|---|---|
| Google | Generic OpenID browser sheet with PKCE (`lib/social/oidc.ts`) | iOS, Android |
| Apple | Native sheet (`expo-apple-authentication`) | iOS only |

A provider shows a button only where it is configured: with no Google client ID, or on Android for Apple, there is no button. `<SocialButtons />` sits on the login screen and can go on any other screen.

**Set up Google.**

1. In the Google Cloud console create a project, open **Google Auth Platform**, fill in the consent screen (audience **External**) and add your account under **Audience, Test users**.
2. **Clients, Create client**: an **iOS** client (your bundle ID) and an **Android** client (your package name and the SHA-1 of the key your build is signed with).
3. On the Android client, under **Advanced settings**, turn on **Enable custom URI scheme**. Google blocks it by default and the sign-in cannot return to the app without it.
4. Put both IDs in `.env` as `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` and `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID`. `app.config.ts` adds the iOS redirect scheme from the iOS ID. Android returns to the package name, which must be listed in the `scheme` array of `app.json`: a project from the npm template already has it, and if you rename `android.package`, rename that scheme too.
5. Rebuild the native app (`npx expo prebuild --clean`, then `npx expo run:android` or `run:ios`). Expo Go cannot run Google sign-in, and a changed scheme list needs a new native build.

Getting the SHA-1: for a local debug build run `keytool -list -v -keystore android\app\debug.keystore -alias androiddebugkey -storepass android -keypass android`; for an EAS build run `eas credentials`. Debug and release keys differ, so each needs its own Android client.

The client IDs are public (they ship inside the app) but belong to one app, so the template ships them empty. For EAS builds set the same two variables in the EAS environment, because `.env` is not uploaded.

**Set up Apple.** Nothing to configure in the template: the plugin and `ios.usesAppleSignIn` are already in `app.json`. Build for iOS on a real device with an Apple developer account. App Store review expects Sign in with Apple whenever another third-party login is offered.

**Choose providers.** `social/providers.ts` lists them in button order. Remove an entry to hide it.

**Add another OpenID provider** (Microsoft, LinkedIn, Okta, Auth0...). Google is itself just configuration on the generic helper, so another provider is another entry. This Microsoft example has not been tested here:

```ts
oidcProvider({
  id: "microsoft",
  label: "Microsoft",
  icon: "logo-microsoft",
  issuer: "https://login.microsoftonline.com/common/v2.0",
  clientId: { ios: process.env.EXPO_PUBLIC_MICROSOFT_CLIENT_ID, android: process.env.EXPO_PUBLIC_MICROSOFT_CLIENT_ID },
  redirectUri: { ios: "your.bundle.id:/oauthredirect", android: "your.package.name:/oauthredirect" },
}),
```

Then add the id to the `provider` enum in `openapi/openapi.yaml` and run `npm run gen:api`, add its variables to `.env.example` and `scripts/commands/env/schema.mjs`, and register its redirect scheme in `app.json`. Providers that issue no ID token (GitHub, X, Discord) and Facebook (an SDK with different tokens per platform) do not fit this flow.

**The backend contract.** `POST /v1/auth/social` with `{ provider, id_token, name?, device_name }` returns `{ message, data: { token } }`, the same shape as `/v1/auth/login`. The backend must verify the token with the provider before creating a session: the signature against the provider's published keys, the issuer, the expiry, and the audience (accept every client ID your apps use: iOS, Android and, for Apple, the bundle ID). Decide what happens when the email already exists (link or reject). Apple sends the name and email only the first time, so store them then. With Laravel, Sanctum issues the token and Socialite or a JWT library can do the verification.

**Status.** Verified on a device: Google on Android (debug build). Not yet run on a device: Google on iOS and Apple, which follow the providers' documentation.

## Analytics

The app calls one API, `analytics.track(name, props)`, and a config file decides where the events go. Nothing else in the app imports an analytics SDK, so changing or removing the vendor never touches your screens.

```ts
import { analytics } from "@/lib/analytics";

analytics.track("report_exported", { format: "pdf" });
analytics.identify(user.id);   // once your app knows the signed-in user
analytics.setEnabled(false);   // when a user declines consent
```

**What happens on its own.** Every route change sends a screen view (the path only, never the query string or params). Signing out resets the user, so the next person on the device is not tied to the last one.

**Choosing where events go.** `analytics/adapters.ts` lists the adapters. `ANALYTICS_ENABLED` there switches everything off. An adapter with no keys receives nothing, so a new project sends no data until you opt in.

| Adapter | What it does |
|---|---|
| PostHog (`lib/analytics/posthog.ts`) | Product analytics: events, funnels, retention, feature flags. Mobile only |
| Console (`lib/analytics/console.ts`) | Prints every event in Metro during development. Never active in a production build |

**Set up PostHog.** Create a project at PostHog, put the project key in `.env` as `EXPO_PUBLIC_POSTHOG_API_KEY`, and set `EXPO_PUBLIC_POSTHOG_HOST` to `https://us.i.posthog.com` or `https://eu.i.posthog.com` to match your project (the default is the US address). Restart Metro with `npx expo start -c` after editing `.env`. Product analytics works in Expo Go. Session replay and crash symbolication need a development build and extra native setup that the template does not include.

**Add another adapter.** Write one file that returns an `AnalyticsAdapter` (`lib/analytics/types.ts`: `track`, `screen`, `identify`, `reset`, `setEnabled`, `isConfigured`) and add it to the list in `analytics/adapters.ts`. A failing adapter never breaks the app or the other adapters.

**Privacy.** Analytics collects device and usage data. Decide what your app needs to ask for, and call `analytics.setEnabled(false)` for users who decline; PostHog remembers the choice.

**Status.** The event layer and the screen tracking have been run in development. Events arriving in the PostHog dashboard depend on your key and project, so confirm that in your own project.

## Languages

The app is translated with `i18next`, and the language can be switched inside the app. English and Arabic ship, so both a left-to-right and a right-to-left language are exercised.

**Which language is used**, in order: the language the user picked in the app (saved on the device), then the device language if the app ships it, then English. The picker is in the menu panel (`components/navigation/languageSwitcher.tsx`), so guests can reach it. "Device language" in the picker follows the phone again, including after the user changes the phone's language and returns to the app.

**Managing languages.** Languages are configured in one file, `i18n/languages.ts`: for each one its code, its name written in itself, whether it is right to left, and its locale file. The `lang` command edits it and keeps the other two places that must agree in step:

```
npm run lang                       list the languages and check they agree
npm run lang -- add fr             add French
npm run lang -- add ckb --rtl      add one, forcing the direction
npm run lang -- add xx --name "Name in its own language"
npm run lang -- remove fr          remove it (--keep-file keeps the locale file)
```

`add` creates `i18n/locales/fr.json` as a copy of `en.json` (translate the values, keep the keys and the `{{placeholders}}`), adds the entry to `languages.ts` and the code to `supportedLocales` of the `expo-localization` plugin in `app.json`. The direction defaults to right to left for Arabic, Hebrew, Persian, Urdu and similar. English is the source language and the fallback: it types every key and cannot be removed. A regional variant such as `pt-BR` uses the plain code (`pt`), because the app matches the device's language. After adding or removing a language, rebuild the native app, because `supportedLocales` is native configuration.

`npm run check` has a `languages` check that fails when the list, the locale files and `app.json` disagree: a missing locale file, a key missing from a locale, a `{{placeholder}}` that differs from English, or a code missing from (or extra in) `supportedLocales`. Editing the files by hand still works; the check catches a forgotten step.

**Text goes through `t()`.** Never write user-facing text in a component:

```tsx
import { useTranslation } from "react-i18next";

const { t } = useTranslation();
<Button title={t("common.signIn")} />
<Text>{t("items.deleteConfirm", { title: item.title })}</Text>
```

Outside a component (a store, a util), use the instance: `import i18n from "@/lib/i18n"` then `i18n.t("errors.network")`.

The text lives in `i18n/locales/en.json`, `ar.json` and so on. Keys are typed from `en.json`, so a typo is a compile error and keys autocomplete. Every other locale must contain the same keys: a missing one is a compile error too.

| I want to... | Do this |
|---|---|
| Add a piece of text | Add the key to `en.json` and to every other locale file, then use `t("group.key")` |
| Insert a value | `"hello": "Hello {{name}}"` and `t("hello", { name })` |
| Use plurals | `"item_one": "{{count}} item"`, `"item_other": "{{count}} items"` and `t("item", { count })` (Arabic needs `_zero`, `_one`, `_two`, `_few`, `_many` and `_other`) |
| Add a language | `npm run lang -- add fr`, then translate `i18n/locales/fr.json` (see below) |
| Remove a language | `npm run lang -- remove fr` |
| See the languages | `npm run lang` |
| Switch language from code | `setLanguage("ar")` or `setLanguage("system")` from `@/lib/i18n`, or `useLanguage()` |
| Read the current language | `const { language, isRtl } = useLanguage()` from `@/hooks/core/useLanguage` |
| Format a date or number | `new Intl.DateTimeFormat(language).format(date)` and `new Intl.NumberFormat(language).format(n)` |

**Right-to-left.** On iOS and Android, rows, text alignment, margins and `left` / `right` styles flip by themselves in a right-to-left language, so write layouts normally (on the web, rows and text flip, but a physical `left` / `right` does not). Three things do not flip by themselves, and the template already handles them:

- icons that point left or right (`arrow-back`, `chevron-forward`, ...) are mirrored by `Icon`
- a position measured on screen (the dropdown panel) uses the opposite edge, via `isRtlLayout()`
- a slide animation along the x axis (the drawer modal) reverses, via `isRtlLayout()`

Do the same in your own code: any physical coordinate or `translateX` needs `isRtlLayout()` from `@/lib/i18n/direction`.

On iOS and Android the layout direction is fixed when the app starts, so switching between a left-to-right and a right-to-left language **restarts the app**. Switching between two languages of the same direction is instant. On the web the direction changes immediately.

**The server.** Every request sends `Accept-Language` with the app language, so a backend that supports it (Laravel does, with a locale middleware) answers validation and success messages in that language. Queries are refetched when the language changes, so cached messages never stay in the old one. A `message` sent by the server is shown as is.

**Good to know**

- `expo-localization` is a native module: rebuild the development build after pulling this (`npx expo run:android`, `npx expo run:ios` or a new EAS build).
- The default font, Poppins, has no Arabic letters, so Arabic text falls back to the system font. To use an Arabic font, add it in `theme/typography.ts`.
- The whole example is translated, including the in-app guide and component docs (under the `dev` key of each locale file). Code samples stay in English.
- `npm run configure` removes the example's translations along with its screens: the `dev` key of every locale file.

## Project Structure

```
app/                       Expo Router files only: layouts, guards and thin route files
  (tabs)/                  Public tab interface (Home and Data, example only)
  (auth)/                  Unauthenticated screens (login)
  (dashboard)/             Auth-gated area; _layout.tsx is the guard
    dev/                   The demo dashboard group (example only)
screens/
  dev/                     Home, Data and demo dashboard screens (example only)
components/
  ui/                      The UI kit
  navigation/              Tab bar, header, drawer content, offline banner, language switcher
  dev/                     Building blocks and live demos for the guide (example only)
  skeleton/dev/            Loading placeholders of the demo screens (example only)
theme/                     Tokens, size scale, typography, useTheme()
api/
  client.ts                The openapi-fetch client, middleware, unwrap, multipart
  query.ts                 $api: typed query and mutation hooks
  errors.ts                ApiError, isApiError, field errors
  pagination.ts            Page-number pagination
  types.ts                 JsonBody / ResData / ResItem type helpers
  schema.d.ts              GENERATED from the OpenAPI spec (do not edit)
hooks/
  core/                    Prebuilt hooks (ErrorToastListener, usePresence, useRefreshControl, useIsOffline, useLanguage)
  resources/dev|prod/      One file per API resource (*.r.ts)
stores/
  core/                    Error store
  dev|prod/                Auth store
lib/
  cache/                   The saved query cache: persister, storage, clearing
  i18n/                    i18next setup, language choice and layout direction
  social/                  The sign-in adapters (OpenID and Apple)
  media/                   pickMedia (gallery and files) and the MediaAsset type
  location/                Current position, place search and address lookup (expo-location)
  map/                     The HTML page of the maps (Leaflet)
  analytics/               The analytics API and its adapters
  constants/dev/           The guide's text (example only)
  queryClient.ts           The query client and everything wired to it
openapi/openapi.yaml       Demo contract served by the mock
social/providers.ts        Which social logins are offered
analytics/adapters.ts      Where analytics events go
i18n/                      Translations: languages.ts and locales/
app.config.ts              Config that depends on .env, on top of app.json
eas.json                   EAS build and submit profiles
scripts/
  cli.mjs                  The one entry point (npm run cli)
  commands/                check/, env/ (the env rules), configure/, gen-api.mjs
  lib/                     Helpers shared by the commands
metro.config.js            Validates the environment before anything is bundled
eslint.config.js           Lint rules (the Expo flat config)
.github/workflows/ci.yml   Runs npm run check on pushes to main and pull requests
```

## The UI Kit

Everything is imported from `components/ui` and styled from the theme, so the components look consistent without extra styling.

| Group | Components |
|---|---|
| Foundations | `theme` tokens, `Text` and typography, the shared control size scale |
| Controls | `Button`, `Input`, `TextArea`, `Switch`, `Checkbox`, `RadioGroup`, `Chip`, `SocialButtons`, `OtpInput` |
| Display | `Card`, `Icon`, `Badge`, `Avatar`, `Skeleton`, `List`, `RefreshScrollView` |
| Overlays | `Dropdown`, `Modal`, `Toast` |

- **Rebrand:** edit the colors, radius and spacing in `theme/tokens.ts`.
- **Change the font:** list your font files in `appFonts` and map them to weights in `fontFamilies`, both in `theme/typography.ts`. Set `defaultFamily` to choose the family every component uses.
- **Resize the kit:** the control heights live in `theme/sizes.ts`.

Props, signatures and live examples for every component are on the Home tab, and the standards behind them are in [ARCHITECTURE.md](./ARCHITECTURE.md#components-and-theme).

### Advanced components

These need a WebView, native modules or device permissions, so they are optional: `npm run configure` removes them together with their packages and `app.json` settings. The essential kit above never imports them. They are `RichTextEditor`, `RichText`, `pickMedia`, `CameraModal`, `ScannerModal`, `MapDisplay` and `MapPickerModal`.

- **Rich text:** `RichTextEditor` is a WebView editor that produces HTML, and `RichText` renders it. The toolbar buttons, font sizes, preset colors and tag styles are in `lib/constants/richTextConfig.ts`. They use `react-native-pell-rich-editor`, `react-native-webview` and `react-native-render-html`, which contain native code, so rebuild the app after installing them. The editor does not pick images: pass `onPickImage` (the image button shows only then).
- **Camera, gallery and scanner:** `pickMedia` (`lib/media/`) opens the gallery, or the file browser with `type: "file"`, and returns `MediaAsset[]`. `CameraModal` takes photos and video, flips the camera, and can open the gallery and a preview step. `ScannerModal` reads QR codes or barcodes and hands the result to your screen. They use `expo-camera`, `expo-image-picker` and `expo-video`, and the plugins in `app.json`, so run `npx expo install expo-camera expo-image-picker expo-video expo-document-picker` and rebuild the app. Change the permission texts in `app.json`.
- **Maps:** `MapDisplay` shows a map with a pin (Leaflet in a WebView, no API key, needs the network). `MapPickerModal` is a full-screen picker with optional locate-me, search and street address, and returns `{ lat, lng, address? }`. The tile server, attribution and zoom levels are in `lib/constants/mapConfig.ts`; the default is the public OpenStreetMap server, which is for light use only, so point it at a tile provider before you ship. Locate, search and address use `expo-location` (`lib/location/`) and its plugin in `app.json`, so run `npx expo install expo-location` and rebuild the app.

## Commands

| Command | What it does |
|---|---|
| `npx expo start` | Start the app (`-c` clears the cache). The environment is checked first |
| `npm run mock` | Serve the demo API on port 4010 |
| `npm run gen:api` | Regenerate `api/schema.d.ts` from the spec |
| `npm run check` | Every project check in one report (see above) |
| `npm run check:env` | Validate the `EXPO_PUBLIC_*` variables |
| `npm run env:off`, `env:on`, `env:status` | Turn the environment validation off or on, or show its state |
| `npm run lang` | List the app languages, check them, or `-- add fr` / `-- remove fr` (see [Languages](#languages)) |
| `npm run configure` | Remove the example and the optional features you do not want (see above) |
| `npm run cli` | List the script commands |
| `npx tsc --noEmit` | The type-check alone |

Everything in `scripts/` is plain Node (`.mjs`, no dependencies) behind one entry point. `npm run cli` lists the commands and `npm run cli -- help check` shows the options of one. Each command is a small module in `scripts/commands/`, and a new check or command is one file plus one line, described in [ARCHITECTURE.md](./ARCHITECTURE.md#scripts-and-tooling).

## Core Dependencies

| Package | Purpose |
|---|---|
| `expo-router` | File-based navigation, typed routes |
| `@tanstack/react-query` | Server state: caching, refetching, pagination, mutations |
| `openapi-fetch`, `openapi-react-query` | Typed HTTP client and hooks driven by the generated schema |
| `zustand` | App and UI state only (auth token, error, toasts) |
| `expo-secure-store` | Token storage |
| `react-hook-form`, `zod`, `@hookform/resolvers` | Form state and validation |
| `i18next`, `react-i18next`, `expo-localization` | Translations, the language switcher and the device language |
| `expo-crypto`, `expo-apple-authentication` | PKCE for the OpenID sign-in, and the native Apple sheet |
| `posthog-react-native`, `expo-file-system`, `expo-application`, `expo-device` | PostHog analytics and its Expo peer packages |
| `@react-native-community/netinfo` | Connectivity for the offline screen and query pausing |
| `@tanstack/react-query-persist-client`, `@tanstack/query-async-storage-persister`, `expo-sqlite` | The saved query cache |
| `expo-camera`, `expo-image-picker`, `expo-video`, `expo-document-picker`, `expo-location`, `react-native-webview`, `react-native-pell-rich-editor`, `react-native-render-html` | The advanced UI kit (optional) |
| `react-native-size-matters` | Responsive scaling |
| `expo-linear-gradient` | Gradient buttons and cards |
| `@expo/vector-icons` | Icons (Ionicons) |
| `react-native-reanimated` | Installed; the UI kit animates with React Native's `Animated` |
| `expo-system-ui` | Makes `userInterfaceStyle: "automatic"` work on Android, so the light and dark theme follows the system |

## Further Reading

- [ARCHITECTURE.md](./ARCHITECTURE.md): the rules, each layer, the error flags, the auth flow, the UI standards, and how to add resources, screens and components.
- [AGENTS.md](./AGENTS.md): the same conventions, condensed for coding agents.

## Notes

- `npm run gen:api` and `npm run mock` fetch tooling with `npx` on first use, so they need internet access.
- `npm run check` runs `expo-doctor`, which needs internet access. Use `npm run check -- --skip doctor` offline.
- The mock is stateless and serves one page of items, so create, delete and "load more" are visible in the Prism terminal but not in the list.
