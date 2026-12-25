/** Runs just before the Cloudflare build (npm run cf:build). */
import fs from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import path from "node:path";

// 1. Workers refuse to compile WebAssembly from bytes at run time, and the PDF
//    layout engine (yoga) carries its module as base64. Write it out as a real
//    .wasm file, which worker.mjs imports ready-compiled.
const source = fs.readFileSync(new URL("../node_modules/yoga-layout/dist/binaries/yoga-wasm-base64-esm.js", import.meta.url), "utf8");
const base64 = source.match(/data:application\/octet-stream;base64,([A-Za-z0-9+/=]+)/)?.[1];
if (!base64) throw new Error("yoga-layout changed: its WebAssembly module was not found");
const bytes = Buffer.from(base64, "base64");
await WebAssembly.compile(bytes); // stop the build if this is not a valid module
fs.writeFileSync(new URL("./yoga.wasm", import.meta.url), bytes);

// 2. On Windows only administrators may create symlinks. Folder junctions do
//    the same job here and need no special rights.
if (process.platform === "win32") {
  const symlink = fs.symlinkSync;
  fs.symlinkSync = (target, link, type) => {
    const full = path.resolve(path.dirname(String(link)), String(target));
    if (fs.existsSync(full) && fs.statSync(full).isDirectory()) return symlink(full, link, "junction");
    return symlink(target, link, type);
  };
  syncBuiltinESMExports();
}
