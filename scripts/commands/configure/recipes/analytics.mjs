/**
 * scripts/commands/configure/recipes/analytics.mjs
 * What it takes to remove analytics: the adapter list, the analytics API and
 * its screen tracking, the PostHog variables and packages, and the docs.
 */
export default {
  id: "analytics",
  label: "Analytics",
  hint: "analytics.track() with PostHog behind it",
  leftover: /analytics|posthog/i,

  remove(plan) {
    const what = "Remove analytics";

    plan.removeTree("analytics");
    plan.removeTree("lib/analytics");
    plan.remove("hooks/core/useScreenTracking.ts");

    plan.patch(
      "app/_layout.tsx",
      [
        {
          find: 'import { useScreenTracking } from "@/hooks/core/useScreenTracking";\n',
        },
        { find: "  useScreenTracking();\n" },
      ],
      what,
    );

    // The variables: the rules and the example file.
    plan.patch(
      "scripts/commands/env/schema.mjs",
      [
        {
          find: /  optionalVar\("EXPO_PUBLIC_POSTHOG_API_KEY"[\s\S]*?\n  \),\n/,
        },
        {
          find: /\/\*\* An optional value that is only checked when it is filled in\. \*\/\nfunction optionalVar\([\s\S]*?\n\}\n\n/,
        },
      ],
      what,
    );
    plan.patch(
      ".env.example",
      [{ find: /\n# analytics:[\s\S]*?EXPO_PUBLIC_POSTHOG_HOST=[^\n]*\n?/ }],
      what,
    );

    // PostHog and the Expo packages it needs. expo-router and the rest of the
    // app do not use these three, so they go with it unless something imports them.
    plan.dropPackages([
      "posthog-react-native",
      "expo-file-system",
      "expo-application",
      "expo-device",
    ]);

    // Docs.
    plan.docLines(
      "README.md",
      /^- \*\*Analytics\.\*\*/,
      "the Analytics bullet",
    );
    plan.docSection("README.md", "Analytics", 2);
    plan.docLines(
      "README.md",
      /^ {2}analytics\/\s+The analytics API|^analytics\/adapters\.ts\s/,
      "the analytics/ line of the project tree",
    );
    plan.docLines(
      "README.md",
      /^\| `posthog-react-native`/,
      "the PostHog dependency row",
    );
    plan.docSection("ARCHITECTURE.md", /^Analytics \(/, 2);
    plan.docSection("AGENTS.md", "Analytics", 2);
    plan.docLines(
      "AGENTS.md",
      /^- `analytics\/`: the analytics adapter list/,
      "the analytics/ layout bullet",
    );
    plan.docLines(
      "AGENTS.md",
      /^- PostHog \(/,
      "the PostHog environment bullet",
    );
  },
};
