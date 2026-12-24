/**
 * @file The settings are loaded, changed and saved in order, and problems are told.
 */
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';
import { afterEach, beforeEach, expect, it } from 'vitest';
import {
  changeSettings,
  INITIAL_SETTINGS,
  startSettings,
  useSettingsStore,
} from './settings-store.js';

/** @type {{ command: string, args: any }[]} */
let calls = [];
const start = {
  settings: { ...INITIAL_SETTINGS.settings, theme: 'dark', reduceMotion: true },
  notice: 'DATABASE_REPLACED',
  dataFolder: '/data',
  logFile: '/logs/ph-reader.log',
  accountName: 'ana',
};

/**
 * Answers the native calls.
 *
 * @param {Record<string, () => unknown>} answers By command.
 */
function answer(answers) {
  mockIPC((command, args) => {
    calls.push({ command, args });
    return answers[command]?.() ?? null;
  });
}

beforeEach(() => {
  Object.assign(globalThis, { isTauri: true });
  useSettingsStore.setState(INITIAL_SETTINGS);
  calls = [];
});
afterEach(() => {
  clearMocks();
  Reflect.deleteProperty(globalThis, 'isTauri');
});

it('loads the settings and what happened to the database', async () => {
  answer({ load_settings: () => start });
  await startSettings();
  expect(useSettingsStore.getState()).toMatchObject({
    settings: start.settings,
    problem: 'DATABASE_REPLACED',
    logFile: start.logFile,
  });
});

it('starts with the defaults, tells it and logs it when loading fails', async () => {
  answer({ load_settings: () => ({ ...start, settings: { theme: 'purple' } }) });
  await startSettings();
  expect(useSettingsStore.getState()).toMatchObject({
    settings: INITIAL_SETTINGS.settings,
    problem: 'NOT_LOADED',
  });
  expect(calls.at(-1)?.command).toBe('log_problem');
});

it('uses a change at once and saves quick changes in order', async () => {
  answer({});
  void changeSettings({ theme: 'light' });
  const last = changeSettings({ reduceMotion: true });
  expect(useSettingsStore.getState().settings).toMatchObject({
    theme: 'light',
    reduceMotion: true,
  });
  await last;
  expect(calls.map((call) => call.args.settings)).toMatchObject([
    { theme: 'light', reduceMotion: false },
    { theme: 'light', reduceMotion: true },
  ]);
});

it('says when a change is not saved, until saving works again', async () => {
  answer({
    save_settings: () => {
      throw { code: 'STORAGE', message: 'disk full' };
    },
  });
  await changeSettings({ theme: 'dark' });
  expect(useSettingsStore.getState()).toMatchObject({
    settings: { theme: 'dark' },
    problem: 'NOT_SAVED',
  });
  answer({});
  await changeSettings({ theme: 'light' });
  expect(useSettingsStore.getState().problem).toBeNull();
});
