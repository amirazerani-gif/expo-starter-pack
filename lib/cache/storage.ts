/**
 * lib/cache/storage.ts
 * Where the persisted query cache is kept on iOS and Android: a SQLite
 * key-value store (expo-sqlite), in its own database file so that clearing
 * the cache never touches anything else.
 *
 * SQLite is used instead of AsyncStorage because the persister saves the
 * whole cache as one value, and AsyncStorage on Android cannot read a single
 * value larger than 2 MB (6 MB in total).
 *
 * The web build uses storage.web.ts instead; Metro picks it by extension.
 */
import { SQLiteStorage } from "expo-sqlite/kv-store";

export const cacheStorage = new SQLiteStorage("query-cache");
