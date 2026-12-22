/**
 * @file Tests for the native call wrapper.
 */
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getAppInfo } from './app-info.js';

const good = { version: '0.1.0', os: 'macos', arch: 'aarch64' };

describe('native calls', () => {
  beforeEach(() => {
    Object.assign(globalThis, { isTauri: true });
  });
  afterEach(() => {
    clearMocks();
    Reflect.deleteProperty(globalThis, 'isTauri');
  });

  it('returns a checked answer', async () => {
    mockIPC((command) => (command === 'app_info' ? good : undefined));
    await expect(getAppInfo()).resolves.toEqual(good);
  });

  it('refuses an answer with the wrong shape', async () => {
    mockIPC(() => ({ ...good, os: 'plan9' }));
    await expect(getAppInfo()).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
  });

  it('keeps the code of a native error', async () => {
    mockIPC(() => {
      throw { code: 'INTERNAL', message: 'disk on fire' };
    });
    await expect(getAppInfo()).rejects.toMatchObject({
      code: 'INTERNAL',
      message: 'app_info: disk on fire',
    });
  });

  it('turns an unknown failure into an internal error', async () => {
    mockIPC(() => {
      throw 'command app_info not allowed';
    });
    await expect(getAppInfo()).rejects.toMatchObject({ code: 'INTERNAL' });
  });

  it('says so when there is no native side', async () => {
    Reflect.deleteProperty(globalThis, 'isTauri');
    await expect(getAppInfo()).rejects.toMatchObject({ code: 'NATIVE_UNAVAILABLE' });
  });
});
