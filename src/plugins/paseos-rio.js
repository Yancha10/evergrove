// Plugin: paseos por el río
// ------------------------------------------------------------------------------
// Dos cosas tranquilas que hacer en el Miño, junto a Belesar:
//  · Subir al catamarán de paseo (rio-vida.js) en cualquiera de sus dos embarcadoiros,
//    Belesar y a curva do Miño. Se va en la cubierta de arriba, de pie o sentado en un
//    banco, mientras el barco recorre el cañón. Al llegar al otro embarcadoiro se puede
//    bajar a tierra firme (o quedarse para la vuelta).
//  · Pescar desde la orilla: se lanza el sedal, la boya flota un rato y al final sale
//    una troita, un reo, una anguía... o nada. Las capturas se guardan en este navegador.
//    (Desde pesca.js, con animales según la zona; lo de aquí queda de reserva.)
// El paseante viaja sobre la cubierta con lv.deck(), que el juego usa como suelo que se
// mueve: se puede andar por la cubierta y la cámara sigue al barco sin tirones.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `paseos-rio`,
    setup(E) {
      const T = E.three(),
        lv = E.api?.lv;
      if (!lv?.deck || !lv.teleport || !lv.ground || !T?.Group) return;
      const say = (t) => E.ui?.notify?.(t);
      const mins = (s) => {
        const m = Math.round(s / 60);
        return s < 50 ? `menos de un minuto` : m <= 1 ? `un minuto` : `${m} minutos`;
      };

      // ================= Catamarán =================
      // Cubierta de arriba en ejes del barco: x hacia la proa. Se pisa entre el toldo y la
      // timonera; los bancos van cruzados en x = -7, -5.4 y -3.8.
      const DECK = { ox: -2.6, hx: 5.3, hz: 2.85 };
      const SEATS = [];
      for (const bx of [-7, -5.4, -3.8]) for (const bz of [-1.45, -0.5, 0.5, 1.45]) SEATS.push([bx, bz]);
      let aboard = null; // { from, seat, sat, lastLocal, told }
      const boat = () => E.rioVida?.boat?.() ?? null;
      // ¿va el paseante en esta cubierta? (otra cubierta, como la de la estación espacial, no cuenta)
      const onBoat = (p, b = boat()) => !!(aboard && p?.deck && b && Math.hypot(p.x - b.x, p.z - b.z) < 20);
      const deckOf = (b, extra) => ({ x: b.x, y: b.deckY, z: b.z, yaw: b.yaw, ...DECK, ...extra });
      // rumbo del paseante (atan2(x, z) de su vista) para mirar a la proa
      const bowFace = (yaw) => Math.atan2(Math.cos(yaw), -Math.sin(yaw));
      const local = (b, p) => {
        const dx = p.x - b.x,
          dz = p.z - b.z,
          c = Math.cos(b.yaw),
          s = Math.sin(b.yaw);
        return [dx * c - dz * s, dz * c + dx * s];
      };
      const nearStop = (p, b) => {
        if (!b?.stops) return null;
        let best = null;
        b.stops.forEach((st, e) => {
          if (!st) return;
          // vale desde tierra y desde la punta del pantalán
          const d = Math.min(Math.hypot(p.x - st.land[0], p.z - st.land[1]), st.punta ? Math.hypot(p.x - st.punta[0], p.z - st.punta[1]) : 1 / 0);
          d < 12 && (!best || d < best.d) && (best = { st, e, d });
        });
        return best;
      };

      function board() {
        const b = boat(),
          p = E.player();
        if (!b || !p) return;
        const ns = nearStop(p, b);
        if (!ns) return;
        if (b.state !== `docked` || b.end !== ns.e) {
          const t = b.state === `docked` ? b.wait + legSeconds(b) : b.end === ns.e ? b.wait : b.wait + 45 + legSeconds(b);
          return say(`El catamarán no está en el embarcadoiro de ${ns.st.name}. Llega en ${mins(t)}.`);
        }
        // un banco libre al azar, mirando a proa
        const seat = SEATS[Math.floor(Math.random() * SEATS.length)];
        if (!lv.deck(deckOf(b, { at: [seat[0] + 0.05, seat[1]], face: bowFace(b.yaw) }))) return say(`Ahora no se puede subir al catamarán.`);
        aboard = { from: ns.e, seat, sat: !0, lastLocal: [seat[0] + 0.05, seat[1]], told: `docked` };
        lv.gesture?.(`sit`);
        const other = b.stops[1 - ns.e]?.name ?? `el otro embarcadoiro`;
        say(`Subes a bordo y te sientas en la cubierta de arriba. Zarpamos hacia ${other} en ${mins(b.wait)}.`);
      }
      const legSeconds = (b) => (Math.PI * b.L) / (2 * 5.5);

      function leave(quiet) {
        const b = boat();
        if (!aboard) return !1;
        const st = b?.stops?.[b.end];
        if (!b || b.state !== `docked` || !st) {
          quiet || say(`Espera a que el catamarán atraque para bajar.`);
          return !1;
        }
        lv.deck(null);
        aboard = null;
        // tierra firme: el punto del embarcadoiro y, si estuviera ocupado, más adentro
        const ux = st.nx,
          uz = st.nz;
        for (const k of [0, 2, 4, 7, 11]) {
          const x = st.land[0] + ux * k,
            z = st.land[1] + uz * k;
          if (!lv.teleport(x, z, st.inland)) continue;
          const p = E.player(),
            w = E.rioVida?.water?.(p.x, p.z);
          if (p.deck) continue;
          if (!w || p.y > w.wl + 0.15) {
            quiet || say(`Bajas a tierra en el embarcadoiro de ${st.name}.`);
            return !0;
          }
        }
        // no debería pasar: se vuelve a bordo para no caer al agua
        lv.deck(deckOf(b, { at: [-5.4, 0], face: bowFace(b.yaw) }));
        aboard = { from: b.end, seat: [-5.4, 0], sat: !1, lastLocal: [-5.4, 0], told: `docked` };
        say(`No hay sitio para bajar ahora mismo. Prueba otra vez en un momento.`);
        return !1;
      }

      E.bus.on(`rio-barco`, (b) => {
        if (!aboard) return;
        const p = E.player();
        // un viaje, el mapa o un cambio de lugar te bajan del barco
        if (!p || !p.deck || p.space !== `earth` || p.inside) {
          aboard = null;
          lv.deck(null);
          return;
        }
        // en otra cubierta lejos del barco (la estación espacial): se olvida el barco sin soltarla
        if (!onBoat(p, b)) return void (aboard = null);
        lv.deck(deckOf(b));
        const lc = local(b, E.player());
        if (aboard.sat && Math.hypot(lc[0] - aboard.lastLocal[0], lc[1] - aboard.lastLocal[1]) > 0.05) aboard.sat = !1;
        aboard.lastLocal = lc;
        const phase = b.state + b.end;
        if (phase !== aboard.told) {
          aboard.told = phase;
          const dest = b.stops?.[b.end]?.name ?? `el embarcadoiro`;
          b.state === `moving`
            ? say(`Zarpamos. Rumbo a ${dest}, unos ${mins(b.wait)} de paseo por el Miño.`)
            : say(`Hemos llegado a ${dest}. Puedes bajar o quedarte para la vuelta.`);
        }
      });

      // ir a la estación espacial desde el barco: ya no se va a bordo
      E.bus.on(`iss`, () => (aboard = null));
      E.actions?.add({
        id: `paseos-rio-subir`,
        radius: 12,
        label: () => {
          const b = boat(),
            p = E.player(),
            ns = b && p && nearStop(p, b);
          return ns && b.state === `docked` && b.end === ns.e ? `Subir al catamarán` : `Catamarán · ¿cuándo llega?`;
        },
        distance: (p) => {
          if (aboard || !p || p.space !== `earth` || p.inside || p.deck) return 1 / 0;
          const ns = nearStop(p, boat());
          return ns ? ns.d * 0.4 : 1 / 0;
        },
        run: board,
      });
      E.actions?.add({
        id: `paseos-rio-bajar`,
        radius: 3,
        label: `Bajar del catamarán`,
        distance: (p) => (onBoat(p) && boat()?.state === `docked` ? 0.6 : 1 / 0),
        run: () => leave(),
      });
      E.actions?.add({
        id: `paseos-rio-banco`,
        radius: 0.9,
        label: () => (aboard?.sat ? `Levantarse` : `Sentarse en el banco`),
        distance: (p) => {
          const b = boat();
          if (!onBoat(p, b)) return 1 / 0;
          const [lx, lz] = local(b, p);
          let d = 1 / 0;
          for (const [sx, sz] of SEATS) d = Math.min(d, Math.hypot(lx - sx, lz - sz));
          return d;
        },
        run: () => {
          if (!aboard) return;
          lv.gesture?.(`sit`);
          aboard.sat = !aboard.sat;
        },
      });
      E.map?.add?.(() => {
        const b = boat();
        return (b?.stops ?? []).filter(Boolean).map((st) => ({ x: st.land[0], z: st.land[1], kind: `special`, label: `Catamarán · ${st.name}` }));
      });

      // ================= Pesca =================
      const FISH = [
        { id: `troita`, name: `una troita`, w: 26 },
        { id: `reo`, name: `un reo`, w: 12 },
        { id: `anguia`, name: `una anguía`, w: 12 },
        { id: `sabel`, name: `un sabel`, w: 9, months: [2, 3, 4, 5] },
        { id: `lamprea`, name: `una lamprea`, w: 10, months: [0, 1, 2, 3] },
        { id: `boga`, name: `una boga`, w: 10 },
        { id: null, name: null, w: 30 },
      ];
      const FISH_COL = { troita: `#8a8c6a`, reo: `#b9bcbf`, anguia: `#4d4a32`, sabel: `#c9ced2`, lamprea: `#5f5a4c`, boga: `#a7a99a` };
      const load = () => E.storage.get(`pesca`, { total: 0, by: {} });
      let fishing = null; // { at, until, x, z, group, float, wl, t }
      const nearWater = (() => {
        let cache = { t: 0, x: 0, z: 0, r: null };
        return (p) => {
          const now = performance.now();
          if (now - cache.t < 400 && Math.abs(cache.x - p.x) + Math.abs(cache.z - p.z) < 0.6) return cache.r;
          cache = { t: now, x: p.x, z: p.z, r: null };
          const w = E.rioVida?.water?.(p.x, p.z);
          if (!w || w.d > w.hw + 30) return null;
          const g0 = lv.ground(p.x, p.z);
          // en tierra, y no en lo alto de un peñasco sobre el agua
          if (!(g0 > w.wl + 0.1 && g0 < w.wl + 4.5)) return null;
          let best = null;
          for (let a = 0; a < 16; a++) {
            const ang = (a / 16) * Math.PI * 2,
              ux = Math.cos(ang),
              uz = Math.sin(ang);
            for (const r of [1.5, 3, 4.5, 6, 7]) {
              const g = lv.ground(p.x + ux * r, p.z + uz * r);
              if (Number.isFinite(g) && g < w.wl - 0.1) {
                (!best || r < best.r) && (best = { r, ux, uz, wl: w.wl });
                break;
              }
            }
          }
          return (cache.r = best);
        };
      })();

      // piezas: caña, sedal, boya y pez, con cilindros y esferas escalados
      const mats = {
        rod: new T.MeshLambertMaterial({ color: `#3b2d22` }),
        line: new T.MeshBasicMaterial({ color: `#e8e8e8` }),
        float: new T.MeshLambertMaterial({ color: `#d8452f` }),
      };
      const cyl = new T.CylinderGeometry(1, 1, 1, 5),
        sph = new T.SphereGeometry(1, 8, 6),
        UPV = new T.Vector3(0, 1, 0);
      function stick(a, b, r, mat) {
        const m = new T.Mesh(cyl, mat),
          d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
          L = d.length() || 0.01;
        m.scale.set(r, L, r);
        m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
        m.quaternion.setFromUnitVectors(UPV, d.normalize());
        return m;
      }
      function fishMesh(id) {
        const g = new T.Group(),
          m = new T.MeshLambertMaterial({ color: FISH_COL[id] ?? `#9a9c8c` }),
          long = id === `anguia` || id === `lamprea`;
        const body = new T.Mesh(sph, m);
        body.scale.set(long ? 0.32 : 0.17, 0.05, 0.045);
        const tail = new T.Mesh(sph, m);
        tail.scale.set(0.05, 0.045, 0.012);
        tail.position.x = long ? -0.32 : -0.18;
        g.add(body, tail);
        g.name = `Pez`;
        return g;
      }
      function clearFishing() {
        fishing?.group && E.world.remove(fishing.group);
        fishing = null;
      }
      function cast() {
        const p = E.player(),
          nw = p && nearWater(p);
        if (!nw || fishing) return;
        const hand = [p.x + nw.ux * 0.35, p.y + 1.15, p.z + nw.uz * 0.35],
          tip = [p.x + nw.ux * 2.4, p.y + 2.3, p.z + nw.uz * 2.4],
          fx = p.x + nw.ux * (nw.r + 2.5),
          fz = p.z + nw.uz * (nw.r + 2.5),
          g = new T.Group();
        g.name = `Caña de pescar`;
        g.add(stick(hand, tip, 0.022, mats.rod));
        const line = stick(tip, [fx, nw.wl, fz], 0.006, mats.line);
        const fl = new T.Mesh(sph, mats.float);
        fl.scale.setScalar(0.07);
        fl.position.set(fx, nw.wl + 0.04, fz);
        g.add(line, fl);
        E.world.add(g);
        const wait = 4 + Math.random() * 6;
        fishing = { x: p.x, z: p.z, t: 0, until: wait, group: g, float: fl, line, tip, wl: nw.wl, fx, fz, hand, done: !1 };
        say(`Lanzas el sedal al Miño. A ver qué pica...`);
      }
      function pick() {
        const mo = new Date().getMonth(),
          list = FISH.filter((f) => !f.months || f.months.includes(mo)),
          tot = list.reduce((a, f) => a + f.w, 0);
        let r = Math.random() * tot;
        for (const f of list) if ((r -= f.w) <= 0) return f;
        return list[list.length - 1];
      }
      function landCatch() {
        const f = pick(),
          F = fishing;
        F.done = !0;
        F.float.visible = !1;
        F.line.visible = !1;
        if (!f.id) {
          say(`Nada esta vez. El río está tranquilo; puedes volver a probar.`);
          F.until = F.t + 1.2;
          F.result = null;
          return f;
        }
        const st = load();
        st.total = (st.total ?? 0) + 1;
        st.by = st.by ?? {};
        st.by[f.id] = (st.by[f.id] ?? 0) + 1;
        E.storage.set(`pesca`, st);
        const fm = fishMesh(f.id);
        fm.position.set(F.hand[0], F.hand[1] + 0.15, F.hand[2]);
        fm.rotation.y = Math.random() * 6.28;
        F.group.add(fm);
        F.fish = fm;
        F.until = F.t + 3.2;
        F.result = f.id;
        say(`¡Has pescado ${f.name}! La devuelves al río con cuidado. Llevas ${st.total} ${st.total === 1 ? `captura` : `capturas`}.`);
        return f;
      }
      E.bus.on(`frame`, ({ dt }) => {
        if (!fishing) return;
        const p = E.player(),
          d = Math.min(0.1, Math.max(0, (dt ?? 16) > 1 ? (dt ?? 16) / 1000 : dt ?? 0.016));
        if (!p || p.space !== `earth` || p.inside || Math.hypot(p.x - fishing.x, p.z - fishing.z) > 2) {
          fishing.done || say(`Recoges el sedal.`);
          return clearFishing();
        }
        fishing.t += d;
        const calm = lv.calm?.();
        if (!fishing.done) {
          const bite = fishing.until - fishing.t < 1.2;
          fishing.float.position.y = fishing.wl + 0.04 + (calm ? 0 : bite ? -0.06 + 0.05 * Math.sin(fishing.t * 18) : 0.02 * Math.sin(fishing.t * 2.4));
          if (fishing.t >= fishing.until) landCatch();
        } else {
          if (fishing.fish && !calm) fishing.fish.rotation.z = 0.35 * Math.sin(fishing.t * 9);
          if (fishing.t >= fishing.until) clearFishing();
        }
      });
      E.actions?.add({
        id: `paseos-rio-pescar`,
        radius: 6,
        label: `Pescar`,
        distance: (p) => {
          if (E.pesca || fishing || aboard || !p || p.space !== `earth` || p.inside || p.deck || p.flying) return 1 / 0;
          const nw = nearWater(p);
          return nw ? nw.r : 1 / 0;
        },
        run: cast,
      });

      globalThis.__paseosRio = {
        aboard: () => aboard && { ...aboard },
        board,
        leave,
        cast,
        fishing: () => fishing && { t: +fishing.t.toFixed(2), until: +fishing.until.toFixed(2), done: fishing.done, result: fishing.result },
        catches: load,
        nearWater: (x, z) => nearWater({ x, z }),
      };
    },
  });
})();
