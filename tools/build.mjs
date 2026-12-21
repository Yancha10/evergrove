// Construye index.html a partir de src/evergrove.js y src/shell.html.
// Uso: node tools/build.mjs   (necesita esbuild: npm i --no-save esbuild)
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { transformSync } from "esbuild";

const root = new URL("..", import.meta.url).pathname;
const src = readFileSync(root + "src/evergrove.js", "utf8");
const shell = readFileSync(root + "src/shell.html", "utf8");
const { code } = transformSync(src, { minify: true, target: "es2022", legalComments: "none", charset: "utf8" });
const js = code.trim().replace(/<\/script/gi, "<\\/script");
const hash = createHash("sha256").update(js, "utf8").digest("base64");
const out = shell.replace("__EVERGROVE_HASH__", hash).replace("/*__EVERGROVE_SCRIPT__*/", () => js);
writeFileSync(root + "index.html", out);
console.log(`index.html: ${(out.length / 1024).toFixed(0)} KB, script ${(js.length / 1024).toFixed(0)} KB`);
