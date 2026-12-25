// Recorridos que se prueban en Evergrove, igual en el navegador (Playwright) que sin él (jsdom).
// Cada escenario recibe «d», un manejador con las mismas órdenes en los dos motores:
//   d.pulsar(texto)            pulsa un botón por su nombre visible
//   d.clic(selector)           pulsa un elemento concreto
//   d.escribir(selector, txt)  escribe en un campo        d.elegir(selector, valor)  elige en un desplegable
//   d.tecla(código)            pulsa una tecla (KeyV, KeyE...)   d.mantener([códigos], ms) las mantiene
//   d.palanca(dx, dy, ms)      mueve la palanca táctil del móvil
//   d.esperar(ms)              deja correr el juego       d.hasta(fn, { ms, que })  espera a que fn sea cierta
//   d.evaluar(fn, ...args)     ejecuta fn dentro de la página y devuelve su resultado
//   d.recargar()               vuelve a abrir la página conservando lo guardado en el navegador
//   d.movil, d.motor           tamaño y motor en el que se prueba
// Solo se usan datos ficticios. Nada se envía fuera: las pruebas no tienen red.

const ok = (cond, msg) => {
  if (!cond) throw new Error(msg);
};
const jugador = (d) => d.evaluar(() => Evergrove.api.lv.player());

// Andar hacia delante: con teclado en escritorio y con la palanca táctil en el móvil.
async function andar(d, ms, { rapido = false } = {}) {
  if (d.movil) await d.palanca(0, rapido ? -1 : -0.7, ms);
  else await d.mantener(rapido ? [`ShiftLeft`, `KeyW`] : [`KeyW`], ms);
}
// Botón de acción («Entrar · …», «Salir a la calle»): tecla E en escritorio, tocarlo en el móvil.
async function accion(d) {
  if (d.movil) {
    const m = await d.evaluar(() => __pr.tocable(document.querySelector(`.action`)));
    ok(!m, `el botón de acción no se puede tocar: ${m}`);
    await d.clic(`.action`);
  } else await d.tecla(`KeyE`);
}
const textoAccion = (d) => d.evaluar(() => { const a = document.querySelector(`.action`); return a && !a.hidden ? a.textContent.trim() : ``; });

// Abre un apartado plegable («Imagen y sonido»…) de una ventana si está cerrado.
async function apartado(d, titulo) {
  // los apartados de Ajustes son fichas de una cuadrícula (menus.js)
  await d.pulsar(titulo, { exacto: true, dentro: `dialog` });
  await d.esperar(350);
}

// En el móvil los destinos del mapa están en su pestaña «Lugares» (menus.js); en escritorio se ven al lado.
async function lugares(d) {
  if (!(await d.evaluar(() => __pr.pulsables(`Lugares`, true).some((b) => b.closest(`dialog`))))) return;
  await d.pulsar(`Lugares`, { exacto: true, dentro: `dialog` });
  await d.esperar(350);
}

async function ir(d, sitio) {
  await d.evaluar((s) => Evergrove.api.go(s), sitio);
  await d.esperar(1500);
  await d.hasta(() => Evergrove.api.lv.player().space === `earth` && !Evergrove.api.lv.player().inside, { ms: 20000, que: `llegar a ${sitio}` });
}

export const escenarios = [
  {
    id: `arranque`,
    nombre: `Arranca el juego y se ve la pantalla principal`,
    async run(d) {
      await d.hasta(() => !!globalThis.Evergrove?.api?.lv && !document.querySelector(`#loader:not(.done)`), { ms: 60000, que: `que termine de cargar` });
      const n0 = await d.evaluar(() => __pr.contarFotogramas());
      await d.esperar(2000);
      const n1 = await d.evaluar(() => __pr.contarFotogramas());
      ok(n1 > n0, `el juego no dibuja fotogramas`);
      const plugins = await d.evaluar(() => Evergrove.plugins.filter((p) => p.started).length);
      ok(plugins >= 30, `solo han arrancado ${plugins} plugins`);
      const p = await jugador(d);
      ok(p.space === `earth` && Number.isFinite(p.x + p.y + p.z), `el paseante no está en la Tierra: ${JSON.stringify(p)}`);
      const botones = await d.evaluar(() => __pr.botones());
      for (const b of [`mapa`, `recuerdos`, `ajustes`, `crear su recuerdo`, `volar`]) ok(botones.includes(b), `falta el botón «${b}». Hay: ${botones.join(` · `)}`);
      if (d.motor === `navegador`) {
        // Con la página pintada de verdad: que los botones principales se puedan tocar.
        const malos = await d.evaluar(() =>
          [`mapa`, `recuerdos`, `ajustes`, `crear su recuerdo`, `volar`]
            .map((q) => [q, __pr.pulsables(q, true)[0]])
            .map(([q, el]) => [q, el ? __pr.tocable(el) : `no está`])
            .filter(([, m]) => m),
        );
        ok(!malos.length, `botones que no se pueden tocar: ${malos.map((m) => m.join(`: `)).join(`; `)}`);
      }
      return `${n1 - n0} fotogramas en 2 s, ${plugins} plugins`;
    },
  },
  {
    id: `recuerdo`,
    nombre: `Crear un recuerdo, saltando su raza`,
    async run(d) {
      const antes = await d.evaluar(() => Evergrove.api.memorials.mine().length);
      await d.pulsar(`Crear su recuerdo`, { exacto: true });
      ok((await d.evaluar(() => __pr.ventana())) === `crear su recuerdo`, `no se abre «Crear su recuerdo»`);
      // Sin nombre no deja seguir
      await d.pulsar(`Siguiente`, { dentro: `dialog` });
      ok(await d.evaluar(() => !!document.querySelector(`dialog[open] input[placeholder^="Por ejemplo"]`)), `deja seguir sin nombre`);
      await d.escribir(`dialog[open] input[placeholder^="Por ejemplo"]`, `Toby (prueba)`);
      await d.pulsar(`Gato`, { exacto: true, dentro: `dialog` });
      await d.pulsar(`Siguiente`, { dentro: `dialog` });
      // su raza y cómo es: se pueden pasar de largo
      await d.pulsar(`Siguiente`, { dentro: `dialog` });
      await d.pulsar(`Siguiente`, { dentro: `dialog` });
      await d.pulsar(`Corazón`, { exacto: true, dentro: `dialog` });
      await d.pulsar(`Jade`, { exacto: true, dentro: `dialog` });
      await d.pulsar(`Siguiente`, { dentro: `dialog` });
      await d.escribir(`dialog[open] input[placeholder="Siempre a nuestro lado"]`, `Dato ficticio de prueba`);
      await d.pulsar(`Crear su recuerdo`, { exacto: true, dentro: `dialog` });
      await d.hasta((n) => Evergrove.api.memorials.mine().length > n, { ms: 10000, que: `que aparezca el recuerdo nuevo` }, antes);
      const m = await d.evaluar(() => Evergrove.api.memorials.mine().at(-1));
      ok(m.name === `Toby (prueba)`, `nombre guardado: ${m.name}`);
      ok(m.species === `Gato` && m.design === `heart` && m.look?.material === `jade`, `datos guardados: ${m.species}, ${m.design}, ${m.look?.material}`);
      ok(m.epitaph === `Dato ficticio de prueba`, `palabras guardadas: ${m.epitaph}`);
      const lejos = await d.evaluar((id) => { const p = Evergrove.api.lv.player(), s = Evergrove.api.memorials.spots().find((s) => s.id === id); return s ? Math.hypot(s.x - p.x, s.z - p.z) : -1; }, m.id);
      ok(lejos >= 0 && lejos < 25, `el recuerdo queda a ${lejos.toFixed?.(1)} m (debería estar cerca)`);
      return `«${m.name}» a ${lejos.toFixed(1)} m`;
    },
  },
  {
    id: `mapa`,
    nombre: `Abrir el mapa y viajar a Belesar y a Burgueira`,
    async run(d) {
      await d.pulsar(`Mapa`, { exacto: true });
      ok(/mapa/.test((await d.evaluar(() => __pr.ventana())) ?? ``), `no se abre el mapa`);
      await lugares(d);
      await d.pulsar(`Belesar`, { dentro: `dialog` });
      await d.hasta(() => { const p = Evergrove.api.lv.player(); return Math.hypot(p.x - 4500, p.z - 5230) < 400; }, { ms: 20000, que: `llegar a Belesar` });
      await d.esperar(500);
      if (await d.evaluar(() => __pr.ventana())) await d.pulsar(`Cerrar`, { dentro: `dialog` });
      await d.pulsar(`Mapa`, { exacto: true });
      await lugares(d);
      await d.pulsar(`Burgueira`, { dentro: `dialog` });
      await d.hasta(() => { const p = Evergrove.api.lv.player(); return Math.hypot(p.x - 800, p.z - 3000) < 400; }, { ms: 20000, que: `llegar a Burgueira` });
      await d.esperar(500);
      if (await d.evaluar(() => __pr.ventana())) await d.pulsar(`Cerrar`, { dentro: `dialog` });
      ok(!(await d.evaluar(() => __pr.ventana())), `el mapa no se cierra`);
      const p = await jugador(d);
      return `en Burgueira (${p.x.toFixed(0)}, ${p.z.toFixed(0)})`;
    },
  },
  {
    id: `ajustes`,
    nombre: `Cambiar los ajustes y que se recuerden al volver`,
    calidadPropia: true, // empieza con los ajustes de fábrica aunque se pida EVERGROVE_CALIDAD
    async run(d) {
      await d.pulsar(`Ajustes`, { exacto: true });
      ok((await d.evaluar(() => __pr.ventana())) === `ajustes`, `no se abre «Ajustes»`);
      // «Calidad» y «Reducir movimiento» están en el apartado plegado «Imagen y sonido»
      await apartado(d, `Imagen y sonido`);
      const cal = await d.evaluar(() => __pr.campo(`Calidad`));
      ok(cal, `no encuentro «Calidad»`);
      // Se elige una calidad distinta de la que hay (Baja, o Media si ya estaba en Baja)
      const [valor, nivel] = (await d.evaluar((s) => __pr.valor(s), cal)) === `low` ? [`medium`, 1] : [`low`, 0];
      await d.pulsar(valor === `low` ? `Baja` : `Media`, { exacto: true, dentro: `dialog` });
      const mov = await d.evaluar(() => __pr.campo(`Reducir movimiento`));
      ok(mov && (await d.evaluar((s) => __pr.valor(s), mov)) === false, `«Reducir movimiento» no empieza apagado`);
      await d.clic(mov);
      await d.esperar(300);
      ok((await d.evaluar(() => Evergrove.api.lv.quality())) === nivel, `la calidad no cambia a «${valor}»`);
      ok(await d.evaluar(() => Evergrove.api.lv.calm()), `no se activa «Reducir movimiento»`);
      await d.pulsar(`Cerrar`, { dentro: `dialog` });
      ok(!(await d.evaluar(() => __pr.ventana())), `«Ajustes» no se cierra`);
      await d.recargar();
      await d.hasta(() => !!globalThis.Evergrove?.api?.lv, { ms: 60000, que: `que vuelva a cargar` });
      ok((await d.evaluar(() => Evergrove.api.lv.quality())) === nivel, `al volver no se recuerda la calidad «${valor}»`);
      ok(await d.evaluar(() => Evergrove.api.lv.calm()), `al volver no se recuerda «Reducir movimiento»`);
      await d.pulsar(`Ajustes`, { exacto: true });
      await apartado(d, `Imagen y sonido`);
      ok((await d.evaluar(() => __pr.valor(__pr.campo(`Calidad`)))) === valor, `el desplegable no muestra «${valor}»`);
      ok((await d.evaluar(() => __pr.valor(__pr.campo(`Reducir movimiento`)))) === true, `la casilla no sale marcada`);
      return `calidad «${valor}» y movimiento reducido recordados`;
    },
  },
  {
    id: `volar`,
    nombre: `Despegar, volar, subir y aterrizar`,
    async run(d) {
      const p0 = await jugador(d);
      if (d.movil) await d.pulsar(`Volar`, { exacto: true });
      else await d.tecla(`KeyV`);
      await d.hasta(() => Evergrove.api.lv.player().flying, { ms: 5000, que: `despegar` });
      await d.hasta((y) => Evergrove.api.lv.player().y > y + 5, { ms: 10000, que: `subir al despegar` }, p0.y);
      // Hasta los ~23 m sobre el suelo el juego está «despegando» y no deja avanzar.
      await d.hasta(() => { const lv = Evergrove.api.lv, p = lv.player(); return p.y - lv.ground(p.x, p.z) >= 23; }, { ms: 20000, que: `terminar de despegar (23 m sobre el suelo)` });
      const p1 = await jugador(d);
      if (!d.movil) {
        await d.mantener([`Space`], 1500);
        const p2 = await jugador(d);
        ok(p2.y > p1.y + 1, `con Espacio no sube (de ${p1.y.toFixed(1)} a ${p2.y.toFixed(1)})`);
      }
      await andar(d, 2000);
      const p3 = await jugador(d);
      const recorrido = Math.hypot(p3.x - p1.x, p3.z - p1.z);
      ok(recorrido > 3, `volando no avanza (${recorrido.toFixed(1)} m)`);
      // En el móvil el botón «Volar» pasa a llamarse «Aterrizar»
      if (d.movil) await d.pulsar(`Aterrizar`, { exacto: true });
      else await d.tecla(`KeyV`);
      await d.hasta(() => { const p = Evergrove.api.lv.player(); return !p.flying && Math.abs(p.y - Evergrove.api.lv.ground(p.x, p.z)) < 2.5; }, { ms: 30000, que: `aterrizar` });
      return `subió ${(p1.y - p0.y).toFixed(1)} m, avanzó ${recorrido.toFixed(1)} m y aterrizó`;
    },
  },
  {
    id: `pasarela-acevedo`,
    nombre: `Cruzar la pasarela colgante de Acevedo, recto y torcido`,
    async run(d) {
      await ir(d, `colgante`);
      const r = await d.evaluar(() => {
        const lv = Evergrove.api.lv, C = lv.colgante(), L = Math.hypot(C.b[0] - C.a[0], C.b[2] - C.a[2]),
          u = [(C.b[0] - C.a[0]) / L, (C.b[2] - C.a[2]) / L], n = [-u[1], u[0]],
          P = (s, l) => [C.a[0] + u[0] * s + n[0] * l, C.a[2] + u[1] * s + n[1] * l], out = [];
        for (const [s0, l0, s1, l1] of [[-8, 0, L + 8, 0], [L + 8, 0, -8, 0], [-7, 0.4, L + 7, -2.4], [L + 7, -1.6, -7, 1.6]]) {
          lv.teleport(...P(s0, l0));
          const [x, z] = P(s1, l1);
          let llega = false;
          for (let i = 0; i < 3000 && !llega; i++) {
            const q = lv.player(), a = x - q.x, b = z - q.z, m = Math.hypot(a, b);
            if (m < 1.4) llega = true;
            else if (!lv.push((a / m) * 0.05, (b / m) * 0.05)) break;
          }
          out.push(llega);
        }
        return out;
      });
      ok(r.every(Boolean), `se queda parado: ${r.join()}`);
      return `4 de 4 cruces de orilla a orilla`;
    },
  },
  ...[
    [`burgueira`, `Burgueira`],
    [`belesar`, `Belesar`],
    [`eiras`, `As Eiras`],
    [`acevedo`, `Acevedo`],
  ].map(([sitio, nombre]) => ({
    id: `casa-${sitio}`,
    nombre: `Entrar en una casa de ${nombre} y salir`,
    async run(d) {
      await ir(d, sitio);
      // Las casas con puerta más cercanas; se prueba hasta que una deje entrar.
      const casas = await d.evaluar(() => {
        const lv = Evergrove.api.lv, p = lv.player();
        return lv.houses()
          .map((h) => ({ id: h[0], x: h[3], z: h[4], puerta: lv.door(h[0]) }))
          .filter((h) => h.puerta)
          .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))
          .slice(0, 6);
      });
      ok(casas.length, `no hay casas con puerta en ${nombre}`);
      const fallos = [];
      for (const c of casas) {
        let [px, pz] = c.puerta, ux = px - c.x, uz = pz - c.z;
        const L = Math.hypot(ux, uz) || 1;
        ((ux /= L), (uz /= L));
        // Se pone a 3 m de la puerta, mirándola, y anda hasta que aparece «Entrar».
        const rumbo = (Math.atan2(-ux, uz) * 180) / Math.PI;
        const llego = await d.evaluar((x, z, r) => Evergrove.api.lv.teleport(x, z, r), px + ux * 3, pz + uz * 3, rumbo);
        if (!llego) { fallos.push(`${c.id}: no hay sitio delante`); continue; }
        await d.esperar(400);
        let texto = ``;
        for (let i = 0; i < 14 && !texto.startsWith(`Entrar`); i++) {
          await andar(d, 350);
          texto = await textoAccion(d);
        }
        if (!texto.startsWith(`Entrar`)) { fallos.push(`${c.id}: no sale «Entrar»`); continue; }
        await accion(d);
        try {
          await d.hasta(() => Evergrove.api.lv.player().inside, { ms: 6000, que: `estar dentro` });
        } catch {
          fallos.push(`${c.id}: «${texto}» no lleva dentro`);
          continue;
        }
        const dentro = await jugador(d);
        await d.esperar(600);
        // La salida está junto a la puerta, a la espalda: se retrocede hasta que aparece «Salir a la calle».
        let salir = await textoAccion(d);
        for (let i = 0; i < 16 && !/^Salir/.test(salir); i++) {
          if (d.movil) await d.palanca(0, 0.7, 300);
          else await d.mantener([`KeyS`], 300);
          salir = await textoAccion(d);
        }
        ok(/^Salir/.test(salir), `dentro de la casa ${c.id} no aparece «Salir a la calle»`);
        await accion(d);
        await d.hasta(() => { const p = Evergrove.api.lv.player(); return !p.inside && p.space === `earth`; }, { ms: 6000, que: `salir a la calle` });
        const fuera = await jugador(d);
        const junto = Math.hypot(fuera.x - px, fuera.z - pz);
        ok(junto < 10, `al salir aparece a ${junto.toFixed(1)} m de la puerta`);
        return `${texto} (${dentro.space})${fallos.length ? `; antes falló: ${fallos.join(`; `)}` : ``}`;
      }
      throw new Error(`no se pudo entrar en ninguna casa: ${fallos.join(`; `)}`);
    },
  })),
  {
    id: `puente`,
    nombre: `Cruzar andando el puente de Belesar`,
    async run(d) {
      await ir(d, `belesar`);
      const pu = await d.evaluar(() => {
        const { a, b } = Evergrove.api.lv.bridges()[0];
        const L = Math.hypot(b[0] - a[0], b[2] - a[2]);
        return { a, b, L, ux: (b[0] - a[0]) / L, uz: (b[2] - a[2]) / L };
      });
      ok(pu.L > 50, `el puente mide ${pu.L} m`);
      // Que debajo haya río de verdad (si no, la prueba no diría nada).
      const mx = (pu.a[0] + pu.b[0]) / 2, mz = (pu.a[2] + pu.b[2]) / 2;
      ok(await d.evaluar((x, z, ux, uz) => Evergrove.api.lv.wet(x - uz * 12, z + ux * 12) || Evergrove.api.lv.wet(x + uz * 12, z - ux * 12), mx, mz, pu.ux, pu.uz), `junto al puente no hay agua`);
      // En el móvil se cruza al revés, de la orilla este a la oeste.
      const [o, f, sx, sz] = d.movil ? [pu.b, pu.a, -pu.ux, -pu.uz] : [pu.a, pu.b, pu.ux, pu.uz];
      const rumbo = (Math.atan2(sx, -sz) * 180) / Math.PI;
      ok(await d.evaluar((x, z, r) => Evergrove.api.lv.teleport(x, z, r), o[0] - sx * 6, o[2] - sz * 6, rumbo), `no se puede llegar al estribo`);
      await d.esperar(400);
      let s = -6, minY = 1 / 0, mojado = false;
      for (let i = 0; i < 160 && s < pu.L + 4; i++) {
        await andar(d, 1000, { rapido: true });
        const p = await d.evaluar(() => { const lv = Evergrove.api.lv, p = lv.player(); return { ...p, wet: lv.wet(p.x, p.z) }; });
        const s2 = (p.x - o[0]) * sx + (p.z - o[2]) * sz;
        ok(s2 > s - 0.5, `el paseante retrocede o se atasca en el metro ${s.toFixed(1)}`);
        if (s2 > 2 && s2 < pu.L - 2) minY = Math.min(minY, p.y);
        mojado ||= p.wet;
        ok(!mojado, `cae al agua en el metro ${s2.toFixed(1)}`);
        ok(i < 20 || s2 > 1, `no avanza hacia el puente`);
        s = s2;
      }
      ok(s >= pu.L + 4, `se queda en el metro ${s.toFixed(1)} de ${pu.L.toFixed(0)}`);
      const tablero = Math.min(pu.a[1], pu.b[1]);
      ok(minY > tablero - 0.4, `baja del tablero (y = ${minY.toFixed(2)}, tablero ${tablero.toFixed(2)})`);
      return `${pu.L.toFixed(0)} m cruzados sin caer`;
    },
  },
  {
    id: `cielo`,
    nombre: `El cielo se sigue viendo lejos del centro del mapa (Burgueira, en bici)`,
    async run(d) {
      // Antes, a más de 1,5 km del centro el plugin aligerar dejaba de dibujar el cielo y se veía negro.
      await ir(d, `burgueira`);
      await d.tecla(`KeyX`); // en bici
      // aligerar mira cada 0,7 s de reloj real y rehace su lista cada 15 s: se deja pasar ese tiempo.
      const t0 = Date.now();
      while (Date.now() - t0 < 20000) {
        await andar(d, 400);
        await new Promise((r) => setTimeout(r, 400));
      }
      const r = await d.evaluar(() => {
        const lv = Evergrove.api.lv, sc = lv.scene(), p = lv.player();
        const cielo = sc.children.find((o) => o.renderOrder === -100 && o.material?.uniforms?.topSky);
        const ocultos = [];
        sc.traverse((o) => /\.xyww\b/.test(o.material?.vertexShader ?? ``) && o.layers.mask === 0 && ocultos.push(o.name || o.type));
        return { hay: !!cielo, visible: !!cielo?.visible, lejos: Math.round(Math.hypot(p.x, p.z)), ocultos };
      });
      ok(r.hay && r.visible, `no hay cielo en la escena`);
      ok(r.lejos > 1500, `el paseante solo está a ${r.lejos} m del centro`);
      ok(!r.ocultos.length, `a ${r.lejos} m del centro no se dibuja: ${r.ocultos.join(`, `)}`);
      if (d.page) {
        // En el navegador, además, que la franja de arriba de la pantalla no salga negra.
        const b64 = (await d.page.screenshot({ type: `png` })).toString(`base64`);
        const negro = await d.evaluar(async (src) => {
          const img = new Image();
          img.src = `data:image/png;base64,` + src;
          await img.decode();
          const c = document.createElement(`canvas`);
          (c.width = img.width), (c.height = Math.round(img.height * 0.3));
          const g = c.getContext(`2d`);
          g.drawImage(img, 0, 0);
          const px = g.getImageData(0, 0, c.width, c.height).data;
          let n = 0, k = 0;
          for (let i = 0; i < px.length; i += 28) (k++, px[i] + px[i + 1] + px[i + 2] < 36 && n++);
          return n / k;
        }, b64);
        ok(negro < 0.2, `la franja de arriba sale negra en un ${(negro * 100).toFixed(0)} %`);
      }
      return `cielo visible a ${r.lejos} m del centro`;
    },
  },
  {
    id: `presa-salir-andando`,
    nombre: `Salir andando de la presa de Belesar por los dos extremos`,
    async run(d) {
      const notas = [];
      for (const [lado, extremo] of [[`norte`, 0], [`sur`, 1]]) {
        await ir(d, `embalse`);
        // a 6 m del extremo, por la coronación, mirando hacia fuera
        const ok0 = await d.evaluar((ex) => {
          const G = __LV_PRESA, a = ex ? G.L - 6 : 6, p = G.along(a), dir = ex ? 1 : -1;
          return Evergrove.api.lv.teleport(p.x, p.z, (Math.atan2(p.tx * dir, -p.tz * dir) * 180) / Math.PI);
        }, extremo);
        ok(ok0, `no se puede llegar a la coronación (${lado})`);
        await d.esperar(400);
        for (let i = 0; i < 10; i++) await andar(d, 700, { rapido: true });
        const r = await d.evaluar(() => {
          const G = __LV_PRESA, p = Evergrove.api.lv.player(), n = G.nearest(p.x, p.z);
          return { a: n.a, L: G.L, y: p.y, top: G.TOP, wet: Evergrove.api.lv.wet(p.x, p.z) };
        });
        const fuera = extremo ? r.a - r.L : -r.a;
        ok(fuera > 12, `por el extremo ${lado} no sale de la presa: se queda a ${fuera.toFixed(1)} m del extremo`);
        ok(!r.wet, `por el extremo ${lado} acaba en el agua`);
        notas.push(`${lado}: ${fuera.toFixed(0)} m fuera`);
      }
      return notas.join(`, `);
    },
  },
  {
    id: `presa-salir-volando`,
    nombre: `Salir volando de la presa de Belesar por los cuatro lados`,
    async run(d) {
      const notas = [];
      // n: hacia aguas abajo (el vacío) o hacia el embalse; t: a lo largo de la presa
      for (const [lado, kn, kt] of [[`río abajo`, 1, 0], [`embalse`, -1, 0], [`norte`, 0, -1], [`sur`, 0, 1]]) {
        await ir(d, `embalse`);
        const p0 = await d.evaluar((kn, kt) => {
          const G = __LV_PRESA, p = G.along(G.CEN ?? G.L / 2), vx = p.nx * kn + p.tx * kt, vz = p.nz * kn + p.tz * kt;
          Evergrove.api.lv.teleport(p.x, p.z, (Math.atan2(vx, -vz) * 180) / Math.PI);
          const q = Evergrove.api.lv.player();
          return { x: q.x, y: q.y, z: q.z };
        }, kn, kt);
        await d.esperar(400);
        if (d.movil) await d.pulsar(`Volar`, { exacto: true });
        else await d.tecla(`KeyV`);
        await d.hasta(() => Evergrove.api.lv.player().flying, { ms: 5000, que: `despegar (${lado})` });
        await d.hasta((y) => Evergrove.api.lv.player().y > y + 22.5, { ms: 20000, que: `terminar de despegar (${lado})` }, p0.y);
        const p1 = await jugador(d);
        await andar(d, 9000, { rapido: true });
        const p2 = await jugador(d);
        const lejos = Math.hypot(p2.x - p1.x, p2.z - p1.z);
        ok(lejos > 50, `volando hacia ${lado} solo avanza ${lejos.toFixed(1)} m`);
        notas.push(`${lado}: ${lejos.toFixed(0)} m`);
      }
      return notas.join(`, `);
    },
  },
  {
    id: `mundo-sin-fin`,
    nombre: `El mundo no se acaba: andando por los cuatro lados se vuelve por el otro`,
    async run(d) {
      const notas = [];
      const c = await d.evaluar(() => {
        const g = Evergrove.api.lv.ground, M = Evergrove.api.lv.mundo();
        let m = 0;
        for (let i = 0; i < 1500; i++) {
          const x = M.X0 - 340 + (i * 37) % 680, z = (i * 131) % 6300, w = -1900 + ((i * 97) % 8300), q = M.Z0 - 400 + (i * 29) % 760;
          m = Math.max(m, Math.abs(g(x, z) - g(x + M.LX, z)), Math.abs(g(w, q) - g(w, q + M.LZ)));
        }
        return m;
      });
      ok(c < 0.001, `el relieve no casa al dar la vuelta (${c.toFixed(2)} m)`);
      for (const [lado, x, z, a] of [[`oeste`, -2340, 3000, Math.PI], [`este`, 6870, 3000, 0], [`norte`, -900, -590, -Math.PI / 2], [`sur`, 1500, 6780, Math.PI / 2]]) {
        await d.evaluar((x, z) => Evergrove.api.lv.teleport(x, z), x, z);
        await d.esperar(300);
        const p0 = await jugador(d);
        const pasos = await d.evaluar((a) => { let n = 0; for (let i = 0; i < 700; i++) Evergrove.api.lv.anda(a, 0.09) && n++; return n; }, a);
        await d.esperar(500);
        const p1 = await jugador(d);
        ok(Math.hypot(p1.x - p0.x, p1.z - p0.z) > 5000, `hacia el ${lado} no se da la vuelta (${pasos} pasos, en ${p1.x.toFixed(0)}, ${p1.z.toFixed(0)})`);
        notas.push(lado);
      }
      return `da la vuelta por ` + notas.join(`, `);
    },
  },
  {
    id: `cruzar-nadando`,
    nombre: `Cruzar a nado el Miño en Belesar, de orilla a orilla`,
    async run(d) {
      const r = await d.evaluar(() => {
        const lv = Evergrove.api.lv;
        lv.teleport(4400, 5200);
        let n = 0;
        for (let i = 0; i < 2600; i++) {
          lv.anda(0, 0.09);
          const q = lv.player(), w = lv.agua(q.x, q.z);
          w != null && q.y < w - 0.5 && n++;
        }
        const q = lv.player();
        return { x: q.x, n, seco: lv.agua(q.x, q.z) == null };
      });
      ok(r.n > 300, `no llega a nadar (${r.n} pasos en el agua)`);
      ok(r.x > 4500 && r.seco, `no sale por la otra orilla (x ${r.x.toFixed(0)})`);
      return `${(r.n * 0.09).toFixed(0)} m a nado`;
    },
  },
  {
    id: `pesca-zonas`,
    nombre: `Pescar: cada agua tiene sus animales y quedan en el cuaderno`,
    async run(d) {
      const notas = [];
      for (const [zona, x, z] of [[`hielo`, -74, -85], [`encoro`, 5285, 1031], [`canon`, 4404, 5236], [`baixo`, 2081, 4909], [`foz`, 1095, 5812], [`ria`, -2056, 6102]]) {
        await d.evaluar((x, z) => Evergrove.api.lv.teleport(x, z), x, z);
        await d.hasta(() => { const p = Evergrove.player(); return Evergrove.pesca.cerca(p.x, p.z, p.y); }, { ms: 12000, que: `encontrar agua en ${zona}` });
        const r = await d.evaluar(() => { const p = Evergrove.player(), n = Evergrove.pesca.cerca(p.x, p.z, p.y); Evergrove.pesca.lanzar(); return n.z; });
        ok(r === zona, `en ${zona} dice que el agua es ${r}`);
        await d.hasta(() => Evergrove.pesca.estado()?.fase === 1, { ms: 20000, que: `que pique en ${zona}` });
        const id = await d.evaluar(() => Evergrove.pesca.estado()?.id);
        ok(!id || (await d.evaluar((z, id) => id in Evergrove.pesca.zonas[z].l && Evergrove.pesca.capturas().by[id] > 0, zona, id)), `${id} no vive en ${zona} o no se apunta`);
        notas.push(id ?? `nada`);
        await d.hasta(() => !Evergrove.pesca.estado(), { ms: 12000, que: `soltarlo` });
      }
      return notas.join(`, `);
    },
  },
  {
    id: `sentarse`,
    nombre: `Sentarse en un taburete del bar, pedir una birra y rezar en un banco de la iglesia`,
    async run(d) {
      // Bar Rocha: se anda hasta la barra y aparece «Sentarse» junto a un taburete libre.
      ok(await d.evaluar(() => Evergrove.api.lv.enterHouse(219)), `no se puede entrar en el Bar Rocha`);
      await d.esperar(1500);
      ok((await d.evaluar(() => Evergrove.sentarse.seats().filter((s) => s.kind === `taburete`).length)) >= 3, `no encuentra los taburetes del bar`);
      await andar(d, 2500);
      await d.hasta(() => /Sentarse/.test(document.querySelector(`.action`)?.textContent ?? ``), { ms: 40000, que: `que aparezca «Sentarse»` });
      await accion(d);
      await d.hasta(() => Evergrove.sentarse.seat()?.kind === `taburete` && Evergrove.api.location().gesture === `sit`, { ms: 6000, que: `sentarse en el taburete` });
      await d.esperar(1500);
      const s = await d.evaluar(() => ({ a: Evergrove.sentarse.seat(), r: Evergrove.api.stats().rig }));
      ok(Math.hypot(s.r[0] - s.a.x, s.r[2] - s.a.z) < 0.5, `la figura no queda en el taburete (a ${Math.hypot(s.r[0] - s.a.x, s.r[2] - s.a.z).toFixed(2)} m)`);
      await d.pulsar(`Cerveza`, { exacto: true });
      ok((await d.evaluar(() => Evergrove.sentarse.estado.bebida)) === `birra`, `no se pide la birra`);
      ok(await d.evaluar(() => !!Evergrove.api.lv.scene().getObjectByName(`Bebida en la mano`)), `no hay vaso en la mano`);
      // Al andar se levanta y desaparece el menú.
      await andar(d, 400);
      await d.hasta(() => !Evergrove.sentarse.seat() && document.querySelector(`.lv-sit`)?.hidden, { ms: 4000, que: `levantarse al andar` });
      // San Pedro: un banco libre desde el pasillo, y rezar.
      await d.evaluar(() => Evergrove.api.places.church());
      await d.esperar(1500);
      await andar(d, 2600);
      await d.hasta(() => !!Evergrove.sentarse.nearest(), { ms: 6000, que: `un banco libre cerca` });
      await d.evaluar(() => Evergrove.sentarse.sit());
      await d.hasta(() => Evergrove.sentarse.seat()?.kind === `banco`, { ms: 6000, que: `sentarse en el banco` });
      await d.esperar(800);
      await d.pulsar(`Rezar`, { exacto: true });
      ok((await d.evaluar(() => Evergrove.sentarse.estado.iglesia)) === `rezar`, `no se reza`);
      return `taburete con birra y banco de San Pedro`;
    },
  },
  {
    id: `hormiguero`,
    nombre: `Hormiguero: bajar andando de la entrada a la reina`,
    async run(d) {
      await d.evaluar(() => Evergrove.api.go(`home`));
      await d.esperar(400);
      await d.evaluar(() => Evergrove.api.places.realm(`anthill`));
      await d.esperar(900);
      const r = await d.evaluar(() => {
        const H = __LV_HORMIGUERO,
          lv = Evergrove.api.lv,
          ruta = [[1.5, -6], `praza`, [-17, -22], `setas`, [-41, -46], `arroyo`, [-14, -77], `recuerdos`, [14, -98], [26, -93], `criadeiro`, [33.5, -108], [34.6, -112], [31, -122], [12, -118], `cuartel`, [-31, -127], [-40, -142], `galeria`, [-11, -164], [6, -161], `reina`];
        let q = Evergrove.player(),
          m = 0;
        for (const e of ruta) {
          const s = H.S[e],
            [x, z] = s ? [s.x, s.z] : e,
            cerca = s ? (s.id === `reina` ? 9 : 3.6) : 1.2;
          for (let n = 0; n < 1500 && Math.hypot(q.x - x, q.z - z) > cerca; n++) {
            lv.anda(Math.atan2(z - q.z, x - q.x), 0.08);
            const w = Evergrove.player();
            ((m += Math.hypot(w.x - q.x, w.z - q.z)), (q = w));
          }
          if (Math.hypot(q.x - x, q.z - z) > cerca) return { falla: s?.id ?? e.join() };
        }
        return { m, y: q.y };
      });
      ok(!r.falla, `no se llega a ${r.falla}`);
      ok(r.m > 250 && r.y < -20, `la bajada es corta: ${r.m} m, ${r.y}`);
      await d.evaluar(() => Evergrove.api.go(`home`));
      return `${Math.round(r.m)} m andados, ${Math.round(-r.y)} m de bajada`;
    },
  },
  {
    id: `paseo-espacial`,
    nombre: `Estación espacial: llegar, salir con el traje y que el cable no deje irse`,
    async run(d) {
      await d.evaluar(() => Evergrove.api.go(`home`));
      await d.esperar(400);
      await d.evaluar(() => Evergrove.api.go(`iss`));
      await d.hasta(() => Evergrove.iss.on || (Evergrove.iss.trip && Evergrove.iss.skipTrip(), !1), { ms: 30000, que: `llegar a la estación` });
      await d.evaluar(() => Evergrove.iss.inside());
      ok(await d.evaluar(() => Evergrove.iss.paseo.sal()), `no se puede salir con el traje`);
      await d.esperar(300);
      const r = await d.evaluar(() => {
        const P = Evergrove.iss.paseo,
          lv = Evergrove.api.lv;
        let max = 0;
        for (let a = 0; a < 6.2; a += 0.7)
          for (let i = 0; i < 500; i++) {
            lv.anda(a, 0.3);
            const q = Evergrove.player();
            max = Math.max(max, Math.hypot(q.x - P.A.x, q.y - P.A.y, q.z - P.A.z));
          }
        return { max, largo: P.LARGO, on: P.on };
      });
      ok(r.on && r.max > 20 && r.max <= r.largo + 0.5, `el cable no sujeta: ${r.max} de ${r.largo}`);
      await d.evaluar(() => Evergrove.api.go(`home`));
      await d.esperar(400);
      ok(!(await d.evaluar(() => Evergrove.iss.paseo.on)), `se sigue con el traje al volver`);
      return `hasta ${Math.round(r.max)} m con un cable de ${r.largo}`;
    },
  },
  {
    id: `camara-paredes`,
    nombre: `Cámara: con una pared detrás el viajero se sigue viendo`,
    async run(d) {
      await d.evaluar(() => Evergrove.api.go(`home`));
      await d.esperar(400);
      const casas = await d.evaluar(() => Evergrove.api.lv.houses().filter((h) => h[1] !== 1 && h[2] > 60).filter((h, i, l) => i % Math.ceil(l.length / 4) === 0).map((h) => h[0]));
      let n = 0;
      for (const id of casas) {
        await d.evaluar(() => Evergrove.api.go(`home`));
        await d.esperar(200);
        if (!(await d.evaluar((id) => Evergrove.api.lv.enterHouse(id), id))) continue;
        for (const [x, z, g] of [[0, 4, 0], [4, 0, 270]]) {
          await d.evaluar((x, z, g) => Evergrove.api.lv.coloca(x, z, g), x, z, g);
          await d.esperar(1200);
          const ve = await d.evaluar(() => !!Evergrove.api.lv.scene().getObjectByName(`Viajero`)?.visible);
          ok(ve, `no se ve al viajero en la casa ${id}, en ${x}, ${z}`);
          n++;
        }
      }
      await d.evaluar(() => Evergrove.api.go(`home`));
      return `${n} sitios contra una pared`;
    },
  },
  {
    id: `cementerios`,
    nombre: `Cementerios: hay memoriales, se crea en una parcela libre y se muda a otro`,
    async run(d) {
      const r = await d.evaluar(async () => {
        const C = Evergrove.cementerios,
          M = Evergrove.api.memorials,
          o = {};
        for (const k of Object.keys(C.nombres)) {
          const L = M.parcelas(k),
            con = L.filter((p) => p.quien).length,
            juntas = L.some((a, i) => L.some((b, j) => j > i && Math.hypot(a.x - b.x, a.z - b.z) < 3.6)),
            libre = await C.elegir(k),
            llena = L.find((p) => p.quien);
          const id = M.add({ name: `Proba ` + k, species: `Perro` }, { x: libre.x, z: libre.z, yaw: libre.yaw });
          const otra = await C.elegir(k);
          const dest = await C.elegir(k === `eiras` ? `belesar` : `eiras`);
          M.move(id, dest.x, dest.z, dest.yaw);
          const s = M.spots().find((s) => s.id === id);
          o[k] = { n: L.length, con, juntas, llenaLibre: M.free(llena.x, llena.z), distinta: otra.id !== libre.id, mudado: Math.hypot(s.x - dest.x, s.z - dest.z) < 0.1, vuelve: (await C.elegir(k)).id === libre.id, fueraDeParcela: M.free(libre.x + 1.5, libre.z) };
        }
        return o;
      });
      for (const [k, e] of Object.entries(r)) {
        ok(e.con >= 4, `${k}: solo ${e.con} memoriales`);
        ok(e.n - e.con >= 6, `${k}: casi no quedan parcelas`);
        ok(!e.juntas, `${k}: hay parcelas demasiado juntas para el mundo de todos`);
        ok(!e.llenaLibre && e.distinta, `${k}: se puede poner encima de otro`);
        ok(e.mudado && e.vuelve, `${k}: no se muda bien ${JSON.stringify(e)}`);
        ok(!e.fueraDeParcela, `${k}: se puede poner en medio del paseo`);
        await d.evaluar((k) => Evergrove.api.go(`cem-` + k), k);
        await d.esperar(900);
        const m = await d.evaluar((k) => { const D = Evergrove.cementerios.de(k), p = Evergrove.player(); return { ve: !!D.g?.visible, lejos: Math.hypot(D.x - p.x, D.z - p.z), velas: D.copias?.[0].count }; }, k);
        ok(m.ve && m.lejos < 60 && m.velas >= 4, `${k}: al llegar no se ve ${JSON.stringify(m)}`);
        // desde el libro se llega a cada uno: cerca, mirándolo y sin caer fuera del recinto
        const mal = await d.evaluar((k) => Evergrove.api.memorials.parcelas(k).filter((q) => {
          Evergrove.cementerios.ir(q);
          const p = Evergrove.player(), v = Math.hypot(q.x - p.x, q.z - p.z), a = (p.x - q.x) * Math.sin(q.yaw) + (p.z - q.z) * Math.cos(q.yaw);
          return v > 3.9 || a < 0.8;
        }).map((q) => q.id), k);
        ok(!mal.length, `${k}: no se llega bien a ${mal.join()}`);
      }
      await d.evaluar(() => Evergrove.api.go(`home`));
      return Object.entries(r).map(([k, e]) => `${k} ${e.con}/${e.n}`).join(`, `);
    },
  },
  {
    id: `visita-guiada`,
    nombre: `Visita guiada: se ofrece la primera vez, se recorre entera y no vuelve a salir`,
    calidadPropia: true, // partida sin nada guardado: alguien que llega por primera vez
    async run(d) {
      await d.hasta(() => !!document.querySelector(`.lv-tarjeta`), 15000);
      const pulsar = (t) => d.evaluar((t) => {
        const b = [...document.querySelectorAll(`.lv-tarjeta button`)].find((b) => b.textContent.includes(t));
        b?.click();
        return !!b;
      }, t);
      ok(await pulsar(`Sí, vamos`), `no invita`);
      const vistos = [];
      for (let i = 0; i < 6; i++) {
        await d.esperar(500);
        vistos.push(await d.evaluar(() => [Evergrove.visita.paso, document.querySelector(`.lv-tarjeta h2`)?.textContent]));
        if (vistos.at(-1)[0] === 2) (await pulsar(`Dejarle una flor`), await d.esperar(300));
        if (!(await pulsar(`Seguir`))) break;
      }
      ok(vistos.at(-1)[0] === 4, `no llega al final: ${JSON.stringify(vistos)}`);
      ok(await d.evaluar(() => Evergrove.regalos.cuentas(Evergrove.api.memorials.parcelas(`burgueira`)[0].quien.id).flor === 1), `la flor no se ha quedado`);
      ok(await pulsar(`Crear su recuerdo`), `no ofrece crear`);
      await d.esperar(300);
      const r = await d.evaluar(() => ({ v: document.querySelector(`dialog[open]`)?.textContent ?? ``, h: Evergrove.storage.get(`visita:hecha`), t: !!document.querySelector(`.lv-tarjeta`), c: document.body.className }));
      ok(/Crear su recuerdo/.test(r.v) && r.h && !r.t && !/lv-visita/.test(r.c), `no se cierra bien ${JSON.stringify({ ...r, v: r.v.slice(0, 40) })}`);
      return vistos.map((e) => e[1]).join(` → `);
    },
  },
  {
    id: `fechas-y-regalos`,
    nombre: `Aniversario: aviso con «Ir a verle» para cada mascota, una vez; y lo que se deja se ve`,
    async run(d) {
      const r = await d.evaluar(() => {
        const M = Evergrove.api.memorials,
          L = M.parcelas(`eiras`).filter((p) => !p.quien),
          h = new Date(),
          md = String(h.getMonth() + 1).padStart(2, `0`) + `-` + String(h.getDate()).padStart(2, `0`);
        Evergrove.api.go(`cem-eiras`);
        return [`Proba Un`, `Proba Dous`].map((name, i) => M.add({ name, species: `Perro`, died: `${h.getFullYear() - 1 - i}-${md}` }, { x: L[i].x, z: L[i].z, yaw: L[i].yaw }));
      });
      ok(r.every(Boolean), `no se han puesto`);
      const t = [];
      for (let i = 0; i < 2; i++) {
        await d.hasta(() => !!document.querySelector(`.lv-tarjeta`), 25000);
        t.push(await d.evaluar(() => {
          const c = document.querySelector(`.lv-tarjeta`),
            x = c.querySelector(`p`).textContent;
          [...c.querySelectorAll(`button`)].find((b) => /Ir a verle/.test(b.textContent)).click();
          return x;
        }));
        await d.esperar(1000);
      }
      ok(/un año que Proba Un/.test(t.join()) && /2 años que Proba Dous/.test(t.join()), `avisos: ${t.join(` | `)}`);
      await d.esperar(12000);
      ok(!(await d.evaluar(() => !!document.querySelector(`.lv-tarjeta`))), `el aviso se repite`);
      const g = await d.evaluar(async (id) => {
        const M = Evergrove.api.memorials;
        M.focus(id);
        for (const k of [`vela`, `flor`, `flor`]) await Evergrove.regalos.dejar(M.get(id), k);
        return Evergrove.regalos.frase(Evergrove.regalos.cuentas(id));
      }, r[0]);
      await d.esperar(1500);
      ok(g === `2 flores y una vela` || g === `una vela y 2 flores`, `cuentas: ${g}`);
      ok(await d.evaluar(() => !!Evergrove.api.lv.scene().getObjectByName(`Regalos`)), `no se dibujan`);
      return g;
    },
  },
  {
    id: `panteon-nicho`,
    nombre: `Panteón: al ir a un nicho, la cámara lo mira de frente y el botón es el suyo`,
    async run(d) {
      const n = [];
      await d.evaluar(() => (Evergrove.galeria.cambia(!1), Evergrove.api.pantheon.enter({ land: `oak`, level: 1 })));
      await d.esperar(1500);
      for (const i of [3, 22, 75, 140]) {
        await d.evaluar((i) => Evergrove.api.pantheon.go(1, i), i);
        await d.esperar(1200);
        const r = await d.evaluar((i) => {
          const e = Evergrove.api.pantheon.state().niches?.[i] ?? Evergrove.api.pantheon.list?.(1)?.[i],
            c = Evergrove.api.lv.camera(),
            p = Evergrove.player();
          return { nombre: e?.name ?? null, vacio: !!e?.empty, boton: document.querySelector(`.action`)?.textContent ?? ``, lado: Math.abs(c.position.z - p.z), detras: Math.abs(c.position.x - p.x) };
        }, i);
        ok(r.detras > 1.5 && r.lado < 0.6, `nicho ${i}: la cámara mira de lado ${JSON.stringify(r)}`);
        r.nombre && ok(r.vacio ? /Hueco libre/.test(r.boton) : r.boton.includes(r.nombre), `nicho ${i}: el botón es de otro ${JSON.stringify(r)}`);
        n.push(`${i} ${r.nombre ?? `—`}/${r.boton}`);
      }
      return n.join(`, `);
    },
  },
  {
    id: `panteon-redondo`,
    nombre: `Panteón redondo: cada botón es de su nicho, se da la vuelta entera y se vuelve al de siempre`,
    async run(d) {
      await d.evaluar(() => Evergrove.galeria.entra());
      await d.esperar(1500);
      const n = [];
      for (const i of [1, 23, 300, 585]) {
        await d.evaluar((i) => Evergrove.api.pantheon.go(1, i), i);
        await d.esperar(1200);
        const r = await d.evaluar((i) => {
          const e = Evergrove.api.pantheon.list()[i],
            p = Evergrove.player();
          return { nombre: e.name, vacio: e.empty, boton: document.querySelector(`.action`)?.textContent ?? ``, d: Math.hypot(e.x - p.x, e.z - p.z), dentro: Evergrove.galeria.sala.puede(p.x, p.z) };
        }, i);
        ok(r.dentro && r.d < 2.2, `nicho ${i}: no deja delante ${JSON.stringify(r)}`);
        ok(r.vacio ? /Hueco libre/.test(r.boton) : r.boton.includes(r.nombre), `nicho ${i}: el botón es de otro ${JSON.stringify(r)}`);
        n.push(r.boton);
      }
      const r = await d.evaluar(async () => {
        const S = Evergrove.galeria.sala;
        let cortes = 0;
        for (let a = 0; a < 6.283; a += 0.02) S.puede(Math.sin(a) * 8, Math.cos(a) * 8) || cortes++;
        const antes = Evergrove.api.pantheon.list().length;
        Evergrove.galeria.cambia(!1);
        await new Promise((k) => setTimeout(k, 1500));
        return { cortes, antes, despues: Evergrove.api.pantheon.list().length, suelto: !Evergrove.galeria.piso, fuera: S.puede(0, 0) || S.puede(12, 0) };
      });
      ok(r.cortes === 0 && !r.fuera, `la vuelta tiene cortes ${JSON.stringify(r)}`);
      ok(r.antes === 588 && r.despues === 532 && r.suelto, `al volver al de siempre ${JSON.stringify(r)}`);
      return n.join(`, `);
    },
  },
  {
    id: `lapidas-talladas`,
    nombre: `Lápidas talladas: los tres modelos se levantan con todas las especies y piedras, y salen al crear`,
    async run(d) {
      const r = await d.evaluar(() => {
        const E = Evergrove,
          mal = [];
        let max = 0,
          n = 0;
        const base = E.api.lv.lapida({ name: `Lúa`, species: `Perro`, design: `stone`, epitaph: `Hola`, look: { material: `granito` }, offerings: [], photos: [], plot: `x` });
        const cuenta = (f) => { let m = 0; f.traverse((o) => o.geometry && m++); return m; };
        for (const design of E.lapidas.modelos)
          for (const [i, species] of [`Perro`, `Gata`, `Coneja`, `Canario`, `Pez`, `Tortuga`, `Hámster`, `Caballo`, `Iguana`].entries()) {
            const f = E.api.lv.lapida({ name: i % 2 ? `Lúa` : `Maximiliano Fernández de la Vega`, species, design, epitaph: `Siempre a nuestro lado`, look: { material: [`arenisca`, `noche`, `jade`][i % 3] }, offerings: [], photos: [], plot: `x` });
            n++;
            max = Math.max(max, cuenta(f));
            f.traverse((o) => { const p = o.geometry?.attributes?.position; if (p) for (let k = 0; k < p.count * 3; k++) if (!Number.isFinite(p.array[k])) { mal.push(design + species); break; } });
          }
        return { mal, n, max, base: cuenta(base) };
      });
      ok(!r.mal.length && r.n === 27, `geometría rota ${JSON.stringify(r)}`);
      ok(r.max <= r.base, `gasta más piezas que la de siempre ${JSON.stringify(r)}`);
      return `${r.n} lápidas, ${r.max} piezas como mucho (la de siempre, ${r.base})`;
    },
  },
  {
    id: `razas`,
    nombre: `Razas: todas se dibujan bien, y al crear se guardan la raza, cada ojo y su retrato`,
    async run(d) {
      const r = await d.evaluar(() => {
        const E = Evergrove,
          M = E.mascota,
          Z = E.razas,
          mal = [],
          n = {};
        for (const [sp, l] of Object.entries(Z.RAZAS)) {
          n[sp] = l.length;
          new Set(l.map((x) => x.n)).size === l.length || mal.push(`repetidas ` + sp);
          for (const [i, x] of l.entries()) {
            if (!x.look) continue;
            const c = M.clean(x.look);
            for (const k of [`size`, `build`, `ears`, `tail`, `coat`, `pattern`, `eyes`, `eye2`, `muzzle`, `legs`]) c[k] === x.look[k] || mal.push(`${x.n}: ${k}`);
            String(c.colors) === String(x.look.colors) || mal.push(x.n + `: colores`);
            if (i % 9) continue; // y de cada nueve, una se levanta entera con todos sus detalles
            const f = M.build({ ...c, eyes: `azules`, eye2: `marrones`, marks: Object.keys(M.DETALLES) }, E.api.lv.uniforms(), x.n);
            f.animate(1, 1, 0.5, 0.5, !1);
            f.root.traverse((o) => { const p = o.geometry?.attributes?.position; if (p) for (let k = 0; k < p.count * 3; k++) if (!Number.isFinite(p.array[k])) { mal.push(x.n + `: geometría`); break; } });
            M.dispose(f.root);
          }
        }
        const viejo = M.clean({ species: `perro`, eyes: `distintos` });
        return { mal, n, busca: Z.busca(`perro`, `huski sib`).length + `/` + Z.busca(`perro`, `sib husky`)[0]?.n, viejo: viejo.eyes + `/` + viejo.eye2, textos: [Z.texto({ species: `Perro`, breed: `Husky siberiano` }), Z.texto({ species: `Pájaro`, breed: `Canario` }), Z.texto({ species: `Gato` })].join(`|`) };
      });
      ok(!r.mal.length, `razas mal: ${r.mal.slice(0, 8).join(` · `)}`);
      ok(r.n.perro >= 100 && Object.values(r.n).reduce((a, b) => a + b) > 600, `faltan razas ${JSON.stringify(r.n)}`);
      ok(r.busca === `0/Husky siberiano` && r.viejo === `azules/ambar` && r.textos === `Perro · Husky siberiano|Canario|Gato`, JSON.stringify(r));
      const pulsa = (t) => d.evaluar((t) => { const b = [...document.querySelectorAll(`dialog[open] button`)].find((b) => b.textContent.trim() === t); b?.click(); return !!b; }, t);
      const antes = await d.evaluar(() => (Evergrove.crear(), Evergrove.api.memorials.mine().map((m) => m.id)));
      await d.esperar(300);
      await d.evaluar(() => { const i = document.querySelector(`.lv-crea input`); i.value = `Proba`; i.oninput(); });
      for (const t of [`Siguiente`, `Husky siberiano`, `Siguiente`, `Ojo izquierdo`, `Marrones`, `Detalles`, `Canas en el hocico`, `Siguiente`, `Siguiente`, `Donde estoy`, `Crear su recuerdo`]) {
        ok(await pulsa(t), `no está el botón «${t}»`);
        await d.esperar(200);
      }
      const m = await d.evaluar((antes) => {
        const m = Evergrove.api.memorials.mine().find((m) => !antes.includes(m.id));
        return m && { b: m.breed, e: m.aspecto?.eyes, z: m.aspecto?.eye2, k: String(m.aspecto?.marks), s: m.species, i: String(m.image).slice(0, 16), l: Evergrove.mascota.load(m)?.eye2 };
      }, antes);
      ok(m?.b === `Husky siberiano` && m.s === `Perro` && m.e === `azules` && m.z === `marrones` && m.k === `canas` && m.l === `marrones`, `no se guarda bien ${JSON.stringify(m)}`);
      return `${Object.values(r.n).reduce((a, b) => a + b)} razas; ojos ${m.e} y ${m.z}; retrato ${m.i}`;
    },
  },
  {
    id: `panteon-elegir`,
    nombre: `Panteón: tocar un hueco libre, crear ahí su recuerdo y que no tenga tumba fuera`,
    async run(d) {
      const r = await d.evaluar(async () => {
        const E = Evergrove,
          M = E.api.memorials,
          V = E.api.pantheon,
          o = {};
        E.recuerdos.rpcPublico = async (fn, a) => {
          if (fn === `eg_nicho_libre`) throw new Error(`Could not find the function public.eg_nicho_libre`);
          return [];
        };
        await E.panteon.comprueba();
        o.sinServidor = E.panteon.listo(); // con un servidor de antes no se ofrece
        E.recuerdos.rpcPublico = async (fn, a) => (fn === `eg_nicho_libre` ? [{ nicho: a.p_quiero ?? 0, abiertos: 1764 }] : fn === `eg_nicho_reservados` ? [200] : []);
        await E.panteon.comprueba();
        o.listo = E.panteon.listo();
        E.galeria.entra();
        return o;
      });
      ok(r.sinServidor === !1 && r.listo, JSON.stringify(r));
      await d.esperar(2500);
      const pulsa = (t) => d.evaluar((t) => { const b = [...document.querySelectorAll(`dialog[open] button`)].findLast((b) => b.textContent.trim() === t); b?.click(); return !!b; }, t);
      const i = await d.evaluar(() => {
        const V = Evergrove.api.pantheon,
          n = V.list().find((n) => n.empty && !n.reservado && n.i > 20);
        (V.pick(n.i), V.open(n.i));
        return { i: n.i, r: V.list()[200].reservado };
      });
      ok(i.r === !0, `el reservado no sale como tal`);
      ok(await pulsa(`Crear su recuerdo aquí`), `no ofrece crear en el hueco`);
      await d.esperar(200);
      await d.evaluar(() => { const i = document.querySelector(`.lv-crea input`); i.value = `Brisa`; i.oninput(); });
      for (const t of [`Siguiente`, `Siguiente`, `Siguiente`, `Siguiente`, `Crear su recuerdo`]) {
        ok(await pulsa(t), `no está «${t}»`);
        await d.esperar(200);
      }
      const q = await d.evaluar(async (i) => {
        const E = Evergrove,
          M = E.api.memorials,
          m = M.mine().find((m) => m.name === `Brisa`),
          n = E.api.pantheon.list()[i];
        const o = { nicho: m?.nicho, pared: n.name, mio: n.familia, fuera: M.spots().some((s) => s.id === m?.id), mapa: E.api.mapState?.()?.points.some((p) => p.label === `Brisa`) ?? !1, donde: E.panteon.donde(m?.id) };
        const id2 = await E.panteon.pon({ name: `Bruno`, species: `Gato` });
        o.junto = M.get(id2).nicho;
        // uno de fuera se lleva dentro y deja su sitio
        E.api.go(`home`);
        await new Promise((k) => setTimeout(k, 50));
        return o;
      }, i.i);
      ok(q.nicho === i.i && q.pared === `Brisa` && q.mio && !q.fuera && !q.mapa && /^Panteón · Piso 1 · Nicho/.test(q.donde), JSON.stringify(q));
      ok(q.junto === i.i + 1, `la segunda no queda al lado: ${q.junto}`);
      await d.esperar(1500);
      const f = await d.evaluar(async () => {
        const M = Evergrove.api.memorials,
          id = M.add({ name: `Fora`, species: `Perro`, design: `antigua`, look: {} }),
          a = M.spots().some((s) => s.id === id);
        await Evergrove.panteon.pon(M.get(id));
        return { id: !!id, a, b: M.spots().some((s) => s.id === id), n: Number.isInteger(M.get(id).nicho), uno: M.mine().filter((m) => m.name === `Fora`).length };
      });
      ok(f.id && f.a && !f.b && f.n && f.uno === 1, `no se muda bien ${JSON.stringify(f)}`);
      return `${q.donde}; la segunda, al lado`;
    },
  },
  {
    id: `girar-lapida`,
    nombre: `Girar la lápida: al elegir el sitio y cuando ya está puesta`,
    async run(d) {
      const mira = () =>
        d.evaluar(() => {
          let y = null;
          Evergrove.api.lv.scene().traverse((e) => e.name === `Elegir sitio` && (y = e.rotation.y));
          return { oculta: document.querySelector(`.lv-girar`).hidden, y };
        });
      const toca = (i, n) => d.evaluar(([i, n]) => { for (; n--; ) document.querySelectorAll(`.lv-gira`)[i].dispatchEvent(new MouseEvent(`click`, { bubbles: !0, detail: 0 })); }, [i, n]);
      const r = { antes: (await mira()).oculta };
      await d.evaluar(() => Evergrove.api.placeStone());
      await d.esperar(1200);
      const a = await mira();
      r.eligiendo = !a.oculta;
      await toca(1, 2);
      await d.esperar(600);
      r.giro = (await mira()).y - a.y;
      await d.evaluar(() => Evergrove.api.placeStone());
      await d.esperar(1200);
      r.cancelada = (await mira()).oculta;
      const q = await d.evaluar(() => {
        const M = Evergrove.api.memorials,
          id = M.add({ name: `Proba`, species: `Perro`, design: `antigua`, look: {} });
        globalThis.__giros = 0;
        Evergrove.bus.on(`recuerdo:girado`, (e) => e.id === id && globalThis.__giros++);
        const y = M.spots().find((s) => s.id === id).yaw;
        Evergrove.girar(id);
        return { id, y };
      });
      await toca(0, 3);
      await d.evaluar(() => new Promise((k) => setTimeout(k, 1000)));
      const f = await d.evaluar((id) => {
        const y = Evergrove.api.memorials.spots().find((s) => s.id === id).yaw;
        [...document.querySelectorAll(`.lv-girar button`)].at(-1).click();
        Evergrove.api.memorials.vecinos.drop(id);
        return { y, avisos: globalThis.__giros, fin: document.querySelector(`.lv-girar`).hidden };
      }, q.id);
      Object.assign(r, { puesta: Math.atan2(Math.sin(f.y - q.y), Math.cos(f.y - q.y)), avisos: f.avisos, fin: f.fin });
      ok(r.antes && r.eligiendo && r.cancelada && r.fin, `la barra no aparece o no se va ${JSON.stringify(r)}`);
      ok(Math.abs(r.giro - Math.PI / 6) < 0.02, `la silueta no gira ${JSON.stringify(r)}`);
      ok(Math.abs(r.puesta + Math.PI / 4) < 0.01 && r.avisos === 1, `la lápida puesta no gira bien ${JSON.stringify(r)}`);
      return JSON.stringify(r);
    },
  },
  {
    id: `elegir-nicho`,
    nombre: `Panteón: se recorre la columna entera con los botones y el teclado, y se abre el elegido`,
    async run(d) {
      const n = [];
      for (const redondo of [!0, !1]) {
        await d.evaluar((r) => { Evergrove.galeria.cambia(r); Evergrove.api.pantheon.state() || Evergrove.api.pantheon.enter({ land: `oak`, level: 1 }); Evergrove.api.pantheon.go(1, 135); }, redondo);
        await d.esperar(1500);
        const mira = () => d.evaluar(() => ({ i: Evergrove.api.pantheon.cerca()?.i, y: Evergrove.api.pantheon.cerca()?.y, t: document.querySelector(`.lv-nichos span`).textContent, oculta: document.querySelector(`.lv-nichos`).hidden, boton: document.querySelector(`.action`)?.textContent ?? ``, nombre: Evergrove.api.pantheon.cerca()?.name, vacio: Evergrove.api.pantheon.cerca()?.empty }));
        const da = (k) => d.evaluar((k) => { const b = document.querySelectorAll(`.lv-nicho-f`)[k]; for (let i = 0; i < 9 && !b.disabled; i++) b.click(); }, k);
        await da(0);
        await d.esperar(400);
        const abajo = await mira();
        await da(1);
        await d.esperar(400);
        const arriba = await mira(),
          filas = redondo ? 7 : 5;
        ok(!abajo.oculta && abajo.t === `1 / ${filas}` && arriba.t === `${filas} / ${filas}`, `no recorre la columna ${JSON.stringify([abajo, arriba])}`);
        ok(arriba.y > abajo.y + 2, `arriba no está más arriba ${JSON.stringify([abajo, arriba])}`);
        ok(arriba.vacio ? /Hueco libre/.test(arriba.boton) : arriba.boton.includes(arriba.nombre), `el botón no es del elegido ${JSON.stringify(arriba)}`);
        await d.evaluar(() => window.dispatchEvent(new KeyboardEvent(`keydown`, { code: `KeyZ` })));
        await d.esperar(400);
        ok((await mira()).t === `${filas - 1} / ${filas}`, `la tecla Z no baja`);
        const v = await d.evaluar(() => { const P = Evergrove.api.pantheon, q = P.list().find((e) => !e.empty); P.open(q.i); return new Promise((k) => setTimeout(() => { const r = { t: document.querySelector(`dialog[open] h2`)?.textContent, nombre: q.name, lapida: !!document.querySelector(`dialog[open] .lv-memo canvas`), iguales: new Set([...document.querySelectorAll(`.lv-memo-b`)].map((b) => b.offsetWidth)).size }; Evergrove.ui.close(); k(r); }, 300)); });
        ok(v.t === v.nombre && v.lapida, `la ficha no enseña su lápida ${JSON.stringify(v)}`);
        n.push(arriba.t);
      }
      await d.evaluar(() => Evergrove.galeria.cambia(!0));
      return n.join(`, `);
    },
  },
];
