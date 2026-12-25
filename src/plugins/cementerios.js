// Plugin: cementerios
// ------------------------------------------------------------------------------
// Los memoriales viven en los cementerios de Burgueira, As Eiras y Belesar. El motor da las parcelas
// (lvCemSlots → api.memorials.parcelas); aquí va lo que se ve y lo que se puede hacer:
//  * cada parcela con su bordillo, y las libres con hierba y una estaquilla;
//  * un farolillo en cada parcela ocupada, que se enciende al anochecer;
//  * bancos para quedarse un rato y, en la puerta, el libro: quién descansa allí, ir a verlo o
//    dejar a alguien en una parcela libre;
//  * en la ficha de un recuerdo propio, «Llevarlo a un cementerio» o cambiarlo de parcela.
// Coste: por cementerio, una malla y dos juegos de copias; solo se ven a menos de 170 m.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `cementerios`,
    setup(E, ui = E.ui) {
      const T = E.three(),
        api = E.api,
        lv = api?.lv,
        M = api?.memorials;
      if (!T?.InstancedMesh || !lv?.pet?.Shape || !M?.parcelas || !ui?.show) return;
      const NOMBRES = { burgueira: `Cemiterio da Burgueira`, eiras: `Cemiterio das Eiras`, belesar: `Cemiterio de Belesar` },
        CORTOS = { burgueira: `Burgueira`, eiras: `As Eiras`, belesar: `Belesar` },
        CLAVES = Object.keys(NOMBRES),
        DE = {}; // clave → { parcelas, centro, libro, bancos }
      const fuera = new Map(); // parcelas que en la nube ya son de alguien, aunque aquí no se vean
      for (const k of CLAVES) {
        const L = M.parcelas(k);
        if (!L.length) return;
        DE[k] = { L, x: L.reduce((a, p) => a + p.x, 0) / L.length, z: L.reduce((a, p) => a + p.z, 0) / L.length };
      }
      const libre = (p) => !p.quien && !fuera.has(p.id);
      const cual = (x, z, r = 60) => CLAVES.filter((k) => Math.hypot(DE[k].x - x, DE[k].z - z) < r).sort((a, b) => Math.hypot(DE[a].x - x, DE[a].z - z) - Math.hypot(DE[b].x - x, DE[b].z - z))[0] ?? null;

      // ---------- lo que se ve ----------
      // Puerta (dónde va el libro) y bancos, en metros a la derecha y hacia dentro
      const SITIOS = {
        burgueira: { libro: [-4.9, -5], bancos: [[-0.0, 27.4, 0], [4.2, 55.9, 0], [-4.2, 55.9, 0]] },
        eiras: { libro: [1.95, 4.3], bancos: [[-5.2, 10.6, 0, 1], [5.2, 21.4, 0, 1]] },
        belesar: { libro: [1.95, 4.3], bancos: [] },
      };
      const obra = (k) => {
        const { L } = DE[k],
          s = new lv.pet.Shape(),
          g = new T.Group();
        let semilla = k.length * 7919;
        const az = () => ((semilla = (semilla * 16807) % 2147483647) / 2147483647);
        for (const p of L) {
          s.place([p.x, p.y, p.z], [0, p.yaw, 0]);
          // bordillo de granito
          for (const e of [-1, 1]) {
            s.box([e * 1.18, 0.05, 0.12], [0.14, 0.2, 2.3], e > 0 ? `#bdb6a8` : `#c8c1b4`);
            s.box([0, 0.05, 0.12 + e * 1.08], [2.22, 0.2, 0.14], e > 0 ? `#c4bdaf` : `#b6afa1`);
          }
          s.box([0, 0.03, 0.12], [2.22, 0.09, 2.02], `#7f9150`);
          for (let i = 0; i < 9; i++) s.oval([(az() - 0.5) * 1.9, 0.08, 0.12 + (az() - 0.5) * 1.7], [0.13 + az() * 0.12, 0.05, 0.13 + az() * 0.1], [`#6b8344`, `#8fa65a`, `#78904c`][i % 3], [0, 0, 0], 6);
          // unas flores al borde
          for (let i = 0; i < 4; i++) {
            const x = (i % 2 ? 1 : -1) * (0.75 + az() * 0.25),
              z = 0.75 + az() * 0.3;
            s.pole([x, 0.08, z], [x, 0.27, z], 0.012, 0.01, `#5f8a45`, 4).oval([x, 0.3, z], [0.055, 0.045, 0.055], [`#f6f2ea`, `#e86a8a`, `#f2c94c`, `#c98ad8`][(i + L.indexOf(p)) % 4], [0, 0, 0], 6);
          }
        }
        s.place([0, 0, 0]);
        // el atril con el libro, junto a la puerta
        const [lx, lz] = DE[k].libro,
          ly = lv.ground(lx, lz);
        s.place([lx, ly, lz], [0, DE[k].hacia, 0]);
        s.pole([0, -0.1, 0], [0, 0.95, 0], 0.1, 0.07, `#6e4c30`, 8).box([0, 0.03, 0], [0.5, 0.08, 0.4], `#8f887b`);
        s.box([0, 1.02, 0.02], [0.86, 0.06, 0.6], `#7d5636`, [0.5, 0, 0]).box([-0.19, 1.075, 0.05], [0.36, 0.05, 0.46], `#fbf4e2`, [0.5, 0, 0.05]).box([0.19, 1.075, 0.05], [0.36, 0.05, 0.46], `#fffaf0`, [0.5, 0, -0.05]);
        for (let i = 0; i < 5; i++) for (const e of [-1, 1]) s.box([e * 0.19, 1.2 - i * 0.04, -0.1 + i * 0.075], [0.25, 0.012, 0.012], `#9a8a76`, [0.5, 0, 0]);
        // tejadillo de dos aguas sobre el libro
        for (const e of [-1, 1]) s.pole([e * 0.5, 0, -0.18], [e * 0.5, 1.9, -0.18], 0.045, 0.04, `#6e4c30`, 7).box([e * 0.32, 1.98, 0], [0.78, 0.05, 0.95], `#a9503a`, [0, 0, -e * 0.5]);
        // bancos de piedra
        for (const [x, z, yaw] of DE[k].bancos) {
          const y = lv.ground(x, z);
          s.place([x, y, z], [0, yaw, 0]);
          s.box([0, 0.42, 0], [1.7, 0.12, 0.5], `#cdc6b8`);
          for (const e of [-1, 1]) s.box([e * 0.62, 0.18, 0], [0.22, 0.4, 0.42], `#a8a194`);
          (E.bancos ??= []).push([x, y + 0.49, z, yaw, 0, { fijo: 1 }]);
        }
        s.place([0, 0, 0]);
        const m = s.build(lv.uniforms().lit);
        ((m.name = NOMBRES[k] + ` · parcelas`), (m.receiveShadow = !0), g.add(m));
        // farolillos: cuerpo y llama aparte, una copia por parcela ocupada
        const f = new lv.pet.Shape(),
          h = new lv.pet.Shape();
        f.pole([0, 0, 0], [0, 0.05, 0], 0.1, 0.1, `#8a5a30`, 8).pole([0, 0.25, 0], [0, 0.34, 0], 0.11, 0.03, `#8a5a30`, 8).ring([0, 0.37, 0], 0.035, 0.008, `#8a5a30`, [0, 0, 0], 8);
        for (let i = 0; i < 4; i++) f.pole([Math.cos(i * 1.571) * 0.085, 0.05, Math.sin(i * 1.571) * 0.085], [Math.cos(i * 1.571) * 0.085, 0.25, Math.sin(i * 1.571) * 0.085], 0.009, 0.009, `#8a5a30`, 4);
        h.pole([0, 0.05, 0], [0, 0.24, 0], 0.072, 0.072, `#ffffff`, 8);
        const llama = new T.MeshBasicMaterial({ color: 0xc8553d });
        const copias = [
          [f, lv.uniforms().lit],
          [h, llama],
        ].map(([a, mat]) => {
          const c = new T.InstancedMesh(a.build(mat, !1).geometry, mat, L.length);
          ((c.frustumCulled = !1), (c.count = 0), g.add(c));
          return c;
        });
        Object.assign(DE[k], { g, copias, llama });
      };
      // Medidas de cada cementerio: hacia dónde se entra y dónde caen el libro y los bancos
      for (const k of CLAVES) {
        const { L } = DE[k],
          // la última hilera mira a la puerta: su espalda es «hacia dentro»
          y = L.at(-1).yaw,
          D = [-Math.sin(y), -Math.cos(y)],
          N = k === `burgueira` ? [D[1], -D[0]] : [-D[1], D[0]];
        // origen: el punto del paseo a la altura de la puerta
        const a = [k === `burgueira` ? 2.6 : 1.9],
          m = [(L[0].x + L[1].x) / 2 - D[0] * a[0], (L[0].z + L[1].z) / 2 - D[1] * a[0]],
          P = (u, v) => [m[0] + N[0] * u + D[0] * v, m[1] + N[1] * u + D[1] * v];
        Object.assign(DE[k], {
          hacia: y,
          libro: P(...SITIOS[k].libro),
          bancos: SITIOS[k].bancos.map(([u, v, giro]) => [...P(u, v), y + giro]),
        });
      }

      const M4 = new T.Matrix4(),
        firma = {};
      function farolillos(k) {
        const L = M.parcelas(k),
          con = L.filter((p) => p.quien),
          f = con.map((p) => p.id).join();
        DE[k].L = L;
        if (firma[k] === f) return;
        firma[k] = f;
        con.forEach((p, i) => {
          // delante, a su izquierda, sobre el bordillo
          const s = Math.sin(p.yaw),
            c = Math.cos(p.yaw);
          M4.makeTranslation(p.x - 0.86 * c + 1.2 * s, p.y + 0.14, p.z + 0.86 * s + 1.2 * c);
          DE[k].copias.forEach((m) => m.setMatrixAt(i, M4));
        });
        DE[k].copias.forEach((m) => ((m.count = con.length), (m.instanceMatrix.needsUpdate = !0)));
      }
      let acc = 1,
        t = 0;
      const cAm = new T.Color(),
        c0 = new T.Color(0x9a4a34),
        c1 = new T.Color(0xffb24a);
      E.bus.on(`frame`, ({ dt = 0.016, player: p }) => {
        acc += dt;
        lv.calm?.() || (t += dt);
        const aire = !!p && p.space === `earth` && !p.inside && !p.deck;
        if (acc > 0.3) {
          acc = 0;
          for (const k of CLAVES) {
            const cerca = aire && Math.hypot(DE[k].x - p.x, DE[k].z - p.z) < 170;
            if (cerca && !DE[k].g) obra(k);
            const g = DE[k].g;
            if (!g) continue;
            g.visible = cerca;
            // la escena de la Tierra se rehace al volver de otro sitio
            cerca && g.parent !== lv.scene() && lv.scene().add(g);
            cerca && farolillos(k);
          }
        }
        if (aire)
          for (const k of CLAVES)
            if (DE[k].g?.visible) {
              const n = noche();
              DE[k].llama.color.copy(cAm.copy(c0).lerp(c1, 0.25 + 0.75 * n)).multiplyScalar(1 + n * (0.1 * Math.sin(t * 7.1) + 0.06 * Math.sin(t * 17.3)));
            }
      });
      const noche = () => Math.max(0, Math.min(1, 1 - (lv.cielo?.()?.day?.value ?? 0.5)));

      // ---------- la nube: parcelas que ya son de otra familia ----------
      const mirado = {};
      async function mirar(k) {
        if (Date.now() - (mirado[k] ?? 0) < 6e4) return;
        const R = E.recuerdos;
        if (!R?.nubeDisponible?.() || !R.rpcPublico) return;
        try {
          const l = await Promise.race([R.rpcPublico(`eg_mem_cerca`, { p_x: DE[k].x, p_z: DE[k].z, p_radio: 60 }), new Promise((r) => setTimeout(r, 2500, null))]);
          if (!l) return;
          mirado[k] = Date.now();
          for (const p of DE[k].L) {
            const f = l.find((e) => Math.hypot(e.x - p.x, e.z - p.z) < 2.5 && !M.mine().some((m) => m.id === e.id));
            f ? fuera.set(p.id, f) : fuera.delete(p.id);
          }
        } catch {}
      }
      const libresDe = (k) => (DE[k].L = M.parcelas(k)).filter(libre);
      const cercano = () => {
        const p = E.player();
        if (!p || p.space !== `earth`) return `burgueira`;
        return [...CLAVES].sort((a, b) => Math.hypot(DE[a].x - p.x, DE[a].z - p.z) - Math.hypot(DE[b].x - p.x, DE[b].z - p.z))[0];
      };
      E.cementerios = {
        nombres: NOMBRES,
        cortos: CORTOS,
        cercano,
        cual,
        // «As Eiras · Parcela 3» si un recuerdo puesto a mano está en una parcela
        donde(id) {
          const s = M.spots().find((s) => s.id === id);
          for (const k of s ? CLAVES : []) {
            const p = DE[k].L.find((p) => Math.hypot(p.x - s.x, p.z - s.z) < 1);
            if (p) return `${NOMBRES[k]} · Parcela ${+p.id.split(`-`).at(-1)}`;
          }
          return null;
        },
        de: (k) => DE[k],
        huecos: (k) => libresDe(k).length,
        // la primera parcela libre desde la puerta
        async elegir(k) {
          await mirar(k);
          return libresDe(k)[0] ?? null;
        },
        // si (x, z) cae en un cementerio, sus parcelas libres; si no, null
        libres(x, z) {
          const k = CLAVES.find((k) => DE[k].L.some((p) => Math.hypot(p.x - x, p.z - z) < 1));
          return k ? libresDe(k) : null;
        },
        ir,
        libro,
      };

      // ---------- ir a verlo ----------
      function ir(p) {
        ui.close();
        // delante de su piedra, mirándola
        M.verParcela(p);
      }

      // ---------- el libro de la puerta ----------
      async function libro(k) {
        const c = ui.show(NOMBRES[k]),
          caja = ui.el(`div`);
        c.append(caja);
        const pintar = () => {
          if (!caja.isConnected) return;
          const L = M.parcelas(k),
            con = L.filter((p) => p.quien),
            n = libresDe(k).length;
          caja.replaceChildren(ui.el(`p`, con.length === 1 ? `Aquí descansa un compañero. Quedan ${n} parcelas libres.` : `Aquí descansan ${con.length} compañeros. Quedan ${n} parcelas libres.`, `muted`));
          n && caja.append(ui.button(`Crear su recuerdo aquí`, () => (ui.close(), E.crear?.(k)), `leaf`, `primary`));
          const l = ui.el(`div`, ``, `lv-otras-l`);
          for (const p of con) {
            const b = ui.button(p.quien.name, () => ir(p), undefined, `line`);
            b.append(ui.el(`small`, E.razas?.texto(p.quien) ?? p.quien.species));
            l.append(b);
          }
          con.length && caja.append(ui.el(`h3`, `Ir a verlo`), l);
        };
        pintar();
        await mirar(k);
        pintar();
      }
      E.actions.add({
        id: `cementerio-libro`,
        radius: 3.4, // un metro de más en la distancia: si hay un recuerdo delante, manda el recuerdo
        label: `Ver quién descansa aquí`,
        distance: (p) => (p.space !== `earth` || p.inside || p.deck ? 1 / 0 : 1 + Math.min(...CLAVES.map((k) => Math.hypot(DE[k].libro[0] - p.x, DE[k].libro[1] - p.z)))),
        run: () => {
          const p = E.player(),
            k = cual(p.x, p.z, 80);
          k && libro(k);
        },
      });

      // ---------- en la ficha de un recuerdo propio ----------
      E.bus.on(`card`, ({ memorial: m, mine, content }) => {
        const s = mine && !m.ajeno && (m.role ?? `owner`) === `owner` && M.spots().find((s) => s.id === m.id);
        if (!s) return;
        const ya = CLAVES.find((k) => DE[k].L.some((p) => Math.hypot(p.x - s.x, p.z - s.z) < 1)),
          box = ui.el(`section`, ``, `lv-rc`),
          chips = ui.el(`div`, ``, `lv-chips`);
        box.append(ui.el(`h3`, `Dónde descansa`), ui.el(`p`, ya ? `En el ${NOMBRES[ya]}. Puedes llevarlo a otro cementerio cuando quieras.` : `Al aire libre. Si quieres, puede tener su parcela en un cementerio.`, `muted`));
        for (const k of CLAVES)
          if (k !== ya)
            chips.append(
              ui.button(CORTOS[k], async () => {
                const p = await E.cementerios.elegir(k);
                if (!p) return ui.notify(`En ese cementerio ya no quedan parcelas libres. Prueba en otro.`);
                ui.close();
                api.go(`cem-` + k);
                M.move(m.id, p.x, p.z, p.yaw);
                M.restyle(M.get(m.id)); // con la nube activada, se guarda el sitio nuevo
                setTimeout(() => M.focus(m.id), 250);
                ui.notify(`${m.name} ya está en el ${NOMBRES[k]}.`);
              }, undefined, `line`),
            );
        // o al panteón: deja libre su sitio de fuera y ya no vuelve
        if (E.panteon?.listo()) {
          let seguro = !1;
          const b = ui.button(`Panteón`, async () => {
            if (!seguro) {
              seguro = !0;
              (b.querySelector(`span`) ?? b).textContent = `Sí, al panteón`;
              return ui.notify(`Tendrá su nicho y dejará libre su sitio de fuera. No se puede deshacer. Pulsa otra vez para llevarlo.`);
            }
            const id = await E.panteon.pon(M.get(m.id));
            if (!id) return ui.notify(`Ahora no se ha podido. Inténtalo en un rato.`);
            (ui.close(), M.restyle(M.get(id)), E.panteon.ir(M.get(id).nicho));
          }, undefined, `line`);
          chips.append(b);
        }
        (box.append(chips), content.append(box));
      });
    },
  });
})();
