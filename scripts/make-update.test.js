// @vitest-environment node
/**
 * @file Tests for the file with which the app finds a new version.
 */
import { copyFileSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, it } from 'vitest';
import { changesOf, checkSignature, makeUpdate } from './make-update.js';

const fixture = (/** @type {string} */ name) => path.resolve('tests/fixtures/updates', name);
const text = (/** @type {string} */ name) => readFileSync(fixture(name), 'utf8');
const KEY = text('public-key.txt');
const PACKAGE = readFileSync(fixture('package.bin'));
const NOTES = `Hello.

## What is new

- **Print:** see [the page](https://example.com) before \`Print\`.
- A second one.

## What is fixed

- Large scans open faster.

## Known limits

- Not a change.
`;

it('takes the changes out of the release notes', () => {
  expect(changesOf(NOTES)).toEqual({
    new: ['Print: see the page before Print.', 'A second one.'],
    fixed: ['Large scans open faster.'],
  });
  const real = changesOf(readFileSync('docs/releases/0.2.0.md', 'utf8'));
  expect(real.new.length).toBeGreaterThan(5);
});

it('accepts only a signature of the right key, file and version', () => {
  const check =
    (file = PACKAGE, signature = 'package.sig', key = KEY, version = '9.9.9') =>
    () =>
      checkSignature(file, text(signature), key, version);
  expect(check()).not.toThrow();
  expect(check(Buffer.from('other'))).toThrow('does not belong to the file');
  expect(check(PACKAGE, 'package-other-key.sig')).toThrow('another key');
  expect(check(PACKAGE, 'package-other-version.sig')).toThrow('not signed for version 9.9.9');
  expect(check(PACKAGE, 'package.sig', '')).toThrow('no public key');
  const changed = Buffer.from(text('package.sig'), 'base64').toString();
  const forged = Buffer.from(changed.replace('version:9.9.9', 'version:9.9.8')).toString('base64');
  expect(() => checkSignature(PACKAGE, forged, KEY, '9.9.8')).toThrow('does not belong');
});

it('names the file and the signature for each system', () => {
  const folder = mkdtempSync(path.join(tmpdir(), 'update-'));
  const names = [
    'windows-x64.exe',
    'mac-apple-silicon.app.tar.gz',
    'mac-intel-preview.app.tar.gz',
  ].map((ending) => `PhReader-9.9.9-${ending}`);
  for (const name of names) {
    copyFileSync(fixture('package.bin'), path.join(folder, name));
    copyFileSync(fixture('package.sig'), path.join(folder, `${name}.sig`));
  }
  const update = makeUpdate(folder, '9.9.9', NOTES, KEY);
  const [url] = names.map(
    (name) => `https://github.com/jahidmunshi99/Ph-Reader/releases/download/v9.9.9/${name}`,
  );
  const platforms = /** @type {any} */ (update).platforms;
  expect(platforms['windows-x86_64']).toEqual({ url, signature: text('package.sig').trim() });
  expect(Object.keys(platforms)).toEqual(['windows-x86_64', 'darwin-aarch64', 'darwin-x86_64']);
  expect(() => makeUpdate(folder, '9.9.9', 'Nothing.', KEY)).toThrow('no list');
});

it('has the public key of the project', () => {
  const { pubkey } = JSON.parse(readFileSync('src-tauri/tauri.conf.json', 'utf8')).plugins.updater;
  expect(() => checkSignature(PACKAGE, text('package.sig'), pubkey, '9.9.9')).toThrow(
    'another key',
  );
});
