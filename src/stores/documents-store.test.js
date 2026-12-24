/**
 * @file The pages of a document are arranged in the order in which that was asked.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  addDocuments,
  arrangeDocument,
  INITIAL_DOCUMENTS,
  useDocumentsStore,
} from './documents-store.js';
import { loadEngine } from './loading.js';

vi.mock('./loading.js', async (original) => ({
  .../** @type {object} */ (await original()),
  loadFile: vi.fn(),
  loadEngine: vi.fn(),
}));

/** What is shown, by the number of pages. @type {number[]} */
let shown = [];

beforeEach(() => {
  shown = [];
  useDocumentsStore.setState(INITIAL_DOCUMENTS, true);
});
afterEach(() => vi.resetAllMocks());

it('shows the last order also when the engine comes late for an earlier one', async () => {
  const arrangePdf = (/** @type {number} */ _, /** @type {{ order: unknown[] }} */ { order }) => {
    shown.push(order.length);
    const pdf = { numPages: order.length };
    return { before: pdf, after: pdf };
  };
  // A browser may finish two imports of the same module in any order.
  let wait = 30;
  vi.mocked(loadEngine).mockImplementation(async () => {
    const time = wait;
    wait = 0;
    await new Promise((resolve) => setTimeout(resolve, time));
    return /** @type {any} */ ({ arrangePdf });
  });
  addDocuments({ documents: [{ id: 1, name: 'Report.pdf', size: 1 }], failures: [] });

  const order = (/** @type {number} */ count) => ({
    order: Array.from({ length: count }, (_, index) => ({ page: index + 1, turns: 0 })),
    added: [],
    files: [],
  });
  await Promise.all([arrangeDocument(1, order(2)), arrangeDocument(1, order(3))]);
  expect(shown).toEqual([2, 3]);
  expect(useDocumentsStore.getState().documents[0]?.pageCount).toBe(3);
});
