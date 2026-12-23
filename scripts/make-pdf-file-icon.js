/**
 * @file Makes `src-tauri/icons/pdf-file.ico`, the icon of PDF files on Windows, from its three
 * drawings. Run it after a change of a drawing: `node scripts/make-pdf-file-icon.js`.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const ICONS = new URL('../src-tauri/icons/', import.meta.url);

/** Which drawing is used for which sizes in pixels. The smallest ones have no room for letters. */
const SIZES = { small: [16, 20, 24], medium: [32, 40, 48], large: [64, 96, 128, 256] };

const browser = await chromium.launch();
const page = await browser.newPage();
/** @type {{ size: number, png: Buffer }[]} */
const pictures = [];
for (const [drawing, sizes] of Object.entries(SIZES)) {
  const svg = readFileSync(new URL(`pdf-file-${drawing}.svg`, ICONS), 'utf8');
  for (const size of sizes) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(
      `<style>body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`,
    );
    pictures.push({ size, png: await page.screenshot({ omitBackground: true }) });
  }
}
await browser.close();

// An .ico file is a header, one 16-byte entry for each picture, then the pictures.
const header = Buffer.alloc(6 + 16 * pictures.length);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(pictures.length, 4);
let offset = header.length;
pictures.forEach(({ size, png }, index) => {
  const entry = 6 + 16 * index;
  header.writeUInt8(size % 256, entry); // 0 stands for 256.
  header.writeUInt8(size % 256, entry + 1);
  header.writeUInt16LE(1, entry + 4);
  header.writeUInt16LE(32, entry + 6);
  header.writeUInt32LE(png.length, entry + 8);
  header.writeUInt32LE(offset, entry + 12);
  offset += png.length;
});
writeFileSync(
  new URL('pdf-file.ico', ICONS),
  Buffer.concat([header, ...pictures.map(({ png }) => png)]),
);
