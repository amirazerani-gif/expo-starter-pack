/**
 * lib/constants/dev/dataContent.ts
 * All the text of the Data screen. Edit the strings here; the screen only
 * lays them out. Example-only: safe to delete with the rest of
 * lib/constants/dev.
 *
 * The code samples are copied from the real hooks in hooks/resources/dev.
 * When a hook changes, change its sample here.
 */
import type { IconName } from "@/components/ui/icon";
import type { TFunction } from "i18next";

export type DataTopic = {
  id: string;
  title: string;
  /** One line shown under the title while collapsed. */
  summary: string;
  text: string;
  /** Short rules shown as bullets. */
  points?: string[];
  /** A code example. */
  code?: string;
  /** The file the example is taken from, or where to edit. */
  file?: string;
};

export type DataGroup = {
  id: string;
  title: string;
  text: string;
  topics: DataTopic[];
};

export function getDataContent(t: TFunction) {
  const DATA_INTRO = {
    title: t("dev.data.content.s01"),
    text: t("dev.data.content.s02"),
  };

  /** The request path, top to bottom. */
  const FLOW: { title: string; file: string; text: string }[] = [
    {
      title: t("dev.data.content.s03"),
      file: "screens/…",
      text: t("dev.data.content.s04"),
    },
    {
      title: t("dev.data.content.s05"),
      file: "hooks/resources/dev/*.r.ts",
      text: t("dev.data.content.s06"),
    },
    {
      title: "$api",
      file: "api/query.ts",
      text: t("dev.data.content.s07"),
    },
    {
      title: t("dev.data.content.s08"),
      file: "api/client.ts",
      text: t("dev.data.content.s09"),
    },
    {
      title: t("dev.data.content.s10"),
      file: ".env",
      text: t("dev.data.content.s11"),
    },
  ];

  const STATE_SPLIT: { icon: IconName; title: string; text: string }[] = [
    {
      icon: "cloud-download-outline",
      title: t("dev.data.content.s12"),
      text: t("dev.data.content.s13"),
    },
    {
      icon: "phone-portrait-outline",
      title: t("dev.data.content.s14"),
      text: t("dev.data.content.s15"),
    },
  ];

  const DATA_GROUPS: DataGroup[] = [
    // ─────────────────────────────────────────────────────────────
    {
      id: "reading",
      title: t("dev.data.content.s16"),
      text: t("dev.data.content.s17"),
      topics: [
        {
          id: "queries",
          title: t("dev.data.content.s18"),
          summary: t("dev.data.content.s19"),
          text: t("dev.data.content.s20"),
          points: [
            t("dev.data.content.s21"),
            t("dev.data.content.s22"),
            t("dev.data.content.s23"),
            t("dev.data.content.s24"),
          ],
          code: [
            "export const meOptions = () =>",
            '  $api.queryOptions("get", "/v1/me", undefined, {',
            "    select: (res) => res.data,",
            "    meta: { reportErrors: true },",
            "  });",
            "",
            "export function useMe() {",
            "  const status = useAuthStore((s) => s.status);",
            "  return useQuery({",
            "    ...meOptions(),",
            '    enabled: status === "authed",',
            "  });",
            "}",
          ].join("\n"),
          file: "hooks/resources/dev/User.r.ts",
        },
        {
          id: "infinite",
          title: t("dev.data.content.s25"),
          summary: t("dev.data.content.s26"),
          text: t("dev.data.content.s27"),
          code: [
            "const query = $api.useInfiniteQuery(",
            '  "get", "/v1/items", {},',
            "  {",
            '    pageParamName: "page" satisfies QueryParamName<"/v1/items">,',
            "    initialPageParam: 1,",
            "    getNextPageParam: nextLaravelPage,",
            "    select: (data) => data.pages.flatMap((page) => page.data),",
            "    meta: { reportErrors: true },",
            "  },",
            ");",
            "return { ...query, items: query.data ?? NO_ITEMS };",
          ].join("\n"),
          file: "hooks/resources/dev/Items.r.ts",
        },
        {
          id: "mutations",
          title: t("dev.data.content.s28"),
          summary: t("dev.data.content.s29"),
          text: t("dev.data.content.s30"),
          points: [
            t("dev.data.content.s31"),
            t("dev.data.content.s32"),
            t("dev.data.content.s33"),
            t("dev.data.content.s34"),
          ],
          code: [
            "// automatic: variables are the request",
            "export function useCreateItem() {",
            "  const queryClient = useQueryClient();",
            '  return $api.useMutation("post", "/v1/items", {',
            "    onSuccess: () =>",
            "      queryClient.invalidateQueries({",
            '        queryKey: $api.queryOptions("get", "/v1/items").queryKey,',
            "      }),",
            "    meta: { skipGlobalError: true },",
            "  });",
            "}",
            "",
            "createItem.mutate({ body: { title, description: null } });",
            "",
            "// manual: the hook shapes the request",
            "export function useLogin() {",
            "  return useMutation({",
            '    mutationFn: async (body: JsonBody<"/v1/auth/login", "post">) =>',
            "      unwrap(",
            '        client.POST("/v1/auth/login", {',
            "          body: { device_name: DEVICE_NAME, ...body },",
            "        }),",
            "      ),",
            "    onSuccess: (session) =>",
            "      useAuthStore.getState().setSession(session.token),",
            "    meta: { skipGlobalError: true },",
            "  });",
            "}",
          ].join("\n"),
          file: "hooks/resources/dev/Items.r.ts, Auth.r.ts",
        },
        {
          id: "delete",
          title: t("dev.data.content.s35"),
          summary: t("dev.data.content.s36"),
          text: t("dev.data.content.s37"),
          code: [
            "export function useDeleteItem() {",
            "  const queryClient = useQueryClient();",
            '  return $api.useMutation("delete", "/v1/items/{item}", {',
            "    onSuccess: (_res, variables) => {",
            "      queryClient.removeQueries({",
            "        queryKey: itemOptions(variables.params.path.item).queryKey,",
            "      });",
            "      return queryClient.invalidateQueries({",
            '        queryKey: $api.queryOptions("get", "/v1/items").queryKey,',
            "      });",
            "    },",
            "  });",
            "}",
            "",
            "deleteItem.mutate({ params: { path: { item: item.id } } });",
          ].join("\n"),
          file: "hooks/resources/dev/Items.r.ts, screens/dev/dashboard/DashboardItemsScreen.tsx",
        },
        {
          id: "uploads",
          title: t("dev.data.content.s38"),
          summary: t("dev.data.content.s39"),
          text: t("dev.data.content.s40"),
          code: [
            "export function useUploadAvatar() {",
            "  const queryClient = useQueryClient();",
            '  return $api.useMutation("post", "/v1/me/avatar", {',
            "    onSuccess: () =>",
            "      queryClient.invalidateQueries({ queryKey: meOptions().queryKey }),",
            "  });",
            "}",
            "",
            "upload.mutate(multipart({ avatar: { uri, name, type } }));",
            "upload.mutate({ params, ...multipart({ avatar: file }) });",
          ].join("\n"),
          file: "api/client.ts",
        },
      ],
    },
    // ─────────────────────────────────────────────────────────────
    {
      id: "auth",
      title: t("dev.data.content.s41"),
      text: t("dev.data.content.s42"),
      topics: [
        {
          id: "token",
          title: t("dev.data.content.s43"),
          summary: t("dev.data.content.s44"),
          text: t("dev.data.content.s45"),
          points: [
            t("dev.data.content.s46"),
            t("dev.data.content.s47"),
            t("dev.data.content.s48"),
            t("dev.data.content.s49"),
          ],
          file: "stores/dev/auth.store.ts",
        },
        {
          id: "guard",
          title: t("dev.data.content.s50"),
          summary: t("dev.data.content.s51"),
          text: t("dev.data.content.s52"),
          points: [
            t("dev.data.content.s53"),
            t("dev.data.content.s54"),
            t("dev.data.content.s55"),
            t("dev.data.content.s56"),
          ],
          file: "app/(dashboard)/_layout.tsx",
        },
        {
          id: "role",
          title: t("dev.data.content.s57"),
          summary: t("dev.data.content.s58"),
          text: t("dev.data.content.s59"),
          code: [
            "type NavItem = { label: string; href: Href; roles?: string[] };",
            "",
            "const NAV: NavItem[] = [",
            '  { label: "Items", href: "/(dashboard)/dev/items" },',
            '  { label: "Users", href: "/(dashboard)/admin", roles: ["admin"] },',
            "];",
            "",
            "const { data: me } = useMe();",
            "const visible = NAV.filter(",
            "  (i) => !i.roles || (me && i.roles.includes(me.role)),",
            ");",
            "",
            "// Hiding a link is not security. Also redirect in the",
            "// group's _layout.tsx and enforce the role on the server.",
          ].join("\n"),
        },
        {
          id: "social",
          title: t("dev.data.social.title"),
          summary: t("dev.data.social.summary"),
          text: t("dev.data.social.text"),
          points: [
            t("dev.data.social.p1"),
            t("dev.data.social.p2"),
            t("dev.data.social.p3"),
            t("dev.data.social.p4"),
            t("dev.data.social.p5"),
          ],
          code: [
            "oidcProvider({",
            '  id: "microsoft",',
            '  label: "Microsoft",',
            '  icon: "logo-microsoft",',
            '  issuer: "https://login.microsoftonline.com/common/v2.0",',
            "  clientId: { ios: MS_IOS_ID, android: MS_ANDROID_ID },",
            '  redirectUri: { ios: "my.bundle.id:/oauthredirect", android: "my.package:/oauthredirect" },',
            "}),",
          ].join("\n"),
          file: "social/providers.ts",
        },
      ],
    },
    // ─────────────────────────────────────────────────────────────
    {
      id: "automatic",
      title: t("dev.data.content.s60"),
      text: t("dev.data.content.s61"),
      topics: [
        {
          id: "signout",
          title: t("dev.data.content.s62"),
          summary: t("dev.data.content.s63"),
          text: t("dev.data.content.s64"),
          points: [t("dev.data.content.s65"), t("dev.data.content.s66")],
          file: "api/client.ts",
        },
        {
          id: "errors",
          title: t("dev.data.content.s67"),
          summary: t("dev.data.content.s68"),
          text: t("dev.data.content.s69"),
          points: [
            t("dev.data.content.s70"),
            t("dev.data.content.s71"),
            t("dev.data.content.s72"),
            t("dev.data.content.s73"),
            t("dev.data.content.s74"),
          ],
          file: "stores/core/error.store.ts, hooks/core/useErrorListener.ts",
        },
        {
          id: "inline",
          title: t("dev.data.content.s75"),
          summary: t("dev.data.content.s76"),
          text: t("dev.data.content.s77"),
          code: [
            "const { mutate, error } = useUpdateMe(); // skipGlobalError",
            "",
            "const failure: unknown = error;",
            "const inline =",
            "  isApiError(failure) && failure.status < 500 ? failure : null;",
            "const fields = inline?.fieldErrors ?? {};",
            "",
            '<Input label="Name" error={fields.name} />',
          ].join("\n"),
          file: "screens/dev/dashboard/DashboardProfileScreen.tsx, api/errors.ts",
        },
        {
          id: "retries",
          title: t("dev.data.content.s78"),
          summary: t("dev.data.content.s79"),
          text: t("dev.data.content.s80"),
          points: [
            t("dev.data.content.s81"),
            t("dev.data.content.s82"),
            t("dev.data.content.s83"),
            t("dev.data.content.s84"),
          ],
          file: "lib/queryClient.ts, app/_layout.tsx",
        },
        {
          id: "persistence",
          title: t("dev.data.content.s85"),
          summary: t("dev.data.content.s86"),
          text: t("dev.data.content.s87"),
          points: [
            t("dev.data.content.s88"),
            t("dev.data.content.s89"),
            t("dev.data.content.s90"),
            t("dev.data.content.s91"),
            t("dev.data.content.s92"),
          ],
          file: "lib/cache/persist.ts, lib/queryClient.ts",
        },
        {
          id: "cache-api",
          title: t("dev.data.content.s93"),
          summary: t("dev.data.content.s94"),
          text: t("dev.data.content.s95"),
          points: [
            t("dev.data.content.s96"),
            t("dev.data.content.s97"),
            t("dev.data.content.s98"),
            t("dev.data.content.s99"),
            t("dev.data.content.s100"),
          ],
          code: [
            "// 1. Keep a query out of the saved cache",
            "$api.queryOptions('get', '/v1/me', undefined, {",
            "  select: (res) => res.data,",
            "  meta: { persist: false },",
            "});",
            "",
            "// 2. Invalidate or remove: the saved copy follows",
            "queryClient.invalidateQueries({",
            "  queryKey: $api.queryOptions('get', '/v1/items').queryKey,",
            "});",
            "",
            "// 3. Clear everything, memory and disk",
            "await clearCache();",
            "",
            "// 4. Look inside",
            "queryClient.getQueryCache().getAll(); // in memory",
            "const info = await getCacheInfo(queryClient); // on disk",
          ].join("\n"),
          file: "lib/cache/persist.ts, lib/queryClient.ts",
        },
        {
          id: "language",
          title: t("dev.data.content.s101"),
          summary: t("dev.data.content.s102"),
          text: t("dev.data.content.s103"),
          points: [
            t("dev.data.content.s104"),
            t("dev.data.content.s105"),
            t("dev.data.content.s106"),
            t("dev.data.content.s107"),
          ],
          file: "api/client.ts, lib/queryClient.ts, lib/i18n/index.ts",
        },
        {
          id: "analytics",
          title: t("dev.data.analytics.title"),
          summary: t("dev.data.analytics.summary"),
          text: t("dev.data.analytics.text"),
          points: [
            t("dev.data.analytics.p1"),
            t("dev.data.analytics.p2"),
            t("dev.data.analytics.p3"),
            t("dev.data.analytics.p4"),
            t("dev.data.analytics.p5"),
          ],
          code: [
            'analytics.track("report_exported", { format: "pdf" });',
            "analytics.identify(user.id);",
            "analytics.setEnabled(false);",
          ].join("\n"),
          file: "lib/analytics/index.ts",
        },
      ],
    },
    // ─────────────────────────────────────────────────────────────
    {
      id: "backend",
      title: t("dev.data.content.s108"),
      text: t("dev.data.content.s109"),
      topics: [
        {
          id: "mock",
          title: t("dev.data.content.s110"),
          summary: t("dev.data.content.s111"),
          text: t("dev.data.content.s112"),
          points: [
            t("dev.data.content.s113"),
            t("dev.data.content.s114"),
            t("dev.data.content.s115"),
            t("dev.data.content.s116"),
          ],
          code: "npm run mock",
        },
        {
          id: "wire",
          title: t("dev.data.content.s117"),
          summary: t("dev.data.content.s118"),
          text: t("dev.data.content.s119"),
          points: [
            t("dev.data.content.s120"),
            t("dev.data.content.s121"),
            t("dev.data.content.s122"),
            t("dev.data.content.s123"),
            t("dev.data.content.s124"),
            t("dev.data.content.s125"),
          ],
          code: [
            "EXPO_PUBLIC_API_DEV_URL=http://192.168.1.20:8000",
            "OPENAPI_URL=http://192.168.1.20:8000/docs/openapi.json",
            "",
            "npm run gen:api",
            "npm run check",
          ].join("\n"),
          file: ".env, scripts/commands/gen-api.mjs",
        },
        {
          id: "differs",
          title: t("dev.data.content.s126"),
          summary: t("dev.data.content.s127"),
          text: t("dev.data.content.s128"),
          points: [
            t("dev.data.content.s129"),
            t("dev.data.content.s130"),
            t("dev.data.content.s131"),
            t("dev.data.content.s132"),
            t("dev.data.content.s133"),
            t("dev.data.content.s134"),
          ],
        },
      ],
    },
  ];

  const DATA_END = {
    title: t("dev.data.content.s135"),
    text: t("dev.data.content.s136"),
  };

  return { DATA_INTRO, FLOW, STATE_SPLIT, DATA_GROUPS, DATA_END };
}
