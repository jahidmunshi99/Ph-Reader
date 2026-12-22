// Puts the helper program, the PDFium library and PDF.js's data files where the
// Tauri bundler looks for them. Run before `tauri build`.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const PDFIUM_BUILD = "8218";
const targets = {
  "win32-x64": { triple: "x86_64-pc-windows-msvc", pdfium: "win-x64", library: "bin/pdfium.dll", exe: ".exe" },
  "darwin-arm64": { triple: "aarch64-apple-darwin", pdfium: "mac-arm64", library: "lib/libpdfium.dylib", exe: "" },
  "darwin-x64": { triple: "x86_64-apple-darwin", pdfium: "mac-x64", library: "lib/libpdfium.dylib", exe: "" },
  "linux-x64": { triple: "x86_64-unknown-linux-gnu", pdfium: "linux-x64", library: "lib/libpdfium.so", exe: "" },
};
const target = targets[process.env.SPIKE_TARGET ?? `${process.platform}-${process.arch}`];
const hashes = JSON.parse(readFileSync(`${here}pdfium-sha256.json`, "utf8"));

const name = `pdfium-${target.pdfium}.tgz`;
const url = `https://github.com/bblanchon/pdfium-binaries/releases/download/chromium%2F${PDFIUM_BUILD}/${name}`;
const response = await fetch(url);
if (!response.ok) throw new Error(`${url}: ${response.status}`);
const archive = Buffer.from(await response.arrayBuffer());
const hash = createHash("sha256").update(archive).digest("hex");
if (hash !== hashes[name]) throw new Error(`${name} has SHA-256 ${hash}, expected ${hashes[name]}`);

const vendor = `${here}vendor`;
rmSync(vendor, { recursive: true, force: true });
mkdirSync(`${vendor}/pdfium`, { recursive: true });
writeFileSync(`${vendor}/${name}`, archive);
execFileSync("tar", ["xzf", name, "-C", "pdfium"], { cwd: vendor });

const files = `${here}src-tauri/gen/bundle`;
rmSync(files, { recursive: true, force: true });
mkdirSync(`${files}/lib`, { recursive: true });
cpSync(`${vendor}/pdfium/${target.library}`, `${files}/lib/${target.library.split("/")[1]}`);
cpSync(`${here}../fixtures`, `${files}/fixtures`, { recursive: true });
cpSync(`${here}../fonts`, `${files}/fonts`, { recursive: true });

execFileSync("cargo", ["build", "--release", "--locked", "--target", target.triple], { cwd: `${here}../pdf-helper`, stdio: "inherit" });
cpSync(
  `${here}../pdf-helper/target/${target.triple}/release/ph-spike-pdf-helper${target.exe}`,
  `${files}/pdf-helper-${target.triple}${target.exe}`,
);

// qpdf and Tesseract: built by ../native, or the system's own on a Linux developer machine.
for (const tool of ["qpdf", "tesseract"]) {
  const built = process.platform === "linux" ? `/usr/bin/${tool}` : `${here}../native/out/bin/${tool}${target.exe}`;
  cpSync(built, `${files}/${tool}-${target.triple}${target.exe}`, { dereference: true });
}
const tessdata = JSON.parse(readFileSync(`${here}tessdata.json`, "utf8"));
mkdirSync(`${files}/tessdata`);
for (const [language, { url, sha256 }] of Object.entries(tessdata)) {
  const model = await fetch(url);
  if (!model.ok) throw new Error(`${url}: ${model.status}`);
  const bytes = Buffer.from(await model.arrayBuffer());
  const found = createHash("sha256").update(bytes).digest("hex");
  if (found !== sha256) throw new Error(`${language} has SHA-256 ${found}, expected ${sha256}`);
  writeFileSync(`${files}/tessdata/${language}.traineddata`, bytes);
}

rmSync(`${here}public`, { recursive: true, force: true });
for (const folder of ["cmaps", "standard_fonts", "wasm", "iccs"]) {
  cpSync(`${here}node_modules/pdfjs-dist/${folder}`, `${here}public/pdfjs/${folder}`, { recursive: true });
}
