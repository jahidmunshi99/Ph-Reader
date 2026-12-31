/**
 * @file The texts of the help window. They name commands, keys and buttons by their ids, as in
 * `{menu:print}`, so that the help always says what the app itself shows on this system.
 */
import { getCommand, MENUS, shortcutOf } from '../../app/commands/registry.js';
import { formatShortcut } from '../../app/commands/shortcuts.js';

/**
 * @typedef {import('../../app/commands/shortcuts.js').Os} Os
 * @typedef {keyof typeof import('../../locales/en/help.json')['topic']} TopicId
 *
 * @typedef {{ text: string, look?: 'name' | 'keys' }} Piece Some words, the name of something in the
 *   app, or keys.
 *
 * @typedef {object} Part One question and its answer.
 * @property {string} id Its id in the topic.
 * @property {string} title The question.
 * @property {Piece[][]} steps What to do in order.
 * @property {Piece[]} text The answer when it has no steps.
 * @property {string} words Everything that a search looks through, in small letters.
 *
 * @typedef {{ id: TopicId, title: string, note?: string, parts: Part[] }} Topic
 *
 * @typedef {object} WrittenPart A part as it is in the texts.
 * @property {string} title The question.
 * @property {string[]} [steps] What to do in order.
 * @property {string} [text] The answer without steps.
 * @property {string} also Other words that people look for.
 */

/** @type {TopicId[]} */
export const TOPICS = [
  'reading',
  'search',
  'comments',
  'adding',
  'pages',
  'forms',
  'protecting',
  'scans',
  'converting',
  'printing',
];

/** @type {Partial<Record<import('../../app/workspaces.js').WorkspaceId, TopicId>>} */
const BY_WORKSPACE = {
  review: 'comments',
  edit: 'adding',
  organize: 'pages',
  protect: 'protecting',
  process: 'converting',
};

/**
 * Finds the topic for what the person is doing.
 *
 * @param {Pick<import('../../stores/window-store.js').WindowState, 'tab' | 'workspace' | 'isForms'>} state
 *   The window.
 * @returns {TopicId} The topic.
 */
export function topicFor({ tab, workspace, isForms }) {
  if (tab !== 'workspace') return 'reading';
  return isForms ? 'forms' : (BY_WORKSPACE[workspace] ?? 'reading');
}

/**
 * Gives the name of something in the app.
 *
 * @param {string} kind `menu` for a command with its menu, `name` for a command alone, `keys` for its
 *   keys, `key` for other keys and `ui` for any other text.
 * @param {string} id Its id, the keys, or the key of the text.
 * @param {import('i18next').TFunction} t Gives texts.
 * @param {Os} os The system.
 * @returns {Piece} The name.
 * @throws {Error} When there is no such thing, which is a mistake in the texts.
 */
function nameOf(kind, id, t, os) {
  if (kind === 'key') return { text: formatShortcut(id, os), look: 'keys' };
  if (kind === 'ui') return { text: t(id), look: 'name' };
  const command = getCommand(id);
  if (kind === 'keys') {
    const shortcut = shortcutOf(command, os);
    if (!shortcut) throw new Error(`No keys: ${id}`);
    return { text: formatShortcut(shortcut, os), look: 'keys' };
  }
  const name = t(`commands:name.${id}`).replace('…', '');
  if (kind === 'name') return { text: name, look: 'name' };
  const menu = MENUS.find(({ groups }) => groups.flat().includes(command));
  return { text: `${t(`commands:menu.${menu?.id}`)} > ${name}`, look: 'name' };
}

/**
 * Puts the names into a text.
 *
 * @param {string} text For example `Press {keys:print}.`
 * @param {import('i18next').TFunction} t Gives texts.
 * @param {Os} os The system.
 * @returns {Piece[]} The text in pieces.
 */
export function toPieces(text, t, os) {
  // Every third one is ordinary text, followed by a kind and an id.
  const found = text.split(/\{(\w+):([^}]+)\}/);
  /** @type {Piece[]} */
  const pieces = [];
  for (let at = 0; at < found.length; at += 3) {
    if (found[at]) pieces.push({ text: found[at] ?? '' });
    const [kind, id] = [found[at + 1], found[at + 2]];
    if (kind && id) pieces.push(nameOf(kind, id, t, os));
  }
  return pieces;
}

/**
 * Reads all topics.
 *
 * @param {import('i18next').TFunction} t Gives texts.
 * @param {Os} os The system.
 * @returns {Topic[]} The topics in their order.
 */
export function readTopics(t, os) {
  return TOPICS.map((id) => {
    /** @type {any} */
    const { title, note, parts } = t(`help:topic.${id}`, { returnObjects: true });
    /** @type {[string, WrittenPart][]} */
    const written = Object.entries(parts);
    return {
      id,
      title,
      note,
      parts: written.map(([key, part]) => {
        const steps = (part.steps ?? []).map((step) => toPieces(step, t, os));
        const text = toPieces(part.text ?? '', t, os);
        const said = [...steps, text].map((pieces) => pieces.map((piece) => piece.text).join(''));
        return {
          id: key,
          title: part.title,
          steps,
          text,
          words: [title, part.title, ...said, part.also].join(' ').toLowerCase(),
        };
      }),
    };
  });
}

/**
 * Keeps only what has all the words.
 *
 * @param {Topic[]} topics The topics.
 * @param {string} query What was typed.
 * @returns {Topic[]} Topics with at least one part, with only those parts.
 */
export function findHelp(topics, query) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return topics;
  return topics
    .map((topic) => ({
      ...topic,
      parts: topic.parts.filter((part) => words.every((word) => part.words.includes(word))),
    }))
    .filter(({ parts }) => parts.length > 0);
}
