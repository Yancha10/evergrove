// Prueba de los idiomas en un navegador de verdad: en cada uno, el menú sale traducido, no hay
// botones encima de otros ni fuera de la pantalla, y al volver al español todo queda como estaba.
// Uso: npm i --no-save playwright && node tools/build.mjs && node tools/probar-idiomas.mjs [ruta de Chrome]
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const raiz = new URL("..", import.meta.url).pathname;
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? "playwright");
const b = await chromium.launch({ executablePath: process.argv[2], args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const p = await (await b.newContext({ viewport: { width: 360, height: 720 }, hasTouch: true, isMobile: true, locale: "ja-JP" })).newPage();
let mal = 0;
const ok = (c, t) => (console.log((c ? "  ✓ " : "  ✗ ") + t), c || mal++);
p.on("pageerror", (e) => ok(false, "error en la página: " + e.message));
await p.addInitScript(() => { for (const k of ["drawElements", "drawElementsInstanced", "drawArrays", "drawArraysInstanced"]) WebGL2RenderingContext.prototype[k] = () => {}; });
await p.goto("file://" + raiz + "index.html");
await p.waitForTimeout(8000);
ok((await p.evaluate(() => Evergrove.idiomas.actual)) === "ja", "coge el idioma del navegador");
const menu = () => p.evaluate(() => [...document.querySelectorAll("header nav button span")].map((x) => x.textContent).join("/"));
for (const l of await p.evaluate(() => Object.keys(Evergrove.idiomas.NOMBRES))) {
  await p.evaluate((l) => Evergrove.idiomas.poner(l), l);
  await p.waitForTimeout(1400);
  const t = readFileSync(raiz + `src/i18n/${l}.txt`, "utf8").split("\n")[0].split("|").slice(0, 3).join("/");
  const m = await menu();
  const lio = await p.evaluate(() => {
    const B = [...document.querySelectorAll("button")].filter((x) => x.offsetParent && !x.closest("dialog") && getComputedStyle(x).visibility !== "hidden").map((x) => [x.textContent.trim(), x.getBoundingClientRect()]).filter(([, q]) => q.width > 10 && q.top >= 0 && q.right > 0);
    const m = B.filter(([, q]) => q.right > innerWidth + 1 || q.left < -1).map((x) => "fuera: " + x[0]);
    B.forEach(([n, a], i) => B.slice(i + 1).forEach(([k, c]) => Math.min(a.right, c.right) - Math.max(a.left, c.left) > 4 && Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top) > 4 && m.push(n + " × " + k)));
    return m;
  });
  ok(m === t && !lio.length, `${l}: ${m}${lio.length ? " · " + lio.join(" ; ") : ""}`);
}
await p.evaluate(() => Evergrove.idiomas.poner("es"));
await p.waitForTimeout(300);
ok((await menu()) === "Mapa/Recuerdos/Ajustes", "vuelve al español");
await b.close();
console.log(mal ? `\n${mal} fallos` : "\nOK: los idiomas funcionan.");
process.exit(mal ? 1 : 0);
