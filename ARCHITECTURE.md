# Architecture

How the template is organized and why. Read this before adding features; it keeps every project built from the template consistent.

## The Rules

1. **Types come from the schema.** Request and response types are generated from the OpenAPI spec (`api/schema.d.ts`) and named through helpers in `api/types.ts`. Never hand-write an API type.
2. **Cache keys come from the schema too.** Keys are derived from the method, path and request by `$api` (openapi-react-query). Never write a key array by hand.
3. **Server data lives in TanStack Query.** Anything that comes from, or is saved to, the backend (the user, lists, details) is server state. It is cached, expired and refetched by TanStack Query, and never copied into a store.
4. **Zustand is for app and UI state only.** The auth token and status, the current error and UI toggles belong in stores. If it came from the API, it does not.
5. **One resource, one file.** Each API resource has a single hooks file with its query options and hooks. Components never call the client directly.
6. **Components stay thin.** Screens call resource hooks and render. No `fetch`, no cache keys, no envelope handling in UI code.
7. **Mutations invalidate; they do not patch the cache.** After a write, invalidate the affected keys and let the refetch bring the truth.
8. **Failures throw.** The client throws an `ApiError` for any non-2xx response, so hooks never branch on an `error` field.
9. **Tokens, not literals.** Colors, radius, spacing, sizes and fonts come from the theme. A component never hard-codes them.

## How Data Flows

```
Screen ──calls──▶ resource hook (hooks/resources/*.r.ts)
                       │  $api.queryOptions / $api.useMutation
                       ▼
                  api/client.ts  (openapi-fetch + middleware)
                       │  adds token, throws ApiError on non-2xx,
                       │  signs out on an authenticated 401
                       ▼
                    Backend

Result ──▶ TanStack Query cache ──▶ Screen
Failure ─▶ lib/queryClient.ts routing ─▶ error store ─▶ toast
                                      └▶ or inline in the screen
```

State ownership:

| State | Where | Example |
|---|---|---|
| Server state | TanStack Query | current user, items, any list or detail |
| App state | Zustand (`stores/`) | auth token and status, the pending error |
| UI state | Zustand or `useState` | open drawer, selected filter |
| Form state | `react-hook-form` or `useState` | input values, field errors |

## The API Layer (`api/`)

### `client.ts`

The single `openapi-fetch` instance. Its middleware:

- attaches `Authorization: Bearer <token>` from the auth store
- logs failures and throws an `ApiError` for every non-2xx response
- ends the session when an *authenticated* request returns 401 (a wrong-password login does not count, because it carries no token)
- logs network failures and lets them propagate

The base URL is chosen by `EXPO_PUBLIC_IS_TESTING`: `true` uses `EXPO_PUBLIC_API_DEV_URL`, `false` uses `EXPO_PUBLIC_API_BASE_URL`. The values are validated before the app is bundled (see [Environment validation](#environment-validation)), and `client.ts` still throws at start if the chosen URL is missing.

### `query.ts`

Exports `$api`, the openapi-react-query wrapper around the client. It provides typed `queryOptions`, `useQuery`, `useInfiniteQuery` and `useMutation`. Paths, params, bodies and responses are all inferred from `schema.d.ts`.

### Helpers in `client.ts`

| Helper | Use |
|---|---|
| `unwrap(call)` | resolves the envelope's `data`; used by hand-written mutations |
| `multipart(fields)` | request options for file uploads: `multipart({ avatar: { uri, name, type } })` |

For hooks that use `$api`, the envelope is removed with an inline `select: (res) => res.data` on queries; a mutation's `onSuccess` receives the whole envelope (`res.data`, `res.message`).

### Type helpers (`types.ts`)

```ts
JsonBody<"/v1/auth/login", "post">   // request body
ResData<"/v1/items/{item}">          // `data` of the 200 response
ResItem<"/v1/items">                 // one element of a list response
```

The method defaults to `"get"`. `ResData` reads the `200` response; for an endpoint that returns another success code, take the type from the hook's return value instead.

### Errors (`errors.ts`)

`ApiError` carries `status`, `body`, `method` and `url`, plus `fieldErrors` (the first message per field, ready for inputs). Check with `isApiError(error)`. The error body shape is Laravel's `{ message, errors }`; change `ErrorBody` if your backend differs.

### Pagination (`pagination.ts`)

Handles standard Laravel page-number pagination (`meta.current_page` and `meta.last_page`) through `nextLaravelPage`. For cursor or offset pagination, edit this file. It is the only place that knows the paging shape, so resource hooks do not change.

## Resources (`hooks/resources/`)

A resource file is named in PascalCase with the `.r.ts` suffix (`Items.r.ts`). It exports, as needed:

1. **Types** derived from the schema (`export type Item = ResItem<"/v1/items">`)
2. **Query options** built with `$api.queryOptions`, reusable for prefetching and invalidation
3. **Query hooks** wrapping the options (`useItems`, `useMe`)
4. **Mutation hooks** (`useCreateItem`, `useDeleteItem`, ...) that invalidate on success

`dev/` holds resources for the mock backend; `prod/` is where your real resources go. `Items.r.ts` is the worked example: copy it.

### Queries and keys

Build the options from `$api`, unwrap the envelope with an **inline** `select`, and pass them to `useQuery`. Write the `select` inline: a shared generic helper loses the response type.

```ts
export const meOptions = () =>
  $api.queryOptions("get", "/v1/me", undefined, {
    select: (res) => res.data,
    meta: { reportErrors: true },
  });

export function useMe() {
  const status = useAuthStore((s) => s.status);
  return useQuery({ ...meOptions(), enabled: status === "authed" });
}
```

- Invalidate with `$api.queryOptions("get", path).queryKey`, never a literal array.
- The list key prefix-matches an infinite list but not detail queries. Invalidate a detail explicitly.
- `$api` passes the abort signal to the client for you.

### Infinite lists

```ts
const query = $api.useInfiniteQuery(
  "get", "/v1/items", {},
  {
    pageParamName: "page" satisfies QueryParamName<"/v1/items">,
    initialPageParam: 1,
    getNextPageParam: nextLaravelPage,
    select: (data) => data.pages.flatMap((page) => page.data),
    meta: { reportErrors: true },
  },
);
return { ...query, items: query.data ?? NO_ITEMS };
```

A string option that names a spec field (like `pageParamName`) needs the `satisfies QueryParamName` guard: TypeScript cannot check it otherwise.

### Mutations: two styles

**Automatic (the default).** The variables are the request, so `$api.useMutation` builds the call from the spec and you call `mutate({ body, params })`.

```ts
export function useCreateItem() {
  const queryClient = useQueryClient();
  return $api.useMutation("post", "/v1/items", {
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: $api.queryOptions("get", "/v1/items").queryKey,
      }),
    meta: { skipGlobalError: true },
  });
}

createItem.mutate({ body: { title, description: null } });
```

**Manual.** Write a plain `useMutation` whose `mutationFn` calls `client` and `unwrap` when the hook must shape the request before it is sent or the result before it is used. Login is the case: it adds a `device_name` the screen should not know about, then stores the token.

```ts
export function useLogin() {
  return useMutation({
    mutationFn: async (body: JsonBody<"/v1/auth/login", "post">) =>
      unwrap(
        client.POST("/v1/auth/login", {
          body: { device_name: DEVICE_NAME, ...body },
        }),
      ),
    onSuccess: (session) =>
      useAuthStore.getState().setSession(session.token),
    meta: { skipGlobalError: true },
  });
}
```

Rule of thumb: if the screen can pass the request as it is, use `$api.useMutation`. If the hook adds, hides or transforms something, write it by hand. Both styles keep the same typing, the same `ApiError` and the same global error handling. Mutations never retry.

### Deleting by id

A hook that targets one record does not take the id as an argument. The screen passes it in the path params, so one hook serves every row. After the delete, drop that item's cached detail (a refetch would 404) and refresh the list.

```ts
export function useDeleteItem() {
  const queryClient = useQueryClient();
  return $api.useMutation("delete", "/v1/items/{item}", {
    onSuccess: (_res, variables) => {
      queryClient.removeQueries({
        queryKey: itemOptions(variables.params.path.item).queryKey,
      });
      return queryClient.invalidateQueries({
        queryKey: $api.queryOptions("get", "/v1/items").queryKey,
      });
    },
  });
}

deleteItem.mutate({ params: { path: { item: item.id } } });
```

### File uploads

Wrap the file in `multipart()`. The file is `{ uri, name, type }`, which is what an image picker returns. That is the shape image and document pickers return. The example has no upload demo, because the mock has no upload endpoint.

```ts
upload.mutate(multipart({ avatar: { uri, name, type } }));
upload.mutate({ params, ...multipart({ avatar: file }) }); // with path params
```

### Adding a resource

1. Make sure the endpoint is in your spec and run `npm run gen:api`.
2. Create `hooks/resources/prod/Posts.r.ts`:

```ts
import { $api } from "@/api/query";
import type { ResData } from "@/api/types";
import { useQuery, useQueryClient } from "@tanstack/react-query";

export type Post = ResData<"/v1/posts/{post}">;

export const postOptions = (id: number) =>
  $api.queryOptions(
    "get",
    "/v1/posts/{post}",
    { params: { path: { post: id } } },
    { select: (res) => res.data, meta: { reportErrors: true } },
  );

export const usePost = (id: number | undefined) =>
  useQuery({ ...postOptions(id ?? 0), enabled: id != null });

export function useCreatePost() {
  const queryClient = useQueryClient();
  return $api.useMutation("post", "/v1/posts", {
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: $api.queryOptions("get", "/v1/posts").queryKey,
      }),
    meta: { skipGlobalError: true },
  });
}
```

3. Use it in a screen: `const { data: post, isLoading } = usePost(id);`

For lists use `$api.useInfiniteQuery` as above. For writes, invalidate the affected keys in `onSuccess`.

## Error Handling

### The flags

Two typed `meta` flags control whether a failure becomes a global toast or is left to the screen:

| Flag | On | Effect |
|---|---|---|
| `meta: { reportErrors: true }` | queries | Toast when this query fails. Queries are **silent by default**, so a background refetch never interrupts the user. |
| `meta: { skipGlobalError: true }` | mutations | Skip the toast for 4xx errors, because the screen shows them inline. Mutations **toast by default**. |

`skipGlobalError` only covers 4xx. A 5xx or a network failure on a mutation always toasts, since nothing inline can handle it.

Choosing a flag:

- Mutation behind a form (login, update profile, create item): `skipGlobalError`, and show `error.fieldErrors` or `error.message` inline.
- Mutation with no form (logout, delete, a "resend" button): no flag, so the toast is the feedback.
- Query whose failure matters (a detail screen with no cached fallback): `reportErrors`.
- Background or secondary query: no flag.

### Showing an error inline

A hook's error is typed from the spec and may be `never`, so read it as `unknown` and narrow:

```tsx
const { mutate, error } = useUpdateMe();   // skipGlobalError

const failure: unknown = error;
const inline = isApiError(failure) && failure.status < 500 ? failure : null;
const fields = inline?.fieldErrors ?? {};
const general = inline && !fields.name && !fields.email ? inline.message : null;

<Input label="Name" error={fields.name} />
```

### The pipeline

1. `api/client.ts` throws an `ApiError` (or fetch throws a network `TypeError`).
2. The `QueryCache` / `MutationCache` in `lib/queryClient.ts` applies the flag rules.
3. If the error should surface, it calls `useErrorStore.getState().reportError(error)`.
4. `stores/core/error.store.ts` classifies it (validation, auth, forbidden, not found, server, network, unknown), logs it and publishes it. Cancelled requests are ignored.
5. `ErrorToastListener` (mounted in the root layout next to `ToastHost`) shows a toast: the message, the remaining validation errors as details and the status as a badge. To change a toast's title or duration per error type, edit `ERROR_CONFIG` in `hooks/core/useErrorListener.ts`.

`useErrorStore.getState().showError(error)` does the same as `reportError` and then rethrows, for the rare call site that wants to surface an error and still propagate it.

### Retries and connectivity

Queries retry twice on 5xx and network failures and never on 4xx (`lib/queryClient.ts`); mutations never retry, so a form cannot be silently submitted twice. Requests pause while offline and resume on reconnect. The app does not redirect or block: it stays usable, and the [offline banner](#the-navigation-shell-componentsnavigation) tells the user the data may be out of date.

### Offline mode

Offline is one signal, TanStack Query's `onlineManager`, fed by NetInfo in `lib/queryClient.ts` (a connection with no reachable internet counts as offline; the reachability check is configured in `lib/queryClient.ts`). Everything reads it:

- **Queries** pause (`fetchStatus: "paused"`) with no error and no toast, and resume on reconnect. A query with no data yet has `isLoading: false` and `isPaused: true`, so a screen that wants to explain an empty list checks `isPaused`.
- **Mutations** use the same rule: they wait and run when the connection returns.
- **The saved cache** keeps screens filled after a restart, so an offline launch still shows the last data (see Persisted cache).
- **The banner** (`components/navigation/offlineBanner.tsx`) is mounted once in `app/_layout.tsx`, above the root Stack, so it sits above every header in every route group. It reads `useIsOffline()` (`hooks/core/useIsOffline.ts`), covers the top safe-area inset itself, and `AppHeader` drops its own inset while it shows.

### Persisted cache

The query cache is saved to disk and restored at launch (`lib/cache/`), so data survives closing the app. The `<PersistQueryClientProvider>` in the root layout restores the saved snapshot first, then keeps it saved: the persister writes a fresh snapshot after every cache change, at most once per second, and the latest snapshot wins.

```
launch:   storage ──read──▶ persister ──▶ QueryClient (memory) ──▶ screens, then a background refetch if stale
running:  cache change ──▶ persister (throttled) ──▶ storage
sign-out: clear memory ──▶ delete the saved copy at once
```

Resource hooks are unchanged: they never touch the storage or a key.

- **Storage** (`lib/cache/storage.ts`): a SQLite key-value store from `expo-sqlite`, in its own database file. On the web, `storage.web.ts` uses `localStorage` (and nothing during static rendering). SQLite replaces AsyncStorage because the cache is one saved value and AsyncStorage on Android cannot read a value over 2 MB.
- **What is saved** (`persistOptions` in `lib/cache/persist.ts`): successful queries, except those with `meta: { persist: false }`. Mutations and failed queries are not saved, so a login's token never reaches the disk. The saved copy is unencrypted, unlike the token in SecureStore.
- **Opting out.** `persist: false` goes in the query's `meta`, in the shared options function (like `reportErrors`; it is typed in `lib/queryClient.ts`). It only keeps the data off the disk. For data that must always be live, also set `staleTime: 0` and `gcTime: 0` on the query, because the global `gcTime` keeps unused queries in memory for `CACHE_MAX_AGE`.
- **Invalidation needs no code.** Invalidating, refetching and `removeQueries` all change the cache, so the next snapshot overwrites the saved one. An invalidated query is saved as stale and refetches when a screen uses it after the next launch. Restored data follows the normal rules: under `staleTime` (60 seconds) it is fresh and no request is made, older it is shown and refetched.
- **Lifetime.** `CACHE_MAX_AGE` (7 days) is how long a snapshot is restored, and `gcTime` in `lib/queryClient.ts` uses the same value: `gcTime` must not be lower, or unused queries are garbage collected and drop out of the snapshot. `CACHE_VERSION` is the TanStack `buster`: a snapshot saved under another version is discarded, so bump it when a response shape changes.
- **Clearing.** `clearCache()` cancels in-flight queries, empties the cache and deletes the saved copy. Emptying memory alone is not enough, because the next snapshot is written after the throttle, and an app closed in between would keep the old data on disk. It runs when the auth status becomes `guest` (logout, a 401, or a launch with no token).

**API reference.**

| Export | From | What it is |
|---|---|---|
| `queryClient` | `lib/queryClient.ts` | The QueryClient. `getQueryCache().getAll()`, `getQueryData(key)` and `getQueryState(key)` read what is in memory |
| `clearCache()` | `lib/queryClient.ts` | Cancels queries, empties the cache and deletes the saved copy |
| `getCacheInfo(client)` | `lib/cache/persist.ts` | Reads the cache for display: `{ inMemory, saved, savedQueries, savedHashes, savedSize, savedAt }` (`CacheInfo`) |
| `CACHE_MAX_AGE`, `CACHE_VERSION` | `lib/cache/persist.ts` | How long a snapshot is kept, and its version |
| `persistOptions` | `lib/cache/persist.ts` | What the provider in the root layout receives: the persister, `maxAge`, `buster` and what is saved |
| `persister` | `lib/cache/persist.ts` | The courier: `restoreClient()` reads the saved snapshot, `removeClient()` deletes it |
| `wipeCache(client)` | `lib/cache/persist.ts` | What `clearCache()` calls, for any QueryClient |
| `cacheStorage` | `lib/cache/storage.ts` | The key-value box (SQLite, or `localStorage` on the web) |
| `meta: { persist: false }` | a query's options | Keeps that query out of the saved cache |
| `useIsRestoring()` | `@tanstack/react-query` | `true` while the saved cache loads at launch |

- **Seeing it.** The Cache panel on the demo dashboard home (`components/dev/cachePanel.tsx`) lists the queries in memory live (age, fresh or stale, on disk or not), shows the saved copy's totals through `getCacheInfo()`, and has Clear cache and Reload app buttons. It is example-only; `getCacheInfo()` stays after `configure`.

## Auth

### The store (`stores/dev/auth.store.ts`)

Owns client state only: `token` and `status` (`loading`, `authed` or `guest`), plus `hydrate()`, `setSession(token)` and `clearSession()`. The token is persisted in SecureStore, which the OS stores encrypted. The user object is **not** here; it is server state in `useMe()`.

### The flow

1. **Boot.** The root layout calls `hydrate()` and holds the splash screen until fonts are loaded and the status is no longer `loading`. Guards therefore only ever see `authed` or `guest`.
2. **Sign in.** `useLogin()` (a manual mutation) calls the endpoint and, on success, runs `setSession(token)`. The login screen navigates when the status becomes `authed`.
3. **Requests.** The client middleware reads the token on every request.
4. **Sign out.** `useLogout()` calls the endpoint and clears the session even if the request fails.
5. **Expired token.** A 401 on an authenticated request clears the session.
6. **Cleanup.** When the status becomes `guest` for any reason, `lib/queryClient.ts` calls `clearCache()`: in-flight queries are cancelled and the cache is emptied in memory and on disk, so no data leaks to the next user. This includes a launch with no stored token, so guest data is not kept across launches.
7. **Redirect.** The dashboard guard sees `guest` and returns the user to login. No extra code is needed in the logout button.

### Social login

Sign-in with a provider ends in the same place as the email login: a token in `setSession`. Everything before that is in three places.

| File | Role |
|---|---|
| `social/providers.ts` | The one config file: which providers exist and their client IDs (read from `.env`). The list order is the button order |
| `lib/social/oidc.ts` | `oidcProvider({...})`: a generic OpenID sign-in for any provider. Discovery, PKCE, the system browser sheet, code for ID token |
| `lib/social/apple.tsx` | Apple's native sheet and its required button. iOS only |
| `lib/social/types.ts` | The adapter shape, `SocialCredential`, `SocialCancelledError`, `OAUTH_REDIRECT_PATH` |
| `components/ui/socialButtons.tsx` | One button per available provider. Calls `onCredential`; knows nothing about the API |
| `hooks/resources/dev/Auth.r.ts` | `useSocialLogin()`: sends `{ provider, id_token }` to `POST /v1/auth/social`, then `setSession` |
| `app/+native-intent.ts` | Makes the router ignore the link the browser returns to, so no not-found screen flashes |
| `app.config.ts` | Adds the Google iOS redirect scheme from `.env` on top of `app.json` |

Every adapter returns the same `SocialCredential` (`provider`, `idToken`, optional `name`), so the backend has one code path. The sheet closing is a `SocialCancelledError`, which the buttons ignore. The returned link must reach the sign-in sheet and not the router, which is why `+native-intent.ts` returns `null` for it.

### Switching to a real backend

Create `stores/prod/auth.store.ts` and update the imports (`git grep -n "stores/dev/auth.store"`). Resource hooks for auth belong in `hooks/resources/prod/`.

## Routes and Screens

### Convention

`app/` holds **route files only**: layouts, guards and thin route files. Screen implementations live in `screens/` and are rendered by the route:

```tsx
// app/(dashboard)/dev/items.tsx
export { default } from "@/screens/dev/dashboard/DashboardItemsScreen";
```

This keeps routing (URLs, groups, guards) separate from UI, so screens can be reused, moved or tested without touching the router.

### Route groups

| Group | Purpose | Guard |
|---|---|---|
| `(tabs)` | Public tab interface | none |
| `(auth)` | Login and other unauthenticated screens | none |
| `(dashboard)` | Authenticated area | `app/(dashboard)/_layout.tsx` |

### The dashboard guard

`app/(dashboard)/_layout.tsx` reads the auth status. Guests are redirected to login. Signed-in users landing outside a known group are sent to `DEFAULT_GROUP`.

To add a group (for example `admin`):

1. Create `app/(dashboard)/admin/` with its own `_layout.tsx` and routes.
2. Add `"admin"` to `VALID_DASHBOARD_GROUPS` in the guard.

### Roles

The template does no role branching, because a role is server state, not auth state. If your backend has roles, read the role from `useMe()` in the guard and redirect to the matching group. Filter menus from the same data, and also enforce the role on the server: hiding a link is not security.

### Adding a screen

1. Build it in `screens/<area>/<Name>Screen.tsx`, using resource hooks and UI primitives.
2. Add a route file that re-exports it from the right group.
3. For a new top-level group, register it in `app/_layout.tsx` as a `<Stack.Screen />`.

## The Navigation Shell (`components/navigation/`)

- **Tab bar** (`tabbar.tsx`): a floating bar for `app/(tabs)`. Every screen registered in the tabs layout with a `tabBarIcon` option becomes a tab, in layout order, with the title and icon from its options, so adding a tab never means editing the bar. A Menu button opens a panel above the bar that lists the same screens and holds `DrawerContent`. Navigation goes through `navigateToTab(route.key)`: it takes the route **key**, not the name.
- **Reserve space under it.** The bar floats over screens. Scrollable content under it uses bottom padding of `insets.bottom + TAB_BAR_CLEARANCE`.
- **Header** (`header.tsx`): back button (when there is history), the title, and an account entry: an avatar that opens the dashboard when signed in, a "Sign in" button for guests. It applies the top safe-area inset itself, so screens beneath it must not add `insets.top`.
- **Offline banner** (`offlineBanner.tsx`): a warning strip above the whole navigator while the device is offline. It is mounted once in the root layout, not per group, and it applies the top safe-area inset itself (the header drops its own while it shows).
- **Language switcher** (`languageSwitcher.tsx`): a chip for "Device language" and one per shipped language, each named in its own language. It is rendered by the drawer content, so guests can change the language.
- **Drawer content** (`drawerContent.tsx`): the menu panel's body. A list of links, the language switcher, and an account section: avatar, name, "Open dashboard" and "Sign out" when signed in, "Sign in" for guests. Panel height is `DRAWER_HEIGHT` in `tabbar.tsx`; content that overflows scrolls.

The header and drawer read the dev auth store and resource hooks; point them at your `prod` counterparts when you connect a real backend.

## Components and Theme

### Theme (`theme/`)

| File | Holds |
|---|---|
| `tokens.ts` | Colors (a light and a dark set chosen by the device), radius, spacing |
| `sizes.ts` | The control size scale and shared state constants |
| `typography.ts` | Fonts, weights, text sizes, line height |
| `useTheme.ts` | The hook that returns the active tokens |

```ts
const { theme, isDark, radius, spacing } = useTheme();

theme.primary  secondary  success  warning  error  info
theme.background  backgroundSecondary  surface  border  textPrimary  textSecondary
theme.primaryDark
radius   xs 6 · sm 10 · md 14 · lg 20 · xl 28 · full
spacing  xs 4 · sm 8 · md 16 · lg 24 · xl 32 · xxl 48
```

Never hard-code a color in a screen. To rebrand the app, edit the tokens.

### Typography

Fonts are global and configured in one file, `theme/typography.ts`:

- `appFonts`: the font files to load (loaded in `app/_layout.tsx`).
- `fontFamilies`: families mapped to the four weights (`regular`, `medium`, `semibold`, `bold`). You can define several.
- `typography.defaultFamily`: the family every component uses unless an element sets `family`. This is how you switch the whole app's font.
- Weight roles: `defaultWeight` (body text), `controlWeight` (button labels), `labelWeight` (field labels).
- `typography.sizes`: `xs` (11) up to `xxl` (28), with `lineHeight` 1.45 and a moderate scaling factor so text adapts to screen size.

Components never name a font. Use `<Text size weight family />` or its shortcuts (`medium`, `semibold`, `bold`, `dim`, `inverse`).

### Control sizes

Every control (`Button`, `Input`, `TextArea`, `Chip`, `Checkbox`, `RadioGroup`) uses the same scale from `theme/sizes.ts`: `size?: "sm" | "md" | "lg"`, with heights 25, 30 and 35 (scaled), so a `md` button and a `md` input are the same height. `controlMetrics(size)` returns `{ height, font, paddingX, icon, gap, hitSlop }`. Each control extends its touch area to 44. Shared constants: `CONTROL_BORDER` 1, `DISABLED_OPACITY` 0.5, `PRESSED_OPACITY` 0.8, `OVERLAY_COLOR`. Edit the numbers once to resize the kit.

### The component map (`components/ui/`)

| Component | Notes |
|---|---|
| `Text` | The only text component; themed color, global fonts |
| `Button` | `solid`, `outline`, `ghost`, `gradient`; icons, loading, `fullWidth` |
| `Input`, `TextArea` | Label, hint, error; icons; password toggle; forward refs |
| `Switch` | Wraps the native switch with theme colors |
| `Checkbox` | Label, hint, error; `indeterminate` |
| `RadioGroup` | Generic over string or number values |
| `Chip` | Selectable, removable, optional icon |
| `SocialButtons` | One button per configured social provider; hands back an ID token |
| `Card` | Bordered surface; `bg`, `gradient`, `padding` |
| `Icon` | Ionicons by name (`IconName`) |
| `Badge` | Label, count or dot; tones and variants; its own compact scale |
| `Avatar` | Image with initials fallback; sizes; status dot |
| `Skeleton`, `SkeletonText` | Shimmering loading placeholder. One shared animation clock; reduced motion respected. Screen skeletons go in `components/skeleton/` |
| `List` | FlatList with loading, empty and error states, pull to refresh and tuned performance settings. Infinite scroll or manual pages. Takes state as props; never fetches |
| `RefreshScrollView` | ScrollView with themed pull to refresh built in. Shares `useRefreshControl` with `List` |
| `OtpInput` | One box per character, one hidden field. Paste, delete and SMS autofill work; boxes stay left to right |
| `Dropdown` | A panel under or over a trigger; flips when there is no room. A select is a Dropdown with rows |
| `Modal` | `center`, `sheet`, `fullscreen` and `drawer` (left or right, width in percent) |
| `Toast` | `toast.success/error/warning/info/show/dismiss`; `<ToastHost />` mounted once |
| `field.tsx` | Shared label, hint and error wrapper; exports `TextInputRef` |

Props, signatures and live examples for each are on the Home tab (`lib/constants/dev/componentDocs.ts` and `components/dev/componentDemos.tsx`).

#### Advanced components (optional)

These need a WebView, native modules or device permissions. Nothing in the essential kit imports them, so `npm run configure` can remove them with their packages and `app.json` settings. When you add one, add its files to `scripts/commands/configure/recipes/advancedUi.mjs`.

| Component | Notes |
|---|---|
| `RichTextEditor`, `RichTextLinkDialog` | HTML editor in a WebView (`react-native-pell-rich-editor`). Border, label and error follow `Input`. Image insertion is the `onPickImage` prop, so the kit has no image picker dependency. The link dialog is react-hook-form and zod. Needs a native build |
| `RichText` | Renders HTML as native text (`react-native-render-html`). It registers `<font>` (written by the editor for colored and resized selections) and scales the line height of text with its own size. Its tag styles, the editor's toolbar, sizes and colors are in `lib/constants/richTextConfig.ts`; fonts come from `fontFamilies` |
| `CameraModal`, `CameraPermissionPrompt`, `MediaPreview` | Full-screen camera (`expo-camera`): photo or video, front or back, optional gallery (`pickMedia`) and preview. The screen inside the `Modal` mounts per open, so its state resets. A mode switch remounts `CameraView` so `onCameraReady` fires again. Needs a native build |
| `ScannerModal` | Full-screen QR or barcode reader. It only reports `{ data, type }` through `onScan`, once per cooldown. Shares the permission prompt with `CameraModal` |
| `MapDisplay` | Leaflet page in a WebView (`react-native-webview`). Still by default with touches passing through, so it fits in a ScrollView; `interactive` and `editable` switch on gestures and a movable pin. The page comes from `lib/map/mapHtml.ts`, loads Leaflet from pinned URLs with integrity hashes, and talks to the component through JSON messages (`ready`, `error`, `pin`) and two commands (`setPin`, `flyTo`). Tile server and zooms are in `lib/constants/mapConfig.ts`. Shows a notice on the web |
| `MapPickerModal` | Full-screen picker built on `MapDisplay` in a `Modal`. Optional `locate`, `search` and `address` use `lib/location/location.ts` (`expo-location`). Hands `{ lat, lng, address? }` to the parent and closes. State resets per open. Needs a native build |

### Standards for components

- A control takes `size` from the shared scale and reads metrics from `controlMetrics`. No per-component heights.
- Colors from the theme; fonts from `Text`; no literals.
- Icons are Ionicons **names**, not elements.
- Solid and gradient button labels use `palette.white`.
- Disabled, pressed and border values come from the shared constants.
- Refs to React Native components use `React.ComponentRef<typeof X>`. With React Native 0.87+, `TextInput`, `View` and `Text` are function component types, so `ForwardedRef<TextInput>` no longer type-checks.
- Animations use React Native's `Animated`. `usePresence` (`hooks/core/usePresence.ts`) provides the mount and exit progress that `Modal` and `Toast` share.
- Components take data and callbacks through props and never fetch. Feature components compose primitives and may call resource hooks.
- Use `react-native-size-matters` (`scale`, `verticalScale`, `moderateScale`) for sizes that must adapt across devices.

### Overlays

- **Modal** mounts its own `ToastHost`, so toasts appear above it, and the Android back button closes it. It adds only the optional header and backdrop; the content is yours.
- **Dropdown** closes on rotation, scrolls past `maxHeight` (320) and accepts a custom `trigger` and any content.
- **Toast** is callable from anywhere (not only components): a small zustand store with at most three visible, deduplication, swipe or tap to dismiss, a countdown bar and optional `details`, `meta` and `action`.

## Analytics (`lib/analytics/`)

App code calls one API and never imports a vendor SDK. Adapters do the sending, and `analytics/adapters.ts` lists them.

| File | Role |
|---|---|
| `analytics/adapters.ts` | The one config file: the adapter list and `ANALYTICS_ENABLED` |
| `lib/analytics/index.ts` | The `analytics` API: `track`, `screen`, `identify`, `reset`, `setEnabled`. Skips adapters with no keys and isolates failures |
| `lib/analytics/types.ts` | The `AnalyticsAdapter` shape |
| `lib/analytics/posthog.ts` | PostHog, from `EXPO_PUBLIC_POSTHOG_API_KEY` and `EXPO_PUBLIC_POSTHOG_HOST`. Mobile only |
| `lib/analytics/console.ts` | Prints events in development |
| `hooks/core/useScreenTracking.ts` | Sends the route path on every change. Mounted once in the root layout |

`lib/analytics/index.ts` also subscribes to the auth store and calls `reset` when the session ends, the same way `lib/queryClient.ts` wipes the cache. The consent switch, `setEnabled(false)`, stops events but still lets `reset` and the opt-out reach adapters, so the choice is kept. Identifying a user is left to the app, because the template does not know the user when the session starts.

## Internationalization (`lib/i18n/`)

The language list and translation files are in `i18n/`; `lib/i18n/` holds the code behind them: setup, language choice and layout direction. Importing `lib/i18n` starts i18next, so `app/_layout.tsx` imports it first.

| File | Role |
|---|---|
| `i18n/languages.ts` | The one place that describes the languages: `LANGUAGES` (code, own-language name, `rtl`, locale file), `LanguagePreference` (`"system"` or a code), `FALLBACK_LANGUAGE` |
| `i18n/locales/*.json` | The text, one file per language. Keys are typed from `en.json`; `ar` must contain the same keys (`satisfies typeof en`) |
| `index.ts` | Starts i18next with resources built from `LANGUAGES`, resolves the language, applies the direction, exports `setLanguage`, `refreshSystemLanguage` and the i18n instance |
| `direction.ts` | `applyDirection`, `restartApp`, `isRtlLayout()` |
| `storage.ts` / `storage.web.ts` | The saved choice: SQLite kv-store (read synchronously, so there is no flash of the wrong language) or `localStorage` |
| `i18next.d.ts` | Types `t()` keys from `en.json` |

### Managing languages

A language exists in three places, and `npm run lang` keeps them in step (`scripts/commands/lang/`):

1. its entry in `LANGUAGES` in `i18n/languages.ts` (and the import of its locale file)
2. `i18n/locales/<code>.json`, which must contain every key of `en.json` (the entry's `resource` is checked against `typeof enLocale`, so a missing key is a compile error)
3. `supportedLocales` of the `expo-localization` plugin in `app.json`, which iOS and Android read at build time (hence a native rebuild after a change)

`lang add <code>` copies `en.json` to start the locale, appends the entry and updates `app.json`; `lang remove <code>` undoes all three; `lang list` shows the languages and runs the same comparison as the `languages` check of `npm run check`. The comparison (`scripts/commands/lang/config.mjs`) reports a missing or invalid locale file, missing keys, a `{{placeholder}}` that differs from English, an empty value, an entry importing the wrong file, and a code that is in `app.json` but not in the list (or the reverse). It reads `languages.ts` with a pattern for one `{ code, name, rtl, resource }` entry per language, so keep that shape when editing by hand. `en` is the source language and the fallback: it types every key and `lang` refuses to remove it. Codes are 2 or 3 letters, because the app matches `getLocales()[n].languageCode`: a regional variant (`pt-BR`) uses the plain code.

### Choosing the language

1. The saved choice (`setLanguage("ar")`), 2. the first device language the app ships (`getLocales()`), 3. English. The choice `"system"` means the device language: it is re-read when the app returns to the foreground (`useSystemLanguageSync()` in the root layout).

`useLanguage()` (`hooks/core/useLanguage.ts`) returns `language`, `preference`, `isRtl`, `languages` and `setLanguage`. `LanguageSwitcher` (`components/navigation/languageSwitcher.tsx`) is the picker, shown in the menu panel.

### Layout direction

React Native swaps `left` / `right` (and the start / end edges of rows and margins) in a right-to-left layout, but only when the app starts that way. `setLanguage` therefore does this when the direction changes on iOS or Android: it saves the choice, calls `I18nManager.forceRTL(...)` and restarts the app (`reloadAppAsync`). The text is not switched before the restart, so the user never sees the new language in the old layout. A marker (`direction-restart`) allows one restart per direction change, so a direction that fails to apply cannot cause a restart loop. Between languages of the same direction there is no restart. On the web the direction is `document.documentElement.dir`.

Things React Native does not mirror, and what handles each:

- directional icons: `Icon` mirrors names containing `back` or `forward`
- measured screen positions (`Dropdown`) and x-axis slides (`Modal` drawer): `isRtlLayout()`
- a `drawerSide` of `"left"` means the start edge, so it opens on the right in a right-to-left layout

### Text rules

- User-facing text goes through `t()`; accessibility labels too. Outside components use `i18n.t(...)`.
- `stores/core/error.store.ts` and `ErrorToastListener` translate when the error happens. A `message` from the server is shown as is.
- `api/client.ts` sends `Accept-Language` on every request, and `lib/queryClient.ts` invalidates all queries on `languageChanged`, so server-translated data is refetched in the new language.
- Keep a new key in `en.json` and in every other locale in the same change.

## The Example App and the `dev` Folders

Everything that exists only to teach lives in folders named `dev`:

| Folder | Holds |
|---|---|
| `screens/dev/` | The Home and Data screens and the demo dashboard screens |
| `components/dev/` | The guide's building blocks and the live component demos |
| `lib/constants/dev/` | The guide's text (home, data, component docs) |
| `app/(dashboard)/dev/` | The demo dashboard routes |

The Home tab documents the template and the UI kit; the Data tab explains networking, mutations, auth and wiring your backend; the demo dashboard shows an infinite list, create and delete, a profile form with inline validation errors and sign-out, each naming the file it is built from.

`hooks/resources/dev` and `stores/dev` are the mock-backend implementations that a real project replaces with `prod`. They are not deleted by the strip script when something real still imports them.

### Removing the example

`npm run configure` deletes the example folders and every resource nothing imports afterwards, leaves a Hello world Home screen and a Hello dashboard group (`app/(dashboard)/user`), removes the Data tab and updates the guard constants and links. It prints the full plan and asks first, refuses to run unless the git working tree is clean, and type-checks before and after. See `scripts/lib/example.mjs`.

### Configuring the template (`npm run configure`)

`configure` runs the example strip, then asks which optional features to keep (languages, social login, analytics and the advanced UI kit) and removes the rest. Everything is planned in memory first (`scripts/lib/plan.mjs`): the preview is exactly what is written, and an edit that no longer matches its file stops the run before anything changes. Nothing guesses.

Each feature is a recipe in `scripts/commands/configure/recipes/` with a `remove(plan)` function that lists what the feature owns:

| Step | How |
|---|---|
| Files and folders | `plan.removeTree(dir)`, `plan.remove(file)` |
| Code that used the feature | `plan.patch(file, [{ find, replace }])`: each `find` (text or a RegExp) must match exactly once |
| `.env.example` and the variable rules | `plan.patch` on `.env.example` and `scripts/commands/env/schema.mjs` |
| Packages | `plan.dropPackages([...])`: removed from `package.json` (and from the `app.json` plugins) only when no remaining source file imports them |
| Docs | `plan.docSection`, `plan.docLines`, `plan.docReplace`: a miss is listed for you to fix by hand, never fatal |
| Steps after writing | `plan.post.push({ label, hint, run })` (the social recipe regenerates `api/schema.d.ts`) |

Whenever you add a file, an import, a variable or a doc section to social login, analytics or the advanced UI kit, update its recipe too, or `configure` will leave it behind. The type-check after the run, and the list of lines that still mention a removed feature, are how a gap shows up. To offer another feature, write a recipe and list it in `features.mjs`. A recipe with `last: true` runs after the others.

**The languages recipe of `configure`** (`recipes/i18n.mjs`) is the one that rewrites code instead of deleting it. `scripts/lib/inlineText.mjs` reads every source file with the project's own TypeScript compiler and replaces each `t("key")` and `i18n.t("key")` with the English text of that key from `en.json`: plain text in JSX when it is safe, a string otherwise, a template string when the text has `{{values}}`. `useTranslation()`, its import and a `t` in a hook's dependency list are removed. A call it cannot convert (a key built at run time, a plural, a missing key, `t` passed around) stops the run with the file and line before anything is written. The left-to-right patches (drawer slide, dropdown edge, icon mirroring, editor direction), the `lang` command and its check, the i18next packages and the `expo-localization` plugin are exact edits in the same recipe. It needs `typescript` installed, which every project has. When you add text to the UI kit, use `t("group.key")` with a plain string key as usual: that is exactly what the converter reads.

## Scripts and Tooling

Everything under `scripts/` is plain Node (`.mjs`, built-ins only, no build step), so it can be opened and changed like the rest of the project.

### Layout

```
scripts/
  cli.mjs                    the one entry point: command list, help, dispatch
  commands/
    check/                   npm run check
      index.mjs              arguments, running the checks, the exit code
      checks/                one file per check, listed in checks/index.mjs
      exec.mjs               runs a command with a timeout and kills its whole process tree
      progress.mjs           the progress bars (estimates, interactive terminals only)
      report.mjs             the report printed at the end, and the JSON report
      github.mjs             annotations and the run summary in GitHub Actions
      labels.mjs, result.mjs how a result is labelled, and what a check returns
    env/                     environment validation
      schema.mjs             the variables and their rules (the file to edit)
      validate.mjs           loads the environment like Expo does, validates it, the on/off setting
      index.mjs              the `env` command
    lang/                    the app languages
      config.mjs             reads and edits languages.ts and app.json, compares them with the locale files
      index.mjs              the `lang` command (list, add, remove)
    configure/               the `configure` command: the example and the optional features
      index.mjs              the checklist, the plan, the confirmation, the type-checks
      features.mjs           the features it can remove, in checklist order
      recipes/               one file per feature: every file, package, setting and doc line it owns
      prompt.mjs             the keyboard checklist
    gen-api.mjs              regenerates api/schema.d.ts from the OpenAPI spec (OPENAPI_URL)
    release.mjs              maintainers only (export-ignore, so not in the published template)
  lib/                       ui (colours), args, paths, shell (git), text, the plan engine (tree, plan, imports, textedit, typecheck, inlineText) and example.mjs (the example removal configure runs first)
metro.config.js              runs the environment validation before bundling
eslint.config.js             the Expo flat config
.github/workflows/ci.yml     runs npm run check
```

### The CLI

`npm run cli` lists the commands, and the `package.json` scripts that call it. `npm run cli -- help <command>` (or `<command> --help`) prints the options of one command, and a mistyped command gets a suggestion. A command is a module that default-exports `async main(argv)`, returning the exit code, and exports its `help` text. To add one, create the file in `scripts/commands/` and list it in `COMMANDS` in `cli.mjs`; a command whose file is missing (like `release` in the published template) is hidden. Arguments are parsed with Node's built-in `util.parseArgs` through `lib/args.mjs`, and a usage error exits with 2.

### Project checks (`npm run check`)

The runner starts every check at once and prints one report when they have all finished. A check is a file in `scripts/commands/check/checks/` that default-exports `{ id, name, command, blocking, expectedMs, run }`; `run(options)` returns `passed()`, `failed()` or `couldNotRun()` from `result.mjs`, each with a summary, optional counts and a list of issues (`file`, `line`, `severity`, `code`, `message`, optional `details`). List the file in `checks/index.mjs` and the order there is the order of the report.

- **Blocking** checks (`tsc`, `env`, `languages`, `doctor`) fail the run when they fail. `lint` is reported but does not change the exit code, unless `--strict` makes it blocking (`strictBlocks`). Exit codes: 0 no blocking check failed, 1 one found problems, 2 bad usage or a blocking check could not run (for example `expo-doctor` offline).
- **Never stuck.** Commands run with stdin closed and a time limit (180 seconds, `CHECK_TIMEOUT_SECONDS`). On timeout the whole process tree is killed and the check is reported as stuck with its last output.
- **Progress.** In an interactive terminal each check gets a bar. The tools report no progress, so it is time elapsed against the previous run (kept in `node_modules/.cache`), capped at 99% until the check finishes. CI logs and pipes get plain output.
- **Reports.** The terminal report lists top files, top rules and the first ten issues per check. `--json` writes every issue to a versioned JSON file (the shape is documented at the top of `report.mjs`). In GitHub Actions it also writes annotations (errors for blocking checks, warnings for lint, ten per check) and a summary table. A check that was turned off shows as `OFF` and a warning, never as a pass.
- **`expo-doctor`** needs internet. When the Expo API cannot be reached, the check is reported as "could not run" instead of blaming the project.

### Environment validation

`scripts/commands/env/schema.mjs` lists the `EXPO_PUBLIC_*` variables the app reads and one rule set per variable; `validate.mjs` loads the environment and applies them. The loading follows Expo CLI: shell variables, then `.env.<mode>.local`, `.env.local` (not in test mode), `.env.<mode>` and `.env`, with `$VAR` expansion, and `EXPO_NO_DOTENV` switches the files off. The mode is `NODE_ENV`, or `development`. Rules that depend on the testing flag only look at the URL in use, and a broken flag is reported on its own instead of causing a second error about the other URL.

Production bundles (`NODE_ENV=production`) add rules: `EXPO_PUBLIC_IS_TESTING=true`, a localhost URL and an empty environment are errors, because they would ship the development setup.

**Where it runs.** EXPO_PUBLIC values are inlined while Metro bundles, so `metro.config.js` is the one place every path goes through. It runs `scripts/cli.mjs env` first, for these Expo commands only: `start`, `export`, `export:embed`, `run:android` and `run:ios`. That covers the dev server, development runs, `expo export` (what `eas update` runs), native release builds and EAS builds, which bundle the JavaScript early and fail in that step. Tools that merely load the Metro config, such as `expo-doctor`, are deliberately left alone, since a failing check would kill them. A flag in the environment stops child processes from repeating it, so it runs once per command. With `eas update`, the values checked are the ones the export receives: the EAS environment passed with `--environment` on recent SDKs.

**On and off.** `npm run env:off` writes `{ "enabled": false }` to `scripts/env.config.json` and `npm run env:on` deletes it (no file means on). The file is part of the repository, so the setting reaches CI and EAS builds, and an unreadable file never switches the validation off. `SKIP_ENV_CHECK=1` skips one run. `npm run check` reports a turned-off validation as `OFF`.

**Adding a variable.** Add an entry to `VARS` in `schema.mjs`, read it in code as a literal `process.env.EXPO_PUBLIC_NAME` (Metro does not inline `process.env[name]`), and add a line to `.env.example`: the `env` check fails when the schema and the example disagree. Release packaging refuses a committed `scripts/env.config.json`, so the published template always starts with the validation on.

### CI

`.github/workflows/ci.yml` runs `npm run check -- --json check-report.json` on pushes to `main` and on pull requests, with Node 22, and uploads the report as an artifact whether or not it passed. It installs with `npm ci` when a lockfile exists and `npm install` otherwise, so commit `package-lock.json`. `expo-doctor` is blocking and compares dependencies with the versions Expo currently expects for the SDK, so a new Expo patch release makes it fail until `npx expo install --fix` is applied.

### Releasing (maintainers)

`npm run cli -- release 58.0.0` builds the package from the committed files (`git archive`, never the working tree), adapts the copy (package identity, `gitignore`, placeholder URL schemes and bundle ids, no EAS project id), runs `npm pack`, checks the file list against a required and a forbidden list, and scaffolds a test app with `create-expo-app`. `--publish` then publishes and tags, `--latest` also moves the `latest` tag, and `--ref <ref>` releases an older commit. The command is excluded from the published template by `.gitattributes`.

## Conventions

- Files: components and hooks camelCase, screens PascalCase, resources `Name.r.ts`.
- Imports use the `@/` alias.
- Commits are conventional (`feat:`, `fix:`, `docs:`, `chore:`).
- Run `npm run check` before committing: every blocking check must pass (lint is reported).

## Quick Reference

| I want to... | Do this |
|---|---|
| Call a new endpoint | Add it to the spec, `npm run gen:api`, add a hook in a `*.r.ts` file |
| Write a mutation | `$api.useMutation(method, path, { onSuccess })`; by hand only if the hook shapes the request |
| Name a request or response type | `JsonBody`, `ResData` or `ResItem` from `api/types.ts` |
| Show a mutation error inline | `meta: { skipGlobalError: true }` and read `error.fieldErrors` |
| Toast a failed query | `meta: { reportErrors: true }` |
| Add text | A key in every `locales/*.json`, then `t("group.key")` |
| Add or remove a language | `npm run lang -- add fr` / `npm run lang -- remove fr`; translate the new `locales/fr.json` |
| Switch language from code | `setLanguage("ar")` or `setLanguage("system")` from `@/lib/i18n`, or `useLanguage()` |
| Position or animate something physically (x axis, measured coordinates) | Reverse it when `isRtlLayout()` from `@/lib/i18n/direction` is true |
| Know if the device is offline | `useIsOffline()` from `@/hooks/core/useIsOffline`; a paused query has `isPaused` |
| Keep a query out of the saved cache | `meta: { persist: false }` |
| Clear the cache (memory and disk) | `await clearCache()` from `lib/queryClient.ts` |
| Refresh data after a write | `invalidateQueries` with `$api.queryOptions(...).queryKey` |
| Store a UI toggle | A small Zustand store in `stores/` |
| Protect a screen | Place it under `(dashboard)` |
| Add a dashboard group | New folder with `_layout.tsx`, then add it to `VALID_DASHBOARD_GROUPS` |
| Add a tab | Register a screen in `app/(tabs)/_layout.tsx` with a `tabBarIcon` |
| Change the font | `theme/typography.ts`: `appFonts`, `fontFamilies`, `defaultFamily` |
| Rebrand | `theme/tokens.ts` |
| Show a message | `toast.success(...)` from anywhere |
| Remove the example app and the features you do not want | `npm run configure` |
| Check the whole project | `npm run check` (`-- --skip doctor` offline) |
| Add an environment variable | An entry in `scripts/commands/env/schema.mjs`, a literal read in code, a line in `.env.example` |
| Turn the environment validation off | `npm run env:off` (back on with `npm run env:on`) |
| Add a check to `npm run check` | A file in `scripts/commands/check/checks/`, listed in `checks/index.mjs` |
| Add a script command | A module in `scripts/commands/`, listed in `COMMANDS` in `scripts/cli.mjs` |