// Plugin: accesibilidad
// ------------------------------------------------------------------------------
// Opciones en «A tu ritmo → Accesibilidad» (se recuerdan entre visitas):
//  - Tamaño de la letra: Normal, Grande (125 %) o Muy grande (150 %). Agranda los textos
//    de las ventanas, los avisos, el botón de acción, el chat y los nombres de los botones.
//    Lee las hojas de estilo del juego y de los plugins y escala sus tamaños fijos, así que
//    también vale para lo que añadan plugins nuevos. El rótulo «Evergrove» y los letreros
//    dibujados dentro del mundo 3D no cambian.
//  - Más contraste: botones opacos con borde blanco, textos sin transparencias, avisos
//    sobre negro, ventanas con letra casi negra y nada se atenúa al pasear. Si el sistema
//    pide más contraste, empieza encendido.
//  - Anunciar dónde estoy y lo que hay cerca (para lector de pantalla): al cambiar de lugar
//    o al aparecer una acción («Entrar en la casa»…) se anuncia sin interrumpir.
//  - ¿Dónde estoy? (tecla O, o el botón del apartado): lugar, hacia dónde miras, hora,
//    estación y tiempo, los tres sitios con nombre más cercanos con su distancia y su lado,
//    y la acción disponible. Hay un botón invisible al principio de la pantalla que aparece
//    al llegar con el tabulador.
//  - Uso con una sola mano (derecha o izquierda): la palanca, el botón de acción, Mapa,
//    Recuerdos y Ajustes, y las columnas de botones bajan a la esquina de esa mano; las
//    ventanas salen desde abajo con «Cerrar» siempre a mano, abajo.
//    «Girar con la palanca»: con una sola mano, empujar la palanca a un lado gira la vista
//    (no hace falta el otro dedo para mirar); arriba y abajo siguen siendo andar.
// También, siempre: los botones sin nombre toman el de su título, los que se encienden y
// apagan (Bici, Lápida…) dicen si están pulsados, y el minimapa se puede usar con teclado.
// No cambia nada del juego: solo clases en <html>, estilos y atributos ARIA.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `accesibilidad`,
    setup(E) {
      if (typeof document === `undefined` || !document.documentElement) return;
      const html = document.documentElement;
      const st = E.storage;
      const mm = (q) => (typeof matchMedia === `function` ? matchMedia(q) : null);
      const pideContraste = !!mm(`(prefers-contrast: more)`)?.matches;
      const S = {
        letra: [0, 1, 2].includes(st.get(`acc:letra`, 0)) ? st.get(`acc:letra`, 0) : 0,
        contraste: st.get(`acc:contraste`, null) ?? pideContraste,
        anunciar: st.get(`acc:anunciar`, !0) !== !1,
        mano: [``, `d`, `i`].includes(st.get(`acc:mano`, ``)) ? st.get(`acc:mano`, ``) : ``,
        girar: st.get(`acc:girar`, !0) !== !1,
      };
      const K = [1, 1.25, 1.5],
        KH = [1, 1.15, 1.3]; // los botones de la pantalla crecen menos para que quepan

      // ---------- Estilos fijos: contraste, una mano, lector ----------
      const css = document.createElement(`style`);
      css.id = `lv-acc-css`;
      css.textContent = estilosFijos();
      document.head.append(css);
      const letraCss = document.createElement(`style`);
      letraCss.id = `lv-acc-letra`;
      document.head.append(letraCss);

      function aplicar() {
        html.classList.toggle(`lv-letra`, S.letra > 0);
        html.classList.toggle(`lv-letra-1`, S.letra === 1);
        html.classList.toggle(`lv-letra-2`, S.letra === 2);
        html.style.setProperty(`--lv-k`, String(K[S.letra]));
        html.style.setProperty(`--lv-kh`, String(KH[S.letra]));
        html.classList.toggle(`lv-contraste`, !!S.contraste);
        html.classList.toggle(`lv-mano`, !!S.mano);
        html.classList.toggle(`lv-mano-d`, S.mano === `d`);
        html.classList.toggle(`lv-mano-i`, S.mano === `i`);
        S.letra > 0 ? escalarLetra() : (letraCss.textContent = ``);
      }

      // ---------- Letra grande: escala los tamaños fijos de todas las hojas ----------
      // Cada regla con un tamaño de letra (px, rem, vw…) se copia con un selector más fuerte
      // y el tamaño multiplicado por --lv-k. No se toca la letra de <html> para que las
      // medidas en rem de los botones (alto, ancho) no crezcan.
      const SALTAR = /#loader|\.ld-|^\.brand(?![-\w])(?!.*\.location)|\.brand>span|\.brand span/;
      const PANTALLA = /(^|[\s>+~(])(\.tool|nav|\.rail|\.flight-panel|\.badge|\.location|header|footer|\.links|kbd|\.lv-etq|\.altitude)(?![-\w])/;
      function trozos(sel) {
        const out = [];
        let d = 0,
          cur = ``;
        for (const ch of sel) {
          if (ch === `(` || ch === `[`) d++;
          else if (ch === `)` || ch === `]`) d--;
          if (ch === `,` && d === 0) (out.push(cur), (cur = ``));
          else cur += ch;
        }
        out.push(cur);
        return out.map((s) => s.trim()).filter(Boolean);
      }
      const prefijo = (s) =>
        /^html(?![-\w])/.test(s) ? s.replace(/^html/, `html.lv-letra`) : /^:root(?![-\w])/.test(s) ? s.replace(/^:root/, `:root.lv-letra`) : `html.lv-letra ` + s;
      const escala = (v, k) => (v && /\d(px|rem|vw|vh|vmin|vmax|dvh|svh|lvh)\b/.test(v) ? `calc(${v} * var(${k}))` : null);
      function recorrer(reglas, out) {
        for (const r of reglas) {
          try {
            if (r.cssRules && (r.type === 4 || r.type === 12)) {
              const dentro = [];
              recorrer(r.cssRules, dentro);
              const cond = r.type === 4 ? `@media ${r.media?.mediaText ?? r.conditionText}` : `@supports ${r.conditionText}`;
              dentro.length && out.push(`${cond}{${dentro.join(``)}}`);
              continue;
            }
            if (!r.selectorText || !r.style) continue;
            const fs = r.style.getPropertyValue(`font-size`),
              lh = r.style.getPropertyValue(`line-height`);
            if (!fs && !lh) continue;
            const partes = trozos(r.selectorText).filter((p) => !SALTAR.test(p));
            if (!partes.length) continue;
            for (const [lista, k] of [
              [partes.filter((p) => PANTALLA.test(p)), `--lv-kh`],
              [partes.filter((p) => !PANTALLA.test(p)), `--lv-k`],
            ]) {
              if (!lista.length) continue;
              const f = escala(fs, k),
                l = escala(lh, k);
              if (!f && !l) continue;
              const imp = (p) => (r.style.getPropertyPriority(p) === `important` ? `!important` : ``);
              out.push(`${lista.map(prefijo).join(`,`)}{${f ? `font-size:${f}${imp(`font-size`)};` : ``}${l ? `line-height:${l}${imp(`line-height`)};` : ``}}`);
            }
          } catch {}
        }
      }
      let ultimaHoja = ``;
      function escalarLetra() {
        const out = [];
        for (const hoja of document.styleSheets) {
          const n = hoja.ownerNode;
          if (n === letraCss || n === css) continue;
          try {
            recorrer(hoja.cssRules, out);
          } catch {}
        }
        // Ventanas algo más anchas para que quepa la letra grande
        out.push(
          `html.lv-letra-1 dialog:not(.wide-dialog){width:min(500px,96vw,calc(100vw - 2 * max(var(--inset-left,0px),var(--inset-right,0px)) - 12px))}`,
          `html.lv-letra-2 dialog:not(.wide-dialog){width:min(580px,96vw,calc(100vw - 2 * max(var(--inset-left,0px),var(--inset-right,0px)) - 12px))}`,
          `html.lv-letra .hud .action{max-width:min(30rem,calc(100vw - 32px))}`,
        );
        const t = out.join(`\n`);
        t !== ultimaHoja && ((letraCss.textContent = t), (ultimaHoja = t));
        // que quede la última para ganar a lo que se añada antes
        document.head.lastElementChild !== letraCss && document.head.append(letraCss);
      }
      // Los plugins añaden sus estilos al arrancar: se vuelve a escalar cuando aparecen.
      let reescala = 0;
      new MutationObserver((ms) => {
        if (!S.letra || ms.every((m) => [...m.addedNodes].every((n) => n === letraCss || n === css))) return;
        clearTimeout(reescala);
        reescala = setTimeout(escalarLetra, 250);
      }).observe(document.head, { childList: !0 });
      E.bus.on(`ready`, () => setTimeout(aplicar, 0));

      // ---------- Lector de pantalla ----------
      const voz = document.createElement(`div`);
      voz.className = `lv-sr`;
      voz.setAttribute(`role`, `status`);
      voz.setAttribute(`aria-live`, `polite`);
      voz.setAttribute(`aria-atomic`, `true`);
      document.body?.append(voz);
      let vozT = 0;
      function decir(texto) {
        // Se vacía y se vuelve a escribir para que el lector lo lea aunque se repita.
        clearTimeout(vozT);
        voz.textContent = ``;
        vozT = setTimeout(() => (voz.textContent = texto), 60);
      }
      E.acc = { decir, describir: () => describir(), estado: S };

      // Lugar: el rótulo de arriba cambia al entrar en una casa, un pueblo, un planeta…
      let lugarAntes = ``,
        lugarT = 0;
      function vigilarLugar() {
        const loc = document.querySelector(`.brand .location`);
        if (!loc) return !1;
        new MutationObserver(() => {
          clearTimeout(lugarT);
          lugarT = setTimeout(() => {
            const t = loc.textContent.trim();
            if (!t || t === lugarAntes) return;
            lugarAntes = t;
            S.anunciar && !document.querySelector(`dialog[open]`) && decir(`Estás en ` + t + `.`);
          }, 900);
        }).observe(loc, { childList: !0, characterData: !0, subtree: !0 });
        lugarAntes = loc.textContent.trim();
        return !0;
      }
      vigilarLugar() || E.bus.on(`ready`, vigilarLugar);

      // Acción cercana (el botón «Acción» del juego)
      const accionBtn = () => document.querySelector(`.hud > button.action`);
      const accionTexto = () => {
        const b = accionBtn();
        if (!b || b.hidden || document.body.classList.contains(`cine`)) return ``;
        return (b.querySelector(`span`)?.textContent ?? b.textContent ?? ``).trim();
      };
      let accionVista = ``,
        accionDesde = 0,
        accionDicha = ``,
        accionCuando = 0;
      setInterval(() => {
        const t = accionTexto(),
          ahora = Date.now();
        if (t !== accionVista) ((accionVista = t), (accionDesde = ahora));
        if (!S.anunciar || !t || ahora - accionDesde < 700 || document.querySelector(`dialog[open]`)) return;
        if (t === accionDicha && ahora - accionCuando < 2e4) return;
        ((accionDicha = t), (accionCuando = ahora));
        decir(`Cerca: ${t}. Tecla E o botón de acción.`);
      }, 350);

      // Nombres y estados de los botones
      function arreglarNombres() {
        for (const b of document.querySelectorAll(`button, [role=button]`)) {
          if (!b.getAttribute(`aria-label`) && !b.getAttribute(`aria-labelledby`) && !b.textContent.trim()) {
            const t = b.getAttribute(`title`);
            t && b.setAttribute(`aria-label`, t);
          }
          if (b.matches(`.tool[data-on]`)) {
            const on = b.dataset.on === `true` ? `true` : `false`;
            b.getAttribute(`aria-pressed`) !== on && b.setAttribute(`aria-pressed`, on);
          }
        }
        // Minimapa: es un botón dibujado; que se pueda alcanzar y pulsar con el teclado.
        const mini = document.querySelector(`canvas.minimap`);
        if (mini && !mini.hasAttribute(`tabindex`)) {
          mini.tabIndex = 0;
          mini.addEventListener(`keydown`, (e) => {
            if (e.code === `Enter` || e.code === `Space`) (e.preventDefault(), e.stopPropagation(), mini.click());
          });
        }
      }
      setInterval(arreglarNombres, 1500);

      // ---------- ¿Dónde estoy? ----------
      const ESTACIONES = [`primavera`, `verano`, `otoño`, `invierno`],
        TIEMPOS = [`despejado`, `nubes`, `llovizna`, `niebla`, `nieve`, `brisa`, `aurora`],
        RUMBOS = [`el norte`, `el nordeste`, `el este`, `el sudeste`, `el sur`, `el suroeste`, `el oeste`, `el noroeste`];
      const grados = (r) => (r * 180) / Math.PI;
      const norm = (a) => ((((a + 180) % 360) + 360) % 360) - 180;
      function lado(rel) {
        const a = Math.abs(rel),
          d = rel > 0 ? `derecha` : `izquierda`;
        if (a <= 30) return `delante`;
        if (a <= 70) return `delante a tu ${d}`;
        if (a <= 110) return `a tu ${d}`;
        if (a <= 150) return `detrás a tu ${d}`;
        return `detrás`;
      }
      function metros(m) {
        if (m < 15) return `a pocos pasos`;
        if (m < 1000) return `a ${Math.round(m / 10) * 10} m`;
        return `a ${(m / 1000).toFixed(1).replace(`.`, `,`)} km`;
      }
      let ultimoEnv = null;
      E.bus.on(`frame`, (f) => (ultimoEnv = f?.env ?? ultimoEnv));
      function describir() {
        const p = E.player();
        const partes = [];
        const lugar = document.querySelector(`.brand .location`)?.textContent.trim();
        partes.push(lugar ? `Estás en ${lugar}${p?.inside ? `, dentro` : ``}.` : `Estás paseando.`);
        let rumbo = null;
        if (p && Number.isFinite(p.yaw)) {
          // El juego mira al norte con -z y al este con +x.
          rumbo = grados(Math.atan2(Math.sin(p.yaw), -Math.cos(p.yaw)));
          !p.inside && partes.push(`Miras hacia ${RUMBOS[Math.round((((rumbo % 360) + 360) % 360) / 45) % 8]}.`);
        }
        if (p?.flying) {
          const suelo = E.api?.lv?.ground?.(p.x, p.z);
          Number.isFinite(suelo) && partes.push(`Vuelas a ${Math.max(0, Math.round(p.y - suelo))} m del suelo.`);
        }
        const env = E.api?.lv?.env?.() ?? ultimoEnv;
        if (env && Number.isFinite(env.hour)) {
          const h = Math.floor(env.hour),
            m = Math.floor((env.hour - h) * 60);
          let t = `Son las ${String(h).padStart(2, `0`)}:${String(m).padStart(2, `0`)}`;
          ESTACIONES[env.season] && (t += `, ${ESTACIONES[env.season]}`);
          TIEMPOS[env.weather] && (t += `, ${TIEMPOS[env.weather]}`);
          partes.push(t + `.`);
        }
        try {
          const ms = E.api?.mapState?.();
          if (ms && p && rumbo != null) {
            const vistos = new Set();
            const cerca = ms.points
              .filter((q) => q.label && Number.isFinite(q.x) && Number.isFinite(q.z))
              .map((q) => ({ ...q, d: Math.hypot(q.x - p.x, q.z - p.z) }))
              .sort((a, b) => a.d - b.d)
              .filter((q) => !vistos.has(q.label) && vistos.add(q.label));
            const lista = cerca.filter((q) => q.d < 400).slice(0, 3);
            lista.length || (cerca[0] && lista.push(cerca[0]));
            const txt = lista.map((q) => `${q.label}, ${metros(q.d)}${q.d < 15 ? `` : ` ` + lado(norm(grados(Math.atan2(q.x - p.x, -(q.z - p.z))) - rumbo))}`);
            txt.length && partes.push(`Cerca: ${txt.join(`; `)}.`);
          }
        } catch {}
        const a = accionTexto();
        a && partes.push(`Puedes: ${a}.`);
        const texto = partes.join(` `);
        // ui.notify se muestra y además es un aviso que el lector lee.
        E.ui?.notify ? E.ui.notify(texto) : decir(texto);
        return texto;
      }
      addEventListener(`keydown`, (e) => {
        if (e.code !== `KeyO` || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
        const t = e.target;
        if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement || t?.isContentEditable) return;
        if (document.querySelector(`dialog[open]`)) return;
        describir();
      });
      function botonOculto() {
        const header = document.querySelector(`.hud header`);
        if (!header || header.querySelector(`.lv-donde`) || !E.ui?.button) return;
        const b = E.ui.button(`¿Dónde estoy? (tecla O)`, describir, undefined, `lv-donde`);
        b.setAttribute(`aria-keyshortcuts`, `O`);
        header.prepend(b);
        const mundo = document.querySelector(`canvas.world`);
        const al = mundo?.getAttribute(`aria-label`);
        al && !/tecla O/.test(al) && mundo.setAttribute(`aria-label`, al + ` Pulsa la tecla O para saber dónde estás.`);
      }
      E.ui ? botonOculto() : E.bus.on(`ready`, botonOculto);

      // ---------- Una sola mano: girar con la palanca ----------
      // El juego llama a E._mando(t, dt) cada fotograma (también lo usa el plugin «mando»):
      // se guarda el de otro plugin y se suma el giro después.
      let otro = typeof E._mando === `function` ? E._mando : null,
        palanca = null;
      function girar(t, dt) {
        if (!S.mano || !S.girar) return;
        palanca?.isConnected || (palanca = document.querySelector(`.hud .stick`));
        if (!palanca) return;
        const sx = (parseFloat(palanca.style.getPropertyValue(`--x`)) || 0) / 32;
        if (Math.abs(sx) < 0.15) return;
        t.x -= sx;
        t.yaw += Math.sign(sx) * (Math.abs(sx) - 0.15) * 2.1 * (dt || 0);
      }
      const unido = (t, dt) => {
        otro?.(t, dt);
        try {
          girar(t, dt);
        } catch {}
      };
      try {
        Object.defineProperty(E, `_mando`, {
          configurable: !0,
          get: () => unido,
          set: (f) => (otro = typeof f === `function` ? f : null),
        });
      } catch {}

      // ---------- Apartado en «A tu ritmo» ----------
      E.settings.add(() => {
        const ui = E.ui;
        if (!ui?.el) return [];
        const d = ui.el(`details`, ``, `lv-acc`);
        d.open = S.letra > 0 || !!S.mano || (!!S.contraste && !pideContraste);
        const cuerpo = ui.el(`div`, ``, `lv-acc-cuerpo`);
        d.append(ui.el(`summary`, `Accesibilidad`), cuerpo);
        const guarda = (k, v) => ((S[k] = v), st.set(`acc:` + k, v), aplicar());
        const filaGirar = ui.toggle(`Girar con la palanca (una mano)`, S.girar, (v) => guarda(`girar`, !!v));
        filaGirar.hidden = !S.mano;
        cuerpo.append(
          ui.select(
            `Tamaño de la letra`,
            [
              [0, `Normal`],
              [1, `Grande`],
              [2, `Muy grande`],
            ],
            S.letra,
            (v) => guarda(`letra`, Number(v) || 0),
          ),
          ui.toggle(`Más contraste`, !!S.contraste, (v) => guarda(`contraste`, !!v)),
          ui.toggle(`Anunciar dónde estoy y lo que hay cerca (lector de pantalla)`, S.anunciar, (v) => guarda(`anunciar`, !!v)),
          ui.select(
            `Uso con una sola mano`,
            [
              [``, `No, con las dos`],
              [`d`, `Con la mano derecha`],
              [`i`, `Con la mano izquierda`],
            ],
            S.mano,
            (v) => (guarda(`mano`, v === `d` || v === `i` ? v : ``), (filaGirar.hidden = !S.mano)),
          ),
          filaGirar,
          ui.button(`¿Dónde estoy? (tecla O)`, () => (ui.close?.(), setTimeout(describir, 80)), `map`, `line`),
        );
        return [d];
      });

      aplicar();

      // ---------- Hoja fija ----------
      function estilosFijos() {
        const C = `html.lv-contraste`;
        const lado = (c, A, B, flex, rev) => {
          const M = `html.lv-mano-${c}`;
          return `
${M} .hud header nav{position:fixed!important;top:auto!important;bottom:var(--lv-pie);${A}:var(--lv-borde-${A});${B}:auto;z-index:5}
${M} .hud .stick{${B}:auto!important;${A}:var(--lv-borde-${A})!important;bottom:calc(var(--lv-pie) + 66px)!important;width:108px!important;height:108px!important}
${M} .hud .action{${B}:auto!important;${A}:var(--lv-borde-${A})!important;bottom:calc(var(--lv-pie) + 188px)!important;transform:none!important;max-width:min(24rem,calc(100vw - 32px))}
${M} .rail-right,${M} .rail-left{top:auto!important;${B}:auto!important;align-items:${flex}!important}
${M} .rail-right{${A}:var(--lv-borde-${A})!important;bottom:calc(var(--lv-pie) + 252px)!important}
${M} .rail-left{${A}:calc(var(--lv-borde-${A}) + 66px)!important;bottom:calc(var(--lv-pie) + 252px)!important}
${M} .rail .flight-panel{align-items:${flex}!important}
${M} footer{bottom:calc(var(--lv-pie) + 64px)!important}
${M} dialog[open]>.close{align-self:${flex}}
@media (height<=520px){
${M} .hud .stick{width:96px!important;height:96px!important;bottom:calc(var(--lv-pie) + 62px)!important}
${M} .hud .action{${A}:calc(var(--lv-borde-${A}) + 112px)!important;bottom:calc(var(--lv-pie) + 62px)!important}
${M} .rail-right{flex-direction:${rev}!important;bottom:calc(var(--lv-pie) + 170px)!important}
${M} .rail-left{flex-direction:${rev}!important;${A}:calc(var(--lv-borde-${A}) + 196px)!important;bottom:var(--lv-pie)!important}
${M} .rail .flight-panel{flex-direction:${rev}!important}
}`;
        };
        return `
.lv-sr,.lv-donde:not(:focus){position:absolute!important;width:1px!important;height:1px!important;padding:0!important;margin:-1px!important;overflow:hidden!important;clip-path:inset(50%)!important;white-space:nowrap!important;border:0!important}
.lv-donde:focus{position:fixed;z-index:50;top:max(10px,var(--inset-top,0px));left:50%;transform:translateX(-50%);min-height:44px;padding:8px 18px;border-radius:22px;background:#0b211e;color:#fff;border:2px solid #fff;pointer-events:auto}
/* Apartado en «A tu ritmo» */
.lv-acc{border-top:1px solid rgba(47,42,38,.12);padding:4px 0}
.lv-acc>summary{list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;min-height:44px;padding:4px 2px;font-weight:700;font-size:1rem}
.lv-acc>summary::-webkit-details-marker{display:none}
.lv-acc>summary:after{content:"›";font-size:1.4rem;line-height:1;transition:transform .2s;opacity:.6}
.lv-acc[open]>summary:after{transform:rotate(90deg)}
.lv-acc-cuerpo{display:grid;gap:6px;padding:0 0 12px}
.lv-acc-cuerpo label{margin:6px 0 0}
@media (prefers-reduced-motion:reduce){.lv-acc>summary:after{transition:none}}

/* Más contraste */
${C} .hud{background:linear-gradient(#061615d0,#0000 150px calc(100% - 190px),#061615e6)!important}
${C} .hud .tool,${C} .hud .action,${C} .hud .tool.lv-etq,${C} .hud .tool.lv-crear,${C} .lv-donde:focus{background:#071a18!important;color:#fff!important;border:2px solid #fff!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;box-shadow:0 2px 10px #000a!important}
${C} .hud header nav:has(.tool.lv-etq){background:#071a18!important;border:2px solid #fff!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important}
${C} .hud header nav .tool.lv-etq{border-color:transparent!important;box-shadow:none!important}
${C} .hud .tool[data-on=true],${C} .hud .tool[aria-pressed=true],${C} .hud .tool[aria-expanded=true]{background:#ffd23c!important;color:#000!important;border-color:#000!important}
${C} .hud .tool span,${C} .hud .tool svg,${C} .tool.lv-etq>span:first-of-type{opacity:1!important}
${C} .hud .tool svg{stroke-width:2.2}
${C} .hud .action kbd{background:#fff!important;color:#000!important}
${C} .hud .stick{background:#0009!important;border:3px solid #fff!important}
${C} .hud .stick div{background:#fff!important;box-shadow:0 0 0 3px #000!important}
${C} .brand,${C} .location,${C} .hud footer,${C} .badge,${C} .flight-panel .altitude{color:#fff!important;opacity:1!important;text-shadow:0 0 2px #000,0 1px 3px #000,0 0 10px #000!important}
${C} .notice{background:#000!important;color:#fff!important;border:2px solid #fff!important}
${C} .inscription{background:#071a18f2!important;color:#fff!important;border:2px solid #fff!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important}
${C} .inscription small{color:#ffe08a!important}
${C} dialog{background:#fffdf7!important;color:#0b1a17!important}
${C} dialog::backdrop{background:#000a!important}
${C} dialog .muted,${C} dialog .kicker,${C} dialog .dates,${C} dialog .fineprint,${C} dialog :not(.on):not(.primary)>small,${C} dialog .match-note{color:#1f2b27!important;opacity:1!important}
${C} dialog .line{border-bottom:1px solid #4a564f!important}
${C} dialog .primary{background:#0b2e28!important;color:#fff!important;outline:2px solid #0b2e28}
${C} dialog select,${C} dialog input:not([type=checkbox]):not([type=range]),${C} dialog textarea{border:2px solid #1d2a26!important;background:#fff!important;color:#000!important}
${C} dialog input::placeholder,${C} dialog textarea::placeholder{color:#4b5650!important;opacity:1}
${C} .lv-chat,${C} .lv-am{background:#071a18!important;color:#fff!important;border:2px solid #fff!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important}
${C} :focus-visible{outline:4px solid #000!important;outline-offset:2px!important;box-shadow:0 0 0 7px #ffd23c!important}
/* Con más contraste nada se atenúa al pasear */
${C} body.moving .hud header nav,${C} body.moving .hud .flight-panel,${C} body.moving .hud .minimap,${C} body.moving .hud footer,${C} body.moving .hud .badge,${C} body.moving .hud .tool.return,${C} body.moving .hud .tool.onward,${C} body.moving .hud .brand,
${C} body.lv-calma header nav,${C} body.lv-calma .rail,${C} body.lv-calma footer,${C} body.lv-calma .stick,${C} body.lv-calma header .brand{opacity:1!important}

/* Una sola mano */
html.lv-mano{--lv-pie:max(12px,calc(var(--inset-bottom,0px) + 8px));--lv-borde-right:max(12px,calc(var(--inset-right,0px) + 8px));--lv-borde-left:max(12px,calc(var(--inset-left,0px) + 8px))}
${lado(`d`, `right`, `left`, `flex-end`, `row-reverse`)}
${lado(`i`, `left`, `right`, `flex-start`, `row`)}
html.lv-mano-i .badge{left:auto!important;right:var(--lv-borde-right)}
html.lv-mano-i .lv-chat{left:auto!important;right:var(--lv-borde-right)!important}
/* Ventanas desde abajo, con «Cerrar» abajo, donde llega el pulgar */
html.lv-mano dialog[open]{margin:auto auto max(6px,var(--inset-bottom,0px));display:flex;flex-direction:column}
html.lv-mano dialog[open]>*{flex-shrink:0}
html.lv-mano dialog[open]>.close{order:9;position:sticky!important;top:auto!important;right:auto!important;left:auto!important;bottom:0;margin-top:10px;width:52px;height:52px;background:var(--paper,#faf7ea);box-shadow:0 2px 12px #0b241f40;z-index:2}
`;
      }
    },
  });
})();
