// Metro config. Learn more: https://docs.expo.dev/guides/customizing-metro/
const { getDefaultConfig } = require("expo/metro-config");
const { spawnSync } = require("node:child_process");
const path = require("node:path");

// Validate the EXPO_PUBLIC_* values before anything is bundled. Only the Expo
// commands that bake them into the app run it: expo start, expo run:*, expo
// export (what `eas update` runs) and expo export:embed (release builds).
// Other tools that merely load this file (expo-doctor, ...) are left alone.
// Turn it off with: node scripts/check-env.mjs --off
const BUNDLING_COMMANDS = [
  "start",
  "export",
  "export:embed",
  "run:android",
  "run:ios",
];

// Runs once per command: the flag stops child processes that inherit the
// environment from repeating the check.
if (
  BUNDLING_COMMANDS.includes(process.argv[2]) &&
  !process.env.EXPO_ENV_CHECKED
) {
  process.env.EXPO_ENV_CHECKED = "1";
  const result = spawnSync(
    process.execPath,
    [path.join(__dirname, "scripts", "check-env.mjs")],
    { stdio: "inherit", cwd: __dirname },
  );
  if (result.status !== 0) process.exit(result.status ?? 1);
}

module.exports = getDefaultConfig(__dirname);
