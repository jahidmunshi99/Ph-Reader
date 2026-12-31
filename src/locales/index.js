/**
 * @file Interface texts. Every text the user can see comes from the JSON files in this folder, so
 * that a language can be added without changing a screen. 1.0 has English only (ADR 0007).
 */
import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import commands from './en/commands.json';
import common from './en/common.json';
import help from './en/help.json';

/**
 * Loads the texts. Call it once, before anything is drawn.
 *
 * @returns {Promise<void>} Resolves when `t()` can be used.
 */
export async function startLocalization() {
  await i18next.use(initReactI18next).init({
    lng: 'en',
    fallbackLng: 'en',
    defaultNS: 'common',
    resources: { en: { common, commands, help } },
    // React already escapes the text it draws.
    interpolation: { escapeValue: false },
  });
}
