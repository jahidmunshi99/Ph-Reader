/**
 * @file Tests for the first screen.
 */
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';
import { render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { App } from './App.jsx';

afterEach(() => {
  clearMocks();
  Reflect.deleteProperty(globalThis, 'isTauri');
});

it('shows the version from the native side', async () => {
  Object.assign(globalThis, { isTauri: true });
  mockIPC(() => ({ version: '0.1.0', os: 'windows', arch: 'x86_64' }));
  render(<App />);
  expect(await screen.findByText('Version 0.1.0 for Windows (x86_64)')).toBeVisible();
});

it('explains a missing native side in words', async () => {
  render(<App />);
  expect(await screen.findByRole('alert')).toHaveTextContent(/could not reach/);
});
