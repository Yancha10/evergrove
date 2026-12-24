// Plugin: tu paseo en números
// ------------------------------------------------------------------------------
// Tiempo dentro, pasos y kilómetros, en total y hoy. No sale nada en la pantalla mientras se
// pasea: se mira en Ajustes → «Tus pasos». Se cuenta y se guarda solo en este dispositivo; no se
// envía a nadie. El tiempo se para con la pestaña oculta. Los saltos del mapa no suman.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `contador`,
    setup(E) {
      const K = `contador`,
        nuevo = () => ({ s: 0, pasos: 0, pie: 0, bici: 0, vuelo: 0, nado: 0 }),
        dia = () => {
          const d = new Date();
          return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
        };
      const limpio = (o) => {
        const n = nuevo();
        for (const k in n) n[k] = Number.isFinite(o?.[k]) && o[k] > 0 ? o[k] : 0;
        return n;
      };
      let g = {};
      try {
        g = E.storage.get(K, {}) ?? {};
      } catch {}
      const S = { desde: g.desde ?? dia(), vueltas: g.vueltas | 0, total: limpio(g.total), dia: g.dia === dia() ? g.dia : dia(), hoy: g.dia === dia() ? limpio(g.hoy) : nuevo() };
      const guarda = () => {
        try {
          E.storage.set(K, S);
        } catch {}
      };
      let u = null,
        t0 = 0,
        tG = 0;
      const suma = (k, v) => ((S.total[k] += v), (S.hoy[k] += v));
      E.bus.on(`vuelta`, () => (S.vueltas++, (u = null)));
      E.bus.on(`frame`, () => {
        const p = E.player(),
          t = performance.now(),
          dt = t0 ? (t - t0) / 1000 : 0;
        t0 = t;
        if (!p || document.hidden) return void (u = null);
        // parones largos (pestaña dormida, móvil bloqueado) no cuentan como tiempo dentro
        dt < 5 && suma(`s`, dt);
        const lugar = p.space + (p.inside ? 1 : 0);
        if (u && u.l === lugar && !p.deck) {
          const d = Math.hypot(p.x - u.x, p.z - u.z),
            y = p.space !== `earth` ? Math.abs(p.y - u.y) : 0,
            m = Math.hypot(d, y);
          // más de 40 m/s no es andar ni volar: es un salto del mapa
          if (m > 0.0005 && m < Math.max(1.5, 40 * dt)) {
            const agua = p.space === `earth` && !p.inside && !p.flying ? E.api?.lv?.agua?.(p.x, p.z) : null;
            if (p.flying) suma(`vuelo`, m);
            else if (E.api?.riding?.()) suma(`bici`, m);
            else if (agua != null && p.y < agua - 0.5) suma(`nado`, m);
            else {
              suma(`pie`, m);
              // zancada: corta al andar, más larga al correr
              suma(`pasos`, m / (m / Math.max(dt, 0.004) > 4 ? 0.95 : 0.65));
            }
          }
        }
        u = { x: p.x, y: p.y, z: p.z, l: lugar };
        if (t - tG > 15000) {
          tG = t;
          if (S.dia !== dia()) ((S.dia = dia()), (S.hoy = nuevo()));
          guarda();
        }
      });
      addEventListener(`pagehide`, guarda);
      document.addEventListener(`visibilitychange`, () => document.hidden && guarda());

      const N = (n) => Math.floor(n).toLocaleString(`es-ES`, { useGrouping: !0 }),
        km = (m) => (m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toLocaleString(`es-ES`, { maximumFractionDigits: m < 1e5 ? 1 : 0 })} km`),
        T = (s) => {
          const m = Math.floor(s / 60),
            h = Math.floor(m / 60);
          return h ? `${N(h)} h ${m % 60} min` : m ? `${m} min` : `< 1 min`;
        },
        todo = (o) => o.pie + o.bici + o.vuelo + o.nado;
      function ver() {
        const ui = E.ui,
          caja = ui?.show?.(`Tus pasos`);
        if (!caja) return;
        const r = ui.el(`div`, ``, `lv-cont`);
        const pinta = () => {
          const tabla = ui.el(`table`),
            fila = (a, b, c, h) => {
              const tr = ui.el(`tr`);
              (tr.append(ui.el(`th`, a), ui.el(h ? `th` : `td`, b), ui.el(h ? `th` : `td`, c)), tabla.append(tr));
            };
          const { hoy: a, total: b } = S;
          fila(``, `Hoy`, `En total`, 1);
          fila(`Tiempo dentro`, T(a.s), T(b.s));
          fila(`Pasos`, N(a.pasos), N(b.pasos));
          fila(`Distancia`, km(todo(a)), km(todo(b)));
          for (const [k, n] of [[`pie`, `A pie`], [`bici`, `En bici`], [`vuelo`, `Volando`], [`nado`, `Nadando`]]) b[k] >= 1 && fila(n, km(a[k]), km(b[k]));
          S.vueltas && fila(`Vueltas al mundo`, ``, N(S.vueltas));
          r.replaceChildren(tabla, ui.el(`p`, `Se cuenta solo en este dispositivo y no se envía a nadie.`));
        };
        (pinta(), caja.append(r));
        const id = setInterval(() => (r.isConnected ? pinta() : clearInterval(id)), 1000);
      }
      const css = document.createElement(`style`);
      css.textContent = `
.lv-cont table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}
.lv-cont th,.lv-cont td{padding:10px 0;text-align:right;border-bottom:1px solid color-mix(in srgb,currentColor 12%,transparent);font-weight:400}
.lv-cont tr:first-child th{opacity:.7;font-size:.86rem}
.lv-cont th:first-child{text-align:left;font-weight:600}
.lv-cont p{margin-top:14px;opacity:.72;font-size:.86rem}`;
      document.head.append(css);
      E.settings?.add?.(() => {
        const b = E.ui?.el?.(`button`, `Tus pasos`);
        if (!b) return [];
        ((b.type = `button`), (b.onclick = ver));
        return [b];
      });
      E.contador = { ver, datos: () => structuredClone(S) };
    },
  });
})();
