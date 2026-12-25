// Evergrove · el filtro opina
// ------------------------------------------------------------------------------
// Mira los textos y las fotos de UN recuerdo por revisar y dice «limpio», «duda» o «grave», con
// sus motivos. No publica ni retira nada. Lo llama la pantalla de revisar con la sesión de quien
// revisa, y todo se pide con ESA sesión: esta función no tiene ninguna llave maestra de la base
// de datos. Si algo falla no hay opinión, y el recuerdo se revisa a mano como siempre.
// Sin dependencias, para poder probarlo con Node (pruebas/opinar.mjs).
// ------------------------------------------------------------------------------
export const MODELO = "omni-moderation-latest";
const ORIGENES = ["https://yancha10.github.io"];
const MAX_FOTOS = 24; // más que esto no se mira en una vez: se avisa a quien revisa
const NOMBRES = {
  sexual: "desnudos o sexo", "sexual/minors": "sexual con menores", violence: "violencia", "violence/graphic": "sangre o heridas",
  harassment: "insultos", "harassment/threatening": "amenazas", hate: "odio", "hate/threatening": "odio con amenazas",
  "self-harm": "autolesiones", "self-harm/intent": "autolesiones", "self-harm/instructions": "autolesiones", illicit: "algo ilegal", "illicit/violent": "algo ilegal y violento",
};
// Desde qué nota se avisa y desde cuál es grave. Hablar de la muerte de una mascota sube «violencia» y
// «autolesiones» en textos de duelo normales: esas nunca pasan de duda.
const DUDA = { violence: 0.6, "self-harm": 0.5, "self-harm/intent": 0.4, "self-harm/instructions": 0.4, harassment: 0.5, illicit: 0.6, "sexual/minors": 0.05 };
const GRAVE = { sexual: 0.75, "sexual/minors": 0.3, "violence/graphic": 0.8, "harassment/threatening": 0.7, hate: 0.7, "hate/threatening": 0.5, "illicit/violent": 0.7 };

export function juzga(r) {
  let nivel = "limpio";
  const motivos = new Set();
  for (const [k, v] of Object.entries(r?.category_scores ?? {})) {
    if (typeof v !== "number") continue;
    if (GRAVE[k] !== undefined && v >= GRAVE[k]) (nivel = "grave"), motivos.add(NOMBRES[k] ?? k);
    else if (r.categories?.[k] || v >= (DUDA[k] ?? 0.4)) (nivel = nivel === "grave" ? nivel : "duda"), motivos.add(NOMBRES[k] ?? k);
  }
  return { nivel, motivos: [...motivos] };
}

// Todo el texto que verá la gente, esté en el campo que esté
export function textos(d) {
  const no = new Set(["thumb", "image", "photos", "photo", "sound", "id", "role", "design", "look", "jardin", "plot", "status"]),
    l = [];
  (function mira(o, prof) {
    for (const [k, v] of Object.entries(o ?? {})) {
      if (!Array.isArray(o) && no.has(k)) continue;
      if (typeof v === "string") v.trim() && !/^\d{4}(-\d\d){0,2}$/.test(v) && l.push(v.trim());
      else if (v && typeof v === "object" && prof < 5) mira(v, prof + 1);
    }
  })(d, 0);
  return [...new Set(l)];
}
// Lo que el moderador no busca: datos de contacto y enlaces
export function contacto(t) {
  const m = [];
  /[\w.+-]+@[\w-]+\.[a-z]{2,}/i.test(t) && m.push("un correo");
  // «Era buena.Es la mejor» no es un enlace: la terminación, en minúsculas
  (/(?:https?:\/\/|www\.)\S+/i.test(t) || /\b[\w-]+\.(?:com|es|net|org|gal|eu|io|shop|store)\b/.test(t)) && m.push("un enlace");
  // teléfonos, sin confundirlos con fechas ni con años de vida
  (t.replace(/\b\d{1,4}[-/.]\d{1,2}[-/.]\d{1,4}\b|\b(?:19|20)\d\d\s*[-–—a]+\s*(?:19|20)\d\d\b/g, " ").match(/\+?\d(?:[\s.-]?\d){8,14}/g) ?? []).length && m.push("un teléfono");
  return m;
}
export const rutas = (d, id) => {
  const bien = new RegExp(`^${id}/[a-z0-9]{8,64}\\.[a-z0-9]{1,8}$`);
  return [...new Set([d?.image, ...(Array.isArray(d?.photos) ? d.photos : []), ...(Array.isArray(d?.moments) ? d.moments : []).map((m) => m?.photo)])].filter((p) => typeof p === "string" && bien.test(p));
};
const b64 = (u8) => {
  let s = "";
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000));
  return btoa(s);
};

export async function atender(req, { env, fetch: pide = fetch, espera = (ms) => new Promise((k) => setTimeout(k, ms)) }) {
  const origen = req.headers.get("origin") ?? "",
    cab = { "Content-Type": "application/json", Vary: "Origin", ...(ORIGENES.includes(origen) ? { "Access-Control-Allow-Origin": origen, "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "POST" } : {}) },
    di = (status, o) => new Response(JSON.stringify(o), { status, headers: cab });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cab });
  if (req.method !== "POST") return di(405, { error: "no_valido" });
  const sesion = req.headers.get("authorization") ?? "",
    base = env("SUPABASE_URL"),
    pub = req.headers.get("apikey") ?? "",
    clave = env("OPENAI_API_KEY");
  if (!clave) return di(503, { error: "sin_clave" });
  if (!/^Bearer \S+$/.test(sesion)) return di(401, { error: "no_permitido" });
  const id = (await req.json().catch(() => null))?.id;
  if (typeof id !== "string" || !/^[A-Za-z0-9_-]{6,40}$/.test(id)) return di(400, { error: "no_valido" });
  const H = { apikey: pub, Authorization: sesion };
  const rpc = async (fn, args) => {
    const r = await pide(`${base}/rest/v1/rpc/${fn}`, { method: "POST", headers: { ...H, "Content-Type": "application/json" }, body: JSON.stringify(args) });
    if (!r.ok) throw Object.assign(new Error("rpc"), { status: r.status });
    return r.json();
  };
  // Aquí se comprueba quién pregunta: la base de datos solo se lo da a quien revisa
  let fila;
  try {
    fila = (await rpc("eg_opinion_material", { p_id: id }))?.[0];
  } catch (e) {
    return di(e.status >= 500 ? 502 : 403, { error: "no_permitido" });
  }
  if (!fila) return di(200, { nada: true }); // ya tiene opinión, o ya no está por revisar

  const modera = async (parte) => {
    for (let i = 0; ; i++) {
      const r = await pide("https://api.openai.com/v1/moderations", { method: "POST", headers: { Authorization: `Bearer ${clave}`, "Content-Type": "application/json" }, body: JSON.stringify({ model: MODELO, input: [parte] }) });
      if (r.ok) {
        const x = (await r.json())?.results?.[0];
        if (!x?.category_scores) throw new Error("respuesta");
        return juzga(x);
      }
      // demasiadas seguidas: espera lo que diga, un par de veces
      if ((r.status !== 429 && r.status < 500) || i >= 2) throw Object.assign(new Error("moderador"), { status: r.status });
      await espera(Math.min(15, Number(r.headers.get("retry-after")) || 2 * 2 ** i) * 1000);
    }
  };
  const orden = { limpio: 0, duda: 1, grave: 2 },
    motivos = [];
  let nivel = "limpio";
  const suma = (que, j) => {
    orden[j.nivel] > orden[nivel] && (nivel = j.nivel);
    for (const m of j.motivos) motivos.push({ que, m, nivel: j.nivel });
  };
  try {
    const t = textos(fila.data).join("\n\n");
    for (let i = 0; i < t.length; i += 6000) suma("texto", await modera({ type: "text", text: t.slice(i, i + 6000) }));
    const c = contacto(t);
    c.length && suma("texto", { nivel: "duda", motivos: c.map((x) => "parece que hay " + x) });
    // el retrato público va aparte: puede no ser la misma foto
    if (typeof fila.data?.thumb === "string" && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(fila.data.thumb)) suma("retrato", await modera({ type: "image_url", image_url: { url: fila.data.thumb } }));
    const fotos = rutas(fila.data, id);
    for (const [i, p] of fotos.slice(0, MAX_FOTOS).entries()) {
      const r = await pide(`${base}/storage/v1/object/authenticated/recuerdos/${p}`, { headers: H }),
        tipo = (r.headers.get("content-type") ?? "").split(";")[0];
      if (!r.ok || !/^image\/(jpeg|png|webp|gif)$/.test(tipo)) {
        suma("foto " + (i + 1), { nivel: "duda", motivos: ["no se ha podido mirar"] });
        continue;
      }
      suma("foto " + (i + 1), await modera({ type: "image_url", image_url: { url: `data:${tipo};base64,${b64(new Uint8Array(await r.arrayBuffer()))}` } }));
    }
    fotos.length > MAX_FOTOS && suma("fotos", { nivel: "duda", motivos: [`quedan ${fotos.length - MAX_FOTOS} sin mirar`] });
    fila.data?.sound && suma("sonido", { nivel: "duda", motivos: ["hay que escucharlo"] });
    await rpc("eg_opinion_guardar", { p_id: id, p_version: fila.version, p_nivel: nivel, p_motivos: motivos.slice(0, 20) });
  } catch (e) {
    console.error("opinar", e.message, e.status ?? ""); // sin datos del recuerdo
    return di(502, { error: e.status === 429 ? "despacio" : "sin_opinion" });
  }
  return di(200, { nivel, motivos: motivos.slice(0, 20) });
}
