/**
 * @file Reads and saves the settings, which the native side keeps in SQLite.
 */
import * as v from 'valibot';
import { callNative } from './call.js';

/** In step with `Settings` in `src-tauri/src/database/settings.rs`. */
const settingsSchema = v.object({
  theme: v.picklist(['system', 'light', 'dark']),
  reduceMotion: v.boolean(),
  spacing: v.picklist(['comfortable', 'compact']),
  pageArea: v.picklist(['theme', 'light', 'dark']),
  firstZoom: v.picklist(['auto', 'page-width', 'page-fit', 'actual']),
  firstLayout: v.picklist(['single', 'continuous', 'two']),
  continueReading: v.boolean(),
  showLinks: v.boolean(),
  askLinks: v.boolean(),
  rememberFiles: v.boolean(),
  showPreviews: v.boolean(),
  recentAsList: v.boolean(),
  keepUnsaved: v.boolean(),
  // Null until the person has answered whether to look for updates.
  checkUpdates: v.nullable(v.boolean()),
  betaUpdates: v.boolean(),
  skippedUpdate: v.nullable(v.string()),
  commentName: v.string(),
});

const startSchema = v.object({
  settings: settingsSchema,
  notice: v.nullable(v.picklist(['DATABASE_REPLACED', 'DATABASE_NEWER', 'DATABASE_UNAVAILABLE'])),
  dataFolder: v.string(),
  logFile: v.string(),
  accountName: v.string(),
});

/** @typedef {v.InferOutput<typeof settingsSchema>} Settings */
/** @typedef {v.InferOutput<typeof startSchema>} SettingsStart */

/**
 * Reads the settings. A damaged database is replaced; the notice says so.
 *
 * @returns {Promise<SettingsStart>} The settings, what happened to the database, and where it is.
 * @throws {import('./call.js').NativeError} When the settings cannot be read.
 */
export function loadSettings() {
  return callNative('load_settings', {}, startSchema);
}

/**
 * Saves all settings.
 *
 * @param {Settings} settings The settings.
 * @returns {Promise<null>} Resolves when they are on the disk.
 * @throws {import('./call.js').NativeError} `STORAGE` when they cannot be written.
 */
export function saveSettings(settings) {
  return callNative('save_settings', { settings }, v.null());
}

/**
 * Opens the place in the settings of Windows where the person chooses the app for PDF files.
 *
 * @returns {Promise<null>} Resolves when it opens.
 * @throws {import('./call.js').NativeError} When it does not, and always on other systems.
 */
export function openDefaultApps() {
  return callNative('open_default_apps', {}, v.null());
}
