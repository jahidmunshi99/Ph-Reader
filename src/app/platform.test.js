/**
 * @file Tests for finding out what the app runs on.
 */
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';
import { afterEach, expect, it } from 'vitest';
import { detectPlatform } from './platform.js';

afterEach(() => {
  clearMocks();
  Reflect.deleteProperty(globalThis, 'isTauri');
});

it('uses the answer of the native side', async () => {
  Object.assign(globalThis, { isTauri: true });
  const info = { version: '0.1.0', os: 'macos', arch: 'aarch64' };
  mockIPC(() => info);
  await expect(detectPlatform()).resolves.toEqual({ os: 'macos', info, errorCode: null });
});

it('reports a missing native side and still names a system', async () => {
  await expect(detectPlatform()).resolves.toEqual({
    os: 'windows',
    info: null,
    errorCode: 'NATIVE_UNAVAILABLE',
  });
});
