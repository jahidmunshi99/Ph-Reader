/**
 * @file Reads and saves the settings, which the native side keeps in SQLite.
 */
import * as v from 'valibot';
import { PER_SHEET } from '../print/layout.js';
import { callNative } from './call.js';

/** What the print dialog starts with. */
const printSchema = v.object({
  // Null is the usual printer of the system.
  printer: v.nullable(v.string()),
  copies: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(999)),
  sides: v.picklist(['printer', 'one', 'longEdge', 'shortEdge']),
  paper: v.picklist(['printer', 'A4', 'A3', 'A5', 'B5', 'Letter', 'Legal', 'Tabloid']),
  direction: v.picklist(['auto', 'portrait', 'landscape']),
  size: v.picklist(['fit', 'actual']),
  content: v.picklist(['comments', 'document']),
  perSheet: v.picklist(PER_SHEET),
  isGray: v.boolean(),
});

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
  print: printSchema,
});

const startSchema = v.object({
  settings: settingsSchema,
  notice: v.nullable(v.picklist(['DATABASE_REPLACED', 'DATABASE_NEWER', 'DATABASE_UNAVAILABLE'])),
  dataFolder: v.string(),
  logFile: v.string(),
  accountName: v.string(),
});

/** @typedef {v.InferOutput<typeof settingsSchema>} Settings */
/** @typedef {Settings['print']} PrintSettings */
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
