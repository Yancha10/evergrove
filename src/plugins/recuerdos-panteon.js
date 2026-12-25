// Plugin: descansar solo en el panteón
// ------------------------------------------------------------------------------
// Un recuerdo puede tener su nicho y ningún sitio en el mapa: así caben todos y el exterior no se
// llena. Se crea tocando un hueco libre, o eligiendo «Panteón» al crear su recuerdo.
//   memorial.nicho = número seguido desde 0 (piso 1 = los primeros). Quien tiene `nicho` no tiene
//   lápida fuera: src/evergrove.js no lo pone, ni sale en spots().
// Con la nube, quien reparte los huecos es el servidor (migración …_evergrove_panteon_elegir.sql). Si
// el servidor aún no la tiene, esta opción no se ofrece.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `recuerdos-panteon`,
    setup(E, ui = E.ui) {
      const M = E.api?.memorials,
        V = E.api?.pantheon,
        R = E.recuerdos;
      if (!M?.enPanteon || !V?.ve || !ui?.show || !E.crear) return;
      const redondo = () => !!E.galeria?.activa,
        porPiso = () => (redondo() ? E.galeria.porPiso : 40),
        // del número de nicho a su piso y su sitio en la pared, y al revés
        lugar = (n) => ({ piso: Math.floor(n / porPiso()) + 1, i: redondo() ? n % porPiso() : (n % 40) * 13 + 5 }),
        numero = (piso, i) => (piso - 1) * porPiso() + (redondo() ? i : Math.max(0, Math.min(39, Math.round((i - 5) / 13)))),
        mios = () => M.mine().filter((m) => Number.isInteger(m.nicho));

      // ---------- ¿lo sabe hacer el servidor? ----------
      const nube = () => !!R?.nubeDisponible?.();
      let sabe = null; // null: aún no se sabe
      const pregunta = (q) =>
        R.rpcPublico(`eg_nicho_libre`, { p_quiero: q ?? null }).then(
          (l) => ((sabe = Number.isInteger(Number(l?.[0]?.nicho)) && l?.[0]?.nicho != null), sabe ? Number(l[0].nicho) : null),
          (e) => (/function|schema cache|404/i.test(e.message) && (sabe = !1), null),
        );
      nube() && setTimeout(() => pregunta(), 2500);
      const listo = () => !nube() || sabe === !0;

      // Hueco libre más cercano al que se quiere, sin servidor: lo que se sabe de este dispositivo
      function cercano(q) {
        const cogido = new Set(mios().map((m) => m.nicho));
        const piso = lugar(q ?? 0).piso;
        for (const p of [piso - 1, piso, piso + 1]) for (const r of p > 0 ? (E._nichos?.(p) ?? []) : []) Number.isInteger(r.hueco) && cogido.add((p - 1) * porPiso() + r.hueco);
        for (let d = 0, a = q ?? 0; ; d++) for (const n of [a + d, a - d]) if (n >= 0 && !cogido.has(n)) return n;
      }
      // Junto a los suyos, si ya hay alguno de la familia
      const junto = () => mios().at(-1) ?? null;
      async function pon(m, quiero) {
        const q = quiero ?? (junto() ? junto().nicho + 1 : void 0);
        let n = null;
        if (nube()) {
          n = await pregunta(q);
          if (n === null && !sabe) return null;
        }
        // el servidor no sabe de los que solo están en este dispositivo
        n = cercano(n ?? q);
        const { nicho, ...resto } = m;
        const id = M.enPanteon(resto, n);
        return (actualiza(), id);
      }

      // ---------- que se vean en su sitio ----------
      const antes = E._nichos,
        hechos = new Map(); // el mismo objeto mientras no cambie, para no repintar
      const propio = (m, hueco) => {
        const y = hechos.get(m.id);
        if (y?.m === m && y.hueco === hueco) return y.o;
        const o = { ...m, hueco };
        return (hechos.set(m.id, { m, hueco, o }), o);
      };
      E._nichos = (piso) => {
        const N = porPiso(),
          de = (piso - 1) * N,
          m = mios().filter((m) => m.nicho >= de && m.nicho < de + N),
          ids = new Set(m.map((e) => e.id)),
          huecos = new Set(m.map((e) => e.nicho - de));
        return [...(antes?.(piso) ?? []).filter((r) => !ids.has(r.id) && !huecos.has(r.hueco)), ...m.map((e) => propio(e, e.nicho - de))];
      };
      // El piso en el que se está, al día. Si alguno se ha ido de un hueco, se monta de nuevo
      function actualiza(entero = !1) {
        const s = V.state?.();
        if (!s) return;
        entero || !redondo() ? V.refresh() : E.galeria.datos(s.level, E._nichos(s.level));
        marca(s.level);
      }

      // ---------- huecos que ya tienen dueño y aún no se ven ----------
      const reservas = new Map(); // piso → { t, l }
      async function marca(piso) {
        if (!nube() || !sabe) return;
        const N = porPiso(),
          K = N + `:` + piso;
        let r = reservas.get(K);
        if (!r || Date.now() - r.t > 6e4) {
          r = { t: Date.now(), l: await R.rpcPublico(`eg_nicho_reservados`, { p_desde: (piso - 1) * N, p_cuantos: N }).catch(() => []) };
          reservas.set(K, r);
          reservas.size > 20 && reservas.delete(reservas.keys().next().value);
        }
        const s = V.state?.();
        if (s?.level !== piso || porPiso() !== N) return;
        const lista = V.list();
        for (const x of r.l ?? []) {
          const n = lista[lugar(Number(x)).i];
          if (!n || n.familia || n.claim || n.reservado) continue;
          (Object.assign(n, { empty: !0, reservado: !0, record: void 0, name: ``, words: ``, years: `` }), E.galeria?.piso?.sucios?.add(n.i));
          E.galeria?.piso && (E.galeria.piso.cerca = null);
        }
      }
      let acc = 0,
        visto = null;
      E.bus.on(`frame`, ({ dt = 0.016, player: p }) => {
        if ((acc += dt) < 0.7) return;
        acc = 0;
        const s = p?.inside ? V.state?.() : null,
          l = s ? V.list() : null; // otra lista: se ha montado otro piso
        if (!l?.length || l === visto) return;
        visto = l;
        marca(s.level);
      });

      // ---------- ir ----------
      function ir(n) {
        ui.close?.();
        const { piso, i } = lugar(n);
        V.state?.()?.level === piso ? V.show(i) : V.ve(piso, i);
      }
      const donde = (id) => {
        const n = M.get(id)?.nicho;
        if (!Number.isInteger(n)) return null;
        const { piso } = lugar(n);
        return `Panteón · Piso ${piso} · Nicho ${(n % porPiso()) + 1}`;
      };
      const nombres = (n) => {
        const { piso } = lugar(n);
        return `piso ${piso}, nicho ${(n % porPiso()) + 1}`;
      };

      E.panteon = {
        listo,
        comprueba: () => pregunta(),
        pon,
        ir,
        donde,
        // lo que se le dice a quien elige «Panteón» al crear
        promesa: (n) => (Number.isInteger(n) ? `Tendrá este hueco del panteón: ${nombres(n)}. No ocupa sitio fuera.` : junto() ? `Tendrá su nicho en el panteón, junto a ${junto().name}. No ocupa sitio fuera.` : `Tendrá su nicho en el panteón, para siempre. No ocupa sitio fuera.`),
        cambia(m) {
          const n = M.get(m.id)?.nicho;
          (actualiza(!0), ui.notify(`Ese hueco ya era de otra familia. ${m.name} está en el libre más cercano: ${nombres(n)}.`));
        },
        // ficha de un hueco libre
        hueco(n, caja) {
          const num = numero(n.level, n.i),
            de = junto();
          caja.append(ui.el(`p`, `Este hueco está libre: ${nombres(num)}. Puede ser el de tu mascota, con su retrato, su lápida y sus palabras. No ocupa sitio en el mapa.`));
          de && caja.append(ui.el(`p`, `${de.name} está en el ${nombres(de.nicho)}.`, `muted`));
          caja.append(ui.button(`Crear su recuerdo aquí`, () => E.crear(`panteon`, num), `leaf`, `primary`));
        },
      };

      // Las mascotas de muestra llenan la pared mientras llega la gente: su hueco también se puede elegir
      E.bus.on(`nicho`, ({ nicho: n, content }) => {
        const r = n.record;
        if (r?.ajeno && r.nicho && !Number.isFinite(r.nicho.x) && E.nube?.traer) {
          // de otra familia y solo en el panteón: sus fotos y su historia se abren desde aquí
          const b = ui.button(`Abrir su recuerdo`, async () => {
            b.disabled = !0;
            const m = await E.nube.traer(r.id).catch(() => null);
            b.isConnected && (m ? ui.card(m, !0) : ((b.disabled = !1), ui.notify(`Ahora no se ha podido abrir. Inténtalo en un rato.`)));
          }, `book`, `primary`);
          return void content.append(b);
        }
        if (n.familia || n.claim || r?.id || !listo()) return;
        content.append(
          ui.el(`p`, `Es una mascota de muestra: este hueco está libre.`, `muted`),
          ui.button(`Dar este hueco a mi mascota`, () => E.crear(`panteon`, numero(n.level, n.i)), `leaf`, `primary`),
        );
      });
      E.bus.on(`card`, ({ memorial: m, content }) => {
        if (!Number.isInteger(m.nicho)) return;
        const box = ui.el(`section`, ``, `lv-rc`),
          fila = ui.el(`div`, ``, `row`);
        fila.append(ui.button(`Ir a su nicho`, () => ir(m.nicho), `walk`, `line`));
        (box.append(ui.el(`h3`, `Dónde descansa`), ui.el(`p`, `En el panteón, ${nombres(m.nicho)}.`, `muted`), fila), content.append(box));
      });

      // ---------- el taller, sin lápida fuera que mirar: su memorial, arriba, girando ----------
      E.bus.on(`taller`, ({ memorial: m }) => {
        if (!Number.isInteger(m.nicho) || !E.memorial3d) return;
        const v = ui.el(`div`, ``, `lv-taller-muestra`),
          c = document.createElement(`canvas`);
        (c.setAttribute(`role`, `img`), c.setAttribute(`aria-label`, `Así va quedando su lápida`), v.append(c), ui.app.append(v));
        let ultimo = M.get(m.id);
        let o = null;
        // un momento después: al cerrarse la ficha se apaga la escena que estuviera viva
        setTimeout(() => (o = E.memorial3d.escena(c, E.memorial3d.limpio(ultimo), { siempre: !0, velas: 2, flores: 3 })), 350);
        const t = setInterval(() => {
          if (!document.querySelector(`.taller`)) return (clearInterval(t), v.remove(), actualiza());
          const n = M.get(m.id);
          n && o && n !== ultimo && ((ultimo = n), o.pon(E.memorial3d.limpio(n)));
        }, 200);
      });
      const css = document.createElement(`style`);
      css.textContent = `.lv-taller-muestra{position:fixed;z-index:6;left:50%;top:calc(76px + env(safe-area-inset-top));transform:translateX(-50%);width:min(440px,calc(100vw - 24px));bottom:calc(min(50vh,460px) + 26px);border-radius:22px;overflow:hidden;background:#10203a;box-shadow:0 14px 40px #0008,0 0 0 1px #e9c57c55}
.lv-taller-muestra canvas{display:block;width:100%;height:100%;cursor:grab;touch-action:none}
@media (max-height:520px) and (orientation:landscape){.lv-taller-muestra{left:12px;top:12px;bottom:12px;transform:none;width:calc(52vw - 32px)}}`;
      document.head.append(css);
    },
  });
})();
