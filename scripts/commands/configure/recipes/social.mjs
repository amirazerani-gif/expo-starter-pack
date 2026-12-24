/**
 * scripts/commands/configure/recipes/social.mjs
 * What it takes to remove social login: the providers and adapters, the
 * buttons, the login screen wiring, the endpoint, the Google variables, the
 * Apple entitlement and the docs.
 */
import { execSync } from "node:child_process";

export default {
  id: "social",
  label: "Social login",
  hint: "Google and Apple sign-in on the login screen",
  leftover:
    /social login|SocialButtons|lib\/social|social\/providers|useSocialLogin|GOOGLE_(IOS|ANDROID)|expo-apple-authentication|OAUTH_REDIRECT/i,

  remove(plan) {
    const what = "Remove social login";

    plan.removeTree("social");
    plan.removeTree("lib/social");
    plan.remove("components/ui/socialButtons.tsx");
    plan.remove("app/+native-intent.ts");
    plan.remove("app.config.ts");

    // The login screen goes back to the email form alone.
    plan.patch(
      "app/(auth)/login.tsx",
      [
        {
          find: 'import { SocialButtons } from "@/components/ui/socialButtons";\n',
        },
        {
          find: 'import { useLogin, useSocialLogin } from "@/hooks/resources/dev/Auth.r";',
          replace: 'import { useLogin } from "@/hooks/resources/dev/Auth.r";',
        },
        {
          find: `  const social = useSocialLogin();
  const [socialError, setSocialError] = useState<string | null>(null);

  const failure = error ?? social.error;
  const inline = isApiError(failure) && failure.status < 500 ? failure : null;`,
          replace: `
  const inline = isApiError(error) && error.status < 500 ? error : null;`,
        },
        {
          find: `  const generalError =
    socialError ?? (inline && !hasFieldError ? inline.message : null);`,
          replace: `  const generalError = inline && !hasFieldError ? inline.message : null;`,
        },
        {
          find: `          setSocialError(null);
          mutate({ login, password });`,
          replace: `          mutate({ login, password });`,
        },
        {
          find: /\n      <SocialButtons[\s\S]*?\n        onError=\{[^\n]*\n      \/>\n/,
        },
      ],
      what,
    );

    // The hook that sends the provider's token.
    plan.patch(
      "hooks/resources/dev/Auth.r.ts",
      [
        {
          find: ` * useSocialLogin follows the same rules and sends a provider ID token instead.
 *
`,
        },
        {
          find: /\/\*\* Signs in with a provider's ID token[\s\S]*?\n\}\n\n/,
        },
      ],
      what,
    );

    // The endpoint in the demo contract. The generated types follow it.
    plan.patch(
      "openapi/openapi.yaml",
      [{ find: /  \/v1\/auth\/social:\n[\s\S]*?(?=  \/v1\/auth\/logout:)/ }],
      what,
    );
    plan.post.push({
      label: "Regenerate api/schema.d.ts from the contract",
      hint: "npm run gen:api",
      run: () =>
        execSync("node scripts/cli.mjs gen-api", {
          cwd: process.cwd(),
          stdio: "ignore",
        }),
    });

    // Translations only the social buttons used.
    for (const p of [...plan.state.keys()]) {
      if (!/^i18n\/locales\/[^/]+\.json$/.test(p)) continue;
      plan.json(
        p,
        (locale) => {
          delete locale.auth?.continueWith;
          delete locale.auth?.socialFailed;
        },
        what,
      );
    }

    // Variables: the rules and the example file.
    plan.patch(
      "scripts/commands/env/schema.mjs",
      [
        {
          find: /\/\*\* An optional Google OAuth client ID[\s\S]*?\nfunction googleClientId\([\s\S]*?\n\}\n\n/,
        },
        {
          find: `  googleClientId("EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID"),
  googleClientId("EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID"),
`,
        },
      ],
      what,
    );
    plan.patch(
      ".env.example",
      [
        {
          find: /\n# social login:[\s\S]*?EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID=[^\n]*\n?/,
        },
      ],
      what,
    );

    // The iOS entitlement. The expo-apple-authentication plugin goes with
    // the package.
    plan.patch(
      "app.json",
      [{ find: '      "usesAppleSignIn": true,\n' }],
      what,
    );
    plan.dropPackages([
      "expo-apple-authentication",
      "expo-crypto",
      "expo-web-browser",
    ]);

    // Docs.
    plan.docLines(
      "README.md",
      /^- \*\*Social login\.\*\*/,
      "the Social login bullet",
    );
    plan.docSection("README.md", "Social Login", 2);
    plan.docLines(
      "README.md",
      /^ {2}social\/\s+The sign-in adapters|^social\/providers\.ts\s/,
      "the social/ line of the project tree",
    );
    plan.docReplace(
      "README.md",
      "`SocialButtons`, ",
      "",
      "SocialButtons in the UI kit list",
    );
    plan.docLines(
      "README.md",
      /^\| `expo-crypto`, `expo-apple-authentication`/,
      "the sign-in dependency row",
    );
    plan.docSection("ARCHITECTURE.md", "Social login", 3);
    plan.docLines(
      "ARCHITECTURE.md",
      /^\| `SocialButtons` \|/,
      "the SocialButtons row of the component map",
    );
    plan.docLines(
      "AGENTS.md",
      /^- `social\/`: the social login providers list/,
      "the social/ layout bullet",
    );
    plan.docLines(
      "AGENTS.md",
      /^- Social login: providers are chosen/,
      "the social login rule",
    );
    plan.docLines(
      "AGENTS.md",
      /^- Google client IDs \(/,
      "the Google client ID environment bullet",
    );
  },
};
