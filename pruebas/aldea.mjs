// A aldea asolagada: comprueba que se recorre entera y, en un navegador, hace capturas.
//   · a pie desde la cuerda se llega a todas las ruinas y a los catorce recuerdos
//   · andando se entra por la puerta de cada edificio y se vuelve a salir
//   · se nada hacia arriba y abajo, y desde lo alto se sale a la superficie
// Uso: node tools/build.mjs && node pruebas/aldea.mjs [--movil|--escritorio]
//      EVERGROVE_MOTOR=jsdom lo hace sin navegador (sin capturas). EVERGROVE_ALDEA=capturas|recorrido|rincones solo una parte (rincones: la cámara, antes y después).
// Con EVERGROVE_IMPRIMIR=1 las capturas salen también en el registro (base64), como en vistas.mjs.
import { mkdirSync, readFileSync } from "node:fs";
import * as navegador from "./lib/navegador.mjs";
import * as sinNavegador from "./lib/sin-navegador.mjs";
const jsdom = process.env.EVERGROVE_MOTOR === `jsdom`,
  parte = process.env.EVERGROVE_ALDEA ?? ``;
const abrir = jsdom ? (o) => sinNavegador.abrir({ ...o, html: readFileSync(new URL(`../index.html`, import.meta.url), `utf8`) }) : navegador.abrir;
const TAMANOS = { movil: { ancho: 390, alto: 844, movil: true }, escritorio: { ancho: 1280, alto: 800, movil: false } };
const pedidos = process.argv.includes(`--movil`) ? [`movil`] : process.argv.includes(`--escritorio`) ? [`escritorio`] : [`movil`, `escritorio`];
const dir = new URL(`./resultados/aldea/`, import.meta.url);
mkdirSync(dir, { recursive: true });
const almacen = { "evergrove:visita:hecha": `true`, "evergrove:ajustes": JSON.stringify({ quality: process.env.EVERGROVE_CALIDAD ?? `medium`, hour: 13, weather: 0 }) };
// Rincones donde la cámara se pegaba al muro y dejaba de verse al paseante: [sitio, x, z, hacia dónde mira]
const RINCONES = [
  [`pescador`, -3.4, 8.1, 0], [`taberna`, -9.3, 22.4, 3.14], [`costureira`, -3.5, 27.7, 3.93], [`forno`, -3.3, 38.7, 3.14],
  [`lareira`, 4.4, 9.1, 1.57], [`escola`, 9.6, 18.7, 4.71], [`balcon`, 3.7, 31.6, 3.14], [`adega`, -19.7, 15.7, 3.14],
  [`ferraria`, -21.2, 22.3, 5.5], [`muino`, 46.7, 48.9, 1.57], [`campanario`, -8.25, 63.9, 1.57], [`igrexa`, 3.6, 63.8, 4.71],
];
let fallos = 0;
const mal = (t) => (fallos++, console.log(`  ✗ ${t}`)),
  bien = (t) => console.log(`  ✓ ${t}`);

for (const t of pedidos) {
  console.log(`— ${t}`);
  const d = await abrir({ ...TAMANOS[t], almacen });
  const estado = () => d.evaluar(() => ({ ...Evergrove.lugares.local(), sala: Evergrove.lugares.sala, on: Evergrove.lugares.on }));
  const andar = (ms) => (d.movil ? d.palanca(0, -0.8, ms) : d.mantener([`KeyW`], ms));
  const nadar = async (v, ms) => {
    if (!d.movil) return d.mantener([v > 0 ? `Space` : `KeyC`], ms);
    // en el móvil, con los botones de la pantalla
    await d.evaluar((v) => { const b = document.querySelectorAll(`.lv-nadar button`)[v > 0 ? 0 : 1], e = new (globalThis.PointerEvent ?? MouseEvent)(`pointerdown`, { bubbles: true, pointerId: 9 }); e.pointerId === 9 || Object.defineProperty(e, `pointerId`, { value: 9 }); b.dispatchEvent(e); }, v);
    await d.esperar(ms);
    await d.evaluar((v) => { const b = document.querySelectorAll(`.lv-nadar button`)[v > 0 ? 0 : 1], e = new (globalThis.PointerEvent ?? MouseEvent)(`pointerup`, { bubbles: true, pointerId: 9 }); e.pointerId === 9 || Object.defineProperty(e, `pointerId`, { value: 9 }); b.dispatchEvent(e); }, v);
    await d.esperar(100);
  };
  // la cámara vuelve a su sitio al colocar al paseante: se le pone mirando hacia «cara»
  const poner = async (x, z, cara) => {
    await d.evaluar((x, z, c) => Evergrove.aldea.poner(x, z, c), x, z, cara);
    await d.esperar(jsdom ? 700 : 1300);
  };
  await d.esperar(1200);
  await d.evaluar(() => { Evergrove.aldea.olvidar(); return Evergrove.lugares.go(`aldea`); });
  await d.esperar(900);
  const ini = await d.evaluar(() => ({ ms: Evergrove.lugares.buildMs, tris: Evergrove.lugares.tris, solidos: Evergrove.aldea.solidos }));
  console.log(`  · ${ini.tris} triángulos, ${ini.solidos} sólidos, construida en ${ini.ms} ms`);

  if (!parte || parte === `recorrido`) {
    // 1. a pie: relleno por inundación con las mismas cuentas que usa el juego
    const r = await d.evaluar(() => {
      const A = Evergrove.aldea, O = A.origen, S = 0.4, L = A.libre;
      const visto = new Map(), cola = [[0, 0, A.piso(0, 0, 2)]];
      const k = (x, z) => Math.round(x / S) * 1000 + Math.round(z / S);
      visto.set(k(0, 0), cola[0][2]);
      while (cola.length) {
        const [x, z, y] = cola.pop();
        for (const [dx, dz] of [[S, 0], [-S, 0], [0, S], [0, -S]]) {
          // cuatro pasitos, como en el juego
          let px = x, pz = z, py = y, ok = true;
          for (let i = 0; i < 4 && ok; i++) {
            const nx = px + dx / 4, nz = pz + dz / 4;
            if (!A.enLimites(nx, nz) || !A.libreEn(nx, nz, py)) { ok = false; break; }
            const f = A.piso(nx, nz, py);
            if (f > py + 0.27 || f > A.TECHO) { ok = false; break; }
            (px = nx), (pz = nz), (py = f);
          }
          if (!ok || visto.has(k(px, pz))) continue;
          visto.set(k(px, pz), py);
          cola.push([px, pz, py]);
        }
      }
      let libres = 0, llega = 0;
      for (let x = -70; x < 85; x += 2) for (let z = -20; z < 125; z += 2) {
        const y = A.terreno(x, z);
        if (!A.enLimites(x, z) || y > A.TECHO - 0.3 || !A.libreEn(x, z, y)) continue;
        libres++;
        let v = false;
        for (let i = -1; i <= 1 && !v; i++) for (let j = -1; j <= 1 && !v; j++) v = visto.has(k(x + i * S, z + j * S));
        v && llega++;
      }
      const cerca = (x, z, y, r) => { for (let a = -r; a <= r; a += S) for (let b = -r; b <= r; b += S) { const h = visto.get(k(x + a, z + b)); if (h != null && Math.hypot(a, b) <= r && Math.abs(h - y) < 1.8) return true; } return false; };
      return {
        celdas: visto.size, area: llega / libres,
        sinEntrar: A.edificios.filter((b) => !cerca(...b.puerta.dentro, b.y, 0.6)).map((b) => b.id),
        lejos: A.puestos.filter((p) => !cerca(p.x, p.z, p.y - 0.6, 1.8)).map((p) => p.id),
      };
    });
    (r.area > 0.93 ? bien : mal)(`a pie se llega al ${(r.area * 100).toFixed(1)} % del fondo (${r.celdas} pasos distintos)`);
    r.sinEntrar.length ? mal(`a pie no se entra en: ${r.sinEntrar}`) : bien(`a pie se entra en los 15 edificios`);
    console.log(`  · recuerdos a los que hay que subir nadando: ${r.lejos.join(`, `) || `ninguno`}`);

    // 2. entrar andando por cada puerta, mirar dónde queda la cámara y salir
    const ed = await d.evaluar(() => Evergrove.aldea.edificios);
    const malos = [], cam = [];
    for (const b of ed) {
      const [fx, fz] = b.puerta.fuera, [ix, iz] = b.puerta.dentro, cara = Math.atan2(ix - fx, iz - fz);
      await poner(fx, fz, cara);
      await andar(1250);
      let e = await estado();
      // en una máquina lenta pasan menos fotogramas en el mismo rato: se sigue andando un poco más antes de darlo por malo
      for (let i = 0; i < 5 && e.sala !== b.id; i++) { await andar(700); e = await estado(); }
      const c = await d.evaluar(() => { const c = Evergrove.api.lv.camera().position, p = Evergrove.player(); return Math.hypot(c.x - p.x, c.y - p.y - 1.85, c.z - p.z); });
      cam.push(`${b.id} ${c.toFixed(1)}`);
      if (e.sala !== b.id) malos.push(`${b.id} (entrar: queda en ${e.sala} ${e.x.toFixed(1)},${e.z.toFixed(1)})`);
      await poner(ix, iz, cara + Math.PI);
      await andar(1300);
      let s = await estado();
      for (let i = 0; i < 5 && s.sala === b.id && b.id !== `campanario`; i++) { await andar(700); s = await estado(); }
      if (s.sala === b.id && b.id !== `campanario`) malos.push(`${b.id} (salir: queda en ${s.x.toFixed(1)},${s.z.toFixed(1)})`);
    }
    malos.length ? mal(`puertas: ${malos.join(` | `)}`) : bien(`se entra y se sale andando por las ${ed.length} puertas`);
    console.log(`  · distancia de la cámara dentro: ${cam.join(`, `)}`);

    // 2b. en los rincones la cámara no se pega a la nuca
    const lejosCam = () => d.evaluar(() => { const c = Evergrove.api.lv.camera().position, p = Evergrove.player(); return Math.hypot(c.x - p.x, c.y - p.y - 1.85, c.z - p.z); });
    const pegada = [];
    for (const [id, x, z, c] of RINCONES) {
      await poner(x, z, c);
      const r = await lejosCam();
      if (r < 2.6) pegada.push(`${id} ${r.toFixed(1)}`);
    }
    pegada.length ? mal(`la cámara se pega en: ${pegada.join(`, `)}`) : bien(`en ${RINCONES.length} rincones se ve siempre al paseante`);

    // 3. ocho direcciones desde la plaza, sin quedarse clavado
    const pasos = [];
    for (let i = 0; i < 8; i++) {
      await poner(3, 47, (i * Math.PI) / 4);
      const a = await estado();
      await andar(3500);
      const e = await estado();
      pasos.push(Math.hypot(e.x - a.x, e.z - a.z));
    }
    (Math.min(...pasos) > 2.5 ? bien : mal)(`desde la plaza se anda en ocho direcciones: ${pasos.map((p) => p.toFixed(1)).join(`, `)} m`);

    // 4. nadar: arriba, quieto a media altura, por encima de una casa y abajo por el tejado
    await poner(0, 9, -Math.PI / 2);
    await nadar(1, 2200);
    const a1 = await estado();
    await d.esperar(1500);
    const a2 = await estado();
    let a3 = a2;
    for (let i = 0; i < 20 && a3.x > -5.2; i++) (await andar(250), (a3 = await estado()));
    await nadar(-1, 3500);
    const a4 = await estado();
    (a1.y > 3 && Math.abs(a2.y - a1.y) < 0.5 && a4.sala === `pescador` && a4.y < 1 ? bien : mal)(`se sube a ${a1.y.toFixed(1)} m, se flota y se entra en la casa del pescador por arriba (${a3.x.toFixed(1)}, ${a4.sala}, ${a4.y.toFixed(1)} m)`);

    // 5. bajo el puente y por el cauce
    await poner(26, 36, 0);
    await andar(6500);
    const c1 = await estado();
    (c1.z > 49 && c1.y < -2 ? bien : mal)(`se pasa por debajo del puente (z ${c1.z.toFixed(1)}, fondo ${c1.y.toFixed(1)} m)`);

    // 6. el campanario por dentro, hasta la campana
    await poner(-7.3, 64.2, 0);
    await nadar(1, 5200);
    const c2 = await estado();
    (c2.y > 8.8 && c2.sala === `campanario` ? bien : mal)(`se sube por dentro del campanario (${c2.y.toFixed(1)} m, ${c2.sala})`);

    // 7. los catorce recuerdos se pueden mirar
    const ps = await d.evaluar(() => Evergrove.aldea.puestos), nada = [];
    for (const p of ps) {
      // junto al recuerdo, en el hueco libre más cercano a su altura
      const alto = await d.evaluar((p) => {
        const A = Evergrove.aldea;
        let mejor = null;
        for (let a = 0; a < 24; a++) for (const r of [0.5, 0.9, 1.3]) {
          const x = p.x + Math.cos(a / 3.8) * r, z = p.z + Math.sin(a / 3.8) * r, y = A.piso(x, z, p.y + 0.2);
          if (A.libreEn(x, z, y) && y < p.y + 0.05 && p.y - y < 2.2 && (!mejor || r < mejor[2])) mejor = [x, z, r, y];
        }
        if (mejor) A.poner(mejor[0], mejor[1], 0);
        return mejor && mejor[3] - A.terreno(mejor[0], mejor[1]) > 2;
      }, p);
      if (alto) await nadar(1, 1500);
      await d.esperar(400);
      await d.evaluar(() => { const a = document.querySelector(`.action`); a && !a.hidden && /mirar/i.test(a.textContent) && a.click(); });
      await d.esperar(300);
      if (!(await d.evaluar((id) => Evergrove.aldea.puestos.find((q) => q.id === id).visto, p.id))) nada.push(p.id);
    }
    nada.length ? mal(`recuerdos que no se han podido mirar: ${nada}`) : bien(`se miran los ${ps.length} recuerdos`);

    // 8. salir desde cualquier punto al llegar arriba
    await poner(-40, 45, 0);
    await nadar(1, 7500);
    const s1 = await estado(), camArriba = await lejosCam();
    (camArriba > 2.6 ? bien : mal)(`flotando arriba la cámara queda a ${camArriba.toFixed(1)} m`);
    const tx = await d.evaluar(() => { const a = document.querySelector(`.action`), t = a && !a.hidden ? a.textContent.trim() : ``; /Salir a la superficie/.test(t) && a.click(); return t; });
    await d.esperar(800);
    const s2 = await d.evaluar(() => ({ on: Evergrove.lugares.on, p: Evergrove.player(), caja: document.querySelector(`.lv-nadar`).hidden }));
    (/Salir a la superficie/.test(tx) && !s2.on && !s2.p.deck && s2.caja ? bien : mal)(`desde lo alto (${s1.y?.toFixed(1)} m) se sale a la presa: «${tx}»`);
  }

  if (d.page && parte !== `recorrido`) {
    await d.evaluar(() => (Evergrove.lugares.on || Evergrove.lugares.go(`aldea`), Evergrove.aldea.olvidar(), true));
    await d.esperar(800);
    const foto = async (n) => {
      const c = await d.evaluar(() => { const c = Evergrove.api.lv.camera().position, p = Evergrove.player(); return [c.x - p.x, c.y - p.y, c.z - p.z, Evergrove.aldea.agua.alto].map((v) => v.toFixed(2)).join(` `); });
      console.log(`  · ${n}: cámara ${c}`);
      await d.page.screenshot({ path: new URL(`${t}-${n}.png`, dir).pathname });
      if (process.env.EVERGROVE_IMPRIMIR !== `1`) return console.log(`  📷 ${t}-${n}`);
      const b64 = (await d.page.screenshot({ type: `jpeg`, quality: 55 })).toString(`base64`);
      console.log(`@@VISTA ${t}-${n}@@`);
      for (let i = 0; i < b64.length; i += 3000) console.log(b64.slice(i, i + 3000));
      console.log(`@@FIN@@`);
    };
    if (parte === `rincones`)
      for (const [n, x, z, c] of RINCONES)
        for (const antes of [true, false]) {
          await d.evaluar((si) => (Evergrove.aldea.camaraVieja(si), true), antes);
          await poner(x, z, c);
          await d.esperar(1500);
          await foto(`${n}-${antes ? `antes` : `despues`}`);
        }
    const W = -Math.PI / 2, EE = Math.PI / 2;
    // [nombre, x, z, hacia dónde mira, segundos nadando hacia arriba, ms andando]
    const vistas = [
      [`01-llegada`, 0, 0.4, 0, 0, 0],
      [`02-calle`, 0, 14, 0, 0, 0],
      [`03-desde-arriba`, 0, 2, 0, 3.4, 0],
      [`04-lareira`, 3.6, 10.2, EE, 0, 250],
      [`05-escuela`, 4, 18, 0.9, 0, 200],
      [`06-taberna`, -4, 18.8, W - 0.2, 0, 250],
      [`07-horno`, -4, 38.2, W, 0, 200],
      [`08-balcon`, 4, 31.6, EE, 0, 250],
      [`08b-balcon-arriba`, 4, 31.6, EE, 2.2, 700],
      [`08c-patin`, 2, 40, 2.6, 0, 0],
      [`09-plaza`, 5, 45, -0.9, 0.6, 0],
      [`10-iglesia`, 0, 63.6, 0, 0, 600],
      [`11-campana`, -7.3, 64.2, 0, 5.2, 0],
      [`12-pazo`, -36, 62, W, 0, 0],
      [`13-pazo-dentro`, -39.6, 62, W + 0.4, 0, 200],
      [`14-puente-abajo`, 26, 37, 0, 0, 0],
      [`15-molino`, 44, 52.6, 1.4, 0, 0],
      [`16-barca`, 25, 22, 0.8, 0, 300],
      [`17-presa`, 9, -3, 2.9, 0, 0],
      [`18-callejon`, -14.6, 12, 0, 0, 0],
      [`19-adega`, -19.4, 11.4, W + 0.5, 0, 200],
      [`20-souto`, 50, 66, 0.5, 0, 0],
      [`21-nadando`, 6, 50, -2.3, 3, 1500],
      [`22-horreos`, -29, 31, W, 0, 0],
      [`23-garganta`, 28, 88, 0, 0, 0],
    ].filter((v) => !process.env.EVERGROVE_VISTAS || process.env.EVERGROVE_VISTAS.split(`,`).some((x) => v[0].includes(x)));
    for (const [n, x, z, c, up, w] of parte === `rincones` ? [] : vistas) {
      await poner(x, z, c);
      if (up) await nadar(1, up * 1000);
      if (n.includes(`campana`)) await nadar(-1, 1500);
      if (w) await andar(w);
      await d.esperar(2200);
      await foto(n);
      if (n.startsWith(`01`)) (await d.page.waitForTimeout(12000), await foto(`01b-llegada`));
    }
  }
  const errores = d.errores.filter((e) => !/ERR_BLOCKED_BY_CLIENT/.test(e));
  errores.length ? mal(`errores en la página: ${[...new Set(errores)].slice(0, 6).join(` || `)}`) : bien(`sin errores en la página`);
  await d.cerrar();
}
if (!jsdom) await navegador.terminar();
console.log(fallos ? `\n${fallos} comprobaciones fallan.` : `\nTodo bien.`);
process.exit(fallos ? 1 : 0);
