/**
 * @file The settings while the app runs. A change is used at once and saved in the background.
 */
import { create } from 'zustand';
import { NativeError } from '../services/native/call.js';
import { logProblem } from '../services/native/log.js';
import { loadSettings, saveSettings } from '../services/native/settings.js';

/**
 * @typedef {import('../services/native/settings.js').Settings} Settings
 * @typedef {NonNullable<import('../services/native/settings.js').SettingsStart['notice']>} StartNotice
 *
 * @typedef {object} SettingsState
 * @property {Settings} settings What is used now.
 * @property {StartNotice | 'NOT_LOADED' | 'NOT_SAVED' | null} problem What the person should know.
 * @property {string | null} dataFolder Where the settings are, or null when it is not known.
 * @property {string | null} logFile Where the log is, or null when it is not known.
 * @property {string} accountName Name of the person's account on this computer; can be empty.
 */

/** @type {SettingsState} */
export const INITIAL_SETTINGS = {
  settings: {
    theme: 'system',
    reduceMotion: false,
    spacing: 'comfortable',
    pageArea: 'theme',
    firstZoom: 'auto',
    firstLayout: 'continuous',
    continueReading: true,
    showLinks: false,
    askLinks: true,
    rememberFiles: true,
    showPreviews: true,
    recentAsList: false,
    keepUnsaved: true,
    checkUpdates: null,
    betaUpdates: false,
    skippedUpdate: null,
    commentName: '',
    print: {
      printer: null,
      copies: 1,
      sides: 'printer',
      paper: 'printer',
      direction: 'auto',
      size: 'fit',
      content: 'comments',
      perSheet: 1,
      isGray: false,
    },
  },
  problem: null,
  dataFolder: null,
  logFile: null,
  accountName: '',
};

export const useSettingsStore = create(() => INITIAL_SETTINGS);

const { setState: set, getState: get } = useSettingsStore;

/** Saves wait for each other, so that the last change is also the last one written. */
let lastSave = Promise.resolve();

/**
 * Loads the settings before the window is drawn. Never fails: the defaults are used instead.
 *
 * @returns {Promise<void>} Resolves when the store is ready.
 */
export async function startSettings() {
  try {
    const { settings, notice, dataFolder, logFile, accountName } = await loadSettings();
    set({ settings, problem: notice, dataFolder, logFile, accountName });
  } catch (error) {
    // Without a native side there is nothing to load, and the window already says that.
    if (error instanceof NativeError && error.code === 'NATIVE_UNAVAILABLE') return;
    set({ problem: 'NOT_LOADED' });
    await logProblem('settings', error);
  }
}

/**
 * Changes settings. They stay changed until the app closes even when they cannot be saved.
 *
 * @param {Partial<Settings>} change What is different.
 * @returns {Promise<void>} Resolves when this change is saved or the person was told it is not.
 */
export function changeSettings(change) {
  const settings = { ...get().settings, ...change };
  set({ settings });
  lastSave = lastSave.then(async () => {
    try {
      await saveSettings(settings);
      if (get().problem === 'NOT_SAVED') set({ problem: null });
    } catch (error) {
      set({ problem: 'NOT_SAVED' });
      await logProblem('settings', error);
    }
  });
  return lastSave;
}

/**
 * Gives the name that is written into comments: the chosen one, or that of the account.
 *
 * @param {SettingsState} state The state.
 * @returns {string} The name; empty when none is known.
 */
export function commentName({ settings, accountName }) {
  return settings.commentName.trim() || accountName;
}

/** Hides the message about the settings. */
export function closeSettingsProblem() {
  set({ problem: null });
}
