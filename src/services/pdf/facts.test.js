/**
 * @file Tests of the dates that documents have.
 */
import { expect, test } from 'vitest';
import { iso } from './facts.js';

test('reads dates of PDF, also short and wrong ones', () => {
  expect(iso("D:20261102101400+06'00'")).toBe('2026-11-02T10:14:00+06:00');
  expect(iso('D:20261102101400Z')).toBe('2026-11-02T10:14:00Z');
  expect(iso('D:2026')).toBe('2026-01-01T00:00:00Z');
  expect(iso('yesterday')).toBe('');
});
