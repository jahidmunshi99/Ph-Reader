// Builds version 0.0.2, then 0.0.1 with the 0.0.2 update package inside it.
// The signing key is made here, used once and thrown away. It is never the real key.
// Usage: node build-installers.mjs <rust target>
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const triple = process.argv[2];
const mac = triple.includes("apple");
const bundles = mac ? "app" : "nsis";
const tauri = `${here}node_modules/@tauri-apps/cli/tauri.js`;
const run = (args, env = {}) => execFileSync(process.execPath, args, { cwd: here, stdio: "inherit", env: { ...process.env, ...env } });

const keys = mkdtempSync(join(tmpdir(), "spike-key-"));
const key = join(keys, "key");
execFileSync(process.execPath, [tauri, "signer", "generate", "--ci", "--password", "", "--write-keys", key], { cwd: here, stdio: "ignore" });
const signing = { TAURI_SIGNING_PRIVATE_KEY: readFileSync(key, "utf8"), TAURI_SIGNING_PRIVATE_KEY_PASSWORD: "" };
const updater = { updater: { pubkey: readFileSync(`${key}.pub`, "utf8").trim() } };

function build(version, wanted, extra, env) {
  const config = join(keys, `${version}.json`);
  writeFileSync(config, JSON.stringify({ version, plugins: updater, bundle: extra }));
  run([tauri, "build", "--target", triple, "--bundles", wanted, "--config", config], env);
}

const output = `${here}src-tauri/target/${triple}/release/bundle`;
run([`${here}vendor.mjs`], { SPIKE_VERSION: "0.0.2" });
rmSync(output, { recursive: true, force: true });
build("0.0.2", bundles, { createUpdaterArtifacts: true }, signing);

const folder = `${output}/${mac ? "macos" : "nsis"}`;
const signature = readdirSync(folder).find((name) => name.endsWith(".sig"));
if (!signature) throw new Error(`no signed update package in ${folder}`);
cpSync(join(folder, signature), join(keys, "signature"));
cpSync(join(folder, signature.slice(0, -4)), join(keys, "package"));
rmSync(output, { recursive: true, force: true });

run([`${here}vendor.mjs`], { SPIKE_VERSION: "0.0.1" });
const update = `${here}src-tauri/gen/bundle/update`;
mkdirSync(update);
for (const name of ["package", "signature"]) cpSync(join(keys, name), join(update, name));
rmSync(keys, { recursive: true, force: true });

// The key is gone, so this build cannot sign anything; it only knows the public half.
const publicHalf = mkdtempSync(join(tmpdir(), "spike-config-"));
const config = join(publicHalf, "0.0.1.json");
writeFileSync(config, JSON.stringify({ version: "0.0.1", plugins: updater, bundle: { resources: { "gen/bundle/update/": "update/" } } }));
run([tauri, "build", "--target", triple, "--bundles", bundles, "--config", config]);
rmSync(publicHalf, { recursive: true, force: true });

// Tauri's own disk image step mounts the image, and on busy machines macOS then
// refuses to eject it ("Resource busy"). Packing the folder directly needs no mount.
if (mac) {
  const image = mkdtempSync(join(tmpdir(), "spike-dmg-"));
  const app = readdirSync(folder).find((name) => name.endsWith(".app"));
  execFileSync("ditto", [join(folder, app), join(image, app)]);
  symlinkSync("/Applications", join(image, "Applications"));
  mkdirSync(`${output}/dmg`, { recursive: true });
  execFileSync("hdiutil", ["create", "-volname", "Ph Reader Test Build", "-srcfolder", image, "-format", "UDZO", `${output}/dmg/ph-reader-test-build.dmg`], { stdio: "inherit" });
}
