// Builds qpdf and Tesseract from source with vcpkg, as programs that need nothing else installed.
// Usage: node build.mjs <win32-x64|darwin-arm64|darwin-x64>
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const target = process.argv[2];
const triplet = { "win32-x64": "spike-windows-x64", "darwin-arm64": "spike-macos-arm64", "darwin-x64": "spike-macos-x64" }[target];
if (!triplet) throw new Error(`unknown target ${target}`);
const windows = process.platform === "win32";
const exe = windows ? ".exe" : "";
const run = (program, args, cwd = here) => execFileSync(program, args, { cwd, stdio: "inherit", shell: program.endsWith(".bat") });

const vcpkg = `${here}out/vcpkg`;
const { "builtin-baseline": commit } = JSON.parse(readFileSync(`${here}vcpkg.json`, "utf8"));
if (!existsSync(vcpkg)) {
  run("git", ["clone", "--quiet", "--filter=blob:none", "https://github.com/microsoft/vcpkg.git", vcpkg]);
  run("git", ["checkout", "--quiet", commit], vcpkg);
  run(windows ? `${vcpkg}/bootstrap-vcpkg.bat` : `${vcpkg}/bootstrap-vcpkg.sh`, ["-disableMetrics"], vcpkg);
}
const installed = `${here}out/installed`;
run(`${vcpkg}/vcpkg${exe}`, ["install", "--triplet", triplet, `--overlay-triplets=${here}triplets`, `--x-install-root=${installed}`]);

const build = `${here}out/qpdf-cli`;
run("cmake", [
  "-S", `${here}qpdf-cli`, "-B", build,
  `-DCMAKE_TOOLCHAIN_FILE=${vcpkg}/scripts/buildsystems/vcpkg.cmake`,
  `-DVCPKG_TARGET_TRIPLET=${triplet}`, `-DVCPKG_OVERLAY_TRIPLETS=${here}triplets`, `-DVCPKG_INSTALLED_DIR=${installed}`,
  "-DVCPKG_MANIFEST_INSTALL=OFF", "-DCMAKE_BUILD_TYPE=Release",
  ...(windows
    ? ["-DCMAKE_MSVC_RUNTIME_LIBRARY=MultiThreaded", "-DCMAKE_POLICY_DEFAULT_CMP0091=NEW"]
    : [`-DCMAKE_OSX_ARCHITECTURES=${target === "darwin-arm64" ? "arm64" : "x86_64"}`, "-DCMAKE_OSX_DEPLOYMENT_TARGET=15.0"]),
]);
run("cmake", ["--build", build, "--config", "Release"]);

mkdirSync(`${here}out/bin`, { recursive: true });
cpSync(windows ? `${build}/Release/qpdf.exe` : `${build}/qpdf`, `${here}out/bin/qpdf${exe}`);
cpSync(`${installed}/${triplet}/tools/tesseract/tesseract${exe}`, `${here}out/bin/tesseract${exe}`);

// Tesseract handles file names in the system's old code page, so it stops when it is
// installed in a folder with a Bengali name. This tells Windows to give it UTF-8.
if (windows) {
  const kits = "C:/Program Files (x86)/Windows Kits/10/bin";
  const version = readdirSync(kits).filter((name) => existsSync(`${kits}/${name}/x64/mt.exe`)).sort().at(-1);
  run(`${kits}/${version}/x64/mt.exe`, ["-nologo", "-manifest", `${here}utf8.manifest`, `-outputresource:${here}out/bin/tesseract.exe;#1`]);
}
