// Idiomas de la app
// ------------------------------------------------------------------------------
// El juego está escrito en español. Aquí se cambian los textos que salen en pantalla por los
// del idioma elegido, sin tocar el código que los crea: se vigila la página y cada texto que
// esté en las tablas de src/i18n/ se sustituye. Lo que no esté en las tablas se queda en
// español. Los textos en español se recuerdan: se puede cambiar de idioma sin recargar.
//   * src/i18n/es.txt manda: cada idioma tiene las mismas filas y casillas (lo comprueba build.mjs).
//   * {} es un hueco («Piso {}»). Los textos con « · » se traducen trozo a trozo.
//   * No se tocan los mensajes de otras personas ni los nombres de las mascotas.
//   * Quien lea textos de la página para decidir algo debe usar E.es(elemento).
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove,
    T = globalThis.__EVERGROVE_I18N__;
  if (!E || !T?.es) return;
  const NOMBRES = { es: `Español`, en: `English`, zh: `中文`, hi: `हिन्दी`, ar: `العربية`, fr: `Français`, it: `Italiano`, gl: `Galego`, ca: `Català`, eu: `Euskara`, nl: `Nederlands`, pl: `Polski`, uk: `Українська`, ro: `Română`, sv: `Svenska`, no: `Norsk`, bn: `বাংলা`, pt: `Português`, ru: `Русский`, ur: `اردو`, id: `Bahasa Indonesia`, de: `Deutsch`, ja: `日本語`, mr: `मराठी`, te: `తెలుగు`, tr: `Türkçe`, ta: `தமிழ்`, vi: `Tiếng Việt`, tl: `Filipino`, ko: `한국어` };
  const base = (l) => {
    const b = String(l ?? ``).toLowerCase().split(/[-_]/)[0];
    return b === `fil` ? `tl` : b === `in` ? `id` : b === `nb` || b === `nn` ? `no` : b === `ast` || b === `an` ? `es` : b;
  };
  const quiere = () => {
    const g = E.storage.get(`idioma-app`, null);
    if (T[g]) return g;
    for (const l of globalThis.navigator?.languages ?? [globalThis.navigator?.language]) if (T[base(l)]) return base(l);
    return globalThis.navigator?.language ? `en` : `es`;
  };
  let lang = quiere();

  // ---------- Tablas ----------
  const indice = new Map(T.es.map((t, i) => [t, i]));
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, `\\$&`);
  // En estos, el hueco es un nombre propio y no se traduce
  const PROPIO = /^(Recordar a|Encender una vela a|Saludar a|Sigue las luces|Charla por escrito|Ilustración|Un momento con|Paseante|Añadir como|Haz que|Has saludado|Ahora eres|Se crea|Escribe a|\{\} te saluda|Le encantaba|Mensaje de la)/;
  // La letra pequeña que solo está en inglés
  // (en gallego, catalán y euskera se deja en español: quien los habla lo entiende mejor)
  const DE_AQUI = /^(gl|ca|eu)$/;
  const R = globalThis.__EVERGROVE_I18N_RESTO__ ?? {};
  const hueco = (t, x) => ({ ...x, propio: PROPIO.test(t), re: new RegExp(`^` + t.split(`{}`).map(esc).join(`(.+?)`) + `$`) });
  const patrones = T.es.flatMap((t, i) => (t.includes(`{}`) ? [hueco(t, { i })] : [])).concat(
    Object.keys(R).filter((t) => t.includes(`{}`)).sort((a, b) => b.length - a.length).map((t) => hueco(t, { en: R[t] })),
  );
  let cache = new Map();
  function uno(s) {
    const i = indice.get(s);
    if (i !== undefined) return T[lang][i];
    if (!DE_AQUI.test(lang) && Object.hasOwn(R, s)) return R[s];
    for (const p of patrones) {
      if (p.en && DE_AQUI.test(lang)) continue;
      const m = p.re.exec(s);
      if (!m) continue;
      let k = 0;
      return (p.en ?? T[lang][p.i]).replace(/\{\}/g, () => ((k += 1), p.propio ? m[k] : trozos(m[k])));
    }
    // adornos delante: «🕯️ 3 velas», «↑ Valle del Roble»
    const a = /^([^\p{L}\p{N}]+)(.+)$/u.exec(s);
    return a && a[1] !== s ? a[1] + uno(a[2]) : s;
  }
  function trozos(s) {
    const t = uno(s);
    return t !== s || !s.includes(` · `) ? t : s.split(` · `).map(uno).join(` · `);
  }
  function tr(s) {
    if (lang === `es` || !s) return s;
    let r = cache.get(s);
    if (r === undefined) {
      const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s),
        n = m[2].replace(/\s+/g, ` `);
      const t = n.length > 1500 || !/\p{L}/u.test(n) ? n : trozos(n);
      r = t === n ? s : m[1] + t + m[3];
      cache.size > 4000 && cache.clear();
      cache.set(s, r);
    }
    return r;
  }

  // ---------- Página ----------
  const visto = new WeakMap(), // nodo de texto → { es, out }
    vistoA = new WeakMap(); // elemento → { atributo: { es, out } }
  const ATR = [`placeholder`, `title`, `aria-label`, `alt`];
  const deMascota = (s) => {
    try {
      return !!E.api?.memorials?.mine?.()?.some((m) => m.name === s);
    } catch {
      return !1;
    }
  };
  const ajeno = (el) => {
    if (!el?.closest || el.closest(`.lv-tr`)) return !1;
    return !!el.closest(`script,style,.licenses,[data-sin-traducir],.lv-am .msg,.lv-chat-line:not(.note)`);
  };
  const traducible = (es, el) => {
    const t = tr(es);
    return t === es || ajeno(el) || deMascota(es.trim()) ? es : t;
  };
  function texto(n) {
    const v = visto.get(n);
    const es = v && v.out === n.data ? v.es : n.data;
    const out = traducible(es, n.parentElement);
    if (out === es && !v) return;
    visto.set(n, { es, out });
    out !== n.data && (n.data = out);
  }
  function atributo(el, a) {
    const x = el.getAttribute(a);
    if (x == null) return;
    const v = vistoA.get(el) ?? {};
    const es = v[a] && v[a].out === x ? v[a].es : x;
    const out = traducible(es, el);
    if (out === es && !v[a]) return;
    ((v[a] = { es, out }), vistoA.set(el, v));
    out !== x && el.setAttribute(a, out);
  }
  function recorrer(raiz) {
    if (raiz.nodeType === 3) return texto(raiz);
    if (raiz.nodeType !== 1) return;
    const w = document.createTreeWalker(raiz, 5);
    for (let n = raiz; n; n = w.nextNode()) if (n.nodeType === 3) texto(n);
      else for (const a of ATR) n.hasAttribute(a) && atributo(n, a);
  }
  const SISTEMA = /^(uk|pl|ro|zh|ja|ko|ru|ar|ur|hi|mr|bn|te|ta|vi|tr)$/;
  function marcar() {
    const h = document.documentElement;
    h.lang = lang;
    h.toggleAttribute?.(`data-rtl`, lang === `ar` || lang === `ur`);
    h.toggleAttribute?.(`data-letra-sistema`, SISTEMA.test(lang));
  }
  const hayPagina = typeof MutationObserver === `function` && typeof document !== `undefined` && !!document.createTreeWalker && !!document.body?.nodeType;
  if (hayPagina) {
    const css = document.createElement(`style`);
    css.textContent = `
html[data-rtl] dialog,html[data-rtl] .lv-chat-card,html[data-rtl] .lv-am,html[data-rtl] .notice{direction:rtl;text-align:start}
html[data-rtl] .action,html[data-rtl] .tool{unicode-bidi:plaintext}
html[data-letra-sistema] body,html[data-letra-sistema] body *{font-family:system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans","Noto Sans Arabic","Noto Sans Devanagari","Noto Sans Bengali","Noto Sans Telugu","Noto Sans Tamil","Noto Sans CJK SC",sans-serif!important;letter-spacing:normal!important}
html:not([lang=es]) .lv-shape button,html:not([lang=es]) .lv-rapidos button{min-width:0;overflow-wrap:anywhere;hyphens:auto}
html:not([lang=es]) .lv-shape{grid-template-columns:repeat(3,minmax(0,1fr))}
html:not([lang=es]) .action{max-width:min(78vw,420px);white-space:normal}
.lv-idioma select{font-weight:600}`;
    document.head.append(css);
    marcar();
    new MutationObserver((ms) => {
      if (lang === `es`) return;
      for (const m of ms)
        if (m.type === `characterData`) texto(m.target);
        else if (m.type === `attributes`) atributo(m.target, m.attributeName);
        else for (const n of m.addedNodes) recorrer(n);
    }).observe(document.body, { childList: !0, subtree: !0, characterData: !0, attributes: !0, attributeFilter: ATR });
    lang !== `es` && recorrer(document.body);
  }

  // ---------- Para el resto del código ----------
  // El texto en español de un elemento, aunque en pantalla esté en otro idioma
  E.es = (el) => {
    if (!hayPagina || !el) return el?.textContent ?? ``;
    if (el.nodeType === 3) return visto.get(el)?.out === el.data ? visto.get(el).es : el.data;
    let t = ``;
    const w = document.createTreeWalker(el, 4);
    while (w.nextNode()) t += E.es(w.currentNode);
    return t;
  };
  E.esAtributo = (el, a) => {
    const x = el?.getAttribute?.(a) ?? null,
      v = vistoA.get(el)?.[a];
    return v && v.out === x ? v.es : x;
  };
  E.t = tr;
  E.idiomas = {
    NOMBRES,
    get actual() {
      return lang;
    },
    // la misma frase, de un idioma a otro (frases rápidas del chat)
    frase(t, de, a) {
      if (!T[de] || !T[a]) return null;
      const i = T[de].indexOf(t);
      return i < 0 ? null : T[a][i];
    },
    poner(l) {
      if (!T[l] || l === lang) return;
      ((lang = l), (cache = new Map()), E.storage.set(`idioma-app`, l));
      hayPagina && (marcar(), recorrer(document.body));
      E.traductor?.poner?.(l);
      E.bus.emit(`idioma-app`, { idioma: l });
    },
  };
  E.settings.add(() => {
    const ui = E.ui;
    if (!ui?.el) return [];
    const l = ui.el(`label`, ``, `lv-idioma`),
      s = ui.el(`select`),
      n = ui.el(`span`, `Idioma`);
    n.append(` · Language`);
    l.append(n, s);
    s.dataset.sinTraducir = `1`;
    for (const [k, v] of Object.entries(NOMBRES)) s.add(new Option(v, k, !1, k === lang));
    s.onchange = () => E.idiomas.poner(s.value);
    return [l];
  });
})();
