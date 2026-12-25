// Plugin: su compañero, a su imagen
// ------------------------------------------------------------------------------
// La figura que te acompaña al pasear («Pasear con un compañero») puede parecerse a
// la mascota de verdad: especie, tamaño, complexión, orejas, cola, pelo, manchas,
// ojos, collar y tres colores. Los colores se pueden sugerir a partir de una foto: la
// foto se analiza aquí mismo, en el navegador (un lienzo de 96 px), y no se guarda ni
// se envía a ningún sitio. Lo elegido se guarda solo en este dispositivo
// (`evergrove:mascota:<id del recuerdo>`). Sin nada guardado, sale la figura de siempre.
//
// Ganchos del juego que usa (src/evergrove.js, marcados con «Mascota:»):
//   Evergrove._petBuild(recuerdo)  → función que dibuja la figura, o nada
//   lv.pet.{Shape, shadow, base, kind, render}  piezas para dibujarla en el mismo estilo
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  if (!E) return;

  // ---------- Opciones ----------
  const TAMANOS = [`Muy pequeño`, `Pequeño`, `Mediano`, `Grande`, `Muy grande`];
  const ESCALA = [0.72, 0.86, 1, 1.16, 1.34];
  const COMPLEXION = { esbelto: [`Esbelto`, 0.86], normal: [`Normal`, 1], robusto: [`Robusto`, 1.16], alargado: [`Alargado`, 0.95] };
  const PELO = { corto: `Corto`, medio: `Medio`, largo: `Largo`, rizado: `Rizado`, sin: `Sin pelo` };
  const HOCICO = { corto: `Chato`, normal: `Normal`, largo: `Largo` };
  const PATAS = { cortas: [`Cortas`, 0.55], normales: [`Normales`, 1], largas: [`Largas`, 1.22] };
  // Lo que hace que sea él y no otro
  const DETALLES = { canas: `Canas en el hocico`, lengua: `Lengua fuera`, oreja: `Una oreja caída`, tres: `Tres patitas`, tuerto: `Un ojito cerrado`, lunar: `Lunar en la nariz` };
  const OJOS = {
    oscuros: [`Oscuros`, `#332436`],
    marrones: [`Marrones`, `#6b4026`],
    avellana: [`Avellana`, `#8f7d3e`],
    ambar: [`Ámbar`, `#c98a2b`],
    verdes: [`Verdes`, `#6e9a3e`],
    azules: [`Azules`, `#6fb1ea`],
    amarillos: [`Amarillos`, `#e3c23a`],
    cobre: [`Cobre`, `#c4622a`],
    grises: [`Grises`, `#9aa7b4`],
    rosados: [`Rosados`, `#d9717b`],
  };
  const COLLAR = {
    ninguno: [`Sin collar`, null],
    rojo: [`Rojo`, `#ba4133`],
    turquesa: [`Turquesa`, `#218275`],
    azul: [`Azul`, `#3c64a8`],
    amarillo: [`Amarillo`, `#e0b13a`],
    morado: [`Morado`, `#7b4b94`],
    rosa: [`Rosa`, `#d97a9a`],
  };
  const MANCHAS = {
    liso: `De un solo color`,
    pecho: `Pecho y hocico claros`,
    calcetines: `Patas claras`,
    cara: `Cara clara`,
    antifaz: `Antifaz oscuro`,
    parche: `Parche en un ojo`,
    manchas: `Manchas`,
    montura: `Lomo oscuro`,
    atigrado: `Atigrado`,
    tricolor: `Tricolor`,
    cebra: `Rayas de cebra`,
    mejillas: `Mejillas de color`,
    rayas: `Rayas`,
    husky: `Máscara de husky`,
    fuego: `Marcas de fuego`,
    merle: `Merle`,
    moteado: `Moteado`,
    hocico: `Hocico oscuro`,
    puntos: `Puntas oscuras`,
    carey: `Carey`,
    mitad: `Mitad y mitad`,
  };
  // Colores por defecto parecidos a la figura de siempre de cada especie.
  const ESPECIES = {
    perro: {
      name: `Perro`,
      scale: 1,
      ears: { caidas: `Caídas`, erguidas: `De punta`, semi: `Dobladas en la punta`, largas: `Largas y caídas` },
      tails: { larga: `Larga`, enroscada: `Enroscada`, corta: `Corta`, plumero: `De plumero`, sin: `Sin cola` },
      patterns: [`liso`, `pecho`, `calcetines`, `cara`, `antifaz`, `parche`, `manchas`, `montura`, `tricolor`, `husky`, `fuego`, `merle`, `moteado`, `atigrado`, `puntos`, `hocico`],
      d: { ears: `caidas`, tail: `larga`, pattern: `pecho`, colors: [`#c38146`, `#77402c`, `#fff0cb`], earsPatch: !0, collar: `rojo` },
    },
    gato: {
      name: `Gato`,
      scale: 0.81,
      ears: { erguidas: `De punta`, dobladas: `Dobladas`, grandes: `Grandes`, penachos: `Con penachos` },
      tails: { larga: `Larga`, tupida: `Tupida`, corta: `Corta`, sin: `Sin cola` },
      patterns: [`liso`, `pecho`, `calcetines`, `cara`, `antifaz`, `parche`, `manchas`, `atigrado`, `tricolor`, `puntos`, `carey`, `moteado`, `merle`],
      d: { ears: `erguidas`, tail: `larga`, pattern: `pecho`, colors: [`#545468`, `#2f2f3d`, `#fff0cb`], collar: `turquesa` },
    },
    conejo: {
      name: `Conejo`,
      scale: 0.74,
      ears: { erguidas: `De punta`, caidas: `Caídas (belier)`, cortas: `Cortas` },
      tails: { pompon: `Pompón` },
      patterns: [`liso`, `pecho`, `calcetines`, `cara`, `parche`, `manchas`, `montura`, `antifaz`, `mitad`, `puntos`, `carey`, `moteado`, `fuego`],
      d: { ears: `erguidas`, tail: `pompon`, pattern: `pecho`, colors: [`#f2d7b2`, `#a77a55`, `#fff0cb`], collar: `rojo` },
    },
    roedor: {
      name: `Hámster o cobaya`,
      scale: 0.62,
      ears: { redondas: `Redondas`, pequenas: `Pequeñas` },
      tails: { fina: `Fina`, tupida: `Tupida`, sin: `Sin cola` },
      patterns: [`liso`, `pecho`, `cara`, `parche`, `manchas`, `montura`, `tricolor`, `antifaz`, `mitad`, `puntos`, `moteado`, `atigrado`],
      d: { ears: `redondas`, tail: `fina`, pattern: `pecho`, colors: [`#aa856f`, `#6e5243`, `#fff0cb`], collar: `ninguno` },
    },
    huron: {
      name: `Hurón`,
      scale: 0.72,
      ears: { redondas: `Redondas` },
      tails: { larga: `Larga`, tupida: `Tupida` },
      patterns: [`liso`, `pecho`, `antifaz`, `cara`, `calcetines`, `manchas`, `puntos`],
      d: { ears: `redondas`, tail: `tupida`, pattern: `antifaz`, colors: [`#9b7a5f`, `#3e3029`, `#f3e6cf`], collar: `ninguno` },
    },
    caballo: {
      name: `Caballo o poni`,
      scale: 0.95,
      ears: { erguidas: `De punta`, largas: `Largas (burro)` },
      tails: { larga: `Larga`, corta: `Corta` },
      patterns: [`liso`, `cara`, `calcetines`, `manchas`, `montura`, `tricolor`, `pecho`, `puntos`, `moteado`, `cebra`],
      d: { ears: `erguidas`, tail: `larga`, pattern: `cara`, colors: [`#8b5a3c`, `#3b2a22`, `#f4ead6`], earsPatch: !1, collar: `ninguno` },
    },
    pajaro: {
      name: `Pájaro`,
      scale: 0.83,
      ears: { sin: `Sin cresta`, cresta: `Con cresta`, mono: `Con moño` },
      tails: { corta: `Corta`, larga: `Larga`, abanico: `De abanico` },
      patterns: [`liso`, `pecho`, `mejillas`, `rayas`],
      colorNames: [`Cuerpo`, `Alas y cola`, `Pecho`],
      patternNames: { pecho: `Pecho claro`, rayas: `Alas con rayas` },
      d: { ears: `sin`, tail: `corta`, pattern: `pecho`, colors: [`#ffdb55`, `#eda231`, `#fdd856`], collar: `ninguno` },
    },
    pez: {
      name: `Pez`,
      scale: 1,
      ears: { cortas: `Aletas cortas`, velo: `Aletas de velo` },
      tails: { abanico: `De abanico`, velo: `De velo`, horquilla: `En horquilla` },
      patterns: [`liso`, `pecho`, `manchas`, `rayas`, `moteado`],
      colorNames: [`Cuerpo`, `Aletas y dibujo`, `Vientre`],
      patternNames: { pecho: `Vientre claro` },
      d: { ears: `cortas`, tail: `abanico`, pattern: `pecho`, colors: [`#ff9942`, `#dd6841`, `#fff0cb`], collar: `ninguno` },
    },
    tortuga: {
      name: `Tortuga`,
      scale: 0.86,
      ears: { sin: `—` },
      tails: { corta: `Corta` },
      patterns: [`liso`, `manchas`],
      colorNames: [`Caparazón`, `Placas`, `Piel`],
      patternNames: { manchas: `Placa central oscura` },
      d: { ears: `sin`, tail: `corta`, pattern: `liso`, colors: [`#447351`, `#719952`, `#9dbf65`], collar: `ninguno` },
    },
  };
  const patName = (sp, p) => ESPECIES[sp]?.patternNames?.[p] ?? MANCHAS[p];
  const COLOR_NAMES = [`Color principal`, `Segundo color`, `Pecho y hocico`];

  // ---------- Colores ----------
  const hex2rgb = (h) => {
    const n = parseInt(String(h).replace(`#`, ``).padEnd(6, `0`).slice(0, 6), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const rgb2hex = (r, g, b) => `#` + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, `0`)).join(``);
  const mix = (a, b, t) => {
    const x = hex2rgb(a),
      y = hex2rgb(b);
    return rgb2hex(x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t);
  };
  const okHex = (h, d) => (/^#[0-9a-f]{6}$/i.test(String(h)) ? String(h).toLowerCase() : d);
  const luma = (h) => {
    const [r, g, b] = hex2rgb(h);
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  };
  // sRGB → Lab (D65), para comparar colores como los ve el ojo.
  function lab(r, g, b) {
    const f = (c) => ((c /= 255), c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92);
    const R = f(r),
      G = f(g),
      B = f(b);
    let x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047,
      y = R * 0.2126 + G * 0.7152 + B * 0.0722,
      z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
    const t = (v) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116);
    ((x = t(x)), (y = t(y)), (z = t(z)));
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  }
  const dE = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  function hsl(r, g, b) {
    ((r /= 255), (g /= 255), (b /= 255));
    const mx = Math.max(r, g, b),
      mn = Math.min(r, g, b),
      l = (mx + mn) / 2,
      d = mx - mn;
    if (!d) return [0, 0, l];
    const s = d / (1 - Math.abs(2 * l - 1));
    const h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h * 60, s, l];
  }
  // Un color de pelaje «de cuento»: sin negro ni blanco puros, que con luz suave se pierden.
  function soften(r, g, b) {
    const [h, s, l] = hsl(r, g, b);
    const L = Math.min(0.94, Math.max(0.13, l)),
      S = Math.min(0.75, s * 1.08),
      c = (1 - Math.abs(2 * L - 1)) * S,
      x = c * (1 - Math.abs(((h / 60) % 2) - 1)),
      m = L - c / 2;
    const [R, G, B] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return rgb2hex((R + m) * 255, (G + m) * 255, (B + m) * 255);
  }

  // ---------- Colores a partir de una foto (todo en el dispositivo) ----------
  // Recibe los píxeles RGBA de una imagen pequeña y devuelve los colores que más pesan
  // en la mascota: se da más peso al centro, se aparta el fondo (el color de los bordes)
  // y se quitan la hierba verde y el cielo azul, que casi nunca son pelo.
  function fromPixels(data, w, h) {
    const px = [],
      border = [],
      bins = new Map();
    const bw = Math.max(2, Math.round(Math.min(w, h) * 0.08));
    for (let y = 0; y < h; y += 1)
      for (let x = 0; x < w; x += 1) {
        const i = (y * w + x) * 4;
        if (data[i + 3] < 128) continue;
        const r = data[i],
          g = data[i + 1],
          b = data[i + 2];
        const edge = x < bw || y < bw || x >= w - bw || y >= h - bw;
        // Se agrupan colores casi iguales (5 bits por canal): mucho menos trabajo en móviles modestos.
        const q = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
        let p = bins.get(q);
        if (!p) {
          const [hu, s, l] = hsl(r, g, b);
          const k = s > 0.22 && hu > 70 && hu < 170 && l > 0.12 && l < 0.85 ? 0.04 : s > 0.18 && hu > 185 && hu < 245 && l > 0.45 ? 0.06 : 1; // hierba y hojas; cielo y agua
          bins.set(q, (p = { L: lab(r, g, b), rgb: [0, 0, 0], n: 0, w: 0, k, edge: 0 }));
        }
        const dx = (x + 0.5) / w - 0.5,
          dy = (y + 0.5) / h - 0.52,
          wt = Math.exp(-(dx * dx + dy * dy) / (2 * 0.24 * 0.24)) * p.k;
        ((p.rgb[0] += r * wt), (p.rgb[1] += g * wt), (p.rgb[2] += b * wt), (p.w += wt), p.n++);
        edge && p.edge++;
      }
    for (const p of bins.values()) {
      p.edge && border.push({ L: p.L, w: p.edge });
      if (p.w > 0) ((p.rgb = p.rgb.map((v) => v / p.w)), px.push(p));
    }
    if (!px.length) return null;
    // Fondo: dos grupos de los bordes.
    const bg = border.length ? kmeans(border, 2, 6).filter((c) => c.share > 0.25) : [];
    for (const p of px) if (bg.some((c) => dE(p.L, c.L) < 14)) p.w *= 0.12;
    const total = px.reduce((s, p) => s + p.w, 0);
    if (total <= 0) return null;
    const cl = kmeans(px, 5, 12)
      .filter((c) => c.share > 0.03)
      .sort((a, b) => b.share - a.share);
    if (!cl.length) return null;
    const base = cl[0];
    const patch = cl.find((c) => c !== base && dE(c.L, base.L) > 18 && c.share > 0.08) ?? null;
    const lights = cl.filter((c) => c !== base && c !== patch && c.share > 0.04 && c.L[0] > base.L[0] + 10);
    let light = lights.sort((a, b) => b.L[0] - a.L[0])[0] ?? null;
    // Si el segundo color es el claro (perro canela con pecho blanco), se usa como claro.
    if (!light && patch && patch.L[0] > base.L[0] + 18 && patch.L[0] > 68) light = patch;
    const hexOf = (c) => soften(...c.rgb);
    const baseHex = hexOf(base);
    const out = {
      base: baseHex,
      patch: patch && patch !== light ? hexOf(patch) : mix(baseHex, `#2b2226`, 0.45),
      light: light ? hexOf(light) : mix(baseHex, `#fff4dc`, 0.55),
      shares: cl.map((c) => ({ hex: hexOf(c), share: Math.round(c.share * 100) })),
    };
    // Patrón sugerido: dos colores muy distintos y con peso → manchas o lomo; si no, pecho claro.
    out.pattern = patch && patch !== light && patch.share > 0.14 ? (patch.L[0] < base.L[0] ? `montura` : `manchas`) : light ? `pecho` : `liso`;
    return out;
  }
  // k-medias con pesos en Lab, con arranque fijo para que la misma foto dé lo mismo.
  function kmeans(pts, k, iters) {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647), seed / 2147483647);
    const sumW = pts.reduce((s, p) => s + p.w, 0) || 1;
    const cs = [];
    // k-means++ ponderado
    let pick = rnd() * sumW;
    for (const p of pts) if ((pick -= p.w) <= 0) { cs.push({ L: [...p.L] }); break; }
    cs.length || cs.push({ L: [...pts[0].L] });
    while (cs.length < Math.min(k, pts.length)) {
      const d = pts.map((p) => p.w * Math.min(...cs.map((c) => dE(p.L, c.L))) ** 2);
      const sd = d.reduce((s, v) => s + v, 0);
      if (sd <= 0) break;
      let r = rnd() * sd,
        j = 0;
      for (; j < d.length - 1 && (r -= d[j]) > 0; j++);
      cs.push({ L: [...pts[j].L] });
    }
    const asg = new Int32Array(pts.length);
    for (let it = 0; it < iters; it++) {
      pts.forEach((p, i) => {
        let best = 0,
          bd = 1 / 0;
        cs.forEach((c, j) => {
          const v = dE(p.L, c.L);
          v < bd && ((bd = v), (best = j));
        });
        asg[i] = best;
      });
      for (let j = 0; j < cs.length; j++) {
        let w = 0;
        const L = [0, 0, 0],
          rgb = [0, 0, 0];
        pts.forEach((p, i) => {
          if (asg[i] !== j) return;
          w += p.w;
          for (let q = 0; q < 3; q++) ((L[q] += p.L[q] * p.w), p.rgb && (rgb[q] += p.rgb[q] * p.w));
        });
        if (w > 0) cs[j] = { L: L.map((v) => v / w), rgb: rgb.map((v) => v / w), share: w / sumW };
        else cs[j] = { ...cs[j], share: 0 };
      }
    }
    return cs;
  }
  // Lee una foto (data:) en un lienzo de 96 px y devuelve la sugerencia.
  function fromPhoto(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onerror = () => reject(new Error(`No se ha podido leer la foto. Prueba con una JPG o PNG.`));
      img.onload = () => {
        try {
          const k = 96 / Math.max(img.naturalWidth, img.naturalHeight);
          const c = document.createElement(`canvas`);
          ((c.width = Math.max(8, Math.round(img.naturalWidth * k))), (c.height = Math.max(8, Math.round(img.naturalHeight * k))));
          const g = c.getContext(`2d`, { willReadFrequently: !0 });
          g.drawImage(img, 0, 0, c.width, c.height);
          const r = fromPixels(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
          ((c.width = c.height = 0), r ? resolve(r) : reject(new Error(`En esta foto no se distinguen bien los colores.`)));
        } catch {
          reject(new Error(`No se ha podido leer la foto.`));
        }
      };
      img.src = src;
    });
  }

  // ---------- Guardar en el dispositivo ----------
  const key = (id) => `mascota:` + id;
  function speciesFor(m) {
    const t = String(m?.species ?? ``)
      .toLowerCase()
      .normalize(`NFD`)
      .replace(/\p{M}/gu, ``);
    if (/hur[oó]n|huron|ferret/.test(t)) return `huron`;
    if (/caball|yegu|poni|pony|potr|equin/.test(t)) return `caballo`;
    const k = E.api?.lv?.pet?.kind?.(m?.species ?? ``) ?? `dog`;
    return { dog: `perro`, cat: `gato`, rabbit: `conejo`, mouse: `roedor`, bird: `pajaro`, fish: `pez`, turtle: `tortuga` }[k] ?? `perro`;
  }
  function defaults(species) {
    const S = ESPECIES[species] ?? ESPECIES.perro;
    return {
      v: 1,
      species: ESPECIES[species] ? species : `perro`,
      size: 2,
      build: `normal`,
      ears: S.d.ears,
      tail: S.d.tail,
      coat: `corto`,
      pattern: S.d.pattern,
      colors: [...S.d.colors],
      earsPatch: !!S.d.earsPatch,
      eyes: `oscuros`,
      eye2: ``, // el otro ojo, si es de otro color
      muzzle: `normal`,
      legs: `normales`,
      marks: [],
      collar: S.d.collar,
    };
  }
  // Deja un aspecto siempre válido aunque venga de una versión vieja o esté a medias.
  function clean(o, m) {
    const sp = ESPECIES[o?.species] ? o.species : speciesFor(m);
    const d = defaults(sp),
      S = ESPECIES[sp];
    if (!o || typeof o !== `object`) return d;
    const c = Array.isArray(o.colors) ? o.colors : [];
    return {
      v: 1,
      species: sp,
      size: Number.isInteger(o.size) && o.size >= 0 && o.size < ESCALA.length ? o.size : 2,
      build: COMPLEXION[o.build] ? o.build : `normal`,
      ears: S.ears[o.ears] ? o.ears : d.ears,
      tail: S.tails[o.tail] ? o.tail : d.tail,
      coat: PELO[o.coat] ? o.coat : `corto`,
      pattern: S.patterns.includes(o.pattern) ? o.pattern : d.pattern,
      colors: [0, 1, 2].map((i) => okHex(c[i], d.colors[i])),
      earsPatch: !!o.earsPatch,
      // «distintos» es de antes de poder elegir cada ojo
      eyes: o.eyes === `distintos` ? `azules` : OJOS[o.eyes] ? o.eyes : `oscuros`,
      eye2: o.eyes === `distintos` ? `ambar` : OJOS[o.eye2] && o.eye2 !== `distintos` && o.eye2 !== o.eyes ? o.eye2 : ``,
      muzzle: HOCICO[o.muzzle] ? o.muzzle : `normal`,
      legs: PATAS[o.legs] ? o.legs : `normales`,
      marks: Array.isArray(o.marks) ? Object.keys(DETALLES).filter((k) => o.marks.includes(k)) : [],
      collar: COLLAR[o.collar] ? o.collar : d.collar,
    };
  }
  const load = (m) => {
    const o = m?.id ? E.storage.get(key(m.id), null) : null;
    if (o) return clean(o, m);
    return m?.aspecto && typeof m.aspecto === `object` ? clean(m.aspecto, m) : null; // la que se eligió al crear el recuerdo
  };
  const save = (m, look) => E.storage.set(key(m.id), clean(look, m));
  const forget = (m) => {
    try {
      localStorage.removeItem(`evergrove:` + key(m.id));
    } catch {}
  };

  // ---------- La figura ----------
  // Semilla estable por recuerdo, para que las manchas caigan siempre en el mismo sitio.
  function rng(str) {
    let s = 2166136261;
    for (const ch of String(str)) s = Math.imul(s ^ ch.charCodeAt(0), 16777619);
    return () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909)), (s >>>= 0), s / 4294967296);
  }
  // Mamíferos de cuatro patas: medidas de cada especie (unidades del juego, ~metros).
  const CUERPO = {
    perro: { legH: 0.293, legX: 0.122, legZ: 0.181, legR: [0.078, 0.052], body: [0.344, 0.205, 0.206, 0.336], chest: [0.363, 0.201, 0.195, 0.228, 0.158], head: [0.597, 0.235, 0.227, 0.216, 0.196], muzzle: [-0.043, 0.154, 0.132, 0.094, 0.121], nose: [0.269, `#332436`], eye: [0.102, 0.032, 0.171, 0.026], tail: [0.363, -0.243], collar: [0.483, 0.204, 0.167] },
    gato: { legH: 0.27, legX: 0.11, legZ: 0.17, legR: [0.062, 0.044], body: [0.33, 0.18, 0.18, 0.31], chest: [0.35, 0.19, 0.17, 0.2, 0.14], head: [0.56, 0.22, 0.212, 0.196, 0.184], muzzle: [-0.05, 0.13, 0.1, 0.074, 0.072], nose: [0.205, `#c9827a`], eye: [0.092, 0.03, 0.15, 0.03], tail: [0.35, -0.22], collar: [0.46, 0.19, 0.145], whiskers: !0 },
    conejo: { legH: 0.22, legX: 0.12, legZ: 0.16, legR: [0.07, 0.05], body: [0.3, 0.23, 0.22, 0.31], chest: [0.31, 0.18, 0.19, 0.2, 0.15], head: [0.52, 0.22, 0.2, 0.19, 0.19], muzzle: [-0.05, 0.13, 0.11, 0.08, 0.08], nose: [0.21, `#d48e86`], eye: [0.11, 0.035, 0.142, 0.027], tail: [0.32, -0.29], collar: [0.43, 0.2, 0.14], hop: !0, whiskers: !0 },
    roedor: { legH: 0.13, legX: 0.11, legZ: 0.13, legR: [0.05, 0.04], body: [0.24, 0.23, 0.21, 0.3], chest: [0.24, 0.18, 0.2, 0.18, 0.15], head: [0.33, 0.24, 0.2, 0.19, 0.19], muzzle: [-0.04, 0.13, 0.11, 0.08, 0.08], nose: [0.215, `#d48e86`], eye: [0.1, 0.04, 0.14, 0.028], tail: [0.24, -0.29], collar: [0.32, 0.22, 0.15], whiskers: !0 },
    huron: { legH: 0.16, legX: 0.1, legZ: 0.27, legR: [0.05, 0.04], body: [0.25, 0.15, 0.15, 0.42], chest: [0.26, 0.31, 0.14, 0.15, 0.13], head: [0.33, 0.5, 0.15, 0.14, 0.17], muzzle: [-0.03, 0.13, 0.085, 0.065, 0.075], nose: [0.205, `#d48e86`], eye: [0.072, 0.03, 0.132, 0.022], tail: [0.27, -0.4], collar: [0.3, 0.42, 0.115], whiskers: !0 },
    caballo: { legH: 0.6, legX: 0.13, legZ: 0.3, legR: [0.072, 0.05], body: [0.78, 0.22, 0.25, 0.46], chest: [0.8, 0.3, 0.2, 0.24, 0.2], head: [1.22, 0.56, 0.12, 0.13, 0.16], muzzle: [-0.09, 0.15, 0.1, 0.09, 0.12], nose: [0.26, `#3b2c2a`], eye: [0.105, 0.045, 0.05, 0.022], tail: [0.86, -0.44], collar: [0.98, 0.42, 0.12], horse: !0 },
  };
  function build(L, e, seedStr = ``) {
    const lv = E.api.lv,
      T = lv.three,
      Shape = lv.pet.Shape,
      S = ESPECIES[L.species],
      [B, P, C] = L.colors,
      rand = rng(seedStr + L.species + L.pattern),
      n = new T.Group(),
      r = new T.Group();
    n.add(r);
    r.name = `Mascota a su imagen`;
    const body = new Shape(),
      head = new Shape(),
      tail = new Shape(),
      legs = [],
      wings = [],
      v = new T.Vector3(),
      y = new T.Vector3();
    const k = ESCALA[L.size] * S.scale;
    const pt = L.pattern;
    const collar = COLLAR[L.collar][1];
    const coat = L.coat;
    const noise = coat === `rizado` ? 0.2 : coat === `largo` ? 0.06 : coat === `medio` ? 0.03 : 0;
    const eye = (sh, p, rr, side) => {
      const cual = side > 0 && L.eye2 ? L.eye2 : L.eyes, // -1 es su ojo derecho; 1, el izquierdo
        iris = OJOS[cual][1];
      if (side > 0 && L.marks.includes(`tuerto`)) {
        for (const q of [-1, 1]) sh.pole([p[0] + q * rr * 1.1, p[1] + rr * 0.15, p[2] - rr * 0.1], [p[0], p[1] - rr * 0.25, p[2] + rr * 0.45], rr * 0.24, rr * 0.24, `#332436`, 5);
        return;
      }
      sh.oval(p, [rr, rr * 1.17, rr], iris, void 0, 9);
      cual !== `oscuros` &&
        sh.oval([p[0] * 1.02, p[1], p[2] + rr * 0.55], L.species === `gato` ? [rr * 0.28, rr * 0.82, rr * 0.5] : [rr * 0.5, rr * 0.55, rr * 0.5], `#231a22`, void 0, 7);
      sh.oval([p[0] + rr * 0.25, p[1] + rr * 0.34, p[2] + rr * 0.83], [rr * 0.34, rr * 0.34, rr * 0.34], `#fff9d9`, void 0, 6);
    };
    let fly = !1,
      fish = !1,
      bird = !1,
      hop = !1,
      legH = 0,
      sitK = 1,
      wag = 0.57;
    // ----- Pájaro -----
    if (L.species === `pajaro`) {
      ((fly = bird = !0), (wag = 0.3));
      const belly = pt === `liso` ? B : C;
      (body.oval([0, 0.15, 0], [0.165, 0.189, 0.228], B, [0.35, 0, 0], 14),
        body.oval([0, 0.141, 0.058], [0.15, 0.168, 0.182], belly, [0.23, 0, 0], 14));
      const tl = L.tail === `larga` ? 0.5 : 0.389;
      if (L.tail === `abanico`) for (const a of [-0.35, 0, 0.35]) body.pole([0, 0.15, -0.1], [Math.sin(a) * 0.2, 0.13, -0.36], 0.05, 0.03, P, 6);
      else body.pole([0, 0.15, -0.1], [0, 0.112, -tl], 0.072, 0.036, P, 6);
      head.oval([0, 0, 0], [0.147, 0.151, 0.138], B, void 0, 16);
      head.pole([0, -0.009, 0.103], [0, -0.017, 0.232], 0.058, 0.003, luma(B) > 0.6 ? `#dd6841` : `#e8b04a`, 7);
      v.set(0, 0.318, 0.093);
      if (L.ears === `cresta`) head.line([[0, 0.1, 0.03], [0, 0.2, 0], [0, 0.26, -0.07]], 0.022, P, 0.4, 6);
      if (L.ears === `mono`) for (let i = 0; i < 4; i++) head.oval([0, 0.13 + i * 0.012, 0.02 - i * 0.03], [0.035, 0.05, 0.035], i % 2 ? P : B);
      for (const t of [-1, 1]) {
        (eye(head, [t * 0.102, 0.029, 0.084], 0.021, t), pt === `mejillas` && head.oval([t * 0.112, -0.022, 0.076], [0.035, 0.03, 0.03], P));
        const w = new Shape();
        for (let i = 0; i < 5; i++)
          w.oval([t * 0.132, 0.015, -0.036 * i], [0.173 + i * 0.013, 0.032, 0.073], pt === `rayas` ? (i % 2 ? mix(P, `#2b2226`, 0.35) : P) : i % 2 ? P : mix(P, C, 0.3), [0.03 * i, 0.085 * t * i, 0], 9);
        const o = w.build(e.lit);
        (o.position.set(t * 0.081, 0.194, 0), wings.push(o), r.add(o), body.pole([t * 0.052, 0.11, 0.038], [t * 0.055, 0, 0.035], 0.011, 0.014, `#c38146`, 5));
      }
    }
    // ----- Pez -----
    else if (L.species === `pez`) {
      ((fly = fish = !0), (wag = 0.6));
      const m = new T.MeshLambertMaterial({ color: `#a4e8e8`, transparent: !0, opacity: 0.18, depthWrite: !1 });
      m.userData.owned = !0;
      const bowl = new T.Mesh(new T.SphereGeometry(0.323, 24, 16), m);
      ((bowl.position.y = 0.336), r.add(bowl));
      const g = new Shape();
      (g.ring([0, 0.607, 0], 0.181, 0.014, `#fff0cb`, [Math.PI / 2, 0, 0]),
        g.ring([0, 0.091, 0], 0.21, 0.018, `#72afa6`, [Math.PI / 2, 0, 0]),
        g.ring([0, 0.514, 0], 0.27, 0.006, `#b5eeec`, [Math.PI / 2, 0, 0]));
      for (let i = 0; i < 4; i++) g.oval([0.148 + 0.026 * Math.sin(i * 3), 0.407 + i * 0.041, 0.116], [0.014, 0.019, 0.015], `#cbfaf4`);
      r.add(g.build(e.glow, !1));
      (body.oval([0, 0.333, 0], [0.08, 0.129, 0.193], B, void 0, 15), pt !== `liso` && body.oval([0, 0.31, 0.02], [0.083, 0.1, 0.062], C, void 0, 14));
      const fin = L.ears === `velo` ? 1.6 : 1;
      body.pole([0, 0.384, 0.034], [0, 0.486 + 0.04 * (fin - 1), -0.084], 0.05 * fin, 0.007, P, 5);
      if (pt === `manchas`) for (let i = 0; i < 6; i++) body.oval([(rand() < 0.5 ? -1 : 1) * 0.07, 0.3 + rand() * 0.08, -0.1 + rand() * 0.18], [0.025, 0.025, 0.025], P);
      if (pt === `moteado`) for (let i = 0; i < 18; i++) body.oval([(i % 2 ? -1 : 1) * 0.074, 0.27 + rand() * 0.12, -0.11 + rand() * 0.2], [0.013, 0.013, 0.013], P, void 0, 6);
      if (pt === `rayas`) for (const z of [-0.08, 0, 0.08]) body.oval([0, 0.333, z], [0.083 * Math.sqrt(1 - (z / 0.193) ** 2), 0.132 * Math.sqrt(1 - (z / 0.193) ** 2), 0.014], P);
      for (const t of [-1, 1])
        (eye(body, [0.058 * t, 0.36, 0.115], 0.017, t),
          body.oval([t * 0.081, 0.319, 0.031], [0.034, 0.025 * fin, 0.078 * fin], P, [0.15, -t * 0.53, 0]),
          L.tail === `horquilla`
            ? tail.oval([0, 0.05 * t, -0.07], [0.02, 0.06, 0.07], P, [0.7 * t, 0, 0])
            : tail.oval([0, 0.042 * t, -0.058 * (L.tail === `velo` ? 1.5 : 1)], [0.023, L.tail === `velo` ? 0.075 : 0.049, L.tail === `velo` ? 0.12 : 0.083], P, [0.51 * t, 0, 0]));
      y.set(0, 0.333, -0.14);
    }
    // ----- Tortuga -----
    else if (L.species === `tortuga`) {
      ((sitK = 0.4), (wag = 0.2));
      (body.oval([0, 0.192, 0], [0.276, 0.219, 0.346], B, void 0, 14), body.oval([0, 0.134, 0.015], [0.271, 0.109, 0.355], mix(C, `#d5b95a`, 0.5), void 0, 14));
      for (let i = 0; i < 8; i++) {
        const t = i * Math.PI * 0.25;
        body.oval([Math.sin(t) * 0.162, 0.313, Math.cos(t) * 0.196], [0.089, 0.064, 0.12], P, [0.55, t, 0], 7);
      }
      body.oval([0, 0.4, 0], [0.1, 0.05, 0.12], pt === `manchas` ? mix(P, `#2b2226`, 0.3) : P, void 0, 8);
      (v.set(0, 0.212, 0.343), head.oval([0, 0, 0], [0.129, 0.126, 0.139], C));
      for (const t of [-1, 1]) eye(head, [0.067 * t, 0.038, 0.105], 0.02, t);
      tail.pole([0, 0, 0], [0, -0.03, -0.1], 0.04, 0.01, C, 6);
      y.set(0, 0.16, -0.33);
      legH = 0.159;
      for (const t of [-1, 1])
        for (const s of [-1, 1]) {
          const g = new Shape();
          (g.pole([0, 0, 0], [0, -legH + 0.058, 0.01], 0.078, 0.052, C, 9), g.oval([0, -legH + 0.05, 0.028], [0.069, 0.054, 0.097], C, void 0, 10));
          const o = g.build(e.lit);
          (o.position.set(s * 0.199, legH, t * 0.22), legs.push(o), r.add(o));
        }
    }
    // ----- Cuatro patas: perro, gato, conejo, roedor, hurón, caballo -----
    else {
      const D0 = CUERPO[L.species],
        dy = D0.legH * (PATAS[L.legs][1] - 1), // patas más cortas o largas: todo lo de arriba baja o sube
        lz = L.build === `alargado` ? 1.28 : 1,
        baja = (a, i = 0) => a.map((v, j) => (j === i ? v + dy : v)),
        atras = (a, j) => a.map((v, i) => (i === j ? v * lz : v)),
        hoc = L.muzzle === `corto` ? [0.7, 1.16, -0.03] : L.muzzle === `largo` ? [1.32, 0.86, 0.045] : [1, 1, 0], // largo, ancho, adelante
        D = {
          ...D0,
          legH: D0.legH + dy,
          legZ: D0.legZ * lz,
          body: atras(baja(D0.body), 3),
          chest: atras(baja(D0.chest), 1),
          head: baja(D0.head).map((v, i) => (i === 1 ? v + D0.chest[1] * (lz - 1) : v)),
          collar: baja(D0.collar).map((v, i) => (i === 1 ? v + D0.chest[1] * (lz - 1) : v)),
          tail: atras(baja(D0.tail), 1),
          muzzle: [D0.muzzle[0], D0.muzzle[1] + hoc[2], D0.muzzle[2] * hoc[1], D0.muzzle[3] * (hoc[0] < 1 ? 1.05 : 0.95), D0.muzzle[4] * hoc[0]],
          nose: [D0.nose[0] + hoc[2] + D0.muzzle[4] * (hoc[0] - 1) * 0.95, D0.nose[1]],
        },
        marca = (k) => L.marks.includes(k),
        bk = COMPLEXION[L.build][1],
        horse = !!D.horse;
      ((hop = !!D.hop), (legH = D.legH), (sitK = horse ? 0.25 : 1), (wag = L.species === `gato` ? 0.34 : horse ? 0.18 : 0.57));
      const light = pt === `liso` ? mix(B, `#fff4dc`, 0.12) : C;
      const bodyC = [0, D.body[0], 0],
        bodyR = [D.body[1] * bk, D.body[2] * bk, D.body[3]];
      body.oval(bodyC, bodyR, B, void 0, 15, noise);
      const chestC = pt === `liso` || pt === `antifaz` || pt === `parche` || pt === `manchas` ? mix(B, light, pt === `liso` ? 0.4 : 0.6) : /^(puntos|carey|merle|moteado|cebra|hocico)$/.test(pt) ? mix(B, C, pt === `puntos` ? 0.35 : 0.2) : light;
      body.oval([0, D.chest[0], D.chest[1]], [D.chest[2] * bk, D.chest[3], D.chest[4]], chestC, void 0, 14, noise);
      // Manchas y dibujos del cuerpo
      const onBody = (u, phi, s, col) => {
        const f = Math.sqrt(Math.max(0, 1 - u * u));
        body.oval([bodyR[0] * Math.sin(phi) * f * 0.9, bodyC[1] + bodyR[1] * Math.cos(phi) * f * 0.9, bodyR[2] * u * 0.9], [s, s * 0.9, s * 1.1], col, void 0, 8);
      };
      if (pt === `manchas` || pt === `tricolor` || pt === `parche`) {
        const nS = pt === `manchas` ? 9 : pt === `parche` ? 2 : 4;
        for (let i = 0; i < nS; i++) onBody(rand() * 1.5 - 0.75, (rand() * 2 - 1) * 1.9, (pt === `parche` ? 0.11 : 0.06 + rand() * 0.05) * bk, P);
      }
      if (pt === `moteado`) for (let i = 0; i < 34; i++) onBody(rand() * 1.7 - 0.85, (rand() * 2 - 1) * 2, (0.022 + rand() * 0.016) * bk, P);
      if (pt === `merle`) for (let i = 0; i < 16; i++) onBody(rand() * 1.6 - 0.8, (rand() * 2 - 1) * 1.8, (0.035 + rand() * 0.045) * bk, i % 3 ? P : mix(B, P, 0.5));
      if (pt === `carey`) for (let i = 0; i < 18; i++) onBody(rand() * 1.6 - 0.8, (rand() * 2 - 1) * 1.9, (0.04 + rand() * 0.045) * bk, i % 3 ? P : C);
      // medio cuerpo de cada color, como los conejos holandeses
      if (pt === `mitad`) body.oval([0, bodyC[1], bodyR[2] * 0.42], [bodyR[0] * 1.03, bodyR[1] * 1.03, bodyR[2] * 0.62], C, void 0, 14, noise);
      if (pt === `husky`) body.oval([0, bodyC[1] - bodyR[1] * 0.3, 0], [bodyR[0] * 0.93, bodyR[1] * 0.78, bodyR[2] * 0.93], C, void 0, 14, noise);
      if (pt === `montura` || pt === `tricolor`) body.oval([0, bodyC[1] + bodyR[1] * 0.32, -bodyR[2] * 0.08], [bodyR[0] * 1.03, bodyR[1] * 0.72, bodyR[2] * 0.84], P, void 0, 14, noise);
      if (pt === `atigrado` || pt === `cebra`)
        for (let i = 0; i < 6; i++) {
          const z = bodyR[2] * (-0.62 + i * 0.25),
            f = Math.sqrt(Math.max(0.05, 1 - (z / bodyR[2]) ** 2));
          body.oval([0, bodyC[1] + bodyR[1] * 0.06, z], [bodyR[0] * f * 1.03, bodyR[1] * f * 1.0, 0.022], P, void 0, 12);
        }
      // Pelo largo: flecos bajo la tripa y en el pecho
      if (coat === `largo` || coat === `medio`)
        for (let i = 0; i < (coat === `largo` ? 5 : 2); i++)
          body.oval([0, bodyC[1] - bodyR[1] * 0.75, bodyR[2] * (-0.5 + i * 0.25)], [bodyR[0] * 0.7, 0.07, 0.09], coat === `largo` && pt !== `liso` ? light : B, void 0, 9, 0.1);
      if (coat === `largo`) body.oval([0, D.chest[0] - 0.08, D.chest[1] + 0.05], [D.chest[2] * 0.8, D.chest[3] * 0.8, D.chest[4] * 0.8], chestC, void 0, 10, 0.12);
      collar &&
        (body.ring([0, D.collar[0], D.collar[1]], D.collar[2] * bk, 0.036, collar, horse ? [1.0, 0, 0] : [1.48, 0, 0]),
        horse || body.oval([0, D.collar[0] - 0.04, D.collar[1] + D.collar[2] * 1.08], [0.031, 0.035, 0.017], `#facc73`));
      // Caballo: cuello y crin
      if (horse) {
        body.pole([0, D.body[0] + 0.08, 0.3], [0, D.head[0] - 0.06, D.head[1] - 0.05], 0.14 * bk, 0.1, B, 12);
        for (let i = 0; i < 7; i++) {
          const t = i / 6;
          body.oval([0, D.body[0] + 0.2 + t * 0.32, 0.22 + t * 0.26], [0.035, 0.08, 0.06], P, [0.5, 0, 0], 7, 0.1);
        }
      }
      // Cabeza
      const [hy, hz, hx, hh, hd] = D.head;
      v.set(0, hy, hz);
      head.oval([0, 0, 0], [hx * bk ** 0.3, hh, hd], B, horse ? [0.45, 0, 0] : void 0, 16, noise * 0.6);
      const muzzleC = pt === `liso` || pt === `antifaz` || pt === `parche` || pt === `montura` || pt === `manchas` || pt === `merle` || pt === `moteado` || pt === `cebra` ? mix(B, light, 0.35) : pt === `puntos` || pt === `hocico` ? P : pt === `carey` ? mix(B, C, 0.4) : light;
      const canas = (c, t = 0.72) => (marca(`canas`) ? mix(c, `#ece8e0`, t) : c);
      head.oval([0, D.muzzle[0], D.muzzle[1]], [D.muzzle[2], D.muzzle[3], D.muzzle[4]], canas(muzzleC), void 0, 14);
      if (marca(`canas`)) for (const s of [-1, 1]) head.oval([s * D.eye[0], D.eye[1] + D.eye[3] * 1.5, D.eye[2] - 0.012], [D.eye[3] * 1.5, D.eye[3] * 0.6, 0.03], canas(B, 0.6), [0, 0, -s * 0.3], 8);
      head.oval([0, D.muzzle[0] + (horse ? -0.02 : 0.034), D.nose[0]], horse ? [0.07, 0.04, 0.03] : [D.muzzle[2] * 0.33, D.muzzle[3] * 0.34, D.muzzle[4] * 0.22], D.nose[1]);
      const zN = D.nose[0],
        yN = D.muzzle[0] + (horse ? -0.02 : 0.034);
      marca(`lunar`) && head.oval([D.muzzle[2] * 0.42, yN - 0.012, zN - 0.012], [0.017, 0.017, 0.014], `#4b2f2c`, void 0, 7);
      if (marca(`lengua`)) {
        const yL = D.muzzle[0] - D.muzzle[3] * 0.72,
          zL = D.muzzle[1] + D.muzzle[4] * 0.72;
        (head.oval([0.012, yL, zL], [0.03, 0.016, 0.045], `#e98a94`, [0.5, 0, 0], 8), head.oval([0.014, yL - 0.035, zL + 0.022], [0.03, 0.045, 0.014], `#e98a94`, [0.15, 0, 0.06], 9));
      }
      if (pt === `husky`) {
        // cara clara con capucha: mejillas y cejas claras, y la raya oscura entre los ojos
        for (const s of [-1, 1]) {
          head.oval([s * hx * 0.46, -hh * 0.34, hd * 0.34], [hx * 0.5, hh * 0.5, hd * 0.6], light, void 0, 13, noise * 0.4);
          head.oval([s * D.eye[0] * 0.92, D.eye[1] + D.eye[3] * 2.05, D.eye[2] - 0.026], [D.eye[3] * 1.15, D.eye[3] * 0.62, 0.026], light, [0, 0, -s * 0.3], 9);
        }
        head.oval([0, D.eye[1] - 0.004, D.eye[2] + 0.004], [0.017, hh * 0.3, 0.03], mix(B, P, 0.3), void 0, 9);
      }
      if (pt === `fuego`) for (const s of [-1, 1]) (head.oval([s * D.eye[0] * 0.85, D.eye[1] + D.eye[3] * 1.8, D.eye[2] - 0.012], [D.eye[3] * 0.75, D.eye[3] * 0.6, 0.03], C, void 0, 8), head.oval([s * hx * 0.62, -hh * 0.38, hd * 0.5], [hx * 0.3, hh * 0.36, hd * 0.35], C, void 0, 10));
      if (pt === `puntos`) head.oval([0, -hh * 0.08, hd * 0.42], [hx * 0.74, hh * 0.72, hd * 0.62], mix(B, P, 0.72), void 0, 13);
      if (pt === `mitad`) for (const s of [-1, 1]) head.oval([s * hx * 0.12, hh * 0.1, hd * 0.55], [hx * 0.2, hh * 0.85, hd * 0.5], light, void 0, 11);
      if (/^(moteado|merle|carey)$/.test(pt))
        for (let i = 0; i < 7; i++) {
          const a = (rand() * 2 - 1) * 1.7,
            b = 0.35 + rand() * 0.9,
            r = pt === `moteado` ? 0.018 : 0.045;
          head.oval([Math.sin(a) * Math.cos(b) * hx * 0.93, Math.sin(b) * hh * 0.93, Math.cos(a) * Math.cos(b) * hd * 0.93], [r, r, r], pt === `carey` && i % 3 === 0 ? C : P, void 0, 7);
        }
      if (pt === `cara` || pt === `tricolor`) head.oval([0, hh * 0.3, hd * 0.8], [hx * 0.2, hh * 0.56, hd * 0.2], light, void 0, 11);
      if (pt === `antifaz`)
        for (const s of [-1, 1]) head.oval([s * D.eye[0] * 0.95, D.eye[1] - D.eye[3] * 0.2, D.eye[2] - 0.016], [D.eye[3] * 2.3, D.eye[3] * 1.9, 0.05], P, [0, 0, s * 0.35], 10);
      if (pt === `parche`) head.oval([D.eye[0] * 1.05, D.eye[1], D.eye[2] - 0.012], [D.eye[3] * 2.5, D.eye[3] * 2.6, 0.05], P, void 0, 10);
      if (pt === `atigrado` || pt === `cebra`) for (const s of [-1, 0, 1]) head.oval([s * hx * 0.25, hh * 0.62, hd * 0.6], [0.012, hh * 0.28, 0.03], P, [0, 0, s * 0.25], 6);
      if (coat === `rizado`) head.oval([0, hh * 0.72, -hd * 0.05], [hx * 0.7, hh * 0.45, hd * 0.7], B, void 0, 10, 0.3);
      if (horse) head.oval([0, hh * 0.85, -hd * 0.3], [0.04, 0.06, 0.08], P, void 0, 7, 0.1);
      for (const s of [-1, 1]) eye(head, [s * D.eye[0], D.eye[1], D.eye[2]], D.eye[3], s);
      if (D.whiskers) for (const s of [-1, 1]) for (let t = 0; t < 2; t++) head.pole([s * D.muzzle[2] * 0.55, D.muzzle[0], D.muzzle[1] + D.muzzle[4] * 0.55], [s * (D.muzzle[2] * 0.55 + 0.17), D.muzzle[0] + t * 0.04, D.muzzle[1] + D.muzzle[4] * 0.5], 0.005, 0.002, `#fff0cb`, 4);
      // Orejas
      const earC = L.earsPatch || pt === `puntos` ? P : B,
        inner = L.species === `perro` || horse ? mix(earC, `#2b2226`, 0.15) : `#f4b6a4`;
      for (const s of [-1, 1]) {
        // una sola caída: la izquierda
        const orejas = s > 0 && marca(`oreja`) ? { perro: L.ears === `caidas` || L.ears === `largas` ? `erguidas` : `caidas`, gato: `dobladas`, conejo: L.ears === `caidas` ? `erguidas` : `caidas` }[L.species] ?? L.ears : L.ears;
        if (L.species === `perro`) {
          const ex = hx * 0.9,
            hair = coat === `largo` ? 1.12 : 1;
          if (orejas === `caidas` || orejas === `largas`) {
            // Las largas cuelgan más, no suben: el centro baja lo que crecen.
            const lg = (orejas === `largas` ? 1.4 : 1) * hair;
            head.oval([s * ex, 0.018 - 0.198 * (lg - 1) * 0.85, -0.011], [0.092, 0.198 * lg, 0.142], earC, [0.17, 0, 0.21 * s], 13, Math.min(0.08, noise));
            head.oval([s * ex * 0.78, 0.124, 0.023], [0.091, 0.063, 0.118], mix(earC, `#2b2226`, 0.1));
            coat === `largo` && head.oval([s * ex * 1.05, -0.18 * lg, -0.01], [0.08, 0.09, 0.11], earC, void 0, 9, 0.15);
          } else if (orejas === `erguidas`) {
            (head.pole([s * hx * 0.55, hh * 0.55, -0.02], [s * hx * 0.85, hh * 1.65, -0.05], 0.085, 0.014, earC, 6), head.pole([s * hx * 0.57, hh * 0.65, 0.01], [s * hx * 0.82, hh * 1.45, -0.02], 0.05, 0.008, inner, 5));
          } else {
            (head.pole([s * hx * 0.55, hh * 0.55, -0.02], [s * hx * 0.8, hh * 1.25, -0.02], 0.085, 0.04, earC, 6), head.pole([s * hx * 0.8, hh * 1.25, -0.02], [s * hx * 0.88, hh * 1.05, 0.1], 0.04, 0.012, earC, 5));
          }
        } else if (L.species === `gato`) {
          const big = orejas === `grandes` ? 1.35 : 1;
          if (orejas === `dobladas`) head.oval([s * hx * 0.55, hh * 0.78, 0.03], [0.07, 0.04, 0.06], earC, [0.6, 0, s * 0.3], 9);
          else {
            head.pole([s * hx * 0.62, hh * 0.45, 0.006], [s * hx * 0.95, hh * 1.45 * big, -0.032], 0.112 * big, 0.016, earC, 5);
            head.panel([[s * hx * 0.5, hh * 0.72, 0.075], [s * hx * 0.9, hh * 1.18 * big, 0.018], [s * hx * 0.93, hh * 0.62, 0.07]], `#f4b6a4`);
            orejas === `penachos` && head.line([[s * hx * 0.95, hh * 1.4 * big, -0.03], [s * hx * 1.0, hh * 1.75, -0.04]], 0.012, earC, 0.2, 4);
          }
        } else if (L.species === `conejo`) {
          if (orejas === `caidas`) head.oval([s * hx * 0.95, -0.03, -0.02], [0.06, 0.22, 0.08], earC, [0.1, 0, s * 0.12], 12);
          else {
            const lg = orejas === `cortas` ? 0.6 : 1;
            (head.oval([s * 0.099, 0.294 * lg, -0.044], [0.077, 0.241 * lg, 0.069], earC, [-0.17, 0, -0.231 * s], 13), head.oval([s * 0.109, 0.319 * lg, 0.009], [0.042, 0.168 * lg, 0.037], `#dc927e`, [-0.17, 0, -0.231 * s], 12));
          }
        } else if (horse) {
          orejas === `largas`
            ? (head.oval([s * 0.1, hh * 1.75, -hd * 0.5], [0.042, 0.17, 0.035], earC, [-0.15, 0, -0.3 * s], 10), head.oval([s * 0.1, hh * 1.75, -hd * 0.5 + 0.022], [0.025, 0.13, 0.02], mix(earC, `#fff4dc`, 0.55), [-0.15, 0, -0.3 * s], 9))
            : head.pole([s * 0.06, hh * 0.85, -hd * 0.45], [s * 0.08, hh * 1.75, -hd * 0.55], 0.04, 0.008, earC, 5);
        } else {
          const sm = orejas === `pequenas` ? 0.65 : 1;
          (head.oval([s * hx * 0.77, hh * 0.67, -0.01], [0.09 * sm, 0.09 * sm, 0.05], earC), head.oval([s * hx * 0.78, hh * 0.69, 0.02], [0.065 * sm, 0.067 * sm, 0.035], `#efab93`));
        }
      }
      // Cola
      y.set(0, D.tail[0], D.tail[1]);
      const colaC = pt === `puntos` ? P : B,
        tipC = pt === `liso` || pt === `carey` || pt === `merle` || pt === `cebra` || pt === `hocico` ? B : pt === `puntos` || pt === `fuego` ? colaC : light;
      const curve = (pts, rad, cols) => {
        for (let i = 1; i < pts.length; i++) tail.pole(pts[i - 1], pts[i], rad * (1 - (0.34 * (i - 1)) / (pts.length - 1)), rad * (1 - (0.34 * i) / (pts.length - 1)), cols(i), 8);
      };
      const tl = L.tail;
      if (L.species === `conejo`) tail.oval([0, 0.025, -0.083], [0.106, 0.106, 0.103], C, void 0, 10, 0.1);
      else if (horse) {
        const len = tl === `corta` ? 0.4 : 0.72;
        for (const dx of [-0.03, 0, 0.03]) tail.line([[dx, 0, 0], [dx, -0.1, -0.12], [dx * 1.5, -len * 0.6, -0.18], [dx * 2, -len, -0.16]], 0.05, P, 0.6, 6);
      } else if (tl !== `sin`) {
        const base = L.species === `perro` ? 0.065 : L.species === `gato` ? 0.044 : L.species === `huron` || tl === `tupida` ? 0.05 : 0.017;
        let pts =
          tl === `enroscada`
            ? [[0, 0, 0], [0, 0.12, -0.08], [0, 0.22, -0.02], [0, 0.2, 0.1], [0, 0.12, 0.08]]
            : tl === `corta`
              ? [[0, 0, 0], [0, 0.07, -0.08], [0, 0.11, -0.12]]
              : L.species === `huron`
                ? [[0, 0, 0], [0, -0.02, -0.12], [0, -0.04, -0.26], [0, -0.03, -0.38]]
                : L.species === `roedor`
                  ? [[0, 0, 0], [0, -0.05, -0.1], [0.04, -0.08, -0.22], [0.08, -0.08, -0.3]]
                  : [[0, 0, 0], [0.03, 0.087, -0.151], [0.022, 0.198, -0.22], [-0.061, 0.31, -0.201], [-0.126, 0.347, -0.154]];
        const thick = tl === `plumero` || tl === `tupida` ? 1.7 : coat === `largo` ? 1.35 : 1;
        const ringed = pt === `atigrado`;
        curve(pts, base * thick, (i) => (ringed && i % 2 ? P : colaC));
        if (tl === `plumero` || tl === `tupida` || coat === `largo`) for (let i = 1; i < pts.length; i++) tail.oval(pts[i], [base * thick, base * thick, base * thick * 1.2], colaC, void 0, 8, 0.2);
        const last = pts[pts.length - 1];
        (L.species !== `roedor` || tl === `tupida`) && tail.oval(last, [base * thick * 0.97, base * thick * 0.92, base * thick], tipC);
      }
      // Patas
      const legR = D.legR.map((x) => x * bk);
      const sock = /^(calcetines|tricolor|husky|fuego|puntos)$/.test(pt),
        calC = pt === `puntos` ? P : light;
      for (const t of [-1, 1])
        for (const s of [-1, 1]) {
          const g = new Shape(),
            foot = -legH + 0.058;
          if (marca(`tres`) && t > 0 && s > 0) {
            const o = new T.Group(); // la que falta: la delantera izquierda
            (legs.push(o), r.add(o));
            continue;
          }
          if (sock) (g.pole([0, 0, 0], [0, foot * 0.55, 0.005], legR[0], legR[0] * 0.85, B, 9), g.pole([0, foot * 0.55, 0.005], [0, foot, 0.01], legR[0] * 0.85, legR[1], calC, 9));
          else g.pole([0, 0, 0], [0, foot, 0.01], legR[0], legR[1], B, 9);
          coat === `largo` && t < 0 && g.oval([0, foot * 0.45, -legR[0] * 0.8], [legR[0] * 0.7, Math.abs(foot) * 0.3, legR[0] * 0.8], B, void 0, 8, 0.15);
          if (horse) g.pole([0, foot, 0.01], [0, -legH + 0.005, 0.015], legR[1] * 1.1, legR[1] * 1.25, `#3b2c2a`, 8);
          else if (hop && t < 0) g.oval([0, -legH + 0.05, 0.06], [0.07, 0.05, 0.14], sock || pt !== `liso` ? light : B, void 0, 10);
          else g.oval([0, -legH + 0.05, 0.028], [legR[0] * 0.88, 0.054, legR[0] * 1.24], sock ? calC : /^(liso|manchas|merle|carey|moteado|cebra|hocico)$/.test(pt) ? B : light, void 0, 10);
          if (pt === `cebra`) for (let i = 1; i < 5; i++) g.pole([0, foot * (i / 5), 0.004], [0, foot * (i / 5) - 0.03, 0.004], legR[0] * 1.02, legR[0] * 1.02, P, 9);
          if (pt === `moteado` && !horse) for (let i = 0; i < 4; i++) g.oval([(rand() - 0.5) * legR[0] * 1.5, foot * (0.15 + rand() * 0.6), (i % 2 ? 1 : -1) * legR[0] * 0.75], [0.014, 0.014, 0.014], P, void 0, 6);
          const o = g.build(e.lit);
          (o.position.set(s * D.legX * bk, legH, t * D.legZ), legs.push(o), r.add(o));
        }
    }
    const hd = head.idx.length ? head.build(e.lit) : new T.Group();
    hd.position.copy(v);
    const tg = tail.idx.length ? tail.build(e.lit) : new T.Group();
    (tg.position.copy(y), r.add(hd, tg, body.build(e.lit)), r.scale.setScalar(k));
    const sh = lv.pet.shadow(0.263 * k * (L.species === `caballo` ? 1.7 : L.species === `huron` ? 1.2 : 1));
    ((sh.position.y = 0.025), n.add(sh));
    return {
      root: n,
      // Mismo movimiento que la figura de siempre: t tiempo, p velocidad, s sentarse (0-1),
      // look atención (levanta la cabeza), calm «reducir movimiento».
      animate(t, p, s, look, calm) {
        const o = calm ? 0 : t,
          c = Math.sin(o * 12),
          sp = p * (1 - s),
          ss = s * sitK,
          hov = bird ? 0.89 : 0.47;
        r.position.y = fly ? hov * (1 - s * 0.94) + 0.041 * Math.sin(o * 2.62) * (1 - s) : (hop ? 0.124 : 0.042) * Math.abs(c) * sp - 0.048 * ss * k;
        r.rotation.x = fly ? 0 : -ss * 0.238;
        fish && (r.rotation.y = 0.8 + Math.sin(o * 1.31) * 0.46);
        hd.rotation.x = -0.15 * look + 0.041 * Math.sin(o * 1.71);
        hd.rotation.y = 0.245 * Math.sin(o * 1.03) * (1 - sp);
        hd.rotation.z = 0.17 * look;
        tg.rotation.y = wag * Math.sin(o * (3.38 + look * 3.1));
        tg.rotation.x = ss * 0.83;
        legs.forEach((g, i) => {
          const d = hop ? (i < 2 ? 1 : -1) : i === 0 || i === 3 ? 1 : -1;
          ((g.rotation.x = d * c * 0.52 * sp + (i < 2 ? -0.96 : 0.218) * ss), (g.position.y = legH + (i < 2 ? 0.016 : -0.006) * ss));
        });
        wings.forEach((g, i) => (g.rotation.z = (i ? 1 : -1) * ((0.43 * Math.sin(o * 15) + 0.14) * (1 - s) - 1.22 * s)));
        sh.visible = !fly || s > 0.88;
      },
    };
  }
  // Si algo falla al dibujarla, sale la figura de siempre en vez de quedarse sin compañero.
  function safeBuild(L, seed) {
    return (e, kind) => {
      try {
        return build(L, e, seed);
      } catch (err) {
        console.warn(`[Evergrove] mascota`, err);
        return E.api.lv.pet.base(e, kind);
      }
    };
  }
  function dispose(o) {
    o?.traverse?.((x) => {
      x.geometry?.dispose?.();
      const ms = Array.isArray(x.material) ? x.material : x.material ? [x.material] : [];
      for (const m of ms) m.userData?.owned && m.dispose?.();
    });
  }

  E.mascota = { HOCICO, PATAS, DETALLES, patName, COLOR_NAMES, CUERPO, dispose, ESPECIES, TAMANOS, PELO, MANCHAS, OJOS, COLLAR, COMPLEXION, defaults, clean, load, save, forget, build, fromPixels, fromPhoto, speciesFor };

  E.use({
    id: `mascota`,
    setup(E, ui = E.ui) {
      const api = E.api,
        lv = api?.lv;
      if (!lv?.pet?.Shape || !ui?.button) return;
      // El juego pregunta aquí qué figura dibujar para el compañero.
      E._petBuild = (m) => {
        const L = load(m);
        return L ? safeBuild(L, m.id) : void 0;
      };
      const css = document.createElement(`style`);
      css.textContent = `
.lv-masc{display:flex;flex-direction:column;gap:.6rem}
.lv-masc-prev{position:relative;border-radius:16px;overflow:hidden;background:#e6e8cf;touch-action:pan-y}
.lv-masc-prev canvas{display:block;width:100%;height:auto;cursor:grab}
.lv-masc-prev button{position:absolute;right:8px;bottom:8px}
.lv-masc-grid{display:grid;grid-template-columns:1fr 1fr;gap:.2rem .7rem}
.lv-masc-grid label{margin:0 0 .5rem}
.lv-masc-colors{display:flex;gap:.6rem;flex-wrap:wrap}
.lv-masc-colors label{flex:1 1 30%;display:flex;flex-direction:column;align-items:center;gap:.25rem;font-size:.86rem;font-weight:600;text-align:center}
.lv-masc-colors input[type=color]{width:52px;height:52px;border:0;border-radius:50%;padding:0;background:none;cursor:pointer}
.lv-masc-sw{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.lv-masc-sw span{width:30px;height:30px;border-radius:50%;box-shadow:inset 0 0 0 1px rgba(0,0,0,.15)}
.lv-masc-fotos{display:flex;gap:8px;overflow-x:auto;padding-bottom:2px}
.lv-masc-fotos button{padding:0;border:2px solid transparent;border-radius:12px;overflow:hidden;width:58px;height:58px;flex:0 0 auto;background:none}
.lv-masc-fotos img{width:100%;height:100%;object-fit:cover;display:block}
@media (max-width:420px){.lv-masc-grid{grid-template-columns:1fr}}`;
      document.head.append(css);

      // ---------- Taller del compañero ----------
      function open(m) {
        let L = load(m) ?? defaults(speciesFor(m));
        const box = ui.show(`Cómo es ${m.name ?? `tu compañero`}`);
        box.append(ui.el(`p`, `La figura que te acompaña al pasear puede parecerse a ${m.name ?? `tu mascota`}. Se guarda solo en este dispositivo.`, `muted`));
        const root = ui.el(`div`, ``, `lv-masc stone-form`);
        // Vista previa
        const prev = ui.el(`div`, ``, `lv-masc-prev`),
          cv = ui.el(`canvas`);
        ((cv.width = 360), (cv.height = 250), cv.setAttribute(`role`, `img`));
        let yaw = 0.7,
          fig = null,
          raf = 0,
          dirty = !0;
        const draw = () => {
          raf = 0;
          try {
            if (dirty || !fig) (dispose(fig?.root), (fig = build(L, lv.uniforms(), m.id)), fig.animate(0, 0, 0, 0.5, !0), (dirty = !1));
            // Encuadre: la caja del cuerpo (sin la sombra), con margen.
            const b = new lv.three.Box3().setFromObject(fig.root.children[0]),
              c = b.getCenter(new lv.three.Vector3()),
              z = b.getSize(new lv.three.Vector3());
            lv.pet.render(cv, fig.root, yaw, Math.max(0.5, Math.max(z.y, z.z, z.x) * 1.35), c.y);
          } catch (err) {
            console.warn(`[Evergrove] vista de la mascota`, err);
          }
          cv.setAttribute(`aria-label`, describe(L));
        };
        const redraw = (rebuild = !0) => ((dirty ||= rebuild), raf || (raf = requestAnimationFrame(draw)));
        let px = 0;
        cv.onpointerdown = (ev) => ((px = ev.clientX), cv.setPointerCapture(ev.pointerId));
        cv.onpointermove = (ev) => cv.hasPointerCapture(ev.pointerId) && ((yaw += (ev.clientX - px) * 0.021), (px = ev.clientX), redraw(!1));
        prev.append(cv, ui.button(`Girar`, () => ((yaw += Math.PI / 2), redraw(!1)), `undo`, `line mini`));
        root.append(prev);
        // Opciones
        const grid = ui.el(`div`, ``, `lv-masc-grid`);
        const colorsBox = ui.el(`div`, ``, `lv-masc-colors`);
        const fill = () => {
          const S = ESPECIES[L.species];
          const opts = (o) => Object.entries(o).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]);
          const quad = !!CUERPO[L.species];
          const rows = [
            ui.select(`Especie`, opts(Object.fromEntries(Object.entries(ESPECIES).map(([k, v]) => [k, v.name]))), L.species, (v) => {
              const d = defaults(v);
              ((L = { ...d, size: L.size, build: L.build, coat: L.coat, eyes: L.eyes, eye2: L.eye2, colors: CUERPO[v] && CUERPO[L.species] ? L.colors : d.colors }), fill(), redraw());
            }),
            ui.select(`Tamaño`, TAMANOS.map((t, i) => [i, t]), L.size, (v) => ((L.size = +v), redraw())),
            quad && ui.select(`Complexión`, opts(COMPLEXION), L.build, (v) => ((L.build = v), redraw())),
            Object.keys(S.ears).length > 1 && ui.select(L.species === `pajaro` ? `Cabeza` : L.species === `pez` ? `Aletas` : `Orejas`, opts(S.ears), L.ears, (v) => ((L.ears = v), redraw())),
            Object.keys(S.tails).length > 1 && ui.select(`Cola`, opts(S.tails), L.tail, (v) => ((L.tail = v), redraw())),
            quad && ui.select(`Pelo`, opts(PELO), L.coat, (v) => ((L.coat = v), redraw())),
            ui.select(`Dibujo`, S.patterns.map((p) => [p, patName(L.species, p)]), L.pattern, (v) => ((L.pattern = v), redraw())),
            ui.select(`Ojo derecho`, opts(OJOS), L.eyes, (v) => ((L.eye2 ||= L.eyes), (L.eyes = v), L.eye2 === v && (L.eye2 = ``), redraw())),
            ui.select(`Ojo izquierdo`, opts(OJOS), L.eye2 || L.eyes, (v) => ((L.eye2 = v === L.eyes ? `` : v), redraw())),
            quad && ui.select(`Hocico`, opts(HOCICO), L.muzzle, (v) => ((L.muzzle = v), redraw())),
            quad && ui.select(`Patas`, opts(PATAS), L.legs, (v) => ((L.legs = v), redraw())),
            quad && ui.select(`Collar`, opts(COLLAR), L.collar, (v) => ((L.collar = v), redraw())),
          ].filter(Boolean);
          grid.replaceChildren(...rows);
          quad &&
            L.species !== `caballo` &&
            grid.append(ui.toggle(`Orejas del segundo color`, L.earsPatch, (v) => ((L.earsPatch = v), redraw())));
          const names = S.colorNames ?? COLOR_NAMES;
          colorsBox.replaceChildren(
            ...[0, 1, 2].map((i) => {
              const lb = ui.el(`label`, ``),
                inp = ui.el(`input`);
              ((inp.type = `color`), (inp.value = L.colors[i]), inp.setAttribute(`aria-label`, names[i]));
              inp.oninput = () => ((L.colors[i] = okHex(inp.value, L.colors[i])), redraw());
              return (lb.append(inp, ui.el(`span`, names[i])), lb);
            }),
          );
        };
        fill();
        root.append(grid, colorsBox);
        // Colores desde una foto
        const foto = ui.el(`section`, ``, `lv-rc`);
        foto.append(ui.el(`h3`, `Colores desde una foto`), ui.el(`p`, `La foto se mira aquí, en tu dispositivo, y no se guarda ni se envía.`, `muted`));
        const out = ui.el(`div`);
        const suggest = async (src) => {
          out.replaceChildren(ui.el(`p`, `Mirando los colores…`, `muted`));
          try {
            const s = await fromPhoto(src);
            const sw = ui.el(`div`, ``, `lv-masc-sw`);
            for (const h of [s.base, s.patch, s.light]) {
              const d = ui.el(`span`);
              ((d.style.background = h), sw.append(d));
            }
            const S = ESPECIES[L.species];
            const pat = S.patterns.includes(s.pattern) ? s.pattern : L.pattern;
            out.replaceChildren(
              ui.el(`p`, `Estos son los colores que más se ven en la foto${pat !== L.pattern ? `, con el dibujo «${patName(L.species, pat)}»` : ``}.`),
              sw,
              ui.button(`Usar estos colores`, () => {
                ((L.colors = [s.base, s.patch, s.light]), (L.pattern = pat), fill(), redraw(), out.replaceChildren(ui.el(`p`, `Listo. Puedes retocarlos arriba.`, `muted`)));
              }, `leaf`, `primary`),
            );
          } catch (err) {
            out.replaceChildren(ui.el(`p`, err.message, `muted`));
          }
        };
        const photos = [...new Set([...(m.photos ?? []), m.image].filter((x) => typeof x === `string` && /^data:image\//.test(x)))].slice(0, 8);
        if (photos.length) {
          const row = ui.el(`div`, ``, `lv-masc-fotos`);
          photos.forEach((src, i) => {
            const b = ui.el(`button`),
              img = ui.el(`img`);
            ((b.type = `button`), (img.src = src), (img.alt = ``), b.setAttribute(`aria-label`, `Usar la foto ${i + 1}`), b.append(img), (b.onclick = () => suggest(src)), row.append(b));
          });
          foto.append(row);
        }
        foto.append(
          E.recuerdos?.picker
            ? E.recuerdos.picker(photos.length ? `Usar otra foto` : `Elegir una foto`, `image/*`, !1, async ([f]) => {
                // Se lee como data: (la página solo admite imágenes así) y se reduce aquí mismo.
                try {
                  await suggest(await E.recuerdos.readPhoto(f, 400));
                } catch (err) {
                  out.replaceChildren(ui.el(`p`, err.message, `muted`));
                }
              })
            : ui.el(`span`),
          out,
        );
        root.append(foto);
        // Guardar
        const row = ui.el(`div`, ``, `row`);
        row.append(
          ui.button(`Guardar`, () => {
            save(m, L);
            const walking = api.companion?.() === m.id;
            walking && api.accompany?.(m);
            (dispose(fig?.root), (fig = null), ui.close(), ui.notify(walking ? `Listo. ${m.name ?? `Tu compañero`} ya va así a tu lado.` : `Guardado. Se verá así cuando paseéis juntos.`));
          }, `leaf`, `primary`),
          load(m)
            ? ui.button(`Volver a la figura de siempre`, () => {
                forget(m);
                api.companion?.() === m.id && api.accompany?.(m);
                (dispose(fig?.root), (fig = null), ui.close(), ui.notify(`Vuelve la figura de siempre.`));
              }, `undo`, `line`)
            : ui.el(`span`),
        );
        root.append(row);
        box.append(root);
        redraw();
      }
      function describe(L) {
        const S = ESPECIES[L.species];
        return [S.name, TAMANOS[L.size].toLowerCase(), CUERPO[L.species] ? `pelo ${PELO[L.coat].toLowerCase()}` : ``, patName(L.species, L.pattern).toLowerCase()].filter(Boolean).join(`, `);
      }
      E.mascota.open = open;

      // En la ficha: junto a «Pasear con un compañero».
      E.bus.on(`card`, ({ memorial: m, mine, content }) => {
        if (!m?.id || (!mine && api.companion?.() !== m.id)) return;
        const L = load(m);
        const box = ui.el(`section`, ``, `lv-rc`);
        box.append(
          ui.el(`h3`, `Su figura al pasear`),
          ui.el(`p`, L ? `${describe(L)}.` : `Haz que la figura que te acompaña se parezca a ${m.name ?? `tu mascota`}: especie, tamaño, orejas, cola, pelo, manchas y colores.`, `muted`),
          ui.button(L ? `Cambiar cómo es` : `Darle su aspecto`, () => (E.elegirRaza ? E.elegirRaza.abrir(m) : open(m)), `leaf`, `line`),
        );
        content.append(box);
      });
    },
  });
})();
