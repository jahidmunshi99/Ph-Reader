/**
 * @file Runs before every unit test file: loads the texts and the DOM matchers.
 */
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeAll } from 'vitest';
import { startLocalization } from '../src/locales/index.js';

beforeAll(startLocalization);
afterEach(cleanup);
