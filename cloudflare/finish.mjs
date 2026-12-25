/**
 * Runs just after the Cloudflare build (npm run cf:build).
 *
 * As it starts, the PDF engine reads a few small tables from its own folder
 * in node_modules. Workers have no disk, so those tables go into the code.
 * If a library update changes how they are read, the build stops here
 * instead of PDFs failing later on the live site.
 */
import { deepStrictEqual } from "node:assert";
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const handler = new URL("../.open-next/server-functions/default/handler.mjs", import.meta.url);
let code = readFileSync(handler, "utf8");

function inline(what, pattern, value) {
  let count = 0;
  code = code.replace(pattern, (...match) => {
    count++;
    return value(...match);
  });
  if (!count) throw new Error(`${what}: not found in the bundle, so a library has changed. Update cloudflare/finish.mjs.`);
  console.log(`${what}: ${count} put into the Worker`);
}

// Unicode table (unicode-properties)
const trie = readFileSync(new URL("../node_modules/unicode-properties/data.trie", import.meta.url)).toString("base64");
inline(
  "Unicode table",
  /(?:[\w$]+\.)*[\w$]*readFileSync[\w$]*\(\s*new URL\(\s*"\.\/data\.trie",\s*import\.meta\.url\s*\)\s*\)/g,
  () => `Buffer.from("${trie}","base64")`,
);

// Measurements of the built-in PDF fonts (pdfkit)
inline("Built-in fonts", /[\w$]+\("\.\/standard-fonts\/(\w+)\.cjs"\)/g, (_, name) => {
  const font = require(`../node_modules/pdfkit/js/standard-fonts/${name}.cjs`);
  const json = JSON.stringify(font);
  deepStrictEqual(JSON.parse(json), font); // plain data only
  return `(${json})`;
});

writeFileSync(handler, code);
