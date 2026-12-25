/**
 * @file Lets a test build update itself from this computer, with a key that is only made for the test.
 * Never used for a release.
 *
 *     node scripts/try-update.js prepare <folder>
 *         Makes a key in the folder, and `old.json` for `tauri build --debug --config <folder>/old.json`.
 *         That build calls itself version 0.0.1 and looks for updates here.
 *     node scripts/try-update.js serve <folder> <file>
 *         Signs the file as the version of this repository and offers it as GitHub does.
 */
import { execFileSync } from 'node:child_process';
import { createReadStream, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';

const ADDRESS = 'http://127.0.0.1:4517';
const [task, folder = '', file = ''] = process.argv.slice(2);
const key = path.join(folder, 'test.key');

/** @param {string[]} words What `tauri signer` gets. */
function signer(...words) {
  const cli = path.resolve('node_modules/@tauri-apps/cli/tauri.js');
  execFileSync(process.execPath, [cli, 'signer', ...words, '--password', ''], { stdio: 'ignore' });
}

if (task === 'prepare') {
  mkdirSync(folder, { recursive: true });
  signer('generate', '--ci', '--force', '--write-keys', key);
  const updater = {
    endpoints: [`${ADDRESS}/releases`],
    pubkey: readFileSync(`${key}.pub`, 'utf8'),
  };
  const old = { version: '0.0.1', plugins: { updater } };
  writeFileSync(path.join(folder, 'old.json'), JSON.stringify(old));
} else {
  const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
  signer('sign', '--private-key-path', key, '--app-version', version, file);
  const url = `${ADDRESS}/${path.basename(file)}`;
  const release = { url, signature: readFileSync(`${file}.sig`, 'utf8') };
  const systems = ['windows-x86_64', 'darwin-aarch64', 'darwin-x86_64', 'linux-x86_64'];
  const manifest = JSON.stringify({
    version,
    changes: { new: ['This version came from the test'], fixed: [] },
    platforms: Object.fromEntries(systems.map((system) => [system, release])),
  });
  const { size } = statSync(file);
  const releases = JSON.stringify([
    {
      tag_name: `v${version}`,
      draft: false,
      published_at: new Date().toISOString(),
      assets: [
        {
          name: 'update.json',
          size: manifest.length,
          browser_download_url: `${ADDRESS}/update.json`,
        },
        { name: path.basename(file), size, browser_download_url: url },
      ],
    },
  ]);
  createServer((request, response) => {
    console.log(request.url);
    if (request.url === '/releases') response.end(releases);
    else if (request.url === '/update.json') response.end(manifest);
    else {
      response.setHeader('Content-Length', size);
      createReadStream(file).pipe(response);
    }
  }).listen(4517, '127.0.0.1', () => console.log('ready'));
}
