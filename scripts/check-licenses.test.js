/**
 * @file Tests for reading licence expressions.
 */
import { expect, it } from 'vitest';
import { isApproved } from './check-licenses.js';

it.each([
  ['MIT', true],
  ['(MIT OR GPL-3.0)', true],
  ['MIT AND ISC', true],
  ['MIT AND GPL-3.0', false],
  ['AGPL-3.0', false],
  ['Unknown', false],
  ['(MIT AND ISC) OR GPL-3.0', false],
])('%s is approved: %s', (expression, expected) => {
  expect(isApproved(expression, ['MIT', 'ISC'])).toBe(expected);
});
