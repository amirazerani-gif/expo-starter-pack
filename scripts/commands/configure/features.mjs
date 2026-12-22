/**
 * scripts/commands/configure/features.mjs
 * The features the configure command can remove, in the order of the
 * checklist. A feature is a recipe in ./recipes: an id, a label, a hint and
 * a remove(plan) function that lists every file, package, setting and doc
 * line the feature owns. A recipe with `last: true` runs after the others
 * (the languages, which rewrite the text the other recipes patch).
 *
 * To add one, write a recipe and list it here.
 */
import advancedUi from "./recipes/advancedUi.mjs";
import analytics from "./recipes/analytics.mjs";
import i18n from "./recipes/i18n.mjs";
import social from "./recipes/social.mjs";

export const FEATURES = [i18n, social, analytics, advancedUi];
