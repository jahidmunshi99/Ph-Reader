/**
 * @file Tests of the hint about passwords.
 */
import { expect, test } from 'vitest';
import { passwordStrength } from './password-strength.js';

test.each([
  ['', 1],
  ['a7$K', 1],
  ['aaaaaaaaaaaaaaaaaaaa', 1],
  ['123456789012', 1],
  ['Password1!', 1],
  ['horsecart', 2],
  ['river7Glass', 3],
  ['violet tram under seven bridges', 4],
  ['আমারসোনারবাংলা', 3],
])('rates %s', (password, strength) => {
  expect(passwordStrength(password)).toBe(strength);
});
