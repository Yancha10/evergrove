// Pruebas de la nube con un servidor de mentira: identidad, retrato en la revisión y subida de fotos.
// Abre index.html en Chromium y contesta aquí mismo a todo lo que la página pide a Supabase; no sale
// nada fuera. Datos ficticios. Uso: npm i --no-save playwright && node tools/build.mjs && node pruebas/nube.mjs
import { createHash } from "node:crypto";
import { readFileSync, mkdirSync } from "node:fs";
const { chromium } = await import(process.env.PLAYWRIGHT ?? "playwright");
const raiz = new URL("../", import.meta.url);
const html = readFileSync(new URL("index.html", raiz), "utf8");
const cfg = JSON.parse(readFileSync(new URL("evergrove.config.json", raiz), "utf8"));
const API = cfg.chat.url.replace(/\/+$/, "");
mkdirSync(new URL("pruebas/resultados/", raiz), { recursive: true });
const nav = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
let mal = 0;
const ok = (bien, t, nota = "") => (console.log(`  ${bien ? "✓" : "✗"} ${t}${bien || !nota ? "" : ` · ${nota}`}`), bien || mal++);
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "apikey,authorization,content-type,x-upsert", "access-control-allow-methods": "*" };

// El servidor de mentira: identidades, recuerdos de cada una y archivos
function servidor(rpc = {}) {
  const s = { altas: 0, archivos: new Map(), encima: 0, llamadas: [] };
  s.atender = async (route) => {
    const q = route.request(),
      u = q.url().slice(API.length),
      quien = (q.headers().authorization ?? "").replace("Bearer t-", "");
    const di = (status, body, tipo = "application/json") => route.fulfill({ status, headers: CORS, contentType: tipo, body: tipo === "application/json" ? JSON.stringify(body) : body });
    if (q.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    if (u.startsWith("/auth/v1/signup")) {
      const id = `nueva${++s.altas}`;
      return di(200, { access_token: "t-" + id, refresh_token: "r-" + id, expires_in: 3600, user: { id } });
    }
    if (u.startsWith("/rest/v1/rpc/")) {
      const fn = u.slice(13).split("?")[0];
      s.llamadas.push(fn);
      const r = rpc[fn]?.(quien, q.postDataJSON() ?? {}) ?? [];
      return r.__error ? di(400, { message: r.__error }) : di(200, r);
    }
    if (u.startsWith("/functions/v1/")) {
      const fn = u.slice(1).split("?")[0];
      s.llamadas.push(fn);
      const r = rpc[fn]?.(quien, q.postDataJSON() ?? {});
      return r ? di(r.__error ? 502 : 200, r.__error ? { error: r.__error } : r) : di(404, {});
    }
    if (u.startsWith("/storage/v1/object/")) {
      const ruta = u.replace("/storage/v1/object/", "").replace("authenticated/", "");
      if (q.method() === "GET") return s.archivos.has(ruta) ? di(200, s.archivos.get(ruta), "image/jpeg") : di(400, { statusCode: "404" });
      if (ruta.includes("prohibido")) return di(400, { statusCode: "403", error: "Unauthorized" });
      if (s.archivos.has(ruta) && q.headers()["x-upsert"] !== "true") return di(400, { statusCode: "409", error: "Duplicate" });
      s.archivos.has(ruta) && s.encima++;
      return (s.archivos.set(ruta, q.postDataBuffer()), di(200, {}));
    }
    return di(404, {});
  };
  return s;
}
async function abrir(s, almacen = {}, hash = "", pagina = html) {
  const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: "es-ES" });
  await ctx.route("**/*", (r) => (r.request().url().startsWith(API) ? s.atender(r) : r.request().url().startsWith("http://evergrove.prueba/") ? r.fulfill({ contentType: "text/html; charset=utf-8", body: pagina }) : r.abort("blockedbyclient")));
  await ctx.addInitScript((a) => {
    // Aquí no hace falta pintar el mundo: así va rápido con WebGL por software
    for (const k of ["drawElements", "drawElementsInstanced", "drawArrays", "drawArraysInstanced"]) WebGL2RenderingContext.prototype[k] = () => {};
    if (localStorage.getItem("prueba")) return;
    localStorage.setItem("prueba", "1");
    for (const [k, v] of Object.entries(a)) localStorage.setItem("evergrove:" + k, JSON.stringify(v));
  }, almacen);
  const p = await ctx.newPage();
  p.setDefaultTimeout(120000);
  p.on("pageerror", (e) => ok(false, "error en la página", e.message));
  await p.goto("http://evergrove.prueba/" + hash);
  await p.waitForFunction(() => !!globalThis.Evergrove?.api?.lv, null, { timeout: 180000 });
  return p;
}
const guardado = (p, k) => p.evaluate((k) => Evergrove.storage.get(k, null), k);
const pulsar = (p, t) => p.evaluate((t) => {
  const b = [...document.querySelectorAll(".lv-am button")].find((b) => b.textContent.trim() === t);
  if (!b) throw new Error("no está el botón " + t);
  b.click();
}, t);
const abrirAmigos = (p) => p.evaluate(() => [...document.querySelectorAll("button")].find((b) => b.title === "Tus amigos y mensajes").click());
const verTexto = (p, t) => p.waitForFunction((t) => document.querySelector(".lv-am:not([hidden])")?.textContent.includes(t), t);

const amigos = { eg_me: () => [{ code: "KQ7M-3RTA", name: "Paseante" }], eg_inbox: () => [{ unread: 0, requests: 0 }], eg_friends: () => [{ id: "f1", kind: "amigo", name: "Ana (prueba)", unread: 0 }] };
const toby = { id: "tobyprueba01", data: { name: "Toby (prueba)", species: "Perro" }, x: 0, z: 0, yaw: 0, status: "privado", role: "owner" };

console.log("Desactivar Amigos no toca los recuerdos");
{
  const s = servidor({ ...amigos, eg_mem_mine: (q) => (q === "dani" ? [toby] : []) });
  const p = await abrir(s, { "nube:on": true, "nube:acepta": true, "amigos:on": true, "amigos:sesion": { access: "t-dani", refresh: "r-dani", exp: Date.now() + 36e5 } });
  const esta = () => p.waitForFunction(() => !!Evergrove.api.memorials.get("tobyprueba01"), null, { timeout: 60000 }).then(() => true, () => false);
  ok(await esta(), "el recuerdo vuelve de la nube");
  await abrirAmigos(p);
  await verTexto(p, "Desactivar amigos");
  await pulsar(p, "Desactivar amigos en este navegador");
  await verTexto(p, "¿Seguro?");
  await pulsar(p, "Sí");
  await p.waitForTimeout(500);
  ok((await guardado(p, "amigos:on")) === false, "Amigos queda desactivado");
  ok((await guardado(p, "amigos:sesion"))?.refresh === "r-dani", "la identidad sigue en el navegador");
  await p.reload();
  await p.waitForFunction(() => !!globalThis.Evergrove?.api?.lv, null, { timeout: 180000 });
  ok(await esta(), "en la visita siguiente el recuerdo sigue ahí");
  ok(s.altas === 0, "no se ha creado otra identidad", `altas: ${s.altas}`);
  ok(await p.evaluate(() => !Evergrove.amigos.on), "Amigos sigue desactivado");
  await abrirAmigos(p);
  await verTexto(p, "Activar amigos");
  await pulsar(p, "Activar amigos");
  await verTexto(p, "Ana (prueba)");
  ok(s.altas === 0, "al volver a activarlo están los mismos amigos");
  await p.context().close();
}
console.log("Activar la nube y luego Amigos, en la misma visita");
{
  const s = servidor(amigos);
  const p = await abrir(s, { "nube:on": true, "nube:acepta": true });
  await p.waitForFunction(() => !!Evergrove.storage.get("amigos:sesion", null));
  const antes = await guardado(p, "amigos:sesion");
  await abrirAmigos(p);
  await verTexto(p, "Activar amigos");
  await pulsar(p, "Activar amigos");
  await verTexto(p, "Ana (prueba)");
  ok(s.altas === 1 && (await guardado(p, "amigos:sesion")).refresh === antes.refresh, "Amigos usa la identidad de los recuerdos", `altas: ${s.altas}`);

  console.log("Subir fotos");
  const r = await p.evaluate(async () => {
    const R = Evergrove.recuerdos, foto = "data:image/jpeg;base64,/9j/4AAQ";
    const intento = (ruta) => R.subir(ruta, foto).then(() => "bien", (e) => e.message);
    return [await intento("a/1.jpg"), await intento("a/1.jpg"), await intento("prohibido/1.jpg")];
  });
  ok(r[0] === "bien" && r[1] === "bien", "la misma foto dos veces no da error", r.join(" / "));
  ok(s.encima === 0, "no se escribe encima de una foto ya subida");
  ok(/No se pudo subir/.test(r[2]), "un rechazo de verdad sí se avisa", r[2]);
  await p.context().close();
}
console.log("La revisión enseña el retrato público");
{
  // Dos dibujos hechos aquí: uno hace de foto y el otro no tiene nada que ver
  const p0 = await nav.newPage();
  const [foto, mini, otra] = await p0.evaluate(() => {
    const pinta = (w, h, f) => { const c = document.createElement("canvas"); ((c.width = w), (c.height = h)); f(c.getContext("2d")); return c; };
    const a = pinta(600, 400, (g) => { ((g.fillStyle = "#88aa66"), g.fillRect(0, 0, 600, 400), (g.fillStyle = "#6b4a2b"), g.beginPath(), g.arc(300, 200, 130, 0, 7), g.fill()); });
    const m = pinta(256, 256, (g) => g.drawImage(a, 100, 0, 400, 400, 0, 0, 256, 256));
    const b = pinta(256, 256, (g) => { ((g.fillStyle = "#223366"), g.fillRect(0, 0, 256, 256), (g.fillStyle = "#ffdd33"), g.fillRect(40, 40, 60, 180)); });
    return [a.toDataURL("image/jpeg", 0.86), m.toDataURL("image/jpeg", 0.78), b.toDataURL("image/jpeg", 0.78)];
  });
  await p0.close();
  const f = (id, data) => ({ id, status: "pendiente", updated_at: "2026-12-24T10:00:00Z", avisos: [], data: { species: "Perro", ...data } });
  const s = servidor({
    eg_admin_entrar: () => "admin",
    eg_admin_resumen: () => ({ pendientes: 5, avisos: 0, publicados: 0, total: 5, hoy: 0, mb: 0, limites: { global_dia: 400, mb_total: 900 } }),
    eg_admin_lista: () => [
      f("uno", { name: "Igual", image: "uno/a.jpg", thumb: mini }),
      f("dos", { name: "Distinto", image: "uno/a.jpg", thumb: otra }),
      f("tres", { name: "Solo retrato", thumb: otra }),
      f("cuatro", { name: "Roto", image: "uno/a.jpg", thumb: "data:image/jpeg;base64,AAAA" }),
      f("cinco", { name: "Sin nada" }),
    ],
  });
  s.archivos.set("recuerdos/uno/a.jpg", Buffer.from(foto.split(",")[1], "base64"));
  const p = await abrir(s, { "amigos:sesion": { access: "t-rev", refresh: "r-rev", exp: Date.now() + 36e5 } }, "#revisar");
  await p.waitForSelector(".lv-rev article");
  await p.waitForTimeout(3000);
  const v = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll(".lv-rev article")].map((a) => [a.querySelector("h2").textContent, { t: a.textContent, img: [...a.querySelectorAll("img")].map((i) => i.naturalWidth) }])));
  const retrato = "Retrato que ve todo el mundo", ojo = "no se parece";
  ok(v.Igual.t.includes(retrato) && v.Igual.img.join() === "256,600", "se ven el retrato y la foto", JSON.stringify(v.Igual.img));
  ok(!v.Igual.t.includes(ojo), "si es la misma foto, no avisa");
  ok(v.Distinto.t.includes(retrato) && v.Distinto.t.includes(ojo), "si el retrato es otra imagen, la enseña y avisa");
  ok(v["Solo retrato"].t.includes("pero no foto principal") && v["Solo retrato"].img.length === 1, "retrato sin foto: lo enseña y avisa");
  ok(v.Roto.t.includes("no se ha podido abrir"), "retrato que no se abre: lo dice");
  ok(v["Sin nada"].t.includes("Sin fotos"), "sin fotos: lo dice");
  let pregunta = "";
  p.on("dialog", (d) => ((pregunta = d.message()), d.dismiss()));
  await p.evaluate(() => [...document.querySelectorAll(".lv-rev article")][3].querySelector("button.ok").click());
  ok(/no has podido ver/.test(pregunta) && !s.llamadas.includes("eg_admin_decidir"), "y no se aprueba sin confirmarlo");
  if (process.env.EVERGROVE_IMPRIMIR) {
    const b = await p.screenshot({ type: "jpeg", quality: 60 });
    console.log("CAPTURA revision " + b.toString("base64"));
  }
  await p.context().close();
}
console.log("El filtro opina, pero no decide");
{
  // La página solo deja correr el código cuya huella lleva escrita: al encenderlo hay que rehacerla
  const codigo = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).find((t) => t.includes("opina:!1")) ?? "",
    nuevo = codigo.replace("opina:!1", "opina:!0"),
    sha = (t) => createHash("sha256").update(t, "utf8").digest("base64");
  const conFiltro = codigo ? html.replace(codigo, () => nuevo).replaceAll(sha(codigo), sha(nuevo)) : html;
  ok(conFiltro !== html, "de fábrica está apagado");
  const f = (id, name) => ({ id, status: "pendiente", updated_at: "2026-12-24T10:00:00Z", avisos: [], data: { species: "Perro", name } });
  const rpc = {
    eg_admin_entrar: () => "admin",
    eg_admin_resumen: () => ({ pendientes: 4, avisos: 0, publicados: 0, total: 4, hoy: 0, mb: 0, limites: { global_dia: 400, mb_total: 900 } }),
    eg_admin_lista: () => [f("recuer1", "Ya mirado"), f("recuer2", "Nuevo"), f("recuer3", "Falla"), f("recuer4", "Grave")],
    eg_opinion_leer: () => [{ id: "recuer1", nivel: "limpio", motivos: [] }],
    eg_opinion_resumen: () => [{ nivel: "limpio", decision: "aprobado", n: 9 }, { nivel: "limpio", decision: "devuelto", n: 1 }, { nivel: "duda", decision: "aprobado", n: 3 }],
    "functions/v1/opinar": (q, { id }) => ({ recuer2: { nivel: "duda", motivos: [{ que: "foto 1", m: "<b>violencia</b>" }] }, recuer3: { __error: "sin_opinion" }, recuer4: { nivel: "grave", motivos: [{ que: "texto", m: "odio" }] } })[id],
  };
  const rev = { "amigos:sesion": { access: "t-rev", refresh: "r-rev", exp: Date.now() + 36e5 } };
  const s = servidor(rpc), p = await abrir(s, rev, "#revisar", conFiltro);
  await p.waitForFunction(() => /no lo publicaría/.test(document.querySelector(".lv-rev")?.textContent ?? ""));
  const v = await p.evaluate(() => [...document.querySelectorAll(".lv-rev article")].map((a) => ({ t: a.querySelector(".op").textContent, b: a.querySelectorAll(".op b").length, n: [...a.querySelectorAll("button")].map((b) => b.textContent + b.disabled).join() })));
  ok(/nada raro/.test(v[0].t) && /dudas: <b>violencia<.b> \(foto 1\)/.test(v[1].t) && !v[1].b && /no ha podido/.test(v[2].t) && /odio/.test(v[3].t), "cada recuerdo con su opinión, como texto", JSON.stringify(v));
  ok(new Set(v.map((x) => x.n)).size === 1 && !/true/.test(v[0].n), "los botones son los mismos diga lo que diga", v[0].n);
  ok(s.llamadas.filter((x) => x === "functions/v1/opinar").length === 3 && !s.llamadas.includes("eg_admin_decidir"), "no repite el ya mirado ni decide nada");
  ok(await p.evaluate(() => /10 veces y tú devolviste 1\. Avisó 3 veces y tú aprobaste 3/.test(document.querySelector(".lv-rev").textContent)), "cuenta los aciertos");
  await p.screenshot({ path: "/tmp/opina.png" });
  await p.context().close();
  const s2 = servidor({ ...rpc, eg_opinion_leer: () => ({ __error: "no existe" }) }), p2 = await abrir(s2, rev, "#revisar", conFiltro);
  await p2.waitForSelector(".lv-rev article");
  await p2.waitForTimeout(1500);
  ok(!s2.llamadas.includes("functions/v1/opinar"), "si el servidor no lo tiene, se revisa como siempre");
  await p2.context().close();
  const s3 = servidor(rpc), p3 = await abrir(s3, rev, "#revisar");
  await p3.waitForSelector(".lv-rev article");
  await p3.waitForTimeout(1500);
  ok(!s3.llamadas.some((x) => /opin/.test(x)) && (await p3.evaluate(() => !document.querySelector(".lv-rev .op"))), "apagado: ni lo pide ni lo enseña");
  await p3.context().close();
}
console.log("Al volver, se cuenta lo que han dejado");
{
  let dejado = [{ kind: "flor", n: 2 }, { kind: "vela", n: 1 }];
  const s = servidor({ eg_mem_mine: () => [{ ...toby, status: "publicado" }], eg_mem_offerings: () => dejado, eg_mem_offer: (q, d) => ((dejado = [...dejado, { kind: d.p_kind, n: 1 }]), null) });
  const p = await abrir(s, { "visita:hecha": true, "nube:on": true, "nube:acepta": true, "amigos:sesion": { access: "t-dani", refresh: "r-dani", exp: Date.now() + 36e5 } });
  const t = await p.waitForSelector(".lv-tarjeta p", { timeout: 60000 }).then((e) => e.textContent());
  ok(/Toby/.test(t) && /2 flores y una vela/.test(t), "la tarjeta dice qué le han dejado", t);
  await p.evaluate(() => [...document.querySelectorAll(".lv-tarjeta button")].find((b) => b.textContent.includes("Ir a verle")).click());
  await p.waitForFunction(() => !!Evergrove.api.lv.scene().getObjectByName("Regalos"), null, { timeout: 60000 });
  ok(await p.evaluate(() => { const q = Evergrove.player(), m = Evergrove.api.memorials.spots()[0]; return Math.hypot(q.x - m.x, q.z - m.z) < 6; }), "«Ir a verle» lleva a su lado y se ven los regalos");
  await p.evaluate(() => Evergrove.regalos.dejar(Evergrove.api.memorials.get("tobyprueba01"), "hueso"));
  ok(s.llamadas.includes("eg_mem_offer"), "lo que se deja va a la nube");
  await p.reload();
  await p.waitForFunction(() => !!Evergrove?.api?.memorials.get("tobyprueba01"), null, { timeout: 180000 });
  await p.waitForTimeout(5000);
  ok(!(await p.$(".lv-tarjeta")), "si no hay nada nuevo, no se avisa otra vez");
  await p.context().close();
}

console.log("Dos familias eligen la misma parcela a la vez");
{
  let primera = null, libres = null;
  const s = servidor({
    eg_mem_mine: () => [],
    eg_mem_save: (q, d) => {
      const k = `${d.p_x},${d.p_z}`;
      if ((primera ??= k) === k) return { __error: "sitio_ocupado" };
      return [{ status: "privado" }];
    },
    eg_mem_libres: (q, d) => ((libres = d), d.p_x.map((_, i) => i > 0)),
  });
  const p = await abrir(s, { "visita:hecha": true, "nube:on": true, "nube:acepta": true, "amigos:sesion": { access: "t-dani", refresh: "r-dani", exp: Date.now() + 36e5 } });
  await p.waitForTimeout(2000);
  const antes = await p.evaluate(async () => {
    const M = Evergrove.api.memorials, q = await Evergrove.cementerios.elegir("belesar"), id = M.add({ name: "Proba", species: "Gata" }, { x: q.x, z: q.z, yaw: q.yaw });
    Evergrove.bus.emit("recuerdo:creado", { id });
    return { id, p: q.id };
  });
  const ahora = await p.waitForFunction((a) => { const s = Evergrove.api.memorials.spots().find((s) => s.id === a.id), q = Evergrove.api.memorials.parcelas("belesar").find((q) => Math.hypot(q.x - s.x, q.z - s.z) < 0.2); return q && q.id !== a.p ? { p: q.id, giro: Math.abs(q.yaw - s.yaw) < 0.01 } : !1; }, antes, { timeout: 40000 }).then((h) => h.jsonValue(), () => null);
  ok(ahora?.giro, "pasa a otra parcela libre del mismo cementerio", JSON.stringify({ antes, ahora, pedidas: libres?.p_x?.length }));
  await p.context().close();
}
console.log("Panteón con mucha gente");
for (const nuevo of [true, false]) {
  const FOTO = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=";
  const pedidos = [], fotos = [];
  const fila = (n, i) => ({ id: `nicho${n}x${i}`, name: `Can${n}-${i}`, species: "Perro", born: "2010-01-01", died: "2020-01-01", epitaph: "", x: 10, z: 10 });
  const s = servidor({
    ...(nuevo
      ? { eg_nicho_tramo: (q, d) => { const n = d.p_desde / d.p_cuantos + 1; pedidos.push(n); return [...Array(d.p_cuantos).keys()].filter((i) => i !== 4).map((i) => ({ ...fila(n, i), nicho: d.p_desde + i })); } }
      : { eg_nicho_tramo: () => ({ __error: "Could not find the function public.eg_nicho_tramo" }), eg_mem_piso: (q, d) => (pedidos.push(d.p_piso), [...Array(40).keys()].map((i) => ({ ...fila(d.p_piso, i), thumb: FOTO }))) }),
    eg_mem_retratos: (q, d) => (fotos.push(...d.p_ids), d.p_ids.map((id) => ({ id, thumb: FOTO }))),
  });
  const p = await abrir(s, { "visita:hecha": true });
  await p.evaluate(() => (Evergrove.galeria.cambia(!1), Evergrove.api.pantheon.enter({ land: "oak", level: 1 })));
  await p.waitForTimeout(1500);
  await p.evaluate(() => Evergrove.api.pantheon.go(4321));
  const r = await p.waitForFunction(() => { const l = Evergrove.api.pantheon.list(), e = l[5 * 13 + 5]; return e?.record?.image ? { nombre: e.name, cuatro: l[4 * 13 + 5].name } : !1; }, null, { timeout: 60000 }).then((h) => h.jsonValue(), () => null);
  ok(r?.nombre === "Can4321-5", nuevo ? "piso 4321: cada uno en su hueco y con su retrato" : "con el servidor de antes, sigue funcionando", JSON.stringify(r));
  if (nuevo) {
    ok(r && !/^Can/.test(r.cuatro), "el hueco del que se fue no lo ocupa el siguiente", JSON.stringify(r));
    await p.waitForTimeout(3000);
    ok(fotos.length && fotos.every((id) => /^nicho(1|4321)x/.test(id)) && pedidos.includes(4322), "del piso siguiente solo se piden los nombres", JSON.stringify([pedidos, fotos.length]));
    // El redondo: el piso entero con nombre y los retratos solo de lo que se tiene cerca
    fotos.length = 0;
    await p.evaluate(() => { Evergrove.galeria.cambia(!0); Evergrove.api.pantheon.go(3, 200); });
    const g = await p.waitForFunction(() => { const l = Evergrove.api.pantheon.list(); return l[200]?.record?.image ? { n: l.length, reales: l.filter((e) => e.familia).length, nombre: l[200].name, cuatro: l[4].name, fotos: l.filter((e) => e.record?.image).length } : !1; }, null, { timeout: 60000 }).then((h) => h.jsonValue(), () => null);
    ok(g?.n === 588 && g.reales === 587 && g.nombre === "Can3-200" && !/^Can/.test(g.cuatro), "panteón redondo: 588 por piso, cada uno en su hueco", JSON.stringify(g));
    ok(g && g.fotos < 200, "y solo se piden los retratos de cerca", JSON.stringify([g?.fotos, fotos.length]));
    await p.screenshot({ path: "/tmp/redondo-lleno.jpg" });
  }
  await p.context().close();
}
await nav.close();
console.log(mal ? `\n${mal} fallos` : "\nTodo bien.");
process.exit(mal ? 1 : 0);
