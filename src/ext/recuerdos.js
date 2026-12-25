// Evergrove · utilidades compartidas por los plugins de recuerdos
// ------------------------------------------------------------------------------
// Leer fotos y sonidos del móvil (reducidos en el propio dispositivo), fechas en
// palabras, enlaces a un recuerdo, código QR y un pequeño cliente de Supabase con
// identidad anónima (la misma que usa el plugin «amigos», para que cada navegador
// tenga una sola identidad). Nada de esto se conecta a ningún sitio por sí solo.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  if (!E) return;
  const R = {};
  E.recuerdos = R;

  // ---------- Fotos y sonidos ----------
  R.readPhoto = (file, max = 900) =>
    new Promise((resolve, reject) => {
      if (!file || !/^image\//.test(file.type)) return reject(new Error(`Solo se pueden subir imágenes`));
      const fr = new FileReader();
      fr.onerror = () => reject(fr.error);
      fr.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error(`No se pudo leer la foto`));
        img.onload = () => {
          const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
          const c = document.createElement(`canvas`);
          ((c.width = Math.round(img.naturalWidth * k)), (c.height = Math.round(img.naturalHeight * k)));
          c.getContext(`2d`).drawImage(img, 0, 0, c.width, c.height);
          resolve(c.toDataURL(`image/jpeg`, 0.86));
        };
        img.src = String(fr.result);
      };
      fr.readAsDataURL(file);
    });
  R.readAudio = (file, maxBytes = 700e3) =>
    new Promise((resolve, reject) => {
      if (!file || !/^audio\//.test(file.type)) return reject(new Error(`Elige un archivo de sonido`));
      if (file.size > maxBytes) return reject(new Error(`El sonido es demasiado largo. Prueba con un trozo de menos de 15 segundos.`));
      const fr = new FileReader();
      fr.onerror = () => reject(fr.error);
      fr.onload = () => resolve(String(fr.result));
      fr.readAsDataURL(file);
    });
  R.dataToBytes = (url) => {
    const [, b64 = ``] = String(url).split(`,`);
    const bin = atob(b64),
      out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  };
  R.bytesToData = (bytes, type) => {
    let s = ``;
    const b = new Uint8Array(bytes);
    for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
    return `data:${type};base64,` + btoa(s);
  };
  // Un botón de «elegir archivo» que se ve como un botón del juego.
  R.picker = (label, accept, multiple, onFiles) => {
    const wrap = document.createElement(`label`);
    wrap.className = `photo-drop`;
    const input = document.createElement(`input`);
    ((input.type = `file`), (input.accept = accept), (input.multiple = !!multiple));
    wrap.append(document.createTextNode(label), input);
    input.onchange = () => {
      const files = [...(input.files ?? [])];
      input.value = ``;
      files.length && onFiles(files);
    };
    return wrap;
  };

  // ---------- Fechas ----------
  const MESES = [`enero`, `febrero`, `marzo`, `abril`, `mayo`, `junio`, `julio`, `agosto`, `septiembre`, `octubre`, `noviembre`, `diciembre`];
  R.fecha = (iso) => {
    const m = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/.exec(iso ?? ``);
    if (!m) return ``;
    return m[3] ? `${+m[3]} de ${MESES[+m[2] - 1]} de ${m[1]}` : m[2] ? `${MESES[+m[2] - 1]} de ${m[1]}` : m[1];
  };
  R.hoy = () => {
    const d = new Date();
    return { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() };
  };

  // ---------- Enlaces y QR ----------
  R.base = () => String(globalThis.location?.href ?? ``).split(`#`)[0].split(`?`)[0];
  R.link = (m, spot) => R.base() + `#recuerdo=` + encodeURIComponent(m.id) + (spot ? `&ir=${Math.round(spot.x)},${Math.round(spot.z)}` : ``);
  R.qr = (text, scale = 6, margin = 2) => {
    const q = globalThis.EvergroveQR?.(0, `M`);
    if (!q) return null;
    (q.addData(text), q.make());
    const n = q.getModuleCount(),
      c = document.createElement(`canvas`);
    c.width = c.height = (n + margin * 2) * scale;
    const g = c.getContext(`2d`);
    ((g.fillStyle = `#fffdf6`), g.fillRect(0, 0, c.width, c.height), (g.fillStyle = `#2f2a26`));
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) q.isDark(r, k) && g.fillRect((k + margin) * scale, (r + margin) * scale, scale, scale);
    return c;
  };
  R.copy = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      return !0;
    } catch {
      return !1;
    }
  };
  R.download = (name, href) => {
    const a = document.createElement(`a`);
    ((a.download = name), (a.href = href), document.body.append(a), a.click(), a.remove());
  };

  // ---------- Supabase con identidad anónima ----------
  // Solo funciona si evergrove.config.json tiene chat.url y chat.anonKey y la parte de
  // recuerdos está activada ("recuerdos": { "nube": true }). La identidad se guarda en
  // el navegador con la misma clave que «amigos».
  const cfg = E.config.chat ?? {};
  R.nubeDisponible = () => !!(E.config.recuerdos?.nube && cfg.provider === `supabase` && cfg.url && cfg.anonKey && typeof fetch === `function`);
  const base = String(cfg.url ?? ``).replace(/\/+$/, ``),
    KEY = cfg.anonKey;
  let session = null;
  async function auth(path, body) {
    const r = await fetch(base + `/auth/v1/` + path, { method: `POST`, headers: { apikey: KEY, "Content-Type": `application/json` }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !d.access_token) throw Object.assign(new Error(d.msg || d.error_description || d.message || `auth ` + r.status), { status: r.status });
    session = { access: d.access_token, refresh: d.refresh_token, exp: Date.now() + (d.expires_in ?? 3600) * 1e3 - 60e3, user: d.user?.id };
    E.storage.set(`amigos:sesion`, session);
  }
  R.sesion = async () => {
    session ??= E.storage.get(`amigos:sesion`, null);
    if (!session) await auth(`signup`, { data: {} });
    else if (Date.now() > session.exp) await auth(`token?grant_type=refresh_token`, { refresh_token: session.refresh });
    return session;
  };
  R.rpc = async (fn, args = {}, again = !0) => {
    const s = await R.sesion();
    const r = await fetch(base + `/rest/v1/rpc/` + fn, {
      method: `POST`,
      headers: { apikey: KEY, Authorization: `Bearer ` + s.access, "Content-Type": `application/json` },
      body: JSON.stringify(args),
    });
    if (r.status === 401 && again) return ((session.exp = 0), R.rpc(fn, args, !1));
    const d = await r.json().catch(() => null);
    if (!r.ok) throw new Error(d?.message || `error ` + r.status);
    return d;
  };
  // Una función del servidor (supabase/functions). Solo la usa la pantalla de revisar.
  R.funcion = async (nombre, args = {}) => {
    const s = await R.sesion();
    const r = await fetch(base + `/functions/v1/` + nombre, { method: `POST`, headers: { apikey: KEY, Authorization: `Bearer ` + s.access, "Content-Type": `application/json` }, body: JSON.stringify(args) });
    const d = await r.json().catch(() => null);
    if (!r.ok) throw new Error(d?.error || `error ` + r.status);
    return d;
  };
  // Lectura pública sin identidad (fichas publicadas y revisadas).
  R.rpcPublico = async (fn, args = {}) => {
    const r = await fetch(base + `/rest/v1/rpc/` + fn, {
      method: `POST`,
      headers: { apikey: KEY, Authorization: `Bearer ` + KEY, "Content-Type": `application/json` },
      body: JSON.stringify(args),
    });
    const d = await r.json().catch(() => null);
    if (!r.ok) throw new Error(d?.message || `error ` + r.status);
    return d;
  };
  R.subir = async (path, dataUrl) => {
    const s = await R.sesion();
    const type = /^data:([^;]+)/.exec(dataUrl)?.[1] ?? `application/octet-stream`;
    const r = await fetch(base + `/storage/v1/object/recuerdos/` + path, {
      method: `POST`,
      headers: { apikey: KEY, Authorization: `Bearer ` + s.access, "Content-Type": type },
      body: R.dataToBytes(dataUrl),
    });
    // Nunca se escribe encima: el nombre es la huella de la foto, así que si ya está, es la misma
    if (!r.ok && r.status !== 409 && String((await r.json().catch(() => null))?.statusCode) !== `409`) throw new Error(`No se pudo subir (${r.status})`);
    return path;
  };
  R.bajar = async (path, publico = !1) => {
    const s = publico ? null : await R.sesion();
    const r = await fetch(base + `/storage/v1/object/authenticated/recuerdos/` + path, {
      headers: { apikey: KEY, Authorization: `Bearer ` + (s ? s.access : KEY) }, // el depósito es privado: sin identidad, solo deja leer los publicados
    });
    if (!r.ok) throw new Error(`No se pudo bajar (${r.status})`);
    const type = r.headers.get(`content-type`) ?? `image/jpeg`;
    return R.bytesToData(await r.arrayBuffer(), type);
  };
  R.borrarArchivos = async (paths) => {
    const s = await R.sesion();
    for (let i = 0; i < paths.length; i += 100) {
      const r = await fetch(base + `/storage/v1/object/recuerdos`, {
        method: `DELETE`,
        headers: { apikey: KEY, Authorization: `Bearer ` + s.access, "Content-Type": `application/json` },
        body: JSON.stringify({ prefixes: paths.slice(i, i + 100) }),
      });
      if (!r.ok) throw new Error(`No se pudo borrar (${r.status})`);
    }
  };
  // Huella corta de un archivo, para no subir dos veces la misma foto.
  R.huella = async (dataUrl) => {
    const h = await crypto.subtle.digest(`SHA-256`, R.dataToBytes(dataUrl));
    return [...new Uint8Array(h)].slice(0, 10).map((b) => b.toString(16).padStart(2, `0`)).join(``);
  };

  // ---------- Estilos comunes ----------
  const css = document.createElement(`style`);
  css.textContent = `
.lv-rc{margin:14px 0 4px;padding:12px 14px;border-radius:16px;background:rgba(47,107,95,.07)}
.lv-rc h3{margin:0 0 8px;font-size:1rem}
.lv-rc .row{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0}
.lv-rc .row button{width:auto}
.lv-rc canvas{display:block;max-width:220px;width:100%;margin:8px auto;border-radius:12px}
.lv-rc .muted{opacity:.75;font-size:.88rem}
.lv-vida{list-style:none;margin:8px 0 0;padding:0 0 0 14px;border-left:2px solid #c9a24a}
.lv-vida li{position:relative;margin:0 0 14px;padding-left:8px}
.lv-vida li:before{content:"";position:absolute;left:-21px;top:5px;width:11px;height:11px;border-radius:50%;background:#d4a64a;box-shadow:0 0 0 3px #fbf6ea}
.lv-vida time{display:block;font-size:.8rem;opacity:.7}.lv-vida time::first-letter{text-transform:uppercase}
.lv-vida img{display:block;width:100%;max-width:280px;border-radius:12px;margin-top:6px}
.lv-chips{display:flex;flex-wrap:wrap;gap:7px}
.lv-chips button{width:auto;min-height:38px;padding:6px 13px;border-radius:999px}
.lv-chips button.on{background:#2f6b5f;color:#fff;border-color:#2f6b5f}
.lv-shape{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.lv-shape button{min-height:64px;border-radius:16px;font-size:.9rem;width:100%}
.lv-shape button.on{background:#2f6b5f;color:#fff}
.lv-steps{display:flex;gap:6px;margin:0 0 12px}.lv-steps i{flex:1;height:4px;border-radius:4px;background:rgba(47,107,95,.18)}.lv-steps i.on{background:#2f6b5f}
.lv-respira{width:120px;height:120px;margin:16px auto;border-radius:50%;background:radial-gradient(circle,#fff6d8,#f2c98a);animation:lvresp 10s ease-in-out infinite;box-shadow:0 0 40px rgba(242,201,138,.6)}
@keyframes lvresp{0%,100%{transform:scale(.7)}45%,55%{transform:scale(1.15)}}
@media(prefers-reduced-motion:reduce){.lv-respira{animation:none}}
.lv-ficha{position:fixed;inset:0;z-index:9998;overflow:auto;background:linear-gradient(180deg,#f9e9cf,#f6d7bd 40%,#cddcc6);display:grid;place-items:center;padding:24px;font-family:Georgia,serif;color:#2f2a26}
.lv-ficha .card{max-width:460px;width:100%;background:rgba(255,253,246,.92);border-radius:24px;padding:26px;text-align:center;box-shadow:0 20px 60px rgba(40,30,20,.2)}
.lv-ficha img.retrato{width:170px;height:170px;object-fit:cover;border-radius:50%;border:5px solid #d4a64a}
.lv-ficha h1{margin:12px 0 4px;font-size:2rem}.lv-ficha blockquote{font-style:italic;font-size:1.15rem;margin:14px 0}
.lv-ficha button{margin-top:14px;padding:12px 20px;border-radius:999px;border:0;background:#2f6b5f;color:#fff;font:600 1rem system-ui;cursor:pointer}
`;
  document.head.append(css);
})();
