/**
 * scripts/commands/env/schema.mjs
 * The EXPO_PUBLIC_* variables the app reads, and the rules for each one.
 * This is the file to edit to validate another variable: add an entry to VARS.
 * Metro only inlines `process.env.EXPO_PUBLIC_X` written out literally, so the
 * app code must read each variable by its full name too.
 */

// ─── Schema ─────────────────────────────────────────────────────
/** Values copied from .env.example that were never replaced. */
const PLACEHOLDER_RE = /REPLACE_WITH|YOUR_[A-Z0-9_]+|<[^>]*>/i;
const LOCAL_HOST_RE = /^(localhost|127\.0\.0\.1|\[::1\])$/i;

export const error = (message, hint) => ({ level: "error", message, hint });
export const warning = (message, hint) => ({ level: "warning", message, hint });

const isTesting = (env) => env.EXPO_PUBLIC_IS_TESTING === "true";

/** A variable holding an API root URL, only used while `usedWhen` is true. */
function urlVar(name, { usedWhen, unusedNote, example }) {
  return {
    name,
    // Which URL is in use depends on this flag, so it is checked first.
    dependsOn: "EXPO_PUBLIC_IS_TESTING",
    usedWhen,
    unusedNote,
    check(value, env, { mode }) {
      if (!value)
        return [
          error(
            "is required but missing or empty",
            `set it in .env, for example ${example}`,
          ),
        ];
      if (PLACEHOLDER_RE.test(value))
        return [
          error(
            `is still a placeholder: ${value}`,
            `replace it with a real URL, for example ${example}`,
          ),
        ];
      let url;
      try {
        url = new URL(value);
      } catch {
        return [
          error(
            `is not a valid URL: ${value}`,
            `include the scheme, for example ${example}`,
          ),
        ];
      }
      if (url.protocol !== "http:" && url.protocol !== "https:")
        return [
          error(
            `must start with http:// or https://, got ${url.protocol}//`,
            `for example ${example}`,
          ),
        ];
      const out = [];
      if (mode === "production" && LOCAL_HOST_RE.test(url.hostname))
        return [
          error(
            `points at ${url.hostname} in a production bundle`,
            "users cannot reach your computer: use the real server URL",
          ),
        ];
      if (isTesting(env) && LOCAL_HOST_RE.test(url.hostname))
        out.push(
          warning(
            `points at ${url.hostname}, which a physical phone cannot reach`,
            "use your computer's LAN IP instead (the Android emulator uses 10.0.2.2)",
          ),
        );
      if (!isTesting(env) && url.protocol === "http:")
        out.push(
          warning(
            "uses http:// in production mode",
            "use https:// for production builds: iOS and Android block plain http by default",
          ),
        );
      return out;
    },
  };
}

/**
 * The variables the app reads. `check(value, env)` returns problems; a
 * variable with `usedWhen` is skipped (and only noted) while it is not in use.
 */
/** An optional Google OAuth client ID: checked only when it is filled in. */
function googleClientId(name) {
  return {
    name,
    check(value) {
      if (!value) return [];
      if (PLACEHOLDER_RE.test(value))
        return [
          error(
            `is still a placeholder: ${value}`,
            "paste the client ID from the Google Cloud console, or leave it empty",
          ),
        ];
      if (!value.endsWith(".apps.googleusercontent.com"))
        return [
          error(
            "does not look like a Google client ID",
            "it ends with .apps.googleusercontent.com",
          ),
        ];
      return [];
    },
  };
}

/** An optional value that is only checked when it is filled in. */
function optionalVar(name, check) {
  return {
    name,
    check(value) {
      if (!value) return [];
      if (PLACEHOLDER_RE.test(value))
        return [
          error(
            `is still a placeholder: ${value}`,
            "paste the real value, or leave it empty",
          ),
        ];
      return check(value);
    },
  };
}

export const VARS = [
  {
    name: "EXPO_PUBLIC_IS_TESTING",
    check(value, _env, { mode }) {
      if (value === undefined || value === "")
        return [
          warning(
            'is not set: the app treats it as "false" and uses the production URL',
            "set it to true (dev / mock URL) or false (production URL)",
          ),
        ];
      if (value !== "true" && value !== "false")
        return [
          error(
            `must be exactly "true" or "false", got "${value}"`,
            'the app only treats the exact text "true" as testing: anything else silently means production',
          ),
        ];
      if (value === "true" && mode === "production")
        return [
          error(
            'is "true" in a production bundle: it would ship the dev / mock URL to users',
            "set it to false (for eas update, check the environment you passed to --environment)",
          ),
        ];
      return [];
    },
  },
  urlVar("EXPO_PUBLIC_API_DEV_URL", {
    usedWhen: isTesting,
    unusedNote: "not used: EXPO_PUBLIC_IS_TESTING is not true",
    example: "http://192.168.1.20:4010",
  }),
  urlVar("EXPO_PUBLIC_API_BASE_URL", {
    usedWhen: (env) => !isTesting(env),
    unusedNote: "not used: EXPO_PUBLIC_IS_TESTING is true",
    example: "https://api.yourapp.com/api",
  }),
  googleClientId("EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID"),
  googleClientId("EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID"),
  optionalVar("EXPO_PUBLIC_POSTHOG_API_KEY", () => []),
  optionalVar("EXPO_PUBLIC_POSTHOG_HOST", (value) =>
    value.startsWith("https://")
      ? []
      : [
          error(
            `is not an https address: ${value}`,
            "use https://us.i.posthog.com or https://eu.i.posthog.com",
          ),
        ],
  ),
];
