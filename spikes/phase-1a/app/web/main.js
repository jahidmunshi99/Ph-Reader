// THROWAWAY Phase 1A spike, not application code.
import { showScreenReaderPage } from "./screen-reader.jsx";
import { invoke } from "@tauri-apps/api/core";
// The legacy build: the modern one needs Map.getOrInsertComputed, which the web view of
// macOS 15 does not have, and then draws nothing.
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import workerUrl from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
const list = document.getElementById("results");
const pages = document.getElementById("pages");
const results = [];

/** Failures that round 1 found and that later work must solve. They stay visible as failures. */
const KNOWN_FAILURES = new Set(["pdfjs-reads-bengali-from-browser-file", "pdfium-reads-bengali-from-browser-file"]);

/** Text without the differences no reader can see. */
const clean = (text) => text.normalize("NFC").replace(/[\u200b\u200c\u200d]/g, "").replace(/\s+/g, " ").trim();

function expect(condition, message) {
  if (!condition) throw new Error(message);
}

/** Runs one check, records pass or fail, and never stops the others. */
async function check(name, work) {
  const started = performance.now();
  const result = { name };
  try {
    result.detail = (await Promise.race([
      work(),
      new Promise((_, reject) => setTimeout(() => reject(new Error("took over 90 s")), 90_000)),
    ])) ?? null;
    result.passed = true;
  } catch (error) {
    result.passed = false;
    result.detail = String(error?.message ?? error);
  }
  result.ms = Math.round(performance.now() - started);
  if (!result.passed && KNOWN_FAILURES.has(name)) result.known = true;
  results.push(result);
  const item = document.createElement("li");
  item.className = result.passed ? "pass" : "fail";
  item.textContent = `${result.passed ? "PASS" : "FAIL"} ${name} (${result.ms} ms) ${JSON.stringify(result.detail)}`;
  list.append(item);
}

const helper = (request, timeoutMs = 20_000) => invoke("helper", { request, timeoutMs });

async function open(data) {
  return pdfjs.getDocument({
    data: new Uint8Array(data),
    isEvalSupported: false,
    enableXfa: false,
    cMapUrl: new URL("/pdfjs/cmaps/", location.href).href,
    standardFontDataUrl: new URL("/pdfjs/standard_fonts/", location.href).href,
    wasmUrl: new URL("/pdfjs/wasm/", location.href).href,
    iccUrl: new URL("/pdfjs/iccs/", location.href).href,
  }).promise;
}

async function draw(document_, number, scale = 1.5) {
  const page = await document_.getPage(number);
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);
  await page.render({ canvas, viewport }).promise;
  return { page, viewport, canvas };
}

function darkPixels(canvas) {
  const { data } = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height);
  let dark = 0;
  for (let i = 0; i < data.length; i += 4) dark += data[i] < 128 && data[i + 1] < 128 && data[i + 2] < 128;
  return dark;
}

/** How many letters must be added, removed or changed to turn one text into the other. */
function editDistance(a, b) {
  let row = b.map((_, i) => i + 1);
  a.forEach((letter, i) => {
    let diagonal = i;
    let left = i + 1;
    row = row.map((above, j) => {
      left = Math.min(above + 1, left + 1, diagonal + (letter === b[j] ? 0 : 1));
      diagonal = above;
      return left;
    });
  });
  return row.at(-1) ?? a.length;
}

const saveCanvas = (canvas, name) => invoke("save", { name, base64: canvas.toDataURL("image/png").split(",")[1] });

async function pageText(page) {
  const { items } = await page.getTextContent();
  return items.map((item) => item.str + (item.hasEOL ? "\n" : "")).join("");
}

/** Draws page 1 on screen with its text layer, then selects all of it. */
async function selectPageOne(document_) {
  const { page, viewport, canvas } = await draw(document_, 1);
  const holder = document.createElement("div");
  holder.className = "page";
  const layer = document.createElement("div");
  layer.className = "textLayer";
  layer.style.setProperty("--total-scale-factor", viewport.scale);
  holder.append(canvas, layer);
  pages.append(holder);
  await new pdfjs.TextLayer({ textContentSource: page.streamTextContent(), container: layer, viewport }).render();
  const selection = getSelection();
  selection.selectAllChildren(layer);
  const selected = selection.toString();
  selection.removeAllRanges();
  return { canvas, selected };
}

async function runChecks() {
  const expected = new TextDecoder().decode(await invoke("fixture", { name: "bengali.txt" })).trim();
  const lines = expected.split("\n").map(clean);

  await check("pdfjs-draws-bengali-and-english", async () => {
    const { canvas, selected } = await selectPageOne(await open(await invoke("fixture", { name: "mixed.pdf" })));
    await saveCanvas(canvas, "pdfjs-mixed.png");
    const dark = darkPixels(canvas);
    expect(dark > 10_000, `almost nothing was drawn: ${dark} dark pixels`);
    expect(clean(selected).includes("quick brown fox"), "the English text could not be selected");
    return { dark };
  });

  await check("pdfjs-draws-scan", async () => {
    const document_ = await open(await invoke("fixture", { name: "scan.pdf" }));
    const { page, canvas } = await draw(document_, 1);
    await saveCanvas(canvas, "pdfjs-scan.png");
    const dark = darkPixels(canvas);
    expect(dark > 5_000, `almost nothing was drawn: ${dark} dark pixels`);
    expect((await pageText(page)).trim() === "", "a scan should have no text");
    return { dark };
  });

  await check("pdfjs-500-pages", async () => {
    const opening = performance.now();
    const document_ = await open(await invoke("fixture", { name: "long.pdf" }));
    expect(document_.numPages === 500, `${document_.numPages} pages`);
    const openMs = Math.round(performance.now() - opening);
    const pageMs = {};
    for (const number of [1, 250, 500]) {
      const started = performance.now();
      const { canvas } = await draw(document_, number);
      expect(darkPixels(canvas) > 500, `page ${number} is empty`);
      pageMs[number] = Math.round(performance.now() - started);
    }
    const searching = performance.now();
    const hits = [];
    for (let number = 1; number <= 500; number++) {
      const text = clean(await pageText(await document_.getPage(number)));
      if (text.includes("Page 377 ") && text.includes("বাংলায়".normalize("NFC"))) hits.push(number);
    }
    expect(hits.join() === "377", `search found pages: ${hits}`);
    return { openMs, pageMs, searchAllMs: Math.round(performance.now() - searching) };
  });

  await check("pdfjs-refuses-broken-files", async () => {
    const outcome = {};
    for (const name of ["damaged.pdf", "not-a-pdf.pdf"]) {
      const data = await invoke("fixture", { name });
      outcome[name] = await open(data).then((d) => `opened, ${d.numPages} pages`, (e) => e.name);
    }
    expect(outcome["not-a-pdf.pdf"] === "InvalidPDFException", JSON.stringify(outcome));
    return outcome;
  });

  await check("canvas-size-limit", async () => {
    let largest = 0;
    for (const side of [2048, 4096, 8192, 11_000, 16_384]) {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = side;
      const context = canvas.getContext("2d");
      context?.fillRect(side - 1, side - 1, 1, 1);
      if (context?.getImageData(side - 1, side - 1, 1, 1).data[3] !== 255) break;
      largest = side;
      canvas.width = canvas.height = 0;
    }
    expect(largest >= 4096, `only ${largest} px`);
    return { largestSquare: largest };
  });

  await check("helper-starts", async () => {
    const answer = await helper({ op: "ping" });
    const { pages: count } = await helper({ op: "info", path: "long.pdf" });
    expect(count === 500, `${count} pages`);
    return answer;
  });

  await check("helper-renders", async () => {
    const mixed = await helper({ op: "render", path: "mixed.pdf", page: 0, scale: 1.5, out: "pdfium-mixed.ppm" });
    expect(mixed.darkPixels > 10_000, "almost nothing was drawn");
    return mixed;
  });

  await check("helper-survives-broken-files", async () => {
    const before = (await helper({ op: "ping" })).pid;
    const outcome = {};
    for (const path of ["damaged.pdf", "not-a-pdf.pdf"]) {
      outcome[path] = await helper({ op: "info", path }).then((r) => `opened, ${r.pages} pages`, String);
    }
    expect(outcome["not-a-pdf.pdf"].includes("could not open"), JSON.stringify(outcome));
    expect((await helper({ op: "ping" })).pid === before, "the helper restarted");
    return outcome;
  });

  await check("helper-restarts-after-crash", async () => {
    const before = (await helper({ op: "ping" })).pid;
    const error = await helper({ op: "crash" }).then(() => "no error", String);
    expect(error.startsWith("HELPER_STOPPED"), error);
    const after = (await helper({ op: "ping" })).pid;
    expect(after !== before, "the same process answered");
    return { before, after };
  });

  await check("helper-restarts-after-hang", async () => {
    const before = (await helper({ op: "ping" })).pid;
    const error = await helper({ op: "hang" }, 1500).then(() => "no error", String);
    expect(error === "HELPER_TIMED_OUT", error);
    const after = (await helper({ op: "ping" })).pid;
    expect(after !== before, "the same process answered");
    return { before, after };
  });

  await check("bengali-text-written-to-pdf", async () => {
    const written = await helper({
      op: "addText", font: "NotoSansBengali-Regular.ttf", text: expected, out: "bengali.pdf",
    });
    expect(written.missingGlyphs === 0, `${written.missingGlyphs} letters are missing from the font`);
    await helper({ op: "render", path: "output:bengali.pdf", page: 0, scale: 1.5, out: "pdfium-bengali.ppm" });
    const { text } = await helper({ op: "text", path: "output:bengali.pdf", page: 0 });
    const read = text.split(/\r?\n/).map(clean).filter(Boolean);
    const wrong = lines.filter((line, i) => read[i] !== line);
    expect(wrong.length === 0, `PDFium reads these lines back differently: ${JSON.stringify(wrong)}`);
    return { bytes: written.bytes, lines: lines.length };
  });

  // Drawing is not reading: these compare the text each engine gives back.
  const wrongLines = (text) => lines.filter((line) => !clean(text).includes(line));
  const readers = {
    "pdfjs": async (data) => pageText(await (await open(data)).getPage(1)),
    "pdfium": async (_, path) => (await helper({ op: "text", path, page: 0 })).text,
    // PDFium again, but using the wording the file itself states. See pdfium.rs.
    "stated-text": async (_, path) => (await helper({ op: "statedText", path, page: 0 })).text,
  };
  for (const [reader, read] of Object.entries(readers)) {
    await check(`${reader}-reads-bengali-from-own-file`, async () => {
      const wrong = wrongLines(await read(await invoke("written_file", { name: "bengali.pdf" }), "output:bengali.pdf"));
      expect(wrong.length === 0, `${wrong.length} of ${lines.length} lines are wrong: ${wrong.join(" | ")}`);
    });
    await check(`${reader}-reads-bengali-from-browser-file`, async () => {
      const wrong = wrongLines(await read(await invoke("fixture", { name: "mixed.pdf" }), "mixed.pdf"));
      expect(wrong.length === 0, `${wrong.length} of ${lines.length} lines are wrong: ${wrong.join(" | ")}`);
    });
  }
  await check("bengali-own-file-can-be-selected", async () => {
    const { canvas, selected } = await selectPageOne(await open(await invoke("written_file", { name: "bengali.pdf" })));
    await saveCanvas(canvas, "pdfjs-bengali.png");
    const wrong = wrongLines(selected);
    expect(wrong.length === 0, `${wrong.length} of ${lines.length} lines are wrong: ${wrong.join(" | ")}`);
  });

  // Round 2: qpdf.
  const qpdf = (job, from, out = "none.pdf", password = "") => invoke("qpdf", { job, from, out, password });
  const pageCount = async (path) => (await helper({ op: "info", path })).pages;

  await check("screen-reader-page", checkScreenReaderPage);
  await check("qpdf-accepts-pdfium-file", () => qpdf("check", "output:bengali.pdf"));
  await check("qpdf-merges-and-splits", async () => {
    await qpdf("merge", "mixed.pdf", "merged.pdf");
    await qpdf("split", "long.pdf", "split.pdf");
    const counts = [await pageCount("output:merged.pdf"), await pageCount("output:split.pdf")];
    expect(counts.join() === "2,2", `page counts ${counts}`);
  });
  await check("qpdf-password", async () => {
    const password = "গোপন pass-১২৩";
    await qpdf("encrypt", "mixed.pdf", "locked.pdf", password);
    const without = await pageCount("output:locked.pdf").then(() => "opened", String);
    expect(without.includes("error 4"), `without a password: ${without}`);
    const wrong = await qpdf("decrypt", "output:locked.pdf", "wrong.pdf", "wrong").then(() => "opened", String);
    expect(wrong.includes("invalid password"), `with a wrong password: ${wrong}`);
    await qpdf("decrypt", "output:locked.pdf", "unlocked.pdf", password);
    expect((await pageCount("output:unlocked.pdf")) === 1, "the unlocked file is not right");
    const data = new Uint8Array(await invoke("written_file", { name: "locked.pdf" }));
    const locked = await pdfjs.getDocument({ data, password }).promise;
    expect(locked.numPages === 1, "PDF.js could not open it with the password");
  });

  // Round 2: Tesseract. The scan is drawn at 300 dpi first.
  await check("tesseract-reads-bengali-scan", async () => {
    await helper({ op: "render", path: "scan.pdf", page: 0, scale: 300 / 72, out: "scan.ppm" });
    const started = performance.now();
    const text = await invoke("ocr", { picture: "scan.ppm", languages: "ben" });
    const ms = Math.round(performance.now() - started);
    const squash = (value) => [...clean(value).replace(/ /g, "")];
    const [truth, read] = [squash(expected), squash(text)];
    const errorRate = editDistance(truth, read) / truth.length;
    expect(errorRate < 0.25, `${(errorRate * 100).toFixed(1)} % of the letters are wrong: ${text.slice(0, 200)}`);
    return { ms, wrongLettersPercent: Number((errorRate * 100).toFixed(1)) };
  });

  // Round 2: what a hostile file, or a script that got into the page, could reach.
  await check("hostile-pdf-runs-nothing", async () => {
    const document_ = await open(await invoke("fixture", { name: "hostile.pdf" }));
    const { page, canvas } = await draw(document_, 1);
    expect(darkPixels(canvas) > 500, "the page itself was not drawn");
    const links = (await page.getAnnotations()).map(({ subtype, url }) => ({ subtype, url }));
    expect(!links.some((link) => link.url), `a dangerous link was offered: ${JSON.stringify(links)}`);
    await helper({ op: "render", path: "hostile.pdf", page: 0, scale: 1, out: "hostile.ppm" });
    expect(globalThis.PH_PWNED === undefined, "a script from the file ran");
    return links;
  });
  await check("page-cannot-run-text-as-code", async () => {
    let ran = true;
    try { new Function("return 1")(); } catch { ran = false; }
    expect(!ran, "text was run as code");
    const script = document.createElement("script");
    script.textContent = "globalThis.PH_INLINE = 1";
    document.head.append(script);
    script.remove();
    expect(globalThis.PH_INLINE === undefined, "an inline script ran");
  });
  await check("page-cannot-reach-the-internet", async () => {
    // Each must be stopped by the security policy itself, not by a missing connection.
    const blocked = [];
    const listen = (event) => blocked.push(event.effectiveDirective);
    document.addEventListener("securitypolicyviolation", listen);
    const reached = await fetch("https://example.com/").then(() => true, () => false);
    const image = new Image();
    await new Promise((done) => { image.onload = image.onerror = done; image.src = "https://example.com/a.png"; setTimeout(done, 3000); });
    await new Promise((done) => setTimeout(done, 200));
    document.removeEventListener("securitypolicyviolation", listen);
    expect(!reached && blocked.includes("connect-src") && blocked.includes("img-src"), `blocked: ${blocked}`);
    return blocked;
  });
  await check("page-cannot-use-other-commands", async () => {
    const attempts = {
      "leave the fixtures folder": () => invoke("fixture", { name: "../fonts/OFL.txt" }),
      "read any file": () => invoke("fixture", { name: "/etc/hosts" }),
      "write elsewhere": () => invoke("save", { name: "../escape.txt", base64: "" }),
      "make a window": () => invoke("plugin:webview|create_webview_window", { options: { label: "x", url: "https://example.com" } }),
      "close the window": () => invoke("plugin:window|close", { label: "main" }),
      "list files": () => invoke("plugin:fs|read_dir", { path: "/" }),
      "run a program": () => invoke("plugin:shell|execute", { program: "sh", args: [] }),
      "make up a qpdf job": () => qpdf("--help", "mixed.pdf"),
    };
    const answers = {};
    for (const [name, attempt] of Object.entries(attempts)) {
      answers[name] = await attempt().then(() => "ALLOWED", (error) => String(error).slice(0, 60));
    }
    const allowed = Object.keys(answers).filter((name) => answers[name] === "ALLOWED");
    expect(allowed.length === 0, `allowed: ${allowed}`);
    return answers;
  });

  await report("results.json");
}

const encode = (value) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(value, null, 2))));

const press = (key) => {
  for (const type of ["keydown", "keyup"]) {
    document.activeElement.dispatchEvent(new KeyboardEvent(type, { key, bubbles: true, cancelable: true }));
  }
  return new Promise((done) => setTimeout(done, 100));
};

/** What a program can check of the screen reader page. What is really spoken needs a person. */
async function checkScreenReaderPage() {
  const place = document.createElement("div");
  document.body.append(place);
  const remove = showScreenReaderPage(place);
  try {
    const rows = () => [...place.querySelectorAll('[aria-label="নেভিগেটর"] [role="row"]')];
    const describe = (row) => `${row.getAttribute("aria-label")} level ${row.getAttribute("aria-level")} ${row.getAttribute("aria-posinset")}/${row.getAttribute("aria-setsize")} ${row.getAttribute("aria-expanded") ?? "leaf"}`;
    const closed = rows().map(describe);
    rows()[0].focus();
    await press("ArrowRight");
    const opened = rows().map(describe);
    expect(opened.length === closed.length + 1, `${closed} then ${opened}`);
    await press("ArrowDown");
    expect(document.activeElement.getAttribute("aria-label") === "পৃষ্ঠা ১", document.activeElement.outerHTML.slice(0, 300));
    await press("Enter");
    expect(place.querySelector('[role="status"]').textContent === "পৃষ্ঠা ১ দেখানো হচ্ছে", "Enter did not go to the page");
    const english = [...place.querySelectorAll("[aria-label]")].map((e) => e.getAttribute("aria-label")).filter((l) => /[a-z]{2}/i.test(l));
    expect(english.length === 0, `English labels: ${english}`);
    return opened;
  } finally {
    remove();
    place.remove();
  }
}

async function report(name) {
  const environment = { ...(await invoke("environment")), userAgent: navigator.userAgent, pdfjs: pdfjs.version };
  const passed = results.every((result) => result.passed || result.known);
  await invoke("save", { name, base64: encode({ passed, environment, results }) });
  await invoke("finish", { passed });
}

/** Runs in 0.0.1, which updates itself, and then again in the 0.0.2 that replaces it. */
async function runUpdateChecks({ version }) {
  if (version === "0.0.1") {
    await check("damaged-update-is-refused", async () => {
      const answer = await invoke("install_update", { damaged: true }).then(() => "installed", String);
      expect(answer.startsWith("refused"), answer);
      return answer;
    });
    const before = { results, helper: await helper({ op: "ping" }), identity: await invoke("identity") };
    await invoke("save", { name: "before-update.json", base64: encode(before) });
    await invoke("install_update", { damaged: false }).catch(async (error) => {
      await check("update-installs", () => Promise.reject(error));
      await report("update.json");
    });
    return;
  }
  const before = JSON.parse(new TextDecoder().decode(await invoke("written_file", { name: "before-update.json" })));
  results.push(...before.results);
  await check("new-version-is-running", async () => {
    expect(version === "0.0.2", version);
    return { before: before.identity, after: await invoke("identity") };
  });
  await check("helper-was-replaced-too", async () => {
    const { build } = await helper({ op: "ping" });
    expect(before.helper.build === "0.0.1" && build === "0.0.2", `${before.helper.build} then ${build}`);
    return { before: before.helper.build, after: build };
  });
  await check("updater-requests", async () =>
    JSON.parse(new TextDecoder().decode(await invoke("written_file", { name: "updater-requests.json" }))));
  await report("update.json");
}

/** One button per step, for a person trying the test build by hand. */
function addButton(label, work) {
  const button = document.createElement("button");
  button.textContent = label;
  button.addEventListener("click", async () => {
    button.disabled = true;
    await check(label, work);
    button.disabled = false;
  });
  document.getElementById("buttons").append(button);
}

const environment = await invoke("environment");
document.getElementById("version").textContent = [environment.version, environment.os, environment.system, environment.arch].filter(Boolean).join(" · ");
addButton("পরীক্ষা চালান", runChecks);
addButton("Documents ফোল্ডার দেখুন", async () => `${await invoke("count_documents")} items`);
addButton("এই কপির পরিচয় দেখান", () => invoke("identity"));
addButton("স্ক্রিন রিডার পরীক্ষা খুলুন", () => {
  document.body.replaceChildren();
  showScreenReaderPage(document.body.appendChild(document.createElement("div")));
});
if (environment.hasUpdate) addButton("0.0.2-এ আপডেট করুন", () => invoke("install_update", { damaged: false }));
if (environment.selfTest) await (environment.updateTest ? runUpdateChecks(environment) : runChecks());
