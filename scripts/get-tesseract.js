/**
 * @file Gets what recognizing text needs: builds the Tesseract program from its source code and fetches
 * the language data. Nothing of it is in this repository. Run it once before `pnpm tauri dev`; it
 * does nothing when all is there:
 *
 *     node scripts/get-tesseract.js
 *
 * It needs CMake 3.22 and a C++ compiler. The program gets the only two libraries that it needs, Leptonica
 * and the one of the compiler, built in, and reads no kind of picture but the plain one that the app gives
 * it. Every file is compared with a checksum that is written here.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * @typedef {object} Source
 * @property {string} name What it is called.
 * @property {string} version Its version.
 * @property {string} url Where it is.
 * @property {string} sha256 Checksum of the file.
 */

/** Source code. @type {Record<'leptonica' | 'tesseract', Source>} */
const SOURCES = {
  leptonica: {
    name: 'Leptonica',
    version: '1.87.0',
    url: 'https://codeload.github.com/DanBloomberg/leptonica/tar.gz/refs/tags/1.87.0',
    sha256: 'fa2b40c5caea96d1bb93a97486262aed8731b69ce25a84a6bf5d25323e33f631',
  },
  tesseract: {
    name: 'Tesseract',
    version: '5.5.6',
    url: 'https://codeload.github.com/tesseract-ocr/tesseract/tar.gz/refs/tags/5.5.6',
    sha256: '0344a7f4dee60cb59aa3898537db71e704657e7ed5d1ab3d4abf21f15c8a6cdd',
  },
};

const TRAINED = 'https://raw.githubusercontent.com/tesseract-ocr';
const FAST = `${TRAINED}/tessdata_fast/87416418657359cb625c412a48b6e1d6d41c29bd`;
const BEST = `${TRAINED}/tessdata_best/e12c65a915945e4c28e237a9b52bc4a8f39a0cec`;

/**
 * Language data. The small Bengali data is left out: it lost whole lines of clean pages (ADR 0014).
 *
 * @type {{ file: string, url: string, sha256: string }[]}
 */
const LANGUAGES = [
  {
    file: 'fast/eng.traineddata',
    url: `${FAST}/eng.traineddata`,
    sha256: '7d4322bd2a7749724879683fc3912cb542f19906c83bcc1a52132556427170b2',
  },
  {
    file: 'best/eng.traineddata',
    url: `${BEST}/eng.traineddata`,
    sha256: '8280aed0782fe27257a68ea10fe7ef324ca0f8d85bd2fd145d1c2b560bcb66ba',
  },
  {
    file: 'best/ben.traineddata',
    url: `${BEST}/ben.traineddata`,
    sha256: '1cd0129288d1f74f6661c35e638e487bd146a66bb732ecd9e011e48dcb0df623',
  },
];

const NATIVE = path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), 'src-tauri');
const IS_WINDOWS = process.platform === 'win32';
const ENDING = IS_WINDOWS ? '.exe' : '';

/** Settings for both builds: no libraries beside the program, and nothing that is only looked for. */
const COMMON = [
  '-DCMAKE_BUILD_TYPE=Release',
  '-DBUILD_SHARED_LIBS=OFF',
  '-DSW_BUILD=OFF',
  ...(IS_WINDOWS
    ? ['-DCMAKE_MSVC_RUNTIME_LIBRARY=MultiThreaded', '-DCMAKE_POLICY_DEFAULT_CMP0091=NEW']
    : []),
  ...(process.platform === 'darwin' ? ['-DCMAKE_OSX_DEPLOYMENT_TARGET=15.0'] : []),
];
const NO_PICTURES = ['ZLIB', 'PNG', 'GIF', 'JPEG', 'TIFF', 'WEBP', 'OPENJPEG'].map(
  (kind) => `-DENABLE_${kind}=OFF`,
);
const PLAIN = [
  '-DBUILD_TRAINING_TOOLS=OFF',
  '-DDISABLED_LEGACY_ENGINE=ON',
  '-DGRAPHICS_DISABLED=ON',
  '-DDISABLE_TIFF=ON',
  '-DDISABLE_ARCHIVE=ON',
  '-DDISABLE_CURL=ON',
  '-DENABLE_CCACHE=OFF',
  // The program runs on other processors than the one that builds it.
  '-DENABLE_NATIVE=OFF',
];

/**
 * Runs a program and shows what it says only when it fails.
 *
 * @param {string} program The program.
 * @param {string[]} args Its arguments.
 * @param {string} cwd Where.
 */
function run(program, args, cwd) {
  try {
    execFileSync(program, args, { cwd, stdio: 'pipe', maxBuffer: 256 * 1024 * 1024 });
  } catch (error) {
    const { stdout, stderr } = /** @type {{ stdout?: Buffer, stderr?: Buffer }} */ (error);
    console.error(`${stdout ?? ''}\n${stderr ?? ''}`.slice(-20_000));
    throw new Error(`${program} ${args[0]} failed`, { cause: error });
  }
}

/**
 * Gives the checksum of a file.
 *
 * @param {string} file The file.
 * @returns {string} Its SHA-256.
 */
function checksum(file) {
  return createHash('sha256').update(readFileSync(file)).digest('hex');
}

/**
 * Fetches a file and compares its checksum.
 *
 * @param {{ url: string, sha256: string }} source Where it is.
 * @param {string} target Where to write it. It is there only when it is complete.
 */
function fetchFile({ url, sha256 }, target) {
  // Node does not use the proxy of the computer by itself; curl is on every system.
  const part = `${target}.part`;
  mkdirSync(path.dirname(target), { recursive: true });
  run('curl', ['-fsSL', '--retry', '4', '-o', part, url], path.dirname(target));
  const found = checksum(part);
  if (found !== sha256) {
    rmSync(part);
    throw new Error(`${url} has the checksum ${found} and not ${sha256}`);
  }
  renameSync(part, target);
}

/**
 * Fetches source code, builds it and gives its folder.
 *
 * @param {Source} source The source code.
 * @param {string} folder Where to work.
 * @param {string[]} options Its settings.
 * @param {string} target What to build.
 * @returns {string} The folder with what was built.
 */
function build({ name, version, url, sha256 }, folder, options, target) {
  console.log(`Building ${name} ${version}…`);
  const code = `${name.toLowerCase()}-${version}`;
  fetchFile({ url, sha256 }, path.join(folder, `${code}.tar.gz`));
  // Names without a folder, because one kind of tar takes "C:" for another computer.
  run('tar', ['-xzf', `${code}.tar.gz`], folder);
  const installed = path.join(folder, 'installed');
  const place = [`-DCMAKE_PREFIX_PATH=${installed}`, `-DCMAKE_INSTALL_PREFIX=${installed}`];
  run('cmake', ['-S', code, '-B', `${code}-build`, ...COMMON, ...place, ...options], folder);
  const jobs = String(os.availableParallelism());
  run(
    'cmake',
    ['--build', `${code}-build`, '--config', 'Release', '--parallel', jobs, '--target', target],
    folder,
  );
  return path.join(folder, `${code}-build`);
}

/** Builds the program unless this version of it is there. */
function getProgram() {
  const system = /host: (\S+)/.exec(execFileSync('rustc', ['-vV'], { encoding: 'utf8' }))?.[1];
  const target = path.join(NATIVE, 'binaries', `tesseract-${system}${ENDING}`);
  const stamp = path.join(NATIVE, 'binaries', 'tesseract.txt');
  const wanted = JSON.stringify([system, SOURCES, COMMON, NO_PICTURES, PLAIN]);
  if (existsSync(target) && existsSync(stamp) && readFileSync(stamp, 'utf8') === wanted) return;
  const folder = mkdtempSync(path.join(os.tmpdir(), 'tesseract-'));
  try {
    build(SOURCES.leptonica, folder, NO_PICTURES, 'install');
    const built = build(SOURCES.tesseract, folder, PLAIN, 'tesseract');
    const program = ['bin/Release', 'bin', 'Release', '.']
      .map((place) => path.join(built, place, `tesseract${ENDING}`))
      .find((file) => existsSync(file));
    if (!program) throw new Error('The program was not built');
    mkdirSync(path.dirname(target), { recursive: true });
    copyFileSync(program, target);
    writeFileSync(stamp, wanted);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

/** Fetches the language data that is not there or another one. */
function getLanguages() {
  for (const { file, ...source } of LANGUAGES) {
    const target = path.join(NATIVE, 'tessdata', file);
    if (!existsSync(target) || checksum(target) !== source.sha256) fetchFile(source, target);
  }
}

getProgram();
getLanguages();
console.log('Text recognition is ready.');
