/**
 * @file The help names only things that exist, and is found by the words that people use.
 */
import i18next from 'i18next';
import { beforeAll, expect, it } from 'vitest';
import texts from '../../locales/en/help.json';
import { startLocalization } from '../../locales/index.js';
import { findHelp, readTopics, toPieces, TOPICS, topicFor } from './help-text.js';

beforeAll(startLocalization);

const { t } = i18next;
const topics = () => readTopics(t, 'windows');
const search = (/** @type {string} */ query) =>
  findHelp(topics(), query).flatMap(({ id, parts }) => parts.map((part) => `${id}.${part.id}`));

it('names only commands, keys and buttons that the app has', () => {
  expect([...TOPICS].sort()).toEqual(Object.keys(texts.topic).sort());
  for (const os of /** @type {const} */ (['windows', 'macos'])) {
    for (const { title, parts } of readTopics(t, os)) {
      expect(title).toBeTruthy();
      for (const { steps, text } of parts) {
        expect(steps.length > 0 || text.length > 0).toBe(true);
        for (const { text: words, look } of [...steps.flat(), ...text]) {
          expect(words).not.toMatch(/[{}]/);
          // A text that is missing is shown as its key.
          if (look === 'name') expect(words).not.toMatch(/\w[.:]\w/);
          if (look && os === 'macos') expect(words).not.toMatch(/Ctrl|Mod/);
        }
      }
    }
  }
});

it('writes names and keys as the system does', () => {
  const text = 'Choose {menu:print}, or press {keys:print}.';
  expect(toPieces(text, t, 'windows')).toEqual([
    { text: 'Choose ' },
    { text: 'File > Print', look: 'name' },
    { text: ', or press ' },
    { text: 'Ctrl+P', look: 'keys' },
    { text: '.' },
  ]);
  expect(toPieces('{key:Mod+Enter}', t, 'macos')).toEqual([{ text: '⌘Enter', look: 'keys' }]);
  expect(() => toPieces('{menu:noSuchCommand}', t, 'windows')).toThrow();
  expect(() => toPieces('{keys:jobs}', t, 'windows')).toThrow();
});

it('finds parts by their words, by other words and by keys', () => {
  expect(search('')).toHaveLength(topics().flatMap(({ parts }) => parts).length);
  expect(search('merge')).toEqual(['pages.combine']);
  expect(search('  OCR  quality')).toEqual(['scans.better']);
  expect(search('ctrl+shift+h')).toEqual(['comments.highlight']);
  expect(search('watermark password')).toEqual([]);
});

it('begins with what the person is doing', () => {
  const at = { tab: /** @type {const} */ ('workspace'), isForms: false };
  expect(topicFor({ ...at, workspace: 'review' })).toBe('comments');
  expect(topicFor({ ...at, workspace: 'read', isForms: true })).toBe('forms');
  expect(topicFor({ ...at, workspace: 'home' })).toBe('reading');
  expect(topicFor({ ...at, tab: 'settings', workspace: 'review' })).toBe('reading');
});
