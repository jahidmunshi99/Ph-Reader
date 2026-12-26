/**
 * @file Makes `update.json`, the file with which the app finds and checks a new version. Used by
 * release.yml after the files of a release were signed:
 *
 *     node scripts/make-update.js <folder> <version>
 *     node scripts/make-update.js --check <file> <version>   # only checks the signature of one file
 *
 * The folder has the files of the release, each with its signature in a `.sig` file. The script stops
 * when a signature does not belong to the public key in `src-tauri/tauri.conf.json`, because the
 * installed apps would refuse such an update.
 */
import { createHash, createPublicKey, verify } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const RELEASES = 'https://github.com/jahidmunshi99/Ph-Reader/releases/download';

/** For each system the end of the name of the file that is installed there. */
const FILES = {
  'windows-x86_64': 'windows-x64.exe',
  'darwin-aarch64': 'mac-apple-silicon.app.tar.gz',
  'darwin-x86_64': 'mac-intel-preview.app.tar.gz',
};

/** The heading in the release notes of each list that the app shows. */
const HEADINGS = { new: 'What is new', fixed: 'What is fixed' };

/**
 * Takes the lists of changes out of the release notes, as plain text.
 *
 * @param {string} notes Markdown of the release notes.
 * @returns {{ new: string[], fixed: string[] }} The changes.
 */
export function changesOf(notes) {
  const sections = notes.split(/^## /m);
  const list = (/** @type {string} */ heading) => {
    const section = sections.find((text) => text.split(/\r?\n/, 1)[0]?.trim() === heading) ?? '';
    return [...section.matchAll(/^- (.+)$/gm)].map(([line]) =>
      line
        .slice(2)
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/\*\*|`/g, '')
        .trim(),
    );
  };
  return { new: list(HEADINGS.new), fixed: list(HEADINGS.fixed) };
}

/**
 * Reads a key or signature as Tauri writes it: a minisign file in base64.
 *
 * @param {string} text The text of the file.
 * @returns {string[]} The lines of the minisign file.
 */
const linesOf = (text) => Buffer.from(text.trim(), 'base64').toString().split(/\r?\n/);

/**
 * Stops when a file was not signed with the private key of the project for this version.
 *
 * @param {Buffer} file The file.
 * @param {string} signature Its signature.
 * @param {string} publicKey The public key.
 * @param {string} version The version that the signature must name.
 */
export function checkSignature(file, signature, publicKey, version) {
  const key = Buffer.from(linesOf(publicKey)[1] ?? '', 'base64');
  if (key.length !== 42) throw new Error('There is no public key in tauri.conf.json');
  const [, signed, trusted = '', whole] = linesOf(signature);
  const mark = Buffer.from(signed ?? '', 'base64');
  if (mark.length !== 74 || mark.toString('latin1', 0, 2) !== 'ED') {
    throw new Error('This is not a signature');
  }
  if (!mark.subarray(2, 10).equals(key.subarray(2, 10))) {
    throw new Error('It was signed with another key than the one in tauri.conf.json');
  }
  const person = createPublicKey({
    key: { kty: 'OKP', crv: 'Ed25519', x: key.subarray(10).toString('base64url') },
    format: 'jwk',
  });
  const comment = trusted.replace(/^trusted comment: /, '');
  const isGood =
    verify(null, createHash('blake2b512').update(file).digest(), person, mark.subarray(10)) &&
    verify(
      null,
      Buffer.concat([mark.subarray(10), Buffer.from(comment)]),
      person,
      Buffer.from(whole ?? '', 'base64'),
    );
  if (!isGood) throw new Error('The signature does not belong to the file');
  if (!comment.split('\t').includes(`version:${version}`)) {
    throw new Error(`It was not signed for version ${version}`);
  }
}

/**
 * Makes the content of `update.json`.
 *
 * @param {string} folder The folder with the files and their signatures.
 * @param {string} version The version.
 * @param {string} notes Markdown of the release notes.
 * @param {string} publicKey The public key.
 * @returns {object} The content.
 */
export function makeUpdate(folder, version, notes, publicKey) {
  const platforms = Object.entries(FILES).map(([system, ending]) => {
    const name = `PhReader-${version}-${ending}`;
    const signature = readFileSync(path.join(folder, `${name}.sig`), 'utf8').trim();
    checkSignature(readFileSync(path.join(folder, name)), signature, publicKey, version);
    return [system, { url: `${RELEASES}/v${version}/${name}`, signature }];
  });
  const changes = changesOf(notes);
  if (changes.new.length + changes.fixed.length === 0) {
    throw new Error(`The notes have no list under "${HEADINGS.new}" or "${HEADINGS.fixed}"`);
  }
  return { version, changes, platforms: Object.fromEntries(platforms) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const words = process.argv.slice(2);
  const read = (/** @type {string} */ name) => readFileSync(path.join(ROOT, name), 'utf8');
  const { pubkey } = JSON.parse(read('src-tauri/tauri.conf.json')).plugins.updater;
  if (words[0] === '--check') {
    const [, file = '', version = ''] = words;
    checkSignature(readFileSync(file), readFileSync(`${file}.sig`, 'utf8'), pubkey, version);
    console.log('The signature belongs to the public key in the app.');
  } else {
    const [folder = '', version = ''] = words;
    const update = makeUpdate(folder, version, read(`docs/releases/${version}.md`), pubkey);
    writeFileSync(path.join(folder, 'update.json'), `${JSON.stringify(update, null, 2)}\n`);
    console.log(`update.json was written; the signatures belong to version ${version}.`);
  }
}
