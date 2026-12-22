/**
 * @file Which system the app runs on, for everything that differs between Windows and macOS.
 */
import { createContext, useContext } from 'react';
import { getAppInfo } from '../services/native/app-info.js';
import { NativeError } from '../services/native/call.js';

/**
 * @typedef {object} Platform
 * @property {import('./commands/shortcuts.js').Os} os The system.
 * @property {import('../services/native/app-info.js').AppInfo | null} info Version and processor, or
 *   null when the native side did not answer.
 * @property {import('../services/native/call.js').ErrorCode | null} errorCode Why it did not.
 */

const PlatformContext = createContext(
  /** @type {Platform} */ ({ os: 'windows', info: null, errorCode: null }),
);

/** Gives the platform to everything inside it. */
export const PlatformProvider = PlatformContext.Provider;

/**
 * Asks the native side what it runs on. Never fails: a problem is part of the answer.
 *
 * @returns {Promise<Platform>} The platform.
 */
export async function detectPlatform() {
  try {
    const info = await getAppInfo();
    return { os: info.os, info, errorCode: null };
  } catch (error) {
    return {
      os: navigator.userAgent.includes('Mac') ? 'macos' : 'windows',
      info: null,
      errorCode: error instanceof NativeError ? error.code : 'INTERNAL',
    };
  }
}

/**
 * Reads the platform in a component.
 *
 * @returns {Platform} The platform.
 */
export function usePlatform() {
  return useContext(PlatformContext);
}
