// Prints a results.json as short lines and as GitHub notices.
import { readFileSync } from "node:fs";

const [file, label] = process.argv.slice(2);
const { environment, results } = JSON.parse(readFileSync(file, "utf8"));
const lines = results.map((r) => {
  const state = r.passed ? "PASS" : r.known ? "FAIL (known)" : "FAIL";
  return `${state} ${r.name} ${r.ms} ms ${JSON.stringify(r.detail).slice(0, 220)}`;
});
const text = [`webview ${environment.webview} ${environment.arch} ${environment.userAgent}`, ...lines];
console.log(text.join("\n"));
if (process.env.GITHUB_ACTIONS) console.log(`::notice title=${label}::${text.join("%0A")}`);
