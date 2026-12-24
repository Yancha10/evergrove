// Sentarse en sillas, taburetes, sofás y bancos
// ------------------------------------------------------------------------------
// Cualquier asiento libre del mundo sirve para sentarse: las sillas de las casas y de los
// bares, los taburetes de la barra, los sofás y sillones, los bancos de las iglesias y del
// coro, las sillas blancas de la terraza del Bar Rocha y los bancos de granito de las aldeas.
// En un bar, al sentarse se elige qué tomar (café, cerveza, vino, whisky, Coca-Cola…) y el
// paseante se lo va tomando con calma. En el banco de una iglesia se puede rezar, recordar a tu
// mascota, encender una vela o quedarse en silencio.
// Otros plugins añaden asientos con Evergrove.bancos (bancos fijos: [x, y del asiento, z, hacia
// dónde mira, gato, { fijo: tiene respaldo, bar }]) o con Evergrove.asientosDe (funciones que
// devuelven los de ese momento).
//
// Cómo encuentra los asientos (sin tocar cómo se dibujan):
//   · Los muebles del juego se dibujan con el «constructor de formas» (lv.pet.Shape). Este
//     plugin mira, al dibujar, las piezas con la medida exacta de un asiento (el asiento de
//     una silla, el cojín de un sofá, el tablero de un banco de iglesia...) y apunta dónde
//     quedan y hacia dónde miran. Así vale también para los cuartos nuevos de otros plugins
//     que usen las mismas piezas (por ejemplo «interiores»).
//   · Los bancos de aldea los apunta aldea-detalle.js en Evergrove.bancos (una línea).
//   · Gancho en el juego (`uj` en src/evergrove.js): `Evergrove._asiento(posición, zona)`
//     devuelve el banco donde se sienta el paseante (o nada, y sigue lo de siempre). El juego
//     ya sabía sentar a la figura en un banco; aquí solo se le dice dónde está el asiento.
// «Libre» quiere decir que no hay otro paseante sentado ahí ni un gato dormido.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  if (!E) return;

  E.use({
    id: `sentarse`,
    setup(E) {
      const lv = E.api?.lv,
        T = E.three(),
        ui = E.ui;
      const Shape = lv?.pet?.Shape;
      if (!lv || !T || !Shape?.prototype?.box || !Shape.prototype.build || !E.actions) return;

      // ================= Asientos =================
      // Cada asiento: { x, y, z } punto central del asiento (arriba del todo), yaw hacia donde
      // mira quien se sienta (0 = +z), kind, y además bar (es de un bar), free (sin respaldo:
      // se mira hacia donde se venía), side (banco sin respaldo: se puede mirar a los dos lados).
      const near = (a, b, t = 0.012) => Math.abs(a - b) <= t,
        plain = (r) => !r || (Array.isArray(r) && r.every((v) => Math.abs(v) < 1e-6)),
        txt = (c) => (typeof c === `string` ? c.toLowerCase() : ``);
      const v3 = new T.Vector3(),
        d3 = new T.Vector3();
      function mark(b, x, y, z, dir, kind, extra) {
        v3.set(x, y, z).applyMatrix4(b.frame);
        d3.set(0, 0, dir).transformDirection(b.frame);
        (b.__lvAsientos ??= []).push({ x: v3.x, y: v3.y, z: v3.z, yaw: Math.atan2(d3.x, d3.z), kind, ...extra });
      }
      const SUELTOS = [
        [1.9, 0.07, 0.5, 0.45, 3, 1, `banco`], // escaño de la cocina de leña
        [0.9, 0.44, 0.5, 0.22, 1, 1, `banco`], // piedra junto a la lumbre
        [0.5, 0.08, 0.48, 0.5, 1, 1, `silla`], // silla de oficina
        [0.5, 0.06, 0.45, 0.5, 1, 1, `silla`], // mecedora de la galería
        [2.6, 0.06, 0.3, 0.44, 4, 0, `banco`], // mesa larga de la rectoral
        [3, 0.08, 0.34, 0.46, 4, 0, `banco`], // mesa de la familia
        [0.85, 0.16, 0.8, 0.5, 1, -1, `sofa`], // sillón de lectura
        [1, 0.5, 0.9, 0.35, 1, 1, `sofa`], // sillones de la biblioteca
        [0.9, 0.08, 0.4, 0.3, 2, -1, `banco`], // banqueta del piano
      ];
      const PEW = new Set([`#4a3426`, `#7a5a3d`]);
      function onBox(b, c, s, col, r) {
        if (!Array.isArray(c) || !Array.isArray(s) || !plain(r)) return;
        // silla de madera (las de las casas, los bares y los cuartos de «interiores»)
        if (near(s[0], 0.46, 0.02) && near(s[1], 0.06, 0.01) && near(s[2], 0.46, 0.02) && near(c[1], 0.46, 0.03)) return mark(b, c[0], c[1] + s[1] / 2, c[2], 1, `silla`);
        // silla blanca de plástico de la terraza del Bar Rocha
        if (near(s[0], 0.46, 0.02) && near(s[1], 0.04, 0.01) && near(s[2], 0.44, 0.02) && near(c[1], 0.44, 0.02)) return mark(b, c[0], c[1] + s[1] / 2, c[2], 1, `silla`, { bar: 1 });
        // banco de iglesia o del coro: tres (o dos) sitios a lo largo del tablero, mirando al altar (-z)
        if (near(s[1], 0.07, 0.01) && s[2] >= 0.37 && s[2] <= 0.45 && s[0] >= 1.8 && s[0] <= 3.4 && PEW.has(txt(col))) {
          const n = Math.max(2, Math.round(s[0] / 1.05));
          for (let k = 0; k < n; k++) mark(b, c[0] - s[0] / 2 + (s[0] / n) * (k + 0.5), c[1] + s[1] / 2, c[2] - 0.02, -1, `banco`, { pew: 1 });
          return;
        }
        // bancos de madera de tres tablas: el de las lápidas, el de Acevedo… (cuenta la tabla de en medio)
        if ((near(s[0], 1.6, 0.01) && near(s[1], 0.08) && near(s[2], 0.12) && near(c[1], 0.5) && near(c[2], 0.04, 0.02)) || (near(s[0], 1.7, 0.01) && near(s[1], 0.05) && near(s[2], 0.13) && near(c[2], 0.05, 0.02))) {
          for (const e of [-0.42, 0.42]) mark(b, c[0] + e, c[1] + s[1] / 2, c[2], 1, `banco`);
          return;
        }
        // muebles sueltos de los cuartos: [ancho, alto, fondo, altura, plazas, lado, tipo]
        for (const [w, h, f, y, n, dir, kind] of SUELTOS) {
          if (!near(s[0], w) || !near(s[1], h, 0.006) || !near(s[2], f) || !near(c[1], y, 0.02)) continue;
          // los bancos corridos de una mesa miran a la mesa
          const d = dir || (c[2] > 0 ? -1 : 1);
          for (let k = 0; k < n; k++) mark(b, c[0] - s[0] / 2 + (s[0] / n) * (k + 0.5), c[1] + s[1] / 2, c[2], d, kind);
          return;
        }
        // cojín de sofá o de sillón
        if (near(s[1], 0.14, 0.012) && near(s[2], 0.72, 0.02) && near(c[1], 0.5, 0.02) && s[0] >= 0.35 && s[0] <= 0.95) return mark(b, c[0], c[1] + s[1] / 2, c[2] - 0.04, 1, `sofa`);
      }
      function onOval(b, c, s, col, r) {
        if (!Array.isArray(c) || !Array.isArray(s) || !plain(r)) return;
        // taburete de la barra de un bar: se mira a la barra (-z)
        if (near(s[0], 0.21) && near(s[1], 0.05, 0.01) && near(s[2], 0.21) && near(c[1], 0.78, 0.02) && txt(col) === `#7a2a2a`) mark(b, c[0], c[1] + s[1], c[2], -1, `taburete`, { bar: 1 }); // (el óvalo mide su radio)
      }
      function onPole(b, a, z, r1, r2) {
        // puf de la casa de la música
        if (Array.isArray(a) && Array.isArray(z) && near(a[1], 0, 1e-6) && near(z[1], 0.35) && near(r1, 0.28) && near(r2, 0.28)) return mark(b, a[0], z[1], a[2], 1, `taburete`, { free: 1 });
        // taburete redondo de tres patas («interiores»)
        if (Array.isArray(a) && Array.isArray(z) && near(a[1], 0.42) && near(z[1], 0.48) && near(r1, 0.18) && near(r2, 0.18) && near(a[0], z[0], 1e-6) && near(a[2], z[2], 1e-6)) mark(b, a[0], z[1], a[2], 1, `taburete`, { free: 1 });
      }
      const refs = new Set(); // WeakRef de las mallas que llevan asientos
      const P = Shape.prototype;
      if (!P.__lvSentarse) {
        P.__lvSentarse = !0;
        const box = P.box,
          oval = P.oval,
          pole = P.pole,
          build = P.build;
        P.box = function (c, s, col, r) {
          const out = box.apply(this, arguments);
          try {
            onBox(this, c, s, col, r);
          } catch {}
          return out;
        };
        P.oval = function (c, s, col, r) {
          const out = oval.apply(this, arguments);
          try {
            onOval(this, c, s, col, r);
          } catch {}
          return out;
        };
        P.pole = function (a, z, r1, r2) {
          const out = pole.apply(this, arguments);
          try {
            onPole(this, a, z, r1, r2);
          } catch {}
          return out;
        };
        P.build = function () {
          const m = build.apply(this, arguments);
          try {
            const L = this.__lvAsientos;
            if (L?.length && m?.isObject3D) {
              // En un cuarto con taburetes de barra, todas sus sillas son del bar.
              if (L.some((s) => s.bar)) for (const s of L) s.bar = 1;
              m.userData.lvAsientos = L;
              refs.add(new WeakRef(m));
            }
          } catch {}
          return m;
        };
      }
      // Lo que ya estaba dibujado al arrancar (o copiado de otra malla) se busca en la escena.
      function scan(scene) {
        const have = new Set();
        for (const r of refs) {
          const m = r.deref();
          m ? have.add(m) : refs.delete(r);
        }
        scene?.traverse?.((o) => o.userData?.lvAsientos && !have.has(o) && refs.add(new WeakRef(o)));
      }
      E.bus.on(`scene`, (s) => (scan(s), (cache.t = -1)));
      let lastScan = 0;

      // Asientos de este momento, en coordenadas del mundo (se recalcula cada 0,25 s).
      let cache = { t: -1, list: [] };
      const inScene = (o, scene) => {
        for (; o; o = o.parent) {
          if (o.visible === !1) return !1;
          if (o === scene) return !0;
        }
        return !1;
      };
      const bancos = new Map(); // bancos de aldea ya convertidos en asientos
      function aldea() {
        const B = E.bancos;
        if (!B?.length || bancos.size === B.length) return;
        for (const [x, y, z, yaw, gato, mas] of B) {
          const k = `${x.toFixed(1)},${z.toFixed(1)}`;
          if (bancos.has(k)) continue;
          // banco de granito de 1,8 m sin respaldo: dos sitios; si duerme un gato, en el lado +x no
          const ax = Math.cos(yaw),
            az = -Math.sin(yaw),
            n = Math.atan2(Math.sin(yaw), Math.cos(yaw));
          const s = [-0.45, 0.45].filter((o) => !(gato && o > 0)).map((o) => ({ x: x + ax * o, y, z: z + az * o, yaw: n, kind: `banco`, ...(mas?.fijo ? {} : { side: 1 }), ...(mas?.bar ? { bar: 1 } : {}), aldea: 1 }));
          bancos.set(k, s);
        }
      }
      function seats() {
        const now = performance.now();
        if (now - cache.t < 250) return cache.list;
        const scene = lv.scene(),
          p = E.player(),
          list = [];
        // se vuelve a mirar la escena de vez en cuando (más a menudo si aún no hay asientos)
        if (now - lastScan > (refs.size ? 2000 : 500)) ((lastScan = now), scan(scene));
        for (const r of refs) {
          const m = r.deref();
          if (!m) {
            refs.delete(r);
            continue;
          }
          if (!inScene(m, scene)) continue;
          m.updateWorldMatrix?.(!0, !1);
          for (const s of m.userData.lvAsientos) {
            v3.set(s.x, s.y, s.z).applyMatrix4(m.matrixWorld);
            d3.set(Math.sin(s.yaw), 0, Math.cos(s.yaw)).transformDirection(m.matrixWorld);
            list.push({ ...s, x: v3.x, y: v3.y, z: v3.z, yaw: Math.atan2(d3.x, d3.z) });
          }
        }
        if (p && p.space === `earth` && !p.inside) {
          aldea();
          for (const s of bancos.values()) for (const q of s) Math.abs(q.x - p.x) < 40 && Math.abs(q.z - p.z) < 40 && list.push(q);
        }
        // los de otros plugins y los bancos del propio juego (Valle do Roble y santuarios), con dos sitios
        for (const f of E.asientosDe ?? [])
          try {
            list.push(...(f(p) ?? []));
          } catch {}
        if (p && !p.deck) for (const q of lv.bancos?.() ?? []) for (const e of [-0.51, 0.51]) list.push({ x: q.x + Math.cos(q.yaw) * e, y: q.y + BENCH, z: q.z - Math.sin(q.yaw) * e, yaw: q.yaw, kind: `banco` });
        // los taburetes de bellota de la plaza del hormiguero
        if (p?.inside && p.interior === `realm`) for (const [x, y, z, yaw] of E.hormiguero ?? []) list.push({ x, y, z, yaw, kind: `taburete`, free: 1 });
        // los bancos del andén del tren de estrellas
        if (p && p.space === `earth` && !p.inside && !p.deck) list.push(...(E.tren?.asientos ?? []));
        cache = { t: now, list };
        return list;
      }

      // ================= Libre u ocupado =================
      const ROOT = 0.235, // la figura sentada queda 23,5 cm por delante del centro del asiento
        BENCH = 0.58; // altura del banco para el que está hecha la postura de sentarse
      const rootOf = (s, yaw = s.yaw) => [s.x + Math.sin(yaw) * ROOT, s.z + Math.cos(yaw) * ROOT];
      // Paseantes de otros dispositivos que están sentados (su figura queda en el asiento).
      const sitters = () => (E.api?.stats?.()?.guests ?? []).filter((q) => q.gesture === `sit` && Array.isArray(q.p));
      function taken(s, g) {
        for (const q of g) {
          const [x, , z] = q.p;
          if (Math.hypot(x - s.x, z - s.z) < 0.42) return !0;
          if (s.free || s.side) {
            for (const yaw of [s.yaw, s.yaw + Math.PI]) {
              const [rx, rz] = rootOf(s, yaw);
              if (Math.hypot(x - rx, z - rz) < 0.3) return !0;
            }
          } else {
            const [rx, rz] = rootOf(s);
            if (Math.hypot(x - rx, z - rz) < 0.3) return !0;
          }
        }
        return !1;
      }
      const reach = (s) => (s.pew ? 2.6 : s.kind === `banco` ? 1.9 : 1.75);
      function nearest(pos, free) {
        let best = null,
          bd = 1 / 0;
        const g = free ? sitters() : [];
        for (const s of seats()) {
          const h = s.y - pos.y;
          if (h < 0.15 || h > 1.25) continue; // el asiento está en este piso
          const d = Math.hypot(s.x - pos.x, s.z - pos.z);
          if (d > reach(s) || d >= bd) continue;
          if (g.length && taken(s, g)) continue;
          ((best = s), (bd = d));
        }
        return best ? { s: best, d: bd } : null;
      }
      // Hacia dónde se sienta: con respaldo, hacia donde mira el asiento; sin respaldo, hacia
      // el lado desde el que se llega (como quien se da la vuelta y se sienta).
      function facing(s, pos) {
        if (s.free) return Math.atan2(pos.x - s.x, pos.z - s.z);
        if (s.side) {
          const dot = Math.sin(s.yaw) * (pos.x - s.x) + Math.cos(s.yaw) * (pos.z - s.z);
          return dot >= 0 ? s.yaw : s.yaw + Math.PI;
        }
        return s.yaw;
      }
      // El juego sienta a la figura en el lado izquierdo o derecho de un banco de 2 plazas
      // (±0,51 m del centro, según por dónde llegue) y 0,235 m hacia delante. Se le da un
      // «centro» desplazado para que ese hueco caiga justo en el asiento elegido.
      const up = new T.Vector3(0, 1, 0);
      function bench(s, pos) {
        const yaw = s.yaw,
          c = Math.cos(yaw),
          n = Math.sin(yaw),
          [tx, tz] = rootOf(s),
          ty = s.y - BENCH,
          xl = (pos.x - tx) * c - (pos.z - tz) * n,
          sx = xl > -0.51 ? 0.51 : -0.51;
        return {
          center: new T.Vector3(tx - (sx * c + ROOT * n), ty, tz - (-sx * n + ROOT * c)),
          rotation: new T.Quaternion().setFromAxisAngle(up, yaw),
          reach: 9,
          lvAsiento: s,
        };
      }
      let chosen = null,
        chosenAt = 0,
        seat = null; // asiento en el que está sentado el paseante (o null)
      // En un planeta «arriba» cambia de un punto a otro: el banco lleva su giro completo.
      const planetas = (z, q = z === `vega` ? `star` : z) => (q && lv.bancoPlaneta?.(q) ? [lv.bancoPlaneta(q), ...(E.asientosPlaneta?.[q] ?? [])] : []);
      function planeta(p, z = p.space) {
        let best = null;
        for (const b of planetas(z)) {
          const d = b.center.distanceTo(v3.set(p.x, p.y, p.z));
          if (d < 2.3 && (!best || d < best.d)) best = { b, d };
        }
        if (!best) return null;
        // dos plazas: si ya hay alguien en las dos, no se ofrece
        const g = sitters().filter((q) => d3.set(q.p[0], q.p[1], q.p[2]).distanceTo(best.b.center) < 1).length;
        return g < 2 ? { s: { planeta: best.b, kind: `banco`, x: best.b.center.x, y: best.b.center.y, z: best.b.center.z, yaw: 0 }, d: best.d } : null;
      }
      E._asiento = (pos, zone) => {
        if (!pos || !Number.isFinite(pos.x)) return;
        if (planetas(zone).length) {
          const f = planeta(pos, zone);
          if (!f) return;
          const me = E.player();
          me && Math.hypot(me.x - pos.x, me.y - pos.y, me.z - pos.z) < 0.05 && (seat = f.s);
          return { ...f.s.planeta, reach: 9, lvAsiento: f.s };
        }
        const me = E.player(),
          mine = !!me && Math.abs(me.x - pos.x) < 0.02 && Math.abs(me.z - pos.z) < 0.02;
        let s = null;
        if (mine && chosen && performance.now() - chosenAt < 2500) s = chosen;
        else {
          const f = nearest(pos, mine);
          f && (s = { ...f.s, yaw: facing(f.s, pos) });
        }
        if (!s) return;
        mine && (seat = s);
        return bench(s, pos);
      };

      // ================= Botón «Sentarse» =================
      const sitting = () => E.api?.location?.()?.gesture === `sit`;
      let hint = { t: -1, f: null };
      function here(p) {
        const now = performance.now();
        // volando, en el catamarán o en marcha (andando deprisa o en bici) no se ofrece
        if (now - hint.t > 200) hint = { t: now, f: p.flying || (E.api?.location?.()?.s ?? 0) > 0.6 ? null : (planeta(p) ?? nearest(p, !0)) };
        return hint.f;
      }
      function sit(p) {
        const f = planeta(p) ?? nearest(p, !0);
        if (!f) return;
        if (f.s.planeta) return ((chosen = null), (seat = f.s), sitting() || lv.gesture(`sit`));
        ((chosen = { ...f.s, yaw: facing(f.s, p) }), (chosenAt = performance.now()), (seat = chosen));
        // si ya estaba sentado en el suelo, primero se levanta y luego se sienta en el asiento
        if (sitting()) (lv.gesture(`sit`), setTimeout(() => sitting() || lv.gesture(`sit`), 150));
        else lv.gesture(`sit`);
      }
      function stand() {
        sitting() && lv.gesture(`sit`); // el mismo gesto, otra vez, levanta
      }
      E.actions.add({
        id: `sentarse`,
        radius: 2.6,
        label: () => (seat && sitting() ? `Levantarse` : `Sentarse`),
        distance: (p) => {
          if (seat && sitting()) return 0.5;
          const f = here(p);
          return f ? Math.min(f.d, reach(f.s) - 0.05) : 1 / 0;
        },
        run: (p) => (seat && sitting() ? stand() : sit(p)),
      });
      // Para las pruebas y para otros plugins.
      E.sentarse = {
        seats: () => seats().map((s) => ({ ...s })),
        nearest: (p = E.player()) => nearest(p, !0)?.s ?? null,
        seat: () => (seat && sitting() ? { ...seat } : null),
        sit: () => (E.player() ? sit(E.player()) : void 0),
        stand,
        pedir: (q) => (drink?.q === q ? sip() : drinks[q] && order(q)),
        accion: (q) => church[q] && pray(q),
        get estado() {
          return { bebida: drink?.q ?? null, iglesia: act?.q ?? null, tomando: drink ? +(clock - drink.t0).toFixed(1) : null };
        },
      };

      // ================= La figura: brazos y lo que tiene en la mano =================
      // Los brazos de la figura del paseante son dos mallas colgadas del torso en x = ±0,216.
      // El juego los mueve cada fotograma; justo antes de dibujarlos se les da la postura de
      // beber o de rezar (onBeforeRender), sin cambiar nada del juego.
      let figure = null;
      function arms() {
        const rig = E.api?.stats?.()?.rig,
          scene = lv.scene();
        if (!rig || !scene) return null;
        if (figure && figure.root.parent === scene && figure.root.position.distanceTo(v3.set(...rig)) < 0.05) return figure;
        figure = null;
        for (const o of scene.children) {
          if (o.isMesh || o.position.distanceTo(v3.set(...rig)) > 0.05) continue;
          const found = [];
          o.traverse((m) => m.isMesh && near(m.position.y, 0.349, 0.002) && near(Math.abs(m.position.x), 0.216, 0.002) && found.push(m));
          if (found.length === 2) {
            found.sort((a, b) => a.position.x - b.position.x); // [derecho, izquierdo]
            figure = { root: o, right: found[0], left: found[1] };
            break;
          }
        }
        return figure;
      }
      let pose = null; // (t) => { r: [x, z], l: [x, z] | null, tilt }
      const qa = new T.Quaternion(),
        qb = new T.Quaternion(),
        ea = new T.Vector3(),
        hp = new T.Vector3(),
        fw = new T.Vector3();
      // reloj del juego (se para si el juego va a pocos fotogramas o está en pausa)
      let clock = 0;
      function applyPose() {
        if (!pose || !figure) return;
        const k = pose(clock);
        if (k.r) ((figure.right.rotation.x = k.r[0]), (figure.right.rotation.z = k.r[1]), figure.right.updateMatrixWorld(!0));
        if (k.l) ((figure.left.rotation.x = k.l[0]), (figure.left.rotation.z = k.l[1]), figure.left.updateMatrixWorld(!0));
        if (held) {
          // el vaso va en la mano, un poco por delante de ella para que se vea, y sigue derecho
          // (algo inclinado al dar un sorbo) aunque gire el brazo
          figure.root.getWorldQuaternion(qb);
          hp.set(-0.053, -0.4, 0.07);
          figure.right.localToWorld(hp);
          hp.addScaledVector(fw.set(0, 0, 1).applyQuaternion(qb), 0.07).y -= 0.07;
          held.position.copy(figure.right.worldToLocal(hp));
          qb.multiply(qa.setFromAxisAngle(ea.set(1, 0, 0), k.tilt ?? 0));
          figure.right.getWorldQuaternion(qa);
          held.quaternion.copy(qa.invert().multiply(qb));
          held.updateMatrixWorld(!0);
        }
      }
      function hook(m) {
        if (!m || m.__lvPose) return;
        m.__lvPose = m.onBeforeRender;
        m.onBeforeRender = function () {
          applyPose();
          return m.__lvPose?.apply(this, arguments);
        };
      }
      function unhook(m) {
        if (!m || !(`__lvPose` in m)) return;
        m.onBeforeRender = m.__lvPose ?? (() => {});
        delete m.__lvPose;
      }
      function setPose(f) {
        pose = f;
        const a = arms();
        if (!a) return;
        if (f) for (const m of [a.right, a.left]) hook(m);
        else for (const m of [a.right, a.left]) unhook(m);
      }
      const ease = (x) => x * x * (3 - 2 * x);

      // ================= Bebidas =================
      const mat = new Map();
      const M = (c, o) => {
        const k = c + (o ?? ``);
        if (!mat.has(k)) mat.set(k, new T.MeshLambertMaterial(o ? { color: c, transparent: !0, opacity: o, depthWrite: !1 } : { color: c }));
        return mat.get(k);
      };
      const cyl = (rt, rb, h, c, o, y = 0, seg = 14) => {
        const m = new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg), M(c, o));
        return ((m.position.y = y + h / 2), m);
      };
      // cada vaso, por piezas: [radio arriba, radio abajo, alto, color, opacidad, altura]
      const VIDRIO = `#f4f7f6`;
      const VASOS = {
        cafe: { asa: `#f6f2ea`, vaho: 1, p: [[0.036, 0.03, 0.055, `#f6f2ea`], [0.032, 0.032, 0.004, `#7a4a2a`, , 0.048], [0.056, 0.05, 0.007, `#f6f2ea`]] },
        infusion: { asa: VIDRIO, vaho: 1, p: [[0.034, 0.03, 0.05, `#c98a2c`], [0.037, 0.032, 0.062, VIDRIO, 0.2]] },
        chocolate: { asa: `#d9e4e8`, vaho: 1, p: [[0.04, 0.034, 0.07, `#d9e4e8`], [0.036, 0.036, 0.004, `#4a2716`, , 0.066], [0.02, 0.026, 0.012, `#fbf6ec`, , 0.069]] },
        birra: { p: [[0.037, 0.031, 0.1, `#e9a21f`], [0.039, 0.037, 0.026, `#fbf6e8`, , 0.1], [0.041, 0.034, 0.128, VIDRIO, 0.18]] },
        vino: { copa: 1, p: [[0.036, 0.018, 0.034, `#7a1730`, , 0.082], [0.034, 0.02, 0.07, VIDRIO, 0.2, 0.08]] },
        whisky: { hielo: 0.034, p: [[0.036, 0.034, 0.032, `#c77a22`, , 0.008], [0.04, 0.038, 0.075, VIDRIO, 0.22]] },
        licor: { p: [[0.02, 0.016, 0.046, `#2f1a12`, , 0.006], [0.023, 0.019, 0.062, VIDRIO, 0.22]] },
        coca: { hielo: 0.112, paja: 1, limon: 1, p: [[0.034, 0.028, 0.112, `#2b130c`], [0.036, 0.034, 0.008, `#8a5a3a`, , 0.112], [0.038, 0.031, 0.14, VIDRIO, 0.18]] },
        zumo: { paja: 1, p: [[0.034, 0.029, 0.108, `#f3a01e`], [0.037, 0.031, 0.13, VIDRIO, 0.18]] },
        agua: { hielo: 0.09, p: [[0.034, 0.03, 0.09, `#bfe3ee`, 0.55], [0.037, 0.032, 0.118, VIDRIO, 0.2]] },
      };
      function cup(q) {
        const g = new T.Group(),
          d = VASOS[q];
        g.name = `Bebida en la mano`;
        for (const [a, b, h, c, o, y] of d.p) g.add(cyl(a, b, h, c, o, y ?? 0));
        if (d.copa) g.add(cyl(0.004, 0.004, 0.075, `#dfe8e8`, 0.7, 0.006, 6), cyl(0.026, 0.028, 0.005, `#dfe8e8`, 0.7));
        if (d.asa) {
          const asa = new T.Mesh(new T.TorusGeometry(0.016, 0.005, 6, 10), M(d.asa));
          (asa.position.set(0.038, 0.03, 0), (asa.rotation.y = Math.PI / 2), g.add(asa));
        }
        if (d.hielo)
          for (let i = 0; i < 3; i++) {
            const c = new T.Mesh(new T.BoxGeometry(0.021, 0.021, 0.021), M(`#eef6f8`, 0.75));
            (c.position.set(Math.cos(i * 2.1) * 0.014, d.hielo, Math.sin(i * 2.1) * 0.014), (c.rotation.y = i), g.add(c));
          }
        if (d.paja) {
          const paja = cyl(0.004, 0.004, 0.13, `#d8302f`, void 0, 0.06, 6);
          ((paja.rotation.z = 0.25), (paja.position.x = 0.012), g.add(paja));
        }
        if (d.limon) {
          const limon = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 0.004, 12), M(`#f2d24a`));
          (limon.position.set(-0.032, 0.125, 0), (limon.rotation.z = Math.PI / 2.4), g.add(limon));
        }
        g.traverse((m) => m.isMesh && ((m.castShadow = !1), (m.onBeforeRender = () => applyPose())));
        return g;
      }
      // vaho del café: tres motitas que suben despacio
      let steam = null;
      function makeSteam() {
        const pts = new T.Group();
        for (let i = 0; i < 3; i++) {
          const s = new T.Mesh(new T.SphereGeometry(0.012, 6, 4), new T.MeshBasicMaterial({ color: `#ffffff`, transparent: !0, opacity: 0.35, depthWrite: !1 }));
          ((s.userData.ph = i / 3), pts.add(s));
        }
        return pts;
      }
      const drinks = {
        cafe: { label: `Café`, line: `Un café con leche, calentito.`, fin: `Te has terminado el café.` },
        infusion: { label: `Infusión`, line: `Una manzanilla con miel.`, fin: `Te has terminado la infusión.` },
        chocolate: { label: `Chocolate`, line: `Un chocolate a la taza, bien espeso.`, fin: `Te has terminado el chocolate.` },
        birra: { label: `Cerveza`, line: `Una caña bien fría.`, fin: `Te has terminado la caña.` },
        vino: { label: `Vino`, line: `Una copa de mencía de la Ribeira Sacra.`, fin: `Te has terminado el vino.` },
        whisky: { label: `Whisky`, line: `Un whisky con hielo.`, fin: `Te has terminado el whisky.` },
        licor: { label: `Licor café`, line: `Un chupito de licor café, de la casa.`, fin: `Te has terminado el licor café.` },
        coca: { label: `Coca-Cola`, line: `Una Coca-Cola con hielo y limón.`, fin: `Te has terminado la Coca-Cola.` },
        zumo: { label: `Zumo`, line: `Un zumo de naranja recién exprimido.`, fin: `Te has terminado el zumo.` },
        agua: { label: `Agua`, line: `Un vaso de agua fresca.`, fin: `Te has terminado el agua.` },
      };
      let drink = null, // { q, t0 }
        held = null;
      function dropHeld() {
        held && (held.removeFromParent(), held.traverse((m) => m.geometry?.dispose?.()), (held = null));
        steam && (steam.removeFromParent(), steam.traverse((m) => (m.geometry?.dispose?.(), m.material?.dispose?.())), (steam = null));
      }
      // La copa dura unos minutos; cada ~7 s, un sorbo de 2,4 s.
      const SIP = 7,
        SIPLEN = 2.4,
        LASTS = 150;
      function drinkPose(t0) {
        return (t) => {
          const e = t - t0,
            // tocar otra vez la bebida da un sorbo en ese momento
            ph = drink?.sip != null && t - drink.sip < SIPLEN ? t - drink.sip : (e % SIP) - (SIP - SIPLEN),
            k = ph > 0 ? ease(Math.sin((ph / SIPLEN) * Math.PI)) : 0,
            calm = lv.calm?.() ? 0.75 : 1;
          return { r: [-1.05 - 0.95 * k * calm, 0.22 + 0.3 * k], l: null, tilt: -0.6 * k * calm };
        };
      }
      function order(q) {
        act && endChurch();
        const a = arms();
        dropHeld();
        drink = { q, t0: clock };
        if (a) {
          held = cup(q);
          held.scale.setScalar(1.8); // un poco más grande que de verdad, para que se vea
          a.right.add(held);
          if (VASOS[q].vaho && !lv.calm?.()) ((steam = makeSteam()), held.add(steam));
          setPose(drinkPose(drink.t0));
        }
        lv.chime?.();
        say(drinks[q].line);
        paint();
      }
      function sip() {
        drink && (drink.sip = clock);
      }
      function endDrink() {
        drink = null;
        dropHeld();
        setPose(null);
      }

      // ================= Iglesia =================
      const church = {
        rezar: { label: `Rezar` },
        recordar: { label: `Recordar` },
        vela: { label: `Poner una vela` },
        silencio: { label: `Silencio` },
      };
      let act = null, // { q, t0 }
        quien = 0; // a quién toca recordar
      // su foto, su nombre y lo que escribiste de ella
      function pinta(m) {
        foto.replaceChildren();
        foto.hidden = !m;
        if (!m) return;
        const src = m.photos?.[0] ?? m.image;
        if (typeof src === `string` && /^(data:image|blob:|https?:)/.test(src)) {
          const i = el(`img`);
          ((i.src = src), (i.alt = ``), foto.append(i));
        }
        const t = el(`div`);
        t.append(Object.assign(el(`b`), { textContent: m.name ?? `` }));
        m.epitaph && t.append(Object.assign(el(`span`), { textContent: String(m.epitaph).slice(0, 140) }));
        foto.append(t);
      }
      function pray(q) {
        drink && endDrink();
        const p = E.player();
        if (q === `vela`) {
          E.bus.emit(`vela`, { templo: p?.templo ?? `` });
          lv.chime?.();
          say(`Has encendido una vela en el altar.`);
          return;
        }
        act && endChurch();
        act = { q, t0: clock };
        if (q === `recordar`) {
          // la mano en el corazón y, en la tarjeta, su foto, su nombre y sus palabras; al tocar otra
          // vez pasa al siguiente recuerdo
          setPose((t) => {
            const k = ease(Math.min(1, (t - act.t0) / 1.2));
            return { r: [-0.55 - 0.95 * k, 0.75 * k], l: [-0.55 - 0.1 * k, -0.12 * k] };
          });
          const yo = E.api?.memorials?.mine?.() ?? [];
          if (yo.length) {
            const m = yo[quien++ % yo.length];
            pinta(m);
            say(`Piensas en ${m.name}.`);
          } else say(`Piensas en quien te falta. Cuando quieras, puedes crear su recuerdo.`);
          lv.chime?.();
        } else if (q === `rezar`) {
          // manos juntas delante del pecho
          setPose((t) => {
            const k = ease(Math.min(1, (t - act.t0) / 1.2));
            return { r: [-0.8 - 0.45 * k, 0.55 * k], l: [-0.8 - 0.45 * k, -0.55 * k] };
          });
          const yo = E.api?.memorials?.mine?.() ?? [],
            n = yo.length ? yo[(Math.random() * yo.length) | 0]?.name : null;
          say(n ? `Rezas un momento por ${n}.` : `Rezas un momento en calma.`);
        } else {
          // silencio: baja el sonido del mundo y oscurece un poco los bordes
          lv.duck?.(0.2);
          veil.classList.add(`on`);
          say(`Silencio. Solo la luz de las velas.`);
        }
        paint();
      }
      function endChurch() {
        if (!act) return;
        act.q === `silencio` && (lv.duck?.(1), veil.classList.remove(`on`));
        act = null;
        pinta(null);
        setPose(null);
        paint();
      }

      // ================= Interfaz =================
      const css = document.createElement(`style`);
      css.textContent = `
.lv-sit{position:absolute;z-index:4;left:50%;transform:translateX(-50%);bottom:calc(max(18px,var(--inset-bottom,0px)) + 132px);display:flex;flex-direction:column;align-items:center;gap:6px;pointer-events:none;font:15px/1.3 Georgia,serif;color:var(--ink,#153c33);max-width:calc(100vw - 24px)}
.lv-sit>*{pointer-events:auto}
.lv-sit-card{background:rgba(250,247,234,.94);border-radius:18px;padding:8px 10px 9px;box-shadow:0 2px 12px rgba(0,0,0,.13);display:flex;flex-direction:column;align-items:center;gap:6px}
.lv-sit-q{font-size:13px;opacity:.8}
.lv-sit-row{display:flex;gap:6px;flex-wrap:wrap;justify-content:center}
.lv-sit-row button{border:1px solid var(--line,#d7d7c1);background:#fffdf6;color:inherit;border-radius:999px;padding:8px 14px;min-height:40px;font:inherit;cursor:pointer;display:inline-flex;align-items:center;gap:6px}
.lv-sit-row button svg{width:18px;height:18px;flex:none}
.lv-sit-row button[aria-pressed=true]{background:var(--ink,#153c33);color:#faf7ea;border-color:transparent}
.lv-sit-row:not(.bar){display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;width:min(400px,calc(100vw - 44px))}.lv-sit-row:not(.bar) button{flex-direction:column;justify-content:center;gap:3px;padding:7px 2px;border-radius:14px;min-height:58px;font:600 .74rem/1.1 "DM Sans",system-ui,sans-serif}
.lv-sit-q{font-family:Fraunces,Georgia,serif;font-size:.95rem!important}
.lv-sit-row.bar{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:5px;width:min(400px,calc(100vw - 44px))}
.lv-sit-row.bar button{flex-direction:column;justify-content:center;gap:2px;padding:6px 1px;border-radius:14px;min-height:54px;font:600 .7rem/1.1 "DM Sans",system-ui,sans-serif}
.lv-sit-row.bar button span{white-space:nowrap}
.lv-sit-foto{display:flex;align-items:center;gap:10px;max-width:min(360px,calc(100vw - 48px));text-align:left}
.lv-sit-foto img{width:54px;height:54px;border-radius:50%;object-fit:cover;flex:none}
.lv-sit-foto b{display:block;font-size:1.05rem}.lv-sit-foto span{font-size:.84rem;opacity:.85}
.lv-sit-line{background:rgba(21,60,51,.8);color:#faf7ea;border-radius:12px;padding:5px 11px;font-size:13px;transition:opacity 1.2s}
.lv-sit-line.fade{opacity:0}
.lv-sit[hidden],.lv-sit [hidden]{display:none!important}
.lv-sit-veil{position:absolute;inset:0;z-index:3;pointer-events:none;opacity:0;transition:opacity 2.5s;background:radial-gradient(ellipse at 50% 45%,rgba(0,0,0,0) 45%,rgba(20,14,8,.55) 100%)}
.lv-sit-veil.on{opacity:1}
body.cine .lv-sit{display:none!important}
@media (pointer:coarse){.lv-sit{bottom:auto;top:calc(env(safe-area-inset-top,0px) + 212px);width:calc(100vw - 24px)}.lv-sit-card{padding:6px 8px 8px}.lv-sit-line{order:2}.lv-sit-row button{min-height:44px;padding:8px 12px}}
@media (max-height:520px){.lv-sit{bottom:auto;top:max(6px,env(safe-area-inset-top,0px));width:auto}.lv-sit-q{display:none}.lv-sit-card{padding:6px}.lv-sit-row.bar,.lv-sit-row:not(.bar){width:min(390px,calc(100vw - 400px))}.lv-sit-row.bar button,.lv-sit-row:not(.bar) button{min-height:44px;padding:3px 1px;font-size:.66rem}.lv-sit-line{order:2}}
@media (prefers-reduced-motion:reduce){.lv-sit-veil,.lv-sit-line{transition:none}}
`;
      document.head.append(css);
      const el = (tag, cls, text) => {
        const e = document.createElement(tag);
        (cls && (e.className = cls), text != null && (e.textContent = E.t?.(text) ?? text));
        return e;
      };
      const ICON = {
        cafe: `<path d="M4 9h11v4a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z M15 10h2a2.5 2.5 0 0 1 0 5h-2 M8 3c-1 1.2 1 1.8 0 3 M11 3c-1 1.2 1 1.8 0 3"/>`,
        birra: `<path d="M6 7h9v11a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z M15 9h2a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-2 M6 7a2.5 2.5 0 0 1 3-3 3 3 0 0 1 5 .5A2 2 0 0 1 15 7"/>`,
        refresco: `<path d="M7 7h10l-1.3 13H8.3z M13 7l2-4h3"/>`,
        rezar: `<path d="M12 4c-1 2-3 5-3 8v4l-3 3 M12 4c1 2 3 5 3 8v4l3 3 M12 4v12"/>`,
        infusion: `<path d="M4 9h11v4a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z M15 10h2a2.5 2.5 0 0 1 0 5h-2 M9 9V5l4-1v3"/>`,
        chocolate: `<path d="M5 8h10v9a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3z M15 10h2a2.5 2.5 0 0 1 0 5h-2 M5 11c2 1.5 3-1 5 0s3 1 5 0"/>`,
        vino: `<path d="M7 4h10c.5 5-1.500 9-5 9S6.500 9 7 4z M12 13v7 M8.500 20h7 M7.200 8h9.600"/>`,
        whisky: `<path d="M5 7h14l-1 12H6z M5.500 13h13 M9 14l3-1.500 2 3-3 1.500z"/>`,
        licor: `<path d="M8 6h8l-1.200 13H9.200z M8.500 11h7"/>`,
        coca: `<path d="M7 7h10l-1.300 13H8.300z M13 7l2-4h3 M7.500 11h9"/>`,
        zumo: `<path d="M7 8h10l-1.200 12H8.200z M16 4a3 3 0 1 0 1 5"/>`,
        agua: `<path d="M12 4c-3 4-5 6.500-5 9.500a5 5 0 0 0 10 0C17 10.500 15 8 12 4z"/>`,
        recordar: `<path d="M12 20s-7-4.500-7-10a4 4 0 0 1 7-2.500A4 4 0 0 1 19 10c0 5.500-7 10-7 10z"/>`,
        vela: `<path d="M9 11h6v10H9z M12 3c-1.5 2-2 3.2-2 4.2a2 2 0 0 0 4 0c0-1-.5-2.2-2-4.2z"/>`,
        silencio: `<path d="M5 12a7 7 0 1 0 14 0 7 7 0 1 0-14 0 M9 12h6"/>`,
      };
      const svg = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k] ?? ``}</svg>`;
      const veil = el(`div`, `lv-sit-veil`);
      const box = el(`div`, `lv-sit`),
        line = el(`div`, `lv-sit-line fade`),
        card = el(`div`, `lv-sit-card`),
        q = el(`div`, `lv-sit-q`),
        row = el(`div`, `lv-sit-row`),
        foto = el(`div`, `lv-sit-foto`);
      (box.setAttribute(`role`, `group`), line.setAttribute(`role`, `status`), line.setAttribute(`aria-live`, `polite`));
      ((foto.hidden = !0), card.append(q, foto, row), box.append(line, card), (box.hidden = !0));
      const host = document.querySelector(`#app`) ?? document.body;
      host.append(veil, box);
      let lineT = 0;
      function say(t) {
        line.textContent = E.t?.(t) ?? t;
        line.classList.remove(`fade`);
        clearTimeout(lineT);
        lineT = setTimeout(() => line.classList.add(`fade`), 5000);
      }
      let shown = ``; // `bar`, `iglesia` o ``
      function paint() {
        const ctx = shown;
        box.hidden = !ctx;
        if (!ctx) return;
        q.textContent = E.t?.(ctx === `bar` ? `¿Qué te pongo?` : `Un momento de calma`) ?? ``;
        row.replaceChildren();
        row.classList.toggle(`bar`, ctx === `bar`);
        const opts = ctx === `bar` ? drinks : church;
        for (const [k, o] of Object.entries(opts)) {
          const b = el(`button`);
          b.type = `button`;
          b.innerHTML = svg(k);
          b.append(el(`span`, ``, o.label));
          b.setAttribute(`aria-pressed`, String(ctx === `bar` ? drink?.q === k : act?.q === k));
          ctx === `bar` && drink?.q === k && (b.title = E.t?.(`Dar un sorbo`) ?? `Dar un sorbo`);
          b.onclick = (e) => {
            e.stopPropagation();
            if (ctx === `bar`) drink?.q === k ? sip() : order(k);
            else if (act?.q === k && k !== `recordar`) endChurch();
            else pray(k);
            paint();
          };
          row.append(b);
        }
      }

      // ================= Cada fotograma =================
      E.bus.on(`frame`, ({ dt, player: p }) => {
        clock += Math.min(0.1, dt || 0);
        const on = !!seat && sitting();
        if (!on) {
          if (seat || drink || act || shown) {
            seat = null;
            drink && endDrink();
            act && endChurch();
            shown && ((shown = ``), paint(), line.classList.add(`fade`));
          }
          return;
        }
        const ctx = seat.bar ? `bar` : seat.kind === `banco` && seat.pew && p.inside && p.interior === `church` ? `iglesia` : ``;
        ctx !== shown && ((shown = ctx), paint());
        if (drink) {
          const e = clock - drink.t0;
          if (e > LASTS) {
            say(drinks[drink.q].fin);
            endDrink();
            paint();
          } else if (held && !inScene(held, lv.scene())) {
            // la figura se ha vuelto a montar (cambio de ropa...): se vuelve a poner en la mano
            const q0 = drink.q,
              t0 = drink.t0;
            (dropHeld(), (figure = null), order(q0), (drink.t0 = t0));
          }
          if (steam) for (const s of steam.children) {
            const k = ((e * 0.35 + s.userData.ph) % 1);
            (s.position.set(Math.sin(k * 9 + s.userData.ph * 6) * 0.01, 0.07 + k * 0.12, 0), s.scale.setScalar(0.6 + k * 1.4), (s.material.opacity = 0.35 * (1 - k)));
          }
        }
      });
      E.bus.on(`space`, () => {
        cache.t = -1;
        seat = null;
        drink && endDrink();
        act && endChurch();
        figure = null;
      });
    },
  });
})();
