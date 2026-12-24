// Construye index.html.
// Uso: node tools/build.mjs   (necesita esbuild: npm i --no-save esbuild)
//
// Orden del script final:
//   1. la configuración (evergrove.config.json) como globalThis.__EVERGROVE_CONFIG__
//   2. src/ext/*.js       la capa de extensiones (bus de eventos, plugins, almacenamiento)
//   3. src/evergrove.js   el juego
//   4. src/plugins/*.js   las funciones añadidas como plugins, por orden alfabético
// Después se minifica, se inserta en src/shell.html y se pone su huella sha256 en la
// política de seguridad de la página. Si hay un servicio de chat configurado, su
// dirección se añade a connect-src; si no, la página no puede conectarse a nada.
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { transformSync } from "esbuild";

const root = new URL("..", import.meta.url).pathname;
const read = (p) => readFileSync(root + p, "utf8");
const list = (dir) =>
  existsSync(root + dir)
    ? readdirSync(root + dir)
        .filter((f) => f.endsWith(".js") && !f.startsWith("_"))
        .sort()
        .map((f) => dir + "/" + f)
    : [];
const config = existsSync(root + "evergrove.config.json") ? JSON.parse(read("evergrove.config.json")) : {};
// Para probar el chat sin servicio: EVERGROVE_CHAT=local node tools/build.mjs
if (process.env.EVERGROVE_CHAT) config.chat = { ...(config.chat ?? {}), provider: process.env.EVERGROVE_CHAT };
const files = [...list("src/ext"), "src/evergrove.js", ...list("src/plugins")];
// Textos en otros idiomas: src/i18n/*.txt, con las mismas filas y casillas que es.txt
const tabla = (l) => read(`src/i18n/${l}.txt`).trim().split("\n").map((f) => f.split("|"));
const i18n = {},
  ref = tabla("es");
for (const f of readdirSync(root + "src/i18n").filter((f) => f.endsWith(".txt"))) {
  const l = f.slice(0, -4),
    t = tabla(l);
  ref.forEach((fila, i) => {
    if (t[i]?.length !== fila.length) throw new Error(`i18n ${f}: la fila ${i + 1} tiene ${t[i]?.length ?? 0} casillas y debería tener ${fila.length}`);
    fila.forEach((x, j) => {
      if (x.split("{}").length !== t[i][j].split("{}").length) throw new Error(`i18n ${f}: huecos distintos en «${x}»`);
    });
  });
  i18n[l] = t.flat();
}
// Lo demás (letra pequeña): español => inglés, para todos los idiomas que no sean español
const resto = read("src/i18n/resto-en.tsv").trim().split("\n").map((f) => f.split("=>"));
for (const [a, b, c] of resto) if (!b || c !== undefined || a.split("{}").length !== b.split("{}").length) throw new Error(`i18n resto-en: revisa «${a}»`);
// Registro de cambios (CAMBIOS.md) => [[día, [[hora, texto], …]], …]
const cambios = read("CAMBIOS.md").split(/^## /m).slice(1).map((d) => {
  const [dia, ...l] = d.trim().split("\n");
  if (!/^\d{4}-\d\d-\d\d$/.test(dia)) throw new Error(`CAMBIOS.md: día mal escrito «${dia}»`);
  return [dia, l.filter((x) => x.trim()).map((x) => {
    const m = /^- (\d\d:\d\d) (.+)$/.exec(x);
    if (!m) throw new Error(`CAMBIOS.md: línea mal escrita «${x}»`);
    return [m[1], m[2]];
  })];
});
const hoy = new Date().toISOString().slice(0, 10);
if (cambios[0]?.[0] < hoy) console.warn(`AVISO: si vas a publicar, apunta lo de hoy en CAMBIOS.md (lo último es del ${cambios[0]?.[0]}).`);
const src =
  `globalThis.__EVERGROVE_CAMBIOS__ = ${JSON.stringify(cambios)};\n` +
  `globalThis.__EVERGROVE_I18N_RESTO__ = ${JSON.stringify(Object.fromEntries(resto))};\n` +
  `globalThis.__EVERGROVE_I18N__ = ${JSON.stringify(i18n)};\n` +
  `globalThis.__EVERGROVE_CONFIG__ = ${JSON.stringify(config)};\n` +
  files.map((f) => `// ${f}\n;${read(f)}\n`).join("\n");
const { code } = transformSync(src, { minify: true, target: "es2022", legalComments: "none", charset: "utf8" });
const js = code.trim().replace(/<\/script/gi, "<\\/script");
const hash = createHash("sha256").update(js, "utf8").digest("base64");
let connect = "'none'";
const chatUrl = config.chat?.provider !== "none" && config.chat?.url;
if (chatUrl) {
  const u = new URL(chatUrl);
  connect = `https://${u.host} wss://${u.host}`;
}
const out = read("src/shell.html")
  .replace("__EVERGROVE_HASH__", hash)
  .replace("connect-src 'none'", `connect-src ${connect}`)
  .replace("/*__EVERGROVE_SCRIPT__*/", () => js);
writeFileSync(root + "index.html", out);
console.log(`index.html: ${(out.length / 1024).toFixed(0)} KB, script ${(js.length / 1024).toFixed(0)} KB, ${files.length} archivos, connect-src ${connect}`);
// Comprobación de arranque: ejecuta el juego sin navegador y avisa si no llega a dibujar.
// (Para saltarla: EVERGROVE_SIN_COMPROBAR=1)
if (!process.env.EVERGROVE_SIN_COMPROBAR) {
  const { spawnSync } = await import("node:child_process");
  const r = spawnSync(process.execPath, [root + "tools/comprobar-arranque.mjs", root + "index.html"], { encoding: "utf8" });
  process.stdout.write(r.stdout ?? ``);
  if (r.status !== 0) {
    process.stderr.write(r.stderr ?? ``);
    console.error(`\nNO SUBIR este index.html: el juego no arranca.`);
    process.exit(1);
  }
}
