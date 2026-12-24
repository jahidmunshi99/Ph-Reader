/**
 * @file Collects the licence texts of everything that ships with the app into
 * `src/assets/licences.json`, which the Open-source licences window shows. Run it after a change of
 * the dependencies:
 *
 *     node scripts/make-licences.js            # write the file
 *     node scripts/make-licences.js --check    # stop when the file is not up to date
 *     node scripts/make-licences.js --saved-text X  # write the texts of the file to the text file X
 *
 * Except for the last one, it needs the installed npm packages and `cargo`, which fetches the Rust packages. A package without
 * a licence file must get its text in `EXTRA_TEXTS`, otherwise the script stops.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { toText } from '../src/features/help/licence-text.js';

/**
 * @typedef {import('../src/features/help/licence-text.js').Licences} Licences
 *
 * @typedef {object} Component
 * @property {string} name Its name.
 * @property {string} version Its version, or nothing.
 * @property {string} licence SPDX expression, or a few words.
 * @property {string} source Where its source code is.
 * @property {string[]} texts Its licences and notices.
 */

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const OUTPUT = path.join(ROOT, 'src/assets/licences.json');
const TARGETS = ['x86_64-pc-windows-msvc', 'aarch64-apple-darwin', 'x86_64-apple-darwin'];
const LICENCE_FILE = /^(licen[sc]e|copying|copyright|notice|unlicense)/i;

/** Installed because other packages name them, but not part of the built app. */
const NOT_SHIPPED = /^(@types\/|@typescript\/|typescript$|csstype$|@napi-rs\/|@react-types\/)/;

/** Names that people know better than the name of the package. */
const TITLES = /** @type {Record<string, string>} */ ({
  'lucide-react': 'Lucide',
  'pdfjs-dist': 'PDF.js',
  'react-aria-components': 'React Aria Components',
  react: 'React',
  tailwindcss: 'Tailwind CSS',
  tauri: 'Tauri',
});

/** Texts for packages that were published without them, from their source repositories. */
const EXTRA_TEXTS = /** @type {[RegExp, () => string[]][]} */ ([
  [/^(objc2(-.*)?|block2|dispatch2)$/, () => [ownText('objc2')]],
  [/^webview2-com(-macros)?$/, () => [ownText('webview2-rs')]],
  [
    /^webview2-com-sys$/,
    () => ['webview2-rs', 'webview2-loader', 'webview2-loader-notice'].map(ownText),
  ],
  [/^selectors$/, () => crateTexts('cssparser')],
  [/^alloc-stdlib$/, () => crateTexts('alloc-no-stdlib')],
  [/^rusqlite_migration$/, () => crateTexts('tao', /^LICENSE$/)],
  // Free to use under the MIT or the Apache licence; the text of the latter is in the package.
  [/^qpdf(-sys)?$/, () => [qpdfText('qpdf/LICENSE.txt')]],
  [/^client-only$/, () => npmTexts('react')],
]);

/** @type {Map<string, string>} Folders of the Rust packages by name. */
const crateFolders = new Map();

/**
 * Reads a file with the same line ends on every system.
 *
 * @param {string} file Its path.
 * @returns {string} The text.
 */
function read(file) {
  return readFileSync(file, 'utf8')
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+$/gm, '')
    .replace(/^\n+|\s+$/g, '');
}

/**
 * Reads a text that is kept in this repository.
 *
 * @param {string} name Its name in `scripts/licences/`.
 * @returns {string} The text.
 */
function ownText(name) {
  return read(path.join(ROOT, 'scripts/licences', `${name}.txt`));
}

/**
 * Reads a file of qpdf or of the libraries that come with it.
 *
 * @param {string} file Its path in the Rust package that builds them.
 * @returns {string} The text.
 */
function qpdfText(file) {
  return read(path.join(crateFolders.get('qpdf-sys') ?? '', file));
}

/**
 * Reads the terms of the JPEG library, which are one part of its long introduction.
 *
 * @returns {string} The text.
 */
function jpegText() {
  const terms = /\nLEGAL ISSUES\n=+\n[^]*?(?=\n+REFERENCES\n=+\n)/.exec(qpdfText('jpeg/README'));
  if (!terms) throw new Error('The terms of the JPEG library were not found');
  return terms[0].trim();
}

/**
 * Reads the licence files of a folder. When one may choose between licences, only the MIT one.
 *
 * @param {string} folder The folder of the package.
 * @param {string} [licence] Its SPDX expression.
 * @param {RegExp} [names] Which files.
 * @returns {string[]} The texts.
 */
function textsIn(folder, licence = '', names = LICENCE_FILE) {
  const files = readdirSync(folder, { withFileTypes: true })
    .filter((entry) => entry.isFile() && names.test(entry.name) && !/\.spdx$/.test(entry.name))
    .map(({ name }) => name)
    .sort();
  const isChoice = /\bOR\b/.test(licence) && !/\bAND\b/.test(licence);
  const mit = files.filter((name) => /mit/i.test(name));
  return (isChoice && mit.length > 0 ? mit : files).map((name) => read(path.join(folder, name)));
}

/**
 * Reads the licence files of a Rust package.
 *
 * @param {string} name Its name.
 * @param {RegExp} [names] Which files.
 * @returns {string[]} The texts.
 */
function crateTexts(name, names) {
  const folder = crateFolders.get(name);
  return folder ? textsIn(folder, '', names) : [];
}

/**
 * Finds the folder of an npm package.
 *
 * @param {string} name Its name.
 * @returns {string} The folder.
 */
function npmFolder(name) {
  const file = createRequire(path.join(ROOT, 'package.json')).resolve(`${name}/package.json`);
  return path.dirname(file);
}

/**
 * Reads the licence files of an npm package.
 *
 * @param {string} name Its name.
 * @returns {string[]} The texts.
 */
function npmTexts(name) {
  return textsIn(npmFolder(name));
}

/**
 * Finds the texts of a package that has none.
 *
 * @param {string} name Its name.
 * @returns {string[]} The texts.
 */
function extraTexts(name) {
  return EXTRA_TEXTS.find(([names]) => names.test(name))?.[1]() ?? [];
}

/**
 * Lists the npm packages that are built into the app.
 *
 * @returns {Component[]} The packages.
 */
function npmComponents() {
  const output = execFileSync('pnpm', ['licenses', 'list', '--prod', '--json'], {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    shell: process.platform === 'win32',
  });
  /** @type {Record<string, { name: string, paths: string[] }[]>} */
  const byLicence = JSON.parse(output);
  const folders = Object.values(byLicence)
    .flat()
    .filter(({ name }) => !NOT_SHIPPED.test(name))
    .flatMap(({ paths }) => paths);
  // Its base styles are in the app, although it is only used while building.
  return [...folders, npmFolder('tailwindcss')].map((folder) => {
    const about = JSON.parse(readFileSync(path.join(folder, 'package.json'), 'utf8'));
    const texts = textsIn(folder, about.license);
    return {
      name: about.name,
      version: about.version,
      licence: about.license,
      source: `https://www.npmjs.com/package/${about.name}`,
      texts: texts.length > 0 ? texts : extraTexts(about.name),
    };
  });
}

/**
 * Lists the Rust packages that are built into the app on any of our systems.
 *
 * @returns {Component[]} The packages.
 */
function rustComponents() {
  /** @type {Map<string, any>} */
  const found = new Map();
  for (const target of TARGETS) {
    const output = execFileSync(
      'cargo',
      ['metadata', '--format-version', '1', '--locked', '--filter-platform', target],
      {
        cwd: path.join(ROOT, 'src-tauri'),
        encoding: 'utf8',
        maxBuffer: 256 * 1024 * 1024,
        stdio: ['ignore', 'pipe', 'inherit'],
      },
    );
    const { packages, resolve } = JSON.parse(output);
    const byId = new Map(packages.map((/** @type {any} */ item) => [item.id, item]));
    const nodes = new Map(resolve.nodes.map((/** @type {any} */ node) => [node.id, node]));
    const seen = new Set([resolve.root]);
    // The set grows while it is walked. Kind null means needed by the app, not only by its build.
    for (const id of seen) {
      for (const { pkg, dep_kinds: kinds } of nodes.get(id).deps) {
        if (kinds.some((/** @type {any} */ { kind }) => kind === null)) seen.add(pkg);
      }
    }
    seen.delete(resolve.root);
    for (const id of seen) found.set(id, byId.get(id));
  }
  for (const { name, manifest_path: file } of found.values()) {
    crateFolders.set(name, path.dirname(file));
  }
  return [...found.values()].map(({ name, version, license, manifest_path: file }) => {
    const licence = license.replace(/ ?\/ ?/g, ' OR ');
    const texts = textsIn(path.dirname(file), licence);
    // Its library from Microsoft has terms of its own.
    const isComplete = texts.length > 0 && name !== 'webview2-com-sys';
    return {
      name,
      version,
      licence,
      source: `https://crates.io/crates/${name}/${version}`,
      texts: isComplete ? texts : extraTexts(name),
    };
  });
}

/**
 * Lists what others brought into PDF.js, and what is in the app without being a package of its own.
 *
 * @returns {Component[]} The parts.
 */
function otherComponents() {
  const pdfjs = npmFolder('pdfjs-dist');
  const source = 'https://github.com/mozilla/pdf.js';
  const part = (
    /** @type {string} */ name,
    /** @type {string} */ licence,
    /** @type {string[]} */ ...files
  ) => ({
    name,
    version: '',
    licence,
    source,
    texts: files.map((file) => read(path.join(pdfjs, file))),
  });
  return [
    part('Adobe character maps', 'BSD-3-Clause', 'cmaps/LICENSE'),
    part('Foxit fonts', 'BSD-3-Clause', 'standard_fonts/LICENSE_FOXIT'),
    part('Liberation Sans', 'OFL-1.1', 'standard_fonts/LICENSE_LIBERATION'),
    part('CGATS001 colour profile', 'CC0-1.0', 'iccs/LICENSE'),
    part('OpenJPEG', 'BSD-2-Clause', 'wasm/LICENSE_OPENJPEG', 'wasm/LICENSE_PDFJS_OPENJPEG'),
    part('PDFium JBIG2 decoder', 'BSD-3-Clause', 'wasm/LICENSE_JBIG2', 'wasm/LICENSE_PDFJS_JBIG2'),
    part('qcms', 'MIT', 'wasm/LICENSE_QCMS', 'wasm/LICENSE_PDFJS_QCMS'),
    {
      name: 'qpdf (C++)',
      version: '',
      licence: 'Apache-2.0',
      source: 'https://github.com/qpdf/qpdf',
      texts: [qpdfText('qpdf/LICENSE.txt'), qpdfText('qpdf/NOTICE.md')],
    },
    {
      name: 'Tesseract',
      version: '',
      licence: 'Apache-2.0',
      source: 'https://github.com/tesseract-ocr/tesseract',
      texts: [ownText('tesseract')],
    },
    {
      name: 'Tesseract language data (English, Bengali)',
      version: '',
      licence: 'Apache-2.0',
      source: 'https://github.com/tesseract-ocr/tessdata_best',
      texts: [ownText('tesseract')],
    },
    {
      name: 'Leptonica',
      version: '',
      licence: 'BSD-2-Clause',
      source: 'https://github.com/DanBloomberg/leptonica',
      texts: [ownText('leptonica')],
    },
    {
      name: 'zlib',
      version: '',
      licence: 'Zlib',
      source: 'https://zlib.net',
      texts: [qpdfText('zlib/LICENSE')],
    },
    {
      name: 'JPEG library of the Independent JPEG Group',
      version: '',
      licence: 'IJG',
      source: 'https://ijg.org',
      texts: [jpegText()],
    },
    {
      name: 'SQLite',
      version: '',
      licence: 'Public domain',
      source: 'https://sqlite.org',
      texts: [ownText('sqlite')],
    },
    {
      name: 'Rust standard library',
      version: '',
      licence: 'MIT OR Apache-2.0',
      source: 'https://github.com/rust-lang/rust',
      texts: [ownText('rust')],
    },
  ];
}

/**
 * Puts everything in order and keeps each text once.
 *
 * @returns {Licences} The content of the file.
 */
function collect() {
  // The Rust packages first: some texts are borrowed from them.
  const all = [...rustComponents(), ...npmComponents(), ...otherComponents()];
  const missing = all.filter(({ texts }) => texts.length === 0).map(({ name }) => name);
  if (missing.length > 0) throw new Error(`No licence text for: ${missing.join(', ')}`);
  /** @type {string[]} */
  const texts = [];
  const components = all
    .map((item) => ({ ...item, id: item.name, name: TITLES[item.name] ?? item.name }))
    .sort((a, b) => a.name.localeCompare(b.name, 'en') || a.version.localeCompare(b.version, 'en'))
    .map((item) => ({
      ...item,
      texts: item.texts.map((text) => {
        const at = texts.indexOf(text);
        return at === -1 ? texts.push(text) - 1 : at;
      }),
    }));
  return { components, texts };
}

const [mode, file] = process.argv.slice(2);
const licences = mode === '--saved-text' ? JSON.parse(readFileSync(OUTPUT, 'utf8')) : collect();
const content = `${JSON.stringify(licences, null, 1)}\n`;
if (mode === '--check') {
  if (!existsSync(OUTPUT) || readFileSync(OUTPUT, 'utf8').replace(/\r\n/g, '\n') !== content) {
    console.error('src/assets/licences.json is old. Run: node scripts/make-licences.js');
    process.exit(1);
  }
  console.log('The licence texts are up to date.');
} else if (mode === '--saved-text' && file) {
  writeFileSync(file, toText(licences));
} else {
  writeFileSync(OUTPUT, content);
  console.log(`${licences.components.length} components, ${licences.texts.length} texts.`);
}
