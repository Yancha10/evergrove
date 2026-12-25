// Plugin: su jardín
// ------------------------------------------------------------------------------
// Cada recuerdo puede tener un pequeño mundo propio: una playa, un prado con nieve, un claro de
// bosque o una casa con ventanas al sol. Se entra desde el arco que hay detrás de su piedra o
// desde su ficha.
//  * Decorar: quien lo cuida coloca objetos caminando; se giran, se mueven y se quitan.
//  * Fotos: los marcos enseñan sus fotos, las del recuerdo y las de «Su vida».
//  * Su figura vive aquí: sale a recibirte, pasea, se tumba en su cama, juega con la pelota…
//  * Sus huellas: un camino de luz que pasa por los momentos de «Su vida», en orden.
//  * En familia: quien cuida el mismo recuerdo ve los cambios de los demás a los pocos segundos.
//    Los cambios se mezclan objeto a objeto, así que nadie pisa lo del otro.
// Sin tareas, niveles ni esperas: nada se estropea aunque no vuelvas en años.
//
// Se guarda dentro del recuerdo, en «jardin»:
//   { v: 1, p: paisaje, l: luz, g: con figura, h: con huellas, o: [[id, objeto, x, z, giro, foto]] }
//   x, z en decímetros desde el centro; giro en pasos de 15°; foto = número de foto (marcos).
// Solo hay claves y números: la migración evergrove_jardin comprueba lo mismo en el servidor.
//
// Cómo funciona: como las cuevas, el paseante sigue «en la Tierra» sobre una cubierta (lv.deck)
// muy lejos, y mientras tanto se dibuja la escena de este plugin (E._alt).
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  if (!E) return;
  const MAX = 80;
  const PAISAJES = { bosque: `Claro del bosque`, playa: `Playa`, nieve: `Prado nevado`, casa: `Casa al sol` };
  const LUCES = { dia: `De día`, tarde: `Al atardecer`, noche: `De noche` };
  // clave: [nombre, categoría, radio que ocupa]
  const OBJETOS = {
    roble: [`Roble`, `Árboles`, 0.6], cerezo: [`Cerezo en flor`, `Árboles`, 0.5], pino: [`Pino`, `Árboles`, 0.5], palmera: [`Palmera`, `Árboles`, 0.4], seto: [`Seto`, `Árboles`, 0.6],
    flores: [`Flores silvestres`, `Flores`, 0], lavanda: [`Lavanda`, `Flores`, 0.4], romero: [`Romero`, `Flores`, 0.4], girasol: [`Girasoles`, `Flores`, 0.3], jazmin: [`Jazmín`, `Flores`, 0.4], arco: [`Arco de flores`, `Flores`, 0],
    cama: [`Su cama`, `Sus cosas`, 0], manta: [`Su manta`, `Sus cosas`, 0], cuenco: [`Su cuenco`, `Sus cosas`, 0.2], pelota: [`Su pelota`, `Sus cosas`, 0], palo: [`Un buen palo`, `Sus cosas`, 0], peluche: [`Su peluche`, `Sus cosas`, 0.15], caja: [`Una caja de cartón`, `Sus cosas`, 0.3], ovillo: [`Un ovillo de lana`, `Sus cosas`, 0], rascador: [`Su rascador`, `Sus cosas`, 0.25], heno: [`Un montón de heno`, `Sus cosas`, 0], percha: [`Su percha`, `Sus cosas`, 0.2], caseta: [`Su caseta`, `Sus cosas`, 0.75],
    banco: [`Banco`, `Lugares`, 0.7], sofa: [`Sofá`, `Lugares`, 0.85], cojin: [`Cojín`, `Lugares`, 0], alfombra: [`Alfombra`, `Lugares`, 0], sombrilla: [`Sombrilla y toalla`, `Lugares`, 0.15], hoguera: [`Hoguera`, `Lugares`, 0.5], farol: [`Farol`, `Lugares`, 0.15],
    losas: [`Losas de camino`, `Paisaje`, 0], valla: [`Valla`, `Paisaje`, 0.3], estanque: [`Estanque`, `Paisaje`, 1.3], fuente: [`Fuente`, `Paisaje`, 0.4], roca: [`Una piedra al sol`, `Paisaje`, 0], barca: [`Barquita`, `Paisaje`, 0.9], castillo: [`Castillo de arena`, `Paisaje`, 0.5], muneco: [`Muñeco de nieve`, `Paisaje`, 0.45],
    marco: [`Foto en su marco`, `Recuerdos`, 0.3], vela: [`Vela`, `Recuerdos`, 0.1],
  };
  const CATS = [...new Set(Object.values(OBJETOS).map((o) => o[1]))];
  const ent = (v, a, b) => (Number.isFinite(+v) ? Math.max(a, Math.min(b, Math.round(+v))) : 0);
  function leer(m) {
    const j = m?.jardin;
    if (!j || typeof j !== `object` || !Object.hasOwn(PAISAJES, j.p)) return null;
    const ids = new Set();
    return {
      v: 1,
      p: j.p,
      l: Object.hasOwn(LUCES, j.l) ? j.l : `dia`,
      g: j.g === 0 ? 0 : 1,
      h: j.h === 0 ? 0 : 1,
      o: (Array.isArray(j.o) ? j.o : [])
        .filter((o) => Array.isArray(o) && /^[a-z0-9]{2,8}$/.test(o[0]) && Object.hasOwn(OBJETOS, o[1]) && !ids.has(o[0]) && ids.add(o[0]))
        .slice(0, MAX)
        .map((o) => [o[0], o[1], ent(o[2], -150, 150), ent(o[3], -150, 150), ent(o[4], 0, 23), ent(o[5], 0, 60)]),
    };
  }
  // Mezcla de cambios: «base» es lo último que se sabía del servidor.
  function mezclar(base, mio, suyo) {
    if (!suyo) return mio;
    if (!base) return mio;
    const de = (j) => new Map(j.o.map((o) => [o[0], o])),
      B = de(base),
      M = de(mio),
      S = de(suyo),
      igual = (a, b) => JSON.stringify(a) === JSON.stringify(b),
      o = [];
    for (const id of new Set([...S.keys(), ...M.keys()])) {
      const b = B.get(id),
        a = M.get(id),
        s = S.get(id);
      const lomio = !igual(a, b); // si yo lo he tocado, vale lo mío
      const v = lomio ? a : s;
      v && o.push(v);
    }
    const c = (k) => (mio[k] !== base[k] ? mio[k] : suyo[k]);
    return { v: 1, p: c(`p`), l: c(`l`), g: c(`g`), h: c(`h`), o: o.slice(0, MAX) };
  }
  const nuevoId = () => Math.random().toString(36).slice(2, 8).padEnd(4, `0`);
  // Todas sus fotos, en un orden fijo: la principal, el álbum y las de «Su vida»
  const fotosDe = (m) => [m.image, ...(m.photos ?? []), ...(m.moments ?? []).map((x) => x.photo)].filter((x) => typeof x === `string` && x.startsWith(`data:image/`));
  const momentosDe = (m) => [...(m.moments ?? [])].filter((x) => x?.text).sort((a, b) => (a.date ?? ``).localeCompare(b.date ?? ``)).slice(0, 24);

  // El jardín con el que se empieza: ya bonito, con sus cosas y sus fotos puestas
  function deSerie(m, p) {
    const o = [],
      pon = (k, x, z, r = 0, f = 0) => o.push([nuevoId(), k, Math.round(x * 10), Math.round(z * 10), ((r % 24) + 24) % 24, f]);
    const casa = p === `casa`;
    const nf = Math.min(4, fotosDe(m).length);
    const PM = casa ? [[-3.2, -4.9, 0], [-1.1, -4.9, 0], [-6.4, -1.6, 6], [-6.4, 0.9, 6]] : [[-3.4, 1.8, 3], [3.6, -0.6, 21], [-3.8, -3.8, 3], [3.2, -6.4, 21]];
    for (let i = 0; i < nf; i++) pon(`marco`, ...PM[i], i);
    const cosas = (m.rincon?.gustos ?? []).filter((k) => Object.hasOwn(OBJETOS, k)),
      plantas = (m.rincon?.plantas ?? []).filter((k) => Object.hasOwn(OBJETOS, k));
    const suyas = cosas.length ? cosas : /gat/i.test(m.species ?? ``) ? [`cama`, `ovillo`, `cuenco`] : /perr/i.test(m.species ?? ``) ? [`cama`, `pelota`, `cuenco`] : [`cama`, `cuenco`];
    suyas.slice(0, 4).forEach((k, i) => pon(k, ...(casa ? [[2.6, -2.6], [1.2, -0.8], [3.9, -1.2], [2.4, 0.8]] : [[1.8, 3.6], [0.7, 1.9], [3.0, 2.6], [2.4, 5.2]])[i], i * 3));
    if (casa) (pon(`alfombra`, 1.8, -1.2), pon(`sofa`, -3.6, 1.6, 12), pon(`cojin`, 4.6, 0.6), pon(`jazmin`, 6.2, 3.8, 18), pon(`vela`, -5.6, 3.6));
    else {
      plantas.forEach((k, i) => pon(k, [-6.2, 6.4, -7.0, 6.8][i], [4.4, 3.2, -0.8, -3.4][i], i * 5));
      pon(`banco`, -5.4, 6.4, 5);
      pon(`farol`, 4.6, 7.2);
      if (p === `bosque`) (pon(`roble`, -9.4, -6.8, 2), pon(`cerezo`, 9.2, -8.2, 7), pon(`flores`, -7.4, 9.4), pon(`flores`, 8.6, 6.6, 9), pon(`estanque`, 8.6, -1.2), pon(`arco`, 0, 11.4));
      if (p === `playa`) (pon(`palmera`, -9.4, 3.2, 3), pon(`palmera`, 10.4, 5.4, 11), pon(`sombrilla`, 6.4, -4.4, 2), pon(`castillo`, -6.8, -7.6), pon(`barca`, -10.2, -9.6, 5), pon(`hoguera`, -7.8, -0.6));
      if (p === `nieve`) (pon(`pino`, -9.6, -5.4), pon(`pino`, 10.2, -7.4, 8), pon(`pino`, -11.4, 5.6, 4), pon(`muneco`, 6.8, -3.6, 21), pon(`hoguera`, -7.2, -0.4), pon(`farol`, -5.2, -8.6));
    }
    return { v: 1, p, l: `dia`, g: 1, h: 1, o };
  }
  E.jardin = { PAISAJES, LUCES, OBJETOS, leer, mezclar, deSerie, fotosDe, momentosDe };

  E.use({
    id: `jardin-propio`,
    setup(E, ui = E.ui) {
      const T = E.three(),
        api = E.api,
        lv = api?.lv;
      if (!T?.InstancedMesh || !T.ShaderMaterial || !T.HemisphereLight || !lv?.deck || !lv.pet?.Shape || !api.memorials?.spots || !ui?.button) return;
      const Shape = lv.pet.Shape,
        O = { x: -3000, y: 1400, z: -3000 },
        TAU = Math.PI * 2,
        clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
        suave = (a, b, x) => ((x = clamp((x - a) / (b - a), 0, 1)), x * x * (3 - 2 * x)),
        azar = (s) => () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0), s / 4294967296),
        mix = (a, b, k) => new T.Color(a).lerp(new T.Color(b), k);
      const ruido = (x, z) => Math.sin(x * 0.11 + 1.3) * Math.cos(z * 0.13 - 0.7) * 0.6 + Math.sin(x * 0.043 - z * 0.057) * 0.9 + Math.sin(x * 0.31 + z * 0.27) * 0.16;

      let act = null; // jardín abierto: { m, j, base, mine, scene, … }
      const dentro = () => !!act;

      // ================================================================ paisajes
      const LUZ = {
        dia: { sol: [14, 24, 10], c: `#fff3d6`, f: 2.5, cielo: `#eaf4ff`, suelo: `#c9b795`, h: 1.75 },
        tarde: { sol: [-22, 9, -12], c: `#ffc183`, f: 2.7, cielo: `#ffdcc4`, suelo: `#a98a78`, h: 1.35 },
        noche: { sol: [-10, 20, 12], c: `#a9c0ff`, f: 1.05, cielo: `#7f93d6`, suelo: `#3f4668`, h: 0.95 },
      };
      const CIELO = { dia: [`#5aa7dc`, `#bfe3f0`, `#fdf3dc`], tarde: [`#5c6fae`, `#f2a886`, `#ffe0a3`], noche: [`#0d1638`, `#28366e`, `#56619a`] };
      const LIM = (p) => (p === `casa` ? [6.9, 5.4] : [15, 15]);

      function cielo(l) {
        const [a, b, c] = CIELO[l].map((x) => new T.Color(x)),
          s = LUZ[l].sol;
        const mat = new T.ShaderMaterial({
          side: 1,
          depthWrite: !1,
          uniforms: { a: { value: a }, b: { value: b }, c: { value: c }, s: { value: new T.Vector3(...(l === `tarde` ? [-22, 5, -26] : l === `noche` ? [16, 17, -26] : s)).normalize() }, n: { value: l === `noche` ? 1 : 0 }, t: { value: 0 } },
          vertexShader: `varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
          fragmentShader: `varying vec3 d;uniform vec3 a,b,c,s;uniform float n,t;
float h(vec3 p){return fract(sin(dot(p,vec3(12.98,78.23,37.71)))*43758.5453);}
float q(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(vec3(i,1.)),h(vec3(i+vec2(1,0),1.)),f.x),mix(h(vec3(i+vec2(0,1),1.)),h(vec3(i+vec2(1,1),1.)),f.x),f.y);}
void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 k=mix(c,b,smoothstep(0.,.16,y));k=mix(k,a,smoothstep(.1,.75,y));
float m=max(dot(v,s),0.);k+=mix(vec3(1.,.86,.6),vec3(.75,.82,1.),n)*(pow(m,mix(900.,2600.,n))*2.+pow(m,14.)*mix(.24,.1,n));
vec2 u=v.xz/(y+.22)*1.5+t*.004;float w=q(u)*.55+q(u*2.3)*.3+q(u*5.1)*.15;k=mix(k,mix(vec3(1.),c,.35)*mix(1.,.34,n),smoothstep(.52,.86,w)*smoothstep(.02,.2,y)*mix(.75,.35,n));
vec3 g=floor(v*150.);k+=n*step(.9965,h(g))*smoothstep(.05,.3,y)*(.5+.5*sin(t*1.6+h(g+3.)*40.));
gl_FragColor=vec4(k,1.);
#include <colorspace_fragment>
}`,
        });
        mat.userData.owned = !0;
        const g = new T.Mesh(new T.SphereGeometry(230, 32, 18), mat);
        g.frustumCulled = !1;
        return g;
      }
      // Suelo: llano donde se pisa y con relieve alrededor
      function terreno(p, l) {
        const alto = (x, z) => {
          const r = Math.hypot(x, z);
          if (p === `casa`) return -0.6 + suave(30, 130, r) * (2.2 + ruido(x, z) * 2);
          const k = suave(20, 46, r);
          if (p === `playa`) {
            const mar = suave(-11.5, -26, z);
            return mar > 0 ? -mar * 3 : k * (2.2 + ruido(x, z) * 2) * suave(-8, 12, z + Math.abs(x) * 0.18);
          }
          if (p === `nieve`) return k * (2.5 + ruido(x, z) * 2.4) + suave(48, 150, r) * (26 + 16 * Math.sin(Math.atan2(z, x) * 5 + 1) + 10 * Math.sin(Math.atan2(z, x) * 11));
          return k * (1.8 + ruido(x, z) * 2.2) + suave(60, 170, r) * (13 + 6 * Math.sin(Math.atan2(z, x) * 4 + 2));
        };
        const col = {
          bosque: (x, z, y, r) => mix(mix(`#8fb457`, `#a9c56a`, 0.5 + ruido(x * 3, z * 3) * 0.4), `#6f9c72`, suave(40, 150, r)),
          playa: (x, z, y) => mix(z < -10.5 ? mix(`#e6cf9d`, `#c4a878`, suave(-10.5, -14.5, z)) : mix(`#f0dcae`, `#e6cc97`, 0.5 + ruido(x * 4, z * 4) * 0.4), `#9fb36c`, suave(0.9, 3.4, y)),
          nieve: (x, z, y, r) => mix(mix(`#f4f8fd`, `#dbe7f5`, 0.45 + ruido(x * 2, z * 2) * 0.4), `#8d9bb5`, suave(12, 40, y) * 0.55 * (0.6 + 0.4 * Math.sin(x * 0.5 + z * 0.7))),
          casa: (x, z, y, r) => mix(mix(`#8fb457`, `#a9c56a`, 0.5 + ruido(x * 3, z * 3) * 0.4), `#6f9c72`, suave(40, 150, r)),
        }[p];
        const P = [], C = [], I = [], NA = 72, R = [0, 3, 6, 9, 12, 14, 16, 18, 20, 23, 26, 30, 35, 41, 48, 57, 68, 82, 100, 125, 155, 200],
          lejos = new T.Color(CIELO[l][2]);
        R.forEach((r) => {
          for (let a = 0; a < NA; a++) {
            const x = Math.cos((a / NA) * TAU) * r,
              z = Math.sin((a / NA) * TAU) * r,
              y = alto(x, z),
              c = col(x, z, y, r).lerp(lejos, suave(60, 210, r) * 0.6);
            (P.push(x, y, z), C.push(c.r, c.g, c.b));
          }
        });
        for (let i = 0; i < R.length - 1; i++) for (let a = 0; a < NA; a++) {
            const b = (a + 1) % NA, q = i * NA;
            I.push(q + a, q + b, q + NA + a, q + b, q + NA + b, q + NA + a);
          }
        const g = new T.BufferGeometry();
        (g.setAttribute(`position`, new T.BufferAttribute(new Float32Array(P), 3)), g.setAttribute(`color`, new T.BufferAttribute(new Float32Array(C), 3)), g.setIndex(I.length > 65535 ? new T.BufferAttribute(new Uint32Array(I), 1) : new T.BufferAttribute(new Uint16Array(I), 1)), g.computeVertexNormals());
        const m = new T.MeshLambertMaterial({ vertexColors: !0, side: 2 });
        m.userData.owned = !0;
        const t = new T.Mesh(g, m);
        t.receiveShadow = !0;
        return { malla: t, alto };
      }
      function agua(l) {
        const n = l === `noche`;
        const mat = new T.ShaderMaterial({
          transparent: !0,
          uniforms: { t: { value: 0 }, a: { value: new T.Color(n ? `#25407a` : l === `tarde` ? `#4f86a3` : `#2f9fb8`) }, b: { value: new T.Color(n ? `#5c7cc0` : `#8fdcd6`) }, c: { value: new T.Color(CIELO[l][2]) }, e: { value: n ? 0.55 : 1 } },
          vertexShader: `varying vec3 p;uniform float t;void main(){p=position;vec3 q=position;q.y+=sin(q.x*.35+t*.9)*.05+sin(q.z*.5-t*1.1)*.05;gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);}`,
          fragmentShader: `varying vec3 p;uniform float t,e;uniform vec3 a,b,c;
void main(){float o=-(p.z+13.2)+sin(p.x*.4+t*.5)*.45+sin(t*.55)*.9;float d=smoothstep(0.,16.,o);vec3 k=mix(b,a,d);
float s=sin(p.x*1.7+sin(p.z*1.1+t)*1.4)*sin(p.z*2.3-t*1.3+sin(p.x*.7)*1.2);k+=smoothstep(.72,.98,s)*.22*e;
float f=smoothstep(.0,.25,o)*(1.-smoothstep(.25,.95,o));float f2=smoothstep(.55,1.,sin(o*1.25-t*1.1+sin(p.x*.5)*.8))*(1.-smoothstep(2.,8.,o));
k=mix(k,vec3(1.)*e,clamp(f*.9+f2*.4,0.,1.));k=mix(k,c,smoothstep(50.,170.,-p.z)*.75);
gl_FragColor=vec4(k,smoothstep(-.05,.2,o)*mix(.72,.97,d));
#include <colorspace_fragment>
}`,
        });
        mat.userData.owned = !0;
        const P = [], I = [], NX = 40, zs = [-10.5, -12, -13.5, -15, -17, -20, -24, -30, -38, -50, -70, -100, -150, -215];
        for (const z of zs) for (let i = 0; i <= NX; i++) P.push((i / NX - 0.5) * 420, 0, z);
        for (let k = 0; k < zs.length - 1; k++) for (let i = 0; i < NX; i++) {
            const q = k * (NX + 1) + i;
            I.push(q, q + 1, q + NX + 1, q + 1, q + NX + 2, q + NX + 1);
          }
        const g = new T.BufferGeometry();
        (g.setAttribute(`position`, new T.BufferAttribute(new Float32Array(P), 3)), g.setIndex(new T.BufferAttribute(new Uint16Array(I), 1)));
        const m = new T.Mesh(g, mat);
        ((m.position.y = 0.03), (m.frustumCulled = !1), (mat.side = 2));
        return m;
      }
      function casa(root, S) {
        const s = new Shape(),
          v = new Shape(),
          r = azar(77),
          [X, Z] = [7.4, 5.9],
          H = 3.5;
        for (let i = 0; i < 30; i++) for (let k = 0; k < 4; k++) s.box([-X + 0.25 + i * 0.5, -0.06, -Z + 1.48 + k * 2.95], [0.485, 0.12, 2.93], [`#c79a68`, `#bf905d`, `#d0a675`, `#b98853`][Math.floor(r() * 4)]);
        const muro = `#f4ead6`, mad = `#8a6242`;
        // paredes con ventanales: al fondo dos, a la derecha uno grande; a la izquierda y detrás, lisas
        const pared = (a, b, eje, fijo, huecos) => {
          let u = a;
          const bloque = (u0, u1, y0, y1) => u1 - u0 > 0.01 && s.box(eje ? [fijo, (y0 + y1) / 2, (u0 + u1) / 2] : [(u0 + u1) / 2, (y0 + y1) / 2, fijo], eje ? [0.2, y1 - y0, u1 - u0] : [u1 - u0, y1 - y0, 0.2], muro);
          for (const [h0, h1, y0, y1] of huecos) {
            (bloque(u, h0, 0, H), bloque(h0, h1, 0, y0), bloque(h0, h1, y1, H), (u = h1));
            const c = (h0 + h1) / 2, w = h1 - h0, my = (y0 + y1) / 2, q = (d, y, sx, sy, g = 0.12) => s.box(eje ? [fijo, y, c + d] : [c + d, y, fijo], eje ? [g, sy, sx] : [sx, sy, g], `#fffaf0`);
            (q(0, y0, w + 0.2, 0.12, 0.42), q(0, y1, w + 0.16, 0.1, 0.26), q(-w / 2, my, 0.1, y1 - y0, 0.26), q(w / 2, my, 0.1, y1 - y0, 0.26), q(0, my, 0.06, y1 - y0), q(0, my + 0.35, w, 0.05));
          }
          bloque(u, b, 0, H);
        };
        (pared(-X, X, 0, -Z, [[0.7, 3.3, 0.75, 2.75], [4.0, 6.6, 0.75, 2.75]]), pared(-Z, Z, 1, X, [[-4.2, -0.6, 0.45, 2.85], [0.4, 3.6, 0.45, 2.85]]), pared(-Z, Z, 1, -X, []), pared(-X, X, 0, Z, [[-1, 1, 0.02, 2.4]]));
        for (const [x, z, w, d] of [[0, -Z + 0.14, X * 2, 0.06], [0, Z - 0.14, X * 2, 0.06], [-X + 0.14, 0, 0.06, Z * 2], [X - 0.14, 0, 0.06, Z * 2]]) s.box([x, 0.09, z], [w, 0.18, d], `#fffaf0`);
        s.box([0, H + 0.06, 0], [X * 2 + 0.3, 0.12, Z * 2 + 0.3], `#efe2c8`);
        for (let i = 0; i < 6; i++) s.box([-6 + i * 2.4, H - 0.1, 0], [0.2, 0.22, Z * 2], mad);
        s.box([0, 1.2, Z + 0.02], [1.96, 2.4, 0.07], `#5b8a78`).oval([0.7, 1.15, Z - 0.05], [0.05, 0.05, 0.05], `#e3b95a`);
        // estantería con libros y macetas
        for (const y of [0.05, 0.75, 1.45, 2.15]) s.box([-X + 0.35, y, -3.9], [0.42, 0.06, 2.2], mad);
        for (const z of [-5, -2.8]) s.box([-X + 0.35, 1.1, z], [0.42, 2.2, 0.06], mad);
        for (const y of [0.08, 0.78, 1.48]) for (let i = 0; i < 13; i++) r() > 0.18 && s.box([-X + 0.35, y + 0.2 + r() * 0.06, -4.85 + i * 0.155], [0.26, 0.4 + r() * 0.12, 0.09 + r() * 0.04], [`#a8513f`, `#3f7f86`, `#d9a441`, `#6b5b95`, `#7d9a5a`, `#e7d8b6`][Math.floor(r() * 6)]);
        for (const [x, z, y] of [[2, -Z + 0.22, 0.82], [5.3, -Z + 0.22, 0.82], [X - 0.22, -2.4, 0.52]]) {
          s.pole([x, y, z], [x, y + 0.2, z], 0.1, 0.14, `#c8744f`, 10);
          for (let i = 0; i < 9; i++) v.oval([x + (r() - 0.5) * 0.26, y + 0.28 + r() * 0.2, z + (r() - 0.5) * 0.2], [0.09, 0.07, 0.09], r() > 0.7 ? `#e88aa0` : `#5f9862`, [0, 0, 0], 6);
        }
        const lit = lv.uniforms().lit;
        (root.add(s.build(lit)), root.add(v.build(lit)));
        // manchas de sol en el suelo
        if (S !== `noche`) {
          const m = new T.MeshBasicMaterial({ color: new T.Color(S === `tarde` ? `#ffb56b` : `#ffeeb8`), transparent: !0, opacity: 0.3, blending: T.AdditiveBlending, depthWrite: !1 });
          m.userData.owned = !0;
          for (const [x, z, w, d] of [[4.9, -2.6, 1.55, 2.6], [3.2, -2.6, 1.55, 2.6], [4.9, 1.7, 1.45, 2.4], [3.2, 1.7, 1.45, 2.4]]) {
            const q = new T.Mesh(new T.PlaneGeometry(w, d), m);
            ((q.rotation.x = -Math.PI / 2), q.position.set(x, 0.012, z), root.add(q));
          }
        }
      }

      // ================================================================ objetos
      const P = (fn) => () => {
        const s = new Shape();
        return (fn(s, azar(911)), s.build(lv.uniforms().lit));
      };
      const copa = (s, r, x, y, z, R, cols, n = 9) => {
        for (let i = 0; i < n; i++) {
          const a = i * 2.4,
            d = R * 0.62 * Math.sqrt(i / n);
          s.oval([x + Math.cos(a) * d, y + (r() - 0.35) * R * 0.75, z + Math.sin(a) * d], [R * (0.5 + r() * 0.16), R * (0.42 + r() * 0.14), R * (0.5 + r() * 0.16)], cols[i % cols.length], [0, a, 0], 9, 0.14);
        }
      };
      // En invierno, roble y cerezo se quedan en las ramas
      const pelado = () => lv.hojas?.() === 2;
      const varas = (s, r, y, h, col) => {
        s.effects(0.04);
        for (let i = 0; i < 13; i++) {
          const a = i * 2.4,
            t = i / 13,
            k = 0.75 + r() * 0.5,
            p = [Math.sin(a) * 0.12, y + t * h * 0.35, Math.cos(a) * 0.12],
            q = [Math.sin(a) * k * (1.1 - t * 0.5), y + 0.45 + t * h * 0.7, Math.cos(a) * k * (1.1 - t * 0.5)];
          s.pole(p, q, 0.075, 0.04, col, 5);
          for (const e of [-1, 0, 1]) s.pole(q, [q[0] + Math.sin(a + e * 0.8) * 0.5, q[1] + 0.35 + r() * 0.35, q[2] + Math.cos(a + e * 0.8) * 0.5], 0.036, 0.01, col, 4);
        }
      };
      const HACER = {
        roble: P((s, r) => {
          s.effects(0, 0, 0);
          (s.line([[0, -0.1, 0], [0.06, 1.1, 0.02], [-0.04, 2.1, 0]], 0.3, `#7b5a40`, 0.6, 9), s.line([[0, 1.5, 0], [0.7, 2.4, 0.3]], 0.13, `#7b5a40`), s.line([[0, 1.7, 0], [-0.7, 2.5, -0.2]], 0.12, `#7b5a40`));
          if (pelado()) return varas(s, r, 1.7, 2.1, `#7b5a40`);
          s.effects(0.35, 0, 0.5);
          copa(s, r, 0, 3.1, 0, 1.75, [`#6f9b4a`, `#7fae55`, `#5f8b43`, `#8fbb60`], 13);
        }),
        cerezo: P((s, r) => {
          (s.line([[0, -0.1, 0], [0.1, 0.9, 0], [-0.1, 1.8, 0.05]], 0.19, `#6d4c41`, 0.6), s.line([[0, 1.2, 0], [0.75, 2.1, 0.2]], 0.09, `#6d4c41`), s.line([[0, 1.3, 0], [-0.7, 2.2, -0.3]], 0.09, `#6d4c41`));
          if (pelado()) return varas(s, r, 1.45, 1.7, `#6d4c41`);
          s.effects(0.35, 0, 0.4);
          copa(s, r, 0, 2.6, 0, 1.4, [`#f6b8cc`, `#fbd0dc`, `#ef9fba`, `#ffe3ea`], 13);
          for (let i = 0; i < 22; i++) s.oval([(r() - 0.5) * 3, 0.012, (r() - 0.5) * 3], [0.05, 0.008, 0.04], `#fbd0dc`, [0, r() * 6, 0], 5);
        }),
        pino: P((s) => {
          s.pole([0, -0.1, 0], [0, 1, 0], 0.17, 0.12, `#6b4a34`, 8);
          s.effects(0.2, 0, 0.3);
          for (let i = 0; i < 5; i++) {
            const y = 0.65 + i * 0.68, w = 1.25 - i * 0.22;
            (s.pole([0, y, 0], [0, y + 1.05, 0], w, 0.05, i % 2 ? `#3f7457` : `#4a8262`, 11), act?.j?.p === `nieve` && s.pole([0, y + 0.42, 0], [0, y + 1.09, 0], w * 0.6, 0.04, `#f2f7fc`, 11));
          }
        }),
        palmera: P((s, r) => {
          const c = [[0, -0.1, 0], [0.18, 1.1, 0], [0.5, 2.2, 0.05], [0.95, 3.2, 0.1]];
          s.line(c, 0.17, `#a98760`, 0.65, 9);
          for (let i = 0; i < 9; i++) s.ring([0.02 + i * i * 0.0118, 0.25 + i * 0.34, 0.01 * i], 0.155 - i * 0.006, 0.018, `#8c6d4b`, [Math.PI / 2, 0, 0], 10);
          s.effects(0.6, 0, 0.3);
          for (let i = 0; i < 9; i++) {
            const a = (i / 9) * TAU + r() * 0.3;
            let px = 0.95, py = 3.25, pz = 0.1;
            for (let k = 0; k < 5; k++) {
              const nx = px + Math.cos(a) * 0.42, nz = pz + Math.sin(a) * 0.42, ny = py + 0.2 - k * 0.19, w = 0.2 * (1 - k * 0.15);
              const lx = -Math.sin(a) * w, lz = Math.cos(a) * w;
              (s.panel([[px, py + 0.05, pz], [px + lx, py - 0.08, pz + lz], [nx + lx * 0.8, ny - 0.08, nz + lz * 0.8], [nx, ny + 0.05, nz]], k % 2 ? `#5fa05a` : `#6fb167`), s.panel([[nx, ny + 0.05, nz], [nx - lx * 0.8, ny - 0.08, nz - lz * 0.8], [px - lx, py - 0.08, pz - lz], [px, py + 0.05, pz]], `#589853`));
              (s.panel([[nx, ny + 0.04, nz], [nx + lx * 0.8, ny - 0.09, nz + lz * 0.8], [px + lx, py - 0.09, pz + lz], [px, py + 0.04, pz]], `#4f8a4c`), s.panel([[px, py + 0.04, pz], [px - lx, py - 0.09, pz - lz], [nx - lx * 0.8, ny - 0.09, nz - lz * 0.8], [nx, ny + 0.04, nz]], `#4f8a4c`));
              ((px = nx), (py = ny), (pz = nz));
            }
          }
          for (const [x, z] of [[0.85, 0.2], [1.08, 0.05], [0.92, -0.06]]) s.oval([x, 3.1, z], [0.12, 0.13, 0.12], `#7a5536`, [0, 0, 0], 8);
        }),
        seto: P((s, r) => {
          s.effects(0.1, 0, 0.3);
          for (let i = 0; i < 14; i++) s.oval([-0.75 + (i % 7) * 0.25, 0.32 + (i > 6 ? 0.34 : 0), (r() - 0.5) * 0.16], [0.24, 0.27, 0.27], [`#4f8652`, `#5d9660`, `#6aa56a`][i % 3], [0, i, 0], 8, 0.16);
        }),
        flores: P((s, r) => {
          s.effects(0.5, 0, 0.2);
          for (let i = 0; i < 30; i++) {
            const a = r() * TAU, d = Math.sqrt(r()) * 0.95, x = Math.cos(a) * d, z = Math.sin(a) * d, h = 0.16 + r() * 0.2, c = [`#f7c64f`, `#f4f0ff`, `#ef8fa8`, `#8fa8ef`, `#ff9f68`][i % 5];
            s.pole([x, 0, z], [x, h, z], 0.01, 0.008, `#6f9b4a`, 4);
            for (let k = 0; k < 5; k++) s.oval([x + Math.cos(k * 1.257) * 0.034, h, z + Math.sin(k * 1.257) * 0.034], [0.03, 0.012, 0.022], c, [0, -k * 1.257, 0], 5);
            s.oval([x, h + 0.01, z], [0.018, 0.014, 0.018], `#f2b632`, [0, 0, 0], 5);
          }
        }),
        arco: P((s, r) => {
          for (const e of [-1, 1]) (s.pole([e * 1.15, 0, -0.22], [e * 1.15, 2, -0.22], 0.045, 0.045, `#f7f0e2`), s.pole([e * 1.15, 0, 0.22], [e * 1.15, 2, 0.22], 0.045, 0.045, `#f7f0e2`));
          for (let i = 0; i < 12; i++) for (const z of [-0.22, 0.22]) {
              const a = (i / 12) * Math.PI, b = ((i + 1) / 12) * Math.PI;
              s.pole([Math.cos(a) * 1.15, 2 + Math.sin(a) * 0.85, z], [Math.cos(b) * 1.15, 2 + Math.sin(b) * 0.85, z], 0.045, 0.045, `#f7f0e2`, 6);
            }
          s.effects(0.12, 0, 0.3);
          for (let i = 0; i < 84; i++) {
            const t = r(), lado = t < 0.26 ? -1 : t > 0.74 ? 1 : 0, a = ((t - 0.26) / 0.48) * Math.PI;
            const x = lado ? lado * 1.15 : -Math.cos(a) * 1.15, y = lado ? r() * 2 : 2 + Math.sin(a) * 0.85;
            s.oval([x + (r() - 0.5) * 0.2, y + (r() - 0.5) * 0.15, (r() - 0.5) * 0.56], i % 3 ? [0.11, 0.08, 0.1] : [0.075, 0.06, 0.075], i % 3 ? [`#5f9862`, `#6fae6c`][i % 2] : [`#f6a6b8`, `#fff3e6`, `#f2c14e`][Math.floor(r() * 3)], [r(), r() * 6, 0], 7);
          }
        }),
        caseta: P((s) => {
          (s.box([0, 0.05, 0], [1.2, 0.1, 1.3], `#8a6242`), s.box([-0.54, 0.45, 0], [0.08, 0.74, 1.16], `#c65f4a`), s.box([0.54, 0.45, 0], [0.08, 0.74, 1.16], `#c65f4a`), s.box([0, 0.45, -0.56], [1.08, 0.74, 0.08], `#b9553f`));
          (s.box([-0.42, 0.45, 0.56], [0.24, 0.74, 0.08], `#c65f4a`), s.box([0.42, 0.45, 0.56], [0.24, 0.74, 0.08], `#c65f4a`), s.box([0, 0.74, 0.56], [0.62, 0.16, 0.08], `#c65f4a`), s.box([0, 0.12, 0], [1.02, 0.06, 1.06], `#f1e3c6`));
          for (const z of [-0.56, 0.56]) s.panel(z > 0 ? [[-0.58, 0.82, z], [0.58, 0.82, z], [0, 1.28, z]] : [[0.58, 0.82, z], [-0.58, 0.82, z], [0, 1.28, z]], `#c65f4a`);
          for (const e of [-1, 1]) s.box([e * 0.33, 1.06, 0], [0.88, 0.07, 1.42], `#4f6f7c`, [0, 0, -e * 0.68]);
          for (let i = 0; i < 4; i++) s.oval([-0.09 + i * 0.06, 1.0 + (i % 3 ? 0.05 : 0), 0.61], [0.025, 0.03, 0.01], `#fff3d6`, [0, 0, 0], 6);
          s.oval([0, 0.95, 0.61], [0.06, 0.045, 0.01], `#fff3d6`, [0, 0, 0], 8);
        }),
        banco: P((s) => {
          for (const z of [-0.17, 0, 0.17]) s.box([0, 0.46, z], [1.5, 0.05, 0.14], `#a9754a`);
          for (const y of [0.68, 0.86]) s.box([0, y, -0.29], [1.5, 0.13, 0.045], `#b5814f`, [-0.16, 0, 0]);
          for (const x of [-0.62, 0.62]) (s.box([x, 0.23, 0.18], [0.07, 0.46, 0.07], `#6e4a30`), s.box([x, 0.48, -0.25], [0.07, 0.96, 0.07], `#6e4a30`, [-0.1, 0, 0]), s.box([x, 0.64, 0], [0.07, 0.05, 0.5], `#6e4a30`));
        }),
        sofa: P((s) => {
          (s.box([0, 0.27, 0], [1.6, 0.22, 0.76], `#4f8f8a`), s.box([0, 0.62, -0.32], [1.6, 0.58, 0.16], `#5a9c96`, [-0.1, 0, 0]), s.pole([-0.8, 0.9, -0.36], [0.8, 0.9, -0.36], 0.09, 0.09, `#5a9c96`, 10));
          for (const e of [-1, 1]) (s.box([e * 0.84, 0.42, 0], [0.16, 0.46, 0.78], `#478480`), s.pole([e * 0.84, 0.65, -0.39], [e * 0.84, 0.65, 0.39], 0.1, 0.1, `#478480`, 10), s.oval([e * 0.39, 0.42, 0.05], [0.39, 0.1, 0.34], `#6fb3ac`, [0, 0, 0], 14), s.pole([e * 0.75, 0, 0.3], [e * 0.75, 0.18, 0.3], 0.035, 0.04, `#6e4a30`), s.pole([e * 0.75, 0, -0.3], [e * 0.75, 0.18, -0.3], 0.035, 0.04, `#6e4a30`));
          s.oval([-0.55, 0.62, -0.12], [0.19, 0.18, 0.08], `#f2c14e`, [-0.25, 0.2, 0.2], 10);
        }),
        cojin: P((s) => s.oval([0, 0.09, 0], [0.38, 0.1, 0.38], `#d98a6a`, [0, 0, 0], 14).ring([0, 0.09, 0], 0.37, 0.018, `#f6e0c0`, [Math.PI / 2, 0, 0], 20).oval([0, 0.185, 0], [0.03, 0.015, 0.03], `#f6e0c0`)),
        alfombra: P((s) => {
          s.pole([0, 0.002, 0], [0, 0.018, 0], 1.5, 1.5, `#c86b56`, 36);
          s.pole([0, 0.003, 0], [0, 0.021, 0], 1.28, 1.28, `#f1dfbd`, 36);
          s.pole([0, 0.004, 0], [0, 0.024, 0], 1.05, 1.05, `#3f7f86`, 36);
          for (let i = 0; i < 12; i++) s.oval([Math.cos(i * 0.5236) * 0.72, 0.026, Math.sin(i * 0.5236) * 0.72], [0.17, 0.004, 0.07], `#f2c14e`, [0, -i * 0.5236, 0], 8);
          s.pole([0, 0.005, 0], [0, 0.028, 0], 0.36, 0.36, `#f1dfbd`, 24);
        }),
        sombrilla: P((s) => {
          s.pole([0, -0.1, 0], [0.18, 2.1, 0], 0.03, 0.026, `#f4ead6`);
          for (let i = 0; i < 12; i++) {
            const a = (i / 12) * TAU, b = ((i + 1) / 12) * TAU, q = (t, d, y) => [0.18 + Math.cos(t) * d, y, Math.sin(t) * d], c = i % 2 ? `#fff6e4` : `#e8604c`;
            (s.panel([q(a, 1.3, 1.72), [0.18, 2.16, 0], q(b, 1.3, 1.72)], c), s.panel([q(b, 1.3, 1.715), [0.18, 2.15, 0], q(a, 1.3, 1.715)], c));
          }
          (s.box([0.75, 0.02, 0.75], [0.8, 0.03, 1.6], `#4aa3b0`, [0, 0.12, 0]), s.box([0.75, 0.024, 0.75], [0.12, 0.03, 1.605], `#fff6e4`, [0, 0.12, 0]));
        }),
        hoguera: P((s, r) => {
          for (let i = 0; i < 10; i++) s.oval([Math.cos(i * 0.628) * 0.46, 0.07, Math.sin(i * 0.628) * 0.46], [0.13, 0.1, 0.11], [`#8f8a83`, `#a39d94`][i % 2], [0, i, 0], 7, 0.2);
          for (let i = 0; i < 5; i++) s.pole([Math.cos(i * 1.257) * 0.32, 0.04, Math.sin(i * 1.257) * 0.32], [Math.cos(i * 1.257 + 2.8) * 0.06, 0.42, Math.sin(i * 1.257 + 2.8) * 0.06], 0.05, 0.04, `#6b4a34`, 6);
        }),
        farol: P((s) => {
          (s.pole([0, 0, 0], [0, 0.1, 0], 0.15, 0.12, `#3d4a48`, 10), s.pole([0, 0.1, 0], [0, 1.75, 0], 0.035, 0.03, `#3d4a48`, 8), s.pole([0, 1.72, 0], [0, 1.8, 0], 0.05, 0.15, `#3d4a48`, 8), s.pole([0, 2.16, 0], [0, 2.34, 0], 0.2, 0.02, `#3d4a48`, 8));
          for (let i = 0; i < 4; i++) s.pole([Math.cos(i * 1.571) * 0.13, 1.8, Math.sin(i * 1.571) * 0.13], [Math.cos(i * 1.571) * 0.15, 2.17, Math.sin(i * 1.571) * 0.15], 0.012, 0.012, `#3d4a48`, 5);
        }),
        losas: P((s, r) => {
          for (let i = 0; i < 5; i++) s.oval([(i % 2 ? 0.2 : -0.2) + (r() - 0.5) * 0.08, 0.008, -1.1 + i * 0.55], [0.32, 0.03, 0.25], [`#b9b2a6`, `#c9c2b5`, `#aaa397`][i % 3], [0, r() * 3, 0], 9, 0.1);
        }),
        valla: P((s) => {
          for (let i = 0; i < 7; i++) (s.box([-0.9 + i * 0.3, 0.36, 0], [0.13, 0.72, 0.035], `#fbf6ea`), s.box([-0.9 + i * 0.3, 0.73, 0], [0.092, 0.092, 0.034], `#fbf6ea`, [0, 0, 0.785]));
          for (const y of [0.22, 0.54]) s.box([0, y, -0.035], [2, 0.08, 0.035], `#f1e9d8`);
        }),
        estanque: P((s, r) => {
          (s.pole([0, 0.004, 0], [0, 0.03, 0], 1.3, 1.3, act?.j?.p === `nieve` ? `#c6e2f2` : `#5fb0bd`, 30), s.pole([0, 0.006, 0], [0, 0.034, 0], 0.85, 0.85, act?.j?.p === `nieve` ? `#d9edf8` : `#4a9aac`, 28));
          for (let i = 0; i < 18; i++) s.oval([Math.cos(i * 0.349) * 1.36, 0.06, Math.sin(i * 0.349) * 1.36], [0.2, 0.11 + r() * 0.05, 0.17], [`#a39c91`, `#b9b2a6`, `#8f8a83`][i % 3], [0, i, 0], 8, 0.18);
          if (act?.j?.p !== `nieve`) for (const [x, z] of [[0.5, 0.3], [-0.4, 0.55], [-0.1, -0.6]]) (s.oval([x, 0.04, z], [0.2, 0.008, 0.18], `#6fae6c`, [0, x * 9, 0], 10), s.oval([x + 0.06, 0.075, z], [0.07, 0.04, 0.07], `#f8bccb`, [0, 0, 0], 7));
        }),
        barca: P((s) => {
          for (const e of [-1, 1]) for (let i = 0; i < 8; i++) {
              const f = (t) => [e * 0.55 * Math.sin(Math.min(1, t * 1.15 + 0.12) * Math.PI) ** 0.55, 0, -1.35 + t * 2.7], a = f(i / 8), b = f((i + 1) / 8), q = (p, y, k) => [p[0] * k, y, p[2]];
              const c = [q(a, 0.06, 0.6), q(b, 0.06, 0.6), q(b, 0.52, 1), q(a, 0.52, 1)];
              (s.panel(c, i % 2 ? `#4a88a8` : `#5595b4`), s.panel([...c].reverse(), `#c9a272`), s.pole(q(a, 0.53, 1), q(b, 0.53, 1), 0.035, 0.035, `#fff6e4`, 6));
            }
          (s.box([0, 0.08, 0], [0.66, 0.04, 2], `#b98d5c`), s.box([0, 0.36, -0.35], [1, 0.05, 0.24], `#a9754a`), s.box([0, 0.36, 0.5], [0.96, 0.05, 0.24], `#a9754a`), s.pole([-0.75, 0.62, -0.7], [0.45, 0.42, 0.9], 0.022, 0.022, `#d9b98a`), s.box([0.56, 0.4, 1.05], [0.13, 0.02, 0.36], `#d9b98a`, [0.1, 0.62, 0]));
        }),
        castillo: P((s) => {
          const c = `#dcbf86`, d = `#cfae73`;
          s.pole([0, 0, 0], [0, 0.16, 0], 0.62, 0.5, d, 18);
          for (const [x, z] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) {
            (s.pole([x, 0.1, z], [x, 0.52, z], 0.13, 0.11, c, 10), s.pole([x, 0.52, z], [x, 0.7, z], 0.14, 0.01, d, 10));
          }
          (s.box([0, 0.28, -0.3], [0.5, 0.26, 0.1], c), s.box([0, 0.28, 0.3], [0.5, 0.26, 0.1], c), s.box([-0.3, 0.28, 0], [0.1, 0.26, 0.5], c), s.box([0.3, 0.28, 0], [0.1, 0.26, 0.5], c), s.pole([0, 0.1, 0], [0, 0.72, 0], 0.17, 0.14, c, 12), s.pole([0, 0.72, 0], [0, 0.78, 0], 0.18, 0.18, d, 12));
          (s.pole([0, 0.78, 0], [0, 1.08, 0], 0.01, 0.01, `#8a6242`, 5), s.box([0.09, 1.02, 0], [0.17, 0.1, 0.008], `#e8604c`), s.oval([0, 0.2, 0.36], [0.07, 0.09, 0.02], `#a98a55`));
        }),
        muneco: P((s) => {
          (s.oval([0, 0.36, 0], [0.44, 0.4, 0.44], `#fbfdff`, [0, 0, 0], 14), s.oval([0, 0.92, 0], [0.32, 0.3, 0.32], `#fbfdff`, [0, 0, 0], 14), s.oval([0, 1.32, 0], [0.23, 0.22, 0.23], `#fbfdff`, [0, 0, 0], 14), s.pole([0, 1.32, 0.2], [0, 1.3, 0.46], 0.035, 0.006, `#ee8a3c`, 7));
          for (const e of [-1, 1]) (s.oval([e * 0.08, 1.4, 0.2], [0.025, 0.03, 0.02], `#2f2a26`, [0, 0, 0], 6), s.line([[e * 0.26, 1.0, 0], [e * 0.6, 1.2, 0.05], [e * 0.74, 1.4, 0.05]], 0.022, `#6b4a34`));
          for (const y of [0.78, 0.92, 1.06]) s.oval([0, y, 0.3 - Math.abs(y - 0.92) * 0.2], [0.025, 0.025, 0.02], `#2f2a26`, [0, 0, 0], 6);
          (s.ring([0, 1.14, 0], 0.22, 0.05, `#d8584a`, [Math.PI / 2, 0, 0], 18), s.box([0.14, 1.0, 0.2], [0.09, 0.3, 0.035], `#d8584a`, [0, 0, -0.12]), s.pole([0, 1.5, 0], [0, 1.53, 0], 0.27, 0.27, `#3d4a48`, 16), s.pole([0, 1.53, 0], [0, 1.78, 0], 0.17, 0.16, `#3d4a48`, 16));
        }),
        vela: P((s) => s.pole([0, 0, 0], [0, 0.03, 0], 0.11, 0.12, `#c9a24a`, 12).pole([0, 0.03, 0], [0, 0.24, 0], 0.05, 0.05, `#fff6e4`, 10)),
      };
      const cacheGeo = new Map();
      // Cada objeto se dibuja una vez y se reutiliza su forma
      function molde(k) {
        const id = k + ([`pino`, `estanque`].includes(k) && act?.j.p === `nieve` ? `*` : [`roble`, `cerezo`].includes(k) && pelado() ? `-` : ``);
        if (!cacheGeo.has(id)) {
          const m = HACER[k] ? HACER[k]() : new T.Mesh(E.rincon.forma(k), E.rincon.material);
          cacheGeo.set(id, m);
        }
        const b = cacheGeo.get(id),
          m = new T.Mesh(b.geometry, b.material);
        ((m.castShadow = !0), (m.receiveShadow = !0));
        return m;
      }
      const brilloMat = new T.MeshBasicMaterial({ color: new T.Color(`#ffd98a`) });
      const texHalo = (() => {
        const c = document.createElement(`canvas`);
        c.width = c.height = 64;
        const g = c.getContext(`2d`);
        if (g?.createRadialGradient) {
          const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
          (r.addColorStop(0, `rgba(255,232,180,.95)`), r.addColorStop(0.35, `rgba(255,205,120,.4)`), r.addColorStop(1, `rgba(255,190,100,0)`), (g.fillStyle = r), g.fillRect(0, 0, 64, 64));
        }
        return new T.CanvasTexture(c);
      })();
      const haloMat = new T.SpriteMaterial({ map: texHalo, transparent: !0, blending: T.AdditiveBlending, depthWrite: !1 });
      const LUCES_DE = { farol: [2.0, 0.11, 1.5], hoguera: [0.45, 0.2, 2.6], vela: [0.31, 0.028, 0.7] };

      // Foto en un marco: se dibuja en un lienzo con su paspartú
      function lienzo(src, listo) {
        const c = document.createElement(`canvas`);
        ((c.width = 512), (c.height = 512));
        const g = c.getContext(`2d`);
        const tex = new T.CanvasTexture(c);
        T.SRGB && (tex.colorSpace = T.SRGB);
        const pinta = (img) => {
          if (!g?.fillRect) return;
          ((g.fillStyle = `#fffaf0`), g.fillRect(0, 0, 512, 512));
          if (img) {
            const w = img.naturalWidth, h = img.naturalHeight, d = Math.min(w, h);
            g.drawImage(img, (w - d) / 2, (h - d) / 2.4, d, d, 34, 34, 444, 444);
          } else {
            ((g.fillStyle = `#ead9b8`), g.fillRect(34, 34, 444, 444), (g.fillStyle = `#b99b6b`));
            for (const [x, y, a, b] of [[256, 300, 74, 58], [170, 220, 30, 40], [228, 176, 30, 42], [286, 176, 30, 42], [344, 220, 30, 40]]) (g.beginPath(), g.ellipse(x, y, a, b, 0, 0, TAU), g.fill());
          }
          tex.needsUpdate = !0;
          listo?.();
        };
        pinta(null);
        if (src) {
          const img = new Image();
          ((img.onload = () => pinta(img)), (img.src = src));
        }
        return tex;
      }
      const maderaMarco = (s, k, y) => {
        for (const [x, z, w, h] of [[0, 0.44 * k, 0.98 * k, 0.09 * k], [0, -0.44 * k, 0.98 * k, 0.09 * k], [-0.44 * k, 0, 0.09 * k, 0.8 * k], [0.44 * k, 0, 0.09 * k, 0.8 * k]]) s.box([x, y + z, 0], [w, h, 0.07], `#b07a45`);
      };
      let marcoPie, marcoPared;
      function marco(o, pared) {
        const g = new T.Group();
        if (!marcoPie) {
          let s = new Shape();
          maderaMarco(s, 1, 1.12);
          for (const e of [-1, 1]) s.pole([e * 0.38, 0, 0], [e * 0.1, 1.72, -0.12], 0.028, 0.024, `#8a6242`, 7);
          (s.pole([0, 0, -0.55], [0, 1.6, -0.08], 0.028, 0.024, `#8a6242`, 7), s.box([0, 0.62, 0.05], [0.9, 0.05, 0.13], `#8a6242`));
          marcoPie = s.build(lv.uniforms().lit);
          s = new Shape();
          maderaMarco(s, 1.05, 0);
          marcoPared = s.build(lv.uniforms().lit);
        }
        const b = pared ? marcoPared : marcoPie,
          m = new T.Mesh(b.geometry, b.material);
        m.castShadow = !0;
        const mat = new T.MeshLambertMaterial({ map: lienzo(act.fotos[o[5]] ?? act.fotos[0]) , side: 2 });
        ((mat.userData.owned = !0), (mat.userData.mapa = !0));
        const f = new T.Mesh(new T.PlaneGeometry(0.84, 0.84), mat);
        (f.position.set(0, pared ? 0 : 1.12, 0.012), g.add(m, f));
        return g;
      }
      // Pegado a una pared de la casa, el marco se cuelga
      function aPared(x, z) {
        if (act?.j.p !== `casa`) return null;
        const d = [[z + 5.4, 0, -5.77, `z`], [x + 6.9, 6, -7.27, `x`], [6.9 - x, 18, 7.27, `x`], [5.4 - z, 12, 5.77, `z`]].sort((a, b) => a[0] - b[0])[0];
        return d[0] < 0.9 ? { giro: d[1], x: d[3] === `x` ? d[2] : x, z: d[3] === `z` ? d[2] : z } : null;
      }
      function poner(o) {
        const g = new T.Group(),
          [id, k, xd, zd, r] = o;
        let x = xd / 10,
          z = zd / 10,
          y = 0,
          giro = (r * Math.PI) / 12;
        if (k === `marco`) {
          const w = aPared(x, z);
          (g.add(marco(o, !!w)), w && ((x = w.x), (z = w.z), (y = 1.65), (giro = (w.giro * Math.PI) / 12)));
        } else g.add(molde(k));
        const L = LUCES_DE[k];
        if (L) {
          const b = new T.Mesh(new T.SphereGeometry(1, 8, 6), brilloMat);
          (b.scale.set(L[1], k === `farol` ? L[1] : L[1] * 1.9, L[1]), (b.position.y = L[0]), g.add(b));
          const s = new T.Sprite(haloMat);
          (s.position.set(0, L[0], 0), s.scale.set(L[2], L[2], 1), g.add(s), (g.userData.llama = k === `farol` ? null : [b, s, L]));
        }
        (g.position.set(x, y, z), (g.rotation.y = giro));
        return { id, o, k, g, x, z, giro, r: OBJETOS[k][2], brota: 1 };
      }

      // ================================================================ abrir y cerrar
      function soltar(e) {
        e?.traverse?.((o) => {
          if (o.isMesh || o.isSprite || o.material) {
            const m = o.material;
            if (m?.userData?.mapa) m.map?.dispose?.();
            m?.userData?.owned && (m.dispose?.(), o.geometry?.dispose?.());
          }
        });
      }
      function montarMundo() {
        const { j } = act;
        act.fondo && (act.root.remove(act.fondo), soltar(act.fondo));
        act.luces && act.scene.remove(...act.luces);
        const F = (act.fondo = new T.Group()),
          L = LUZ[j.l];
        ((act.cielo = cielo(j.l)), F.add(act.cielo));
        const t = terreno(j.p, j.l);
        F.add(t.malla);
        act.mar = j.p === `playa` ? agua(j.l) : null;
        act.mar && F.add(act.mar);
        j.p === `casa` && casa(F, j.l);
        // árboles y matas de alrededor, fuera de donde se pisa
        const r = azar(j.p.length * 97 + 5),
          lejos = { bosque: [`roble`, `roble`, `cerezo`, `pino`], playa: [`palmera`], nieve: [`pino`], casa: [`roble`, `cerezo`] }[j.p],
          porTipo = new Map();
        for (let i = 0; i < (lv.quality?.() === 0 ? 26 : 52); i++) {
          const a = r() * TAU,
            d = (j.p === `casa` ? 15 : 20) + r() * r() * 46,
            x = Math.cos(a) * d,
            z = Math.sin(a) * d,
            k = lejos[Math.floor(r() * lejos.length)];
          if (j.p === `playa` && z < -4) continue;
          if (j.p === `casa` && z < 0 && Math.abs(x - 4) < 4 && d < 24) continue;
          porTipo.has(k) || porTipo.set(k, []);
          porTipo.get(k).push([x, t.alto(x, z) - 0.05, z, 0.9 + r() * 0.8, r() * TAU]);
        }
        const M = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), S = new T.Vector3(), UP = new T.Vector3(0, 1, 0);
        const muchos = (geo, mat, l, sombra) => {
          const m = new T.InstancedMesh(geo, mat, l.length);
          l.forEach(([x, y, z, k, g], i) => m.setMatrixAt(i, M.compose(V.set(x, y, z), Q.setFromAxisAngle(UP, g), S.set(k, k, k))));
          ((m.frustumCulled = !1), (m.castShadow = !!sombra), (m.receiveShadow = !0), F.add(m));
        };
        for (const [k, l] of porTipo) muchos(molde(k).geometry, molde(k).material, l);
        // hierba y piedrecillas
        if (j.p !== `casa` || !0) {
          const n = lv.quality?.() === 0 ? 260 : 900, l = [];
          const s = new Shape();
          s.effects(0.6, 0.4, 0);
          if (j.p === `nieve`) s.oval([0, 0, 0], [0.09, 0.025, 0.07], `#ffffff`, [0, 0, 0], 6);
          else if (j.p === `playa`) s.oval([0, 0.004, 0], [0.035, 0.014, 0.028], `#fff1dc`, [0, 0, 0], 6);
          else for (const [a, h] of [[0, 0.2], [2.1, 0.26], [4.2, 0.17]]) {
              const c = Math.cos(a) * 0.05, e = Math.sin(a) * 0.05, q = [[c - 0.014, 0, e], [c + 0.014, 0, e], [c * 2.2, h, e * 2.2]];
              (s.panel(q, `#86ac4e`), s.panel([...q].reverse(), `#86ac4e`));
            }
          for (let i = 0; i < n; i++) {
            const a = r() * TAU, d = Math.sqrt(r()) * 27, x = Math.cos(a) * d, z = Math.sin(a) * d;
            if (j.p === `casa` && Math.abs(x) < 8 && Math.abs(z) < 6.6) continue;
            if (j.p === `playa` && z < -10.5) continue;
            l.push([x, t.alto(x, z), z, 0.7 + r() * 0.9, r() * TAU]);
          }
          const g = s.build(lv.uniforms().lit);
          muchos(g.geometry, g.material, l);
        }
        // copos, pétalos o motas de luz
        const np = lv.calm?.() ? 0 : { nieve: 260, bosque: 60, playa: 0, casa: 40 }[j.p];
        act.motas = null;
        if (np) {
          const pm = new T.MeshBasicMaterial({ color: new T.Color(j.p === `nieve` ? `#ffffff` : j.p === `casa` ? `#fff0c0` : j.l === `noche` ? `#ffe9a0` : `#ffdce6`), transparent: !0, opacity: 0.85, side: 2 });
          pm.userData.owned = !0;
          const m = new T.InstancedMesh(new T.PlaneGeometry(1, 1), pm, np);
          m.frustumCulled = !1;
          act.motas = { m, p: Array.from({ length: np }, () => [r(), r(), r(), r()]) };
          F.add(m);
        }
        act.root.add(F);
        const enCasa = j.p === `casa`;
        haloMat.opacity = { dia: 0.42, tarde: 0.75, noche: 1 }[j.l] * (j.p === `nieve` && j.l === `dia` ? 0.7 : 1);
        const h = new T.HemisphereLight(new T.Color(enCasa && j.l !== `noche` ? `#fff0d6` : L.cielo), new T.Color(enCasa ? (j.l === `noche` ? `#6a5a68` : `#e9c496`) : L.suelo), L.h * (enCasa ? 1.55 : j.p === `nieve` ? 0.85 : 1)),
          sol = new T.DirectionalLight(new T.Color(L.c), L.f * (j.p === `nieve` ? 0.8 : 1));
        const sp = j.p === `casa` ? { dia: [14, 15, -6], tarde: [16, 8, -8], noche: [12, 14, -8] }[j.l] : L.sol;
        (sol.position.set(O.x + sp[0], O.y + sp[1], O.z + sp[2]), sol.target.position.set(O.x, O.y, O.z), (sol.castShadow = !0));
        const c = sol.shadow?.camera;
        if (c) ((c.left = c.bottom = -20), (c.right = c.top = 20), (c.near = 1), (c.far = 70), sol.shadow.mapSize.set(1024, 1024), (sol.shadow.bias = -0.0012), (sol.shadow.normalBias = 0.03), c.updateProjectionMatrix?.());
        act.puntos = [0, 1, 2].map(() => new T.PointLight(new T.Color(`#ffc070`), 0, 7, 1.6));
        act.luces = [h, sol, sol.target, ...act.puntos];
        act.scene.add(...act.luces);
      }
      function montarObjetos(brotar) {
        const antes = new Map(act.piezas.map((p) => [p.id, p])),
          hay = [];
        for (const o of act.j.o) {
          const a = antes.get(o[0]);
          if (a && JSON.stringify(a.o) === JSON.stringify(o) && !act.repintar) (hay.push(a), antes.delete(o[0]));
          else {
            const p = poner(o);
            brotar && !a && !lv.calm?.() && ((p.brota = 0), p.g.scale.setScalar(0.01));
            (act.cosas.add(p.g), hay.push(p));
          }
        }
        for (const p of antes.values()) (act.cosas.remove(p.g), soltar(p.g));
        ((act.repintar = !1), (act.piezas = hay));
      }

      // ================================================================ sus huellas por los momentos
      const curva = (t) => {
        const casa = act.j.p === `casa`,
          a = (t - 0.5) * Math.PI * 3;
        return casa ? [Math.sin(a) * 4.6, 3.4 - t * 7] : [Math.sin(a) * 7.4 * (0.75 + 0.25 * Math.sin(t * Math.PI)), 9.2 - t * 18.4];
      };
      const texHuella = (() => {
        const c = document.createElement(`canvas`);
        c.width = c.height = 64;
        const g = c.getContext(`2d`);
        if (g?.ellipse) {
          g.fillStyle = `#fff`;
          for (const [x, y, a, b, r] of [[32, 42, 14, 11, 0], [13, 28, 6, 8, -0.4], [25, 16, 6.5, 9, -0.1], [40, 16, 6.5, 9, 0.1], [52, 28, 6, 8, 0.4]]) (g.beginPath(), g.ellipse(x, y, a, b, r, 0, TAU), g.fill());
        }
        return new T.CanvasTexture(c);
      })();
      function montarHuellas() {
        act.senda && (act.root.remove(act.senda), soltar(act.senda));
        act.senda = null;
        act.paradas = [];
        const l = momentosDe(act.m);
        if (!act.j.h || !l.length) return;
        const G = (act.senda = new T.Group()),
          pts = [];
        let ult = curva(0),
          lado = 1;
        for (let t = 0; t <= 1; t += 0.002) {
          const q = curva(t);
          if (Math.hypot(q[0] - ult[0], q[1] - ult[1]) < 0.42) continue;
          const dx = q[0] - ult[0], dz = q[1] - ult[1], d = Math.hypot(dx, dz);
          (pts.push([q[0] - (dz / d) * 0.13 * lado, q[1] + (dx / d) * 0.13 * lado, Math.atan2(-dx, -dz), t]), (lado = -lado), (ult = q));
        }
        const mat = new T.MeshBasicMaterial({ map: texHuella, transparent: !0, opacity: 0.95, depthWrite: !1 });
        mat.userData.owned = !0;
        const im = new T.InstancedMesh(new T.PlaneGeometry(0.24, 0.24), mat, pts.length),
          M = new T.Matrix4(), Q = new T.Quaternion(), q2 = new T.Quaternion(), V = new T.Vector3(), S = new T.Vector3(1, 1, 1);
        q2.setFromAxisAngle(new T.Vector3(1, 0, 0), -Math.PI / 2);
        pts.forEach(([x, z, g], i) => {
          (Q.setFromAxisAngle(new T.Vector3(0, 1, 0), g).multiply(q2), im.setMatrixAt(i, M.compose(V.set(x, 0.045, z), Q, S)), im.setColorAt(i, new T.Color(`#ffd27a`)));
        });
        ((im.frustumCulled = !1), (im.renderOrder = 3), G.add(im), (act.huellas = { im, pts, luz: 0, mate: new T.Color(act.j.l === `noche` ? `#8f96c9` : { bosque: `#dbe8a0`, playa: `#c9a970`, nieve: `#a9bfdb`, casa: `#a9794a` }[act.j.p]) }));
        const s = new Shape();
        (s.oval([0, 0.07, 0], [0.26, 0.1, 0.22], `#b9b2a6`, [0, 0, 0], 9, 0.14), s.oval([0, 0.17, 0], [0.17, 0.06, 0.15], `#cfc8bb`, [0, 0, 0], 9, 0.1));
        const base = s.build(lv.uniforms().lit);
        const [HX] = LIM(act.j.p),
          hueco = (x, z, e) => {
            const o = [0.5 * e, -0.5 * e, 1.1 * e, -1.1 * e, 1.7 * e, -1.7 * e].filter((d) => Math.abs(x + d) < HX - 0.4);
            const libre = (d) => Math.min(9, ...act.piezas.map((p) => Math.hypot(p.x - x - d, p.z - z) - p.r));
            return o.find((d) => libre(d) > 0.95) ?? o.sort((a, b) => libre(b) - libre(a))[0] ?? 0;
          };
        l.forEach((mo, i) => {
          const t = (i + 0.5) / l.length,
            [x, z] = curva(t),
            g = new T.Group();
          const p = new T.Mesh(base.geometry, base.material);
          p.castShadow = !0;
          const b = new T.Mesh(new T.SphereGeometry(0.07, 10, 8), brilloMat),
            h = new T.Sprite(haloMat);
          ((b.position.y = 0.36), h.position.set(0, 0.36, 0), h.scale.set(0.9, 0.9, 1), g.add(p, b, h), g.position.set(x + hueco(x, z, i % 2 ? 1 : -1), 0, z), G.add(g));
          act.paradas.push({ x: g.position.x, z, t, mo, b, h, vista: !1 });
        });
        act.root.add(G);
      }

      // ================================================================ su figura
      function montarFigura() {
        act.fig && (act.root.remove(act.fig.root), (act.fig = null));
        if (!act.j.g) return;
        try {
          const u = lv.uniforms(),
            kind = lv.pet.kind(act.m.species),
            f = (E._petBuild?.(act.m) || lv.pet.base)(u, kind);
          act.fig = f;
          act.root.add(f.root);
          act.pet = { x: 0.8, z: (act.j.p === `casa` ? 0 : 2), a: 0, v: 0, hacer: `saludar`, t: 0, sit: 0, meta: null, y: 0, reloj: 0, dormir: 0 };
        } catch (e) {
          console.warn(`[jardín] figura`, e);
        }
      }
      const TUMBARSE = { cama: 0.1, manta: 0.05, cojin: 0.17, roca: 0.2, heno: 0.2, alfombra: 0.02, caja: 0.03 },
        MIRAR = [`cuenco`, `flores`, `lavanda`, `romero`, `estanque`, `fuente`, `peluche`, `rascador`, `caseta`, `muneco`, `castillo`, `seto`, `roble`, `cerezo`, `marco`, `ovillo`, `percha`];
      function decidir(p, pl) {
        const r = Math.random(),
          lejos = Math.hypot(pl.x - p.x, pl.z - p.z);
        const de = (l) => act.piezas.filter((q) => l.includes(q.k));
        p.t = 0;
        p.meta = null;
        if (lejos > 7 && r < 0.75) return void (p.hacer = `seguir`);
        const camas = de(Object.keys(TUMBARSE)),
          bolas = de([`pelota`, `palo`, `ovillo`]),
          ver = de(MIRAR);
        if (r < 0.3 && camas.length) return void ((p.hacer = `tumbarse`), (p.meta = camas[Math.floor(Math.random() * camas.length)]), (p.dura = 14 + Math.random() * 16));
        if (r < 0.5 && bolas.length) return void ((p.hacer = `jugar`), (p.meta = bolas[Math.floor(Math.random() * bolas.length)]), (p.dura = 12 + Math.random() * 8));
        if (r < 0.75 && ver.length) return void ((p.hacer = `mirar`), (p.meta = ver[Math.floor(Math.random() * ver.length)]), (p.dura = 4 + Math.random() * 4));
        if (r < 0.88) return void ((p.hacer = `sentarse`), (p.dura = 6 + Math.random() * 8));
        const [hx, hz] = LIM(act.j.p),
          a = Math.random() * TAU,
          d = 2 + Math.random() * 6;
        ((p.hacer = `pasear`), (p.meta = { x: clamp(p.x + Math.cos(a) * d, -hx + 1, hx - 1), z: clamp(p.z + Math.sin(a) * d, -hz + 1, hz - 1), r: 0 }), (p.dura = 12));
      }
      function figura(dt, pl, t) {
        const p = act.pet,
          f = act.fig;
        if (!f || !p) return;
        const calm = !!lv.calm?.();
        p.t += dt;
        let ox = p.x,
          oz = p.z,
          para = 0.1,
          vel = 1.5,
          sit = 0,
          y = 0,
          mira = null;
        const m = p.meta;
        if (p.hacer === `saludar` || p.hacer === `ven`) {
          ((ox = pl.x), (oz = pl.z), (para = 1.15), (vel = 4.4));
          if (Math.hypot(pl.x - p.x, pl.z - p.z) < 1.35) ((sit = 1), (mira = pl), p.t > (p.hacer === `ven` ? 9 : 5) && decidir(p, pl));
        } else if (p.hacer === `seguir`) {
          ((ox = pl.x), (oz = pl.z), (para = 2.1), (vel = 3.2));
          Math.hypot(pl.x - p.x, pl.z - p.z) < 2.4 && (p.t = Math.max(p.t, 0)) > 3 && decidir(p, pl);
          p.t > 20 && decidir(p, pl);
        } else if (p.hacer === `sentarse`) ((sit = 1), (mira = pl), p.t > p.dura && decidir(p, pl));
        else if (m && !(`k` in m && !act.piezas.includes(m))) {
          const encima = p.hacer === `tumbarse`;
          ((ox = m.x), (oz = m.z), (para = encima ? 0.12 : (m.r ?? 0) + 0.55), (vel = p.hacer === `jugar` ? 3.4 : 1.5));
          const d = Math.hypot(m.x - p.x, m.z - p.z);
          if (encima && d < 0.3) ((sit = 1), (y = TUMBARSE[m.k]), (p.dormir = Math.min(1, p.dormir + dt * 0.4)));
          else if (p.hacer === `jugar` && d < 0.75 && !m.bote) {
            // un toque con el morro y la pelota sale rodando
            const a = p.a + (Math.random() - 0.5) * 1.6, [hx, hz] = LIM(act.j.p);
            m.bote = { t: 0, x0: m.x, z0: m.z, x1: clamp(m.x + Math.sin(a) * (1.4 + Math.random() * 1.6), -hx + 1, hx - 1), z1: clamp(m.z + Math.cos(a) * (1.4 + Math.random() * 1.6), -hz + 1, hz - 1) };
          } else if (p.hacer === `mirar` && d < para + 0.2) mira = m;
          p.t > (p.dura ?? 10) + (d > para + 0.5 ? 8 : 0) && decidir(p, pl);
        } else decidir(p, pl);
        encogerSueno(p, dt);
        let dx = ox - p.x,
          dz = oz - p.z,
          d = Math.hypot(dx, dz);
        const anda = d > para && !sit;
        p.v += ((anda ? Math.min(vel, (d - para) * 3 + 0.4) : 0) - p.v) * Math.min(1, dt * 7);
        if (anda) {
          // rodea lo que ocupa sitio
          for (const q of act.piezas) {
            if (!q.r || q === m) continue;
            const ex = p.x - q.x, ez = p.z - q.z, e = Math.hypot(ex, ez) || 1, k = q.r + 0.55 - e;
            k > 0 && ((dx += (ex / e) * k * 6 + (-ez / e) * k * 4), (dz += (ez / e) * k * 6 + (ex / e) * k * 4));
          }
          d = Math.hypot(dx, dz) || 1;
          giro(p, Math.atan2(dx, dz), dt * 8);
          ((p.x += Math.sin(p.a) * p.v * dt), (p.z += Math.cos(p.a) * p.v * dt));
        } else if (mira) giro(p, Math.atan2(mira.x - p.x, mira.z - p.z), dt * 4);
        const [hx, hz] = LIM(act.j.p);
        ((p.x = clamp(p.x, -hx, hx)), (p.z = clamp(p.z, -hz, hz)));
        p.sit += (sit - p.sit) * Math.min(1, dt * 4);
        p.y += (y - p.y) * Math.min(1, dt * 6);
        const salto = p.salta > 0 && !calm ? Math.abs(Math.sin((p.salta -= dt) * 9)) * 0.16 : 0;
        (f.root.position.set(p.x, p.y + salto, p.z), (f.root.rotation.y = p.a + Math.PI * act.vuelta), f.root.scale.set(1, 1 - p.dormir * 0.12 + (p.dormir > 0.5 && !calm ? Math.sin(t * 1.7) * 0.012 : 0), 1));
        f.animate(t, clamp(p.v / 2.4, 0, 1), p.sit, p.dormir > 0.6 ? 0.1 : 0.88, calm);
      }
      const giro = (p, a, k) => {
        const d = Math.atan2(Math.sin(a - p.a), Math.cos(a - p.a));
        p.a += d * Math.min(1, k);
      };
      const encogerSueno = (p, dt) => p.hacer !== `tumbarse` && (p.dormir = Math.max(0, p.dormir - dt * 1.5));

      // ================================================================ entrar y salir
      const velo = ui.el(`div`, ``, `lv-jd-velo`);
      ((velo.hidden = !0), document.body.append(velo));
      const espera = (ms) => new Promise((k) => setTimeout(k, ms));
      async function entrar(id, { nuevo = null } = {}) {
        if (act) return !1;
        let m = api.memorials.get(id);
        const p = E.player();
        if (!m || !p) return !1;
        if (p.flying) return (ui.notify(`Aterriza primero para entrar.`), !1);
        if (p.space !== `earth` || p.inside || p.deck) return (ui.notify(`Sal al aire libre para entrar en su jardín.`), !1);
        const s = api.memorials.spots().find((x) => x.id === id);
        velo.replaceChildren(ui.el(`p`, `El jardín de ${m.name ?? `tu mascota`}`));
        ((velo.hidden = !1), velo.classList.remove(`fuera`));
        ui.close?.();
        await espera(lv.calm?.() ? 30 : 380);
        // En un recuerdo ajeno, las fotos y su vida se piden ahora
        if (m.ajeno && !m.photos && E.nube?.traer) m = (await E.nube.traer(id).catch(() => null)) ?? m;
        const mine = !m.ajeno && (!m.role || m.role === `owner` || m.role === `family`);
        const j = nuevo ?? leer(m);
        if (!j) return ((velo.hidden = !0), !1);
        const scene = new (lv.scene().constructor)(),
          root = new T.Group();
        (root.position.set(O.x, O.y, O.z), scene.add(root));
        act = { id, m, j, base: nuevo ? null : leer(m), mine, s, scene, root, cosas: new T.Group(), piezas: [], fotos: fotosDe(m), paradas: [], vuelta: 0, edita: null, t: 0, sinc: 0, sucio: !!nuevo };
        root.add(act.cosas);
        const [hx, hz] = LIM(j.p);
        try {
          (montarMundo(), montarObjetos(), montarHuellas(), montarFigura());
        } catch (e) {
          console.warn(`[jardín]`, e);
          ((act = null), (velo.hidden = !0), ui.notify(`Ahora no se puede entrar en su jardín.`));
          return !1;
        }
        if (!cubierta([0, hz - (j.p === `casa` ? 1.1 : 3)], Math.PI)) return ((act = null), (velo.hidden = !0), ui.notify(`Ahora no se puede entrar en su jardín.`), !1);
        document.body.classList.add(`lv-en-jardin`);
        barra();
        act.sucio && guardarPronto();
        E.bus.emit(`jardin`, { id, dentro: !0 });
        await espera(lv.calm?.() ? 60 : 500);
        (velo.classList.add(`fuera`), setTimeout(() => (velo.hidden = !0), 700));
        sonar(j.p);
        traerCambios();
        return !0;
      }
      function cubierta(at, face) {
        const [hx, hz] = LIM(act.j.p);
        return lv.deck({ x: O.x, y: O.y, z: O.z, yaw: 0, hx, hz, ...(at ? { at } : {}), ...(face !== void 0 ? { face } : {}), ...(act.j.p === `casa` ? { room: { top: 3.3, pad: 0.32, eye: 1.75, far: 4.2, pitch: [-0.12, 0.5] } } : {}) });
      }
      function salir() {
        if (!act) return !1;
        const { s, id } = act;
        (editar(null), act.sucio && confirmar());
        cerrar();
        lv.deck(null);
        const n = Math.sin(s?.yaw ?? 0),
          c = Math.cos(s?.yaw ?? 0);
        s && lv.teleport(s.x + n * 3, s.z + c * 3);
        s && api.memorials.focus(id);
        return !0;
      }
      function cerrar() {
        const a = act;
        act = null;
        if (!a) return;
        (soltar(a.fondo), soltar(a.senda), a.piezas.forEach((p) => soltar(p.g)));
        for (const l of a.luces ?? []) l.dispose?.();
        (document.body.classList.remove(`lv-en-jardin`, `lv-jd-edita`), (panel.hidden = !0), (tarjeta.hidden = !0), sonar(null));
        E.bus.emit(`jardin`, { id: a.id, dentro: !1 });
      }
      E.bus.once(`frame`, () => {
        const pa = E._alt,
          pp = E._place,
          pv = E._noFly;
        E._alt = () => (act && E.player()?.deck ? act.scene : pa?.() ?? null);
        E._place = () => (act && E.player()?.deck ? `El jardín de ${act.m.name ?? `tu mascota`}` : pp?.() ?? null);
        E._noFly = () => (act ? `En su jardín se va a pie, con calma.` : pv?.() ?? null);
        E._lugar = () => (act ? `jardin-` + act.id : ``);
      });

      // ================================================================ guardar y mezclar con la familia
      let timer = 0;
      const guardarPronto = () => ((act.sucio = !0), clearTimeout(timer), (timer = setTimeout(() => act && confirmar(), 6000)));
      async function remoto(id) {
        if (!E.nube?.activa?.() || !E.recuerdos?.rpc) return null;
        const r = (await E.recuerdos.rpc(`eg_mem_get`, { p_id: id }).catch(() => null))?.[0];
        return r ? leer(r.data) : null;
      }
      async function confirmar() {
        const a = act;
        if (!a?.mine || !a.sucio) return;
        ((a.sucio = !1), clearTimeout(timer));
        const pon = (j) => {
          const cur = api.memorials.get(a.id);
          cur && api.memorials.restyle({ ...cur, jardin: { ...j, o: j.o.map((o) => (o[1] === `marco` ? o : o.slice(0, 5))) } });
        };
        pon(a.j); // en el dispositivo, al momento
        const r = await remoto(a.id);
        if (r) {
          const j = mezclar(a.base, a.j, r);
          // «base» solo avanza con lo que de verdad se ha visto en el servidor: si lo mío aún no ha
          // llegado, sigue contando como mío y no se pierde.
          a.base = r;
          if (JSON.stringify(j) !== JSON.stringify(a.j)) (act === a ? aplicar(j) : (a.j = j), pon(j));
        }
      }
      async function traerCambios() {
        const a = act;
        if (!a?.mine || a.sucio) return;
        const r = await remoto(a.id);
        if (!r || act !== a || a.sucio) return;
        const j = mezclar(a.base, a.j, r);
        a.base = r;
        if (JSON.stringify(j) === JSON.stringify(a.j)) return;
        aplicar(j);
        const cur = api.memorials.get(a.id);
        cur && (cur.jardin = j); // ya está en la nube: no hace falta volver a subirlo
        ui.notify(`Alguien de la familia ha cambiado algo en el jardín.`);
      }
      function aplicar(j) {
        const a = act.j;
        act.j = j;
        if (a.p !== j.p || a.l !== j.l) cambiarMundo(a.p !== j.p);
        a.h !== j.h && montarHuellas();
        a.g !== j.g && montarFigura();
        montarObjetos(!0);
        pintarBarra();
      }
      function cambiarMundo(otro) {
        montarMundo();
        if (otro) {
          const [hx, hz] = LIM(act.j.p),
            p = E.player();
          (lv.deck(null), cubierta([clamp(p.x - O.x, -hx + 0.5, hx - 0.5), clamp(p.z - O.z, -hz + 0.5, hz - 0.5)]), montarHuellas(), (act.repintar = !0), montarObjetos(), sonar(act.j.p));
        }
      }

      // ================================================================ decorar
      const panel = ui.el(`div`, ``, `lv-jd`),
        tarjeta = ui.el(`div`, ``, `lv-jd-momento`);
      (panel.setAttribute(`role`, `group`), panel.setAttribute(`aria-label`, `Decorar su jardín`), (panel.hidden = !0), (tarjeta.hidden = !0), tarjeta.setAttribute(`role`, `status`));
      document.body.append(panel, tarjeta);
      let cat = CATS[0];
      const marca = (() => {
        const m = new T.Mesh(new T.CircleGeometry(1, 28), new T.MeshBasicMaterial({ color: new T.Color(`#8fe3b0`), transparent: !0, opacity: 0.38, depthWrite: !1 }));
        ((m.rotation.x = -Math.PI / 2), (m.position.y = 0.05), (m.renderOrder = 4));
        return m;
      })();
      function barra() {
        ((panel.hidden = !1), pintarBarra());
      }
      const boton = (t, fn, icono, clase = ``) => {
        const b = ui.button(t, fn, icono, `lv-jd-b ` + clase);
        return b;
      };
      function pintarBarra() {
        if (!act) return;
        const e = act.edita;
        document.body.classList.toggle(`lv-jd-edita`, !!e);
        panel.classList.toggle(`abierto`, !!e);
        if (!e) {
          const f = ui.el(`div`, ``, `lv-jd-fila`);
          f.append(boton(`Salir del jardín`, salir, `undo`));
          act.mine && f.append(boton(`Decorar`, () => editar({}), `leaf`, `on`));
          panel.replaceChildren(f);
          return;
        }
        const arriba = ui.el(`div`, ``, `lv-jd-fila`);
        if (e.o) {
          const nom = OBJETOS[e.o[1]][0];
          arriba.classList.add(`dobla`);
          arriba.append(boton(`Poner aquí`, colocar, `leaf`, `on`), boton(`Girar`, () => ((e.o[4] = (e.o[4] + 3) % 24), rehacerGuia()), `undo`));
          e.o[1] === `marco` && act.fotos.length > 1 && arriba.append(boton(`Otra foto`, () => ((e.o[5] = (e.o[5] + 1) % act.fotos.length), rehacerGuia()), `camera`));
          e.movido && arriba.append(boton(`Quitar`, quitar, undefined));
          arriba.append(boton(`Dejarlo`, cancelar));
          const cab = ui.el(`div`, ``, `lv-jd-fila`);
          cab.append(ui.el(`strong`, nom), ui.el(`span`, `Camina para llevarlo a su sitio.`, `lv-jd-nota`));
          panel.replaceChildren(cab, arriba);
          return;
        }
        for (const c of [...CATS, `Mundo`]) {
          const b = boton(c, () => ((cat = c), pintarBarra()), undefined, c === cat ? `on` : ``);
          (b.setAttribute(`aria-pressed`, String(c === cat)), arriba.append(b));
        }
        const abajo = ui.el(`div`, ``, `lv-jd-fila`);
        if (cat === `Mundo`) {
          const elegir = (lista, k) => {
            for (const [v, t] of Object.entries(lista)) abajo.append(boton(t, () => ((act.j[k] = v), cambiarMundo(k === `p`), guardarPronto(), pintarBarra()), undefined, act.j[k] === v ? `on` : ``));
          };
          (elegir(PAISAJES, `p`), abajo.append(ui.el(`i`)), elegir(LUCES, `l`), abajo.append(ui.el(`i`)));
          abajo.append(boton(act.j.g ? `Con su figura` : `Sin su figura`, () => ((act.j.g = act.j.g ? 0 : 1), montarFigura(), guardarPronto(), pintarBarra()), undefined, act.j.g ? `on` : ``));
          momentosDe(act.m).length && abajo.append(boton(act.j.h ? `Con sus huellas` : `Sin sus huellas`, () => ((act.j.h = act.j.h ? 0 : 1), montarHuellas(), guardarPronto(), pintarBarra()), undefined, act.j.h ? `on` : ``));
        } else for (const [k, [t, c]] of Object.entries(OBJETOS)) c === cat && abajo.append(boton(t, () => coger(k)));
        const pie = ui.el(`div`, ``, `lv-jd-fila pie`);
        const n = ui.el(`span`, act.j.o.length + ` / ` + MAX, `lv-jd-nota`);
        pie.append(n);
        e.cerca && pie.append(boton(`Mover: ` + OBJETOS[e.cerca.k][0], () => mover(e.cerca)));
        e.atras?.length && pie.append(boton(`Deshacer`, deshacer, `undo`));
        pie.append(boton(`Terminar`, () => editar(null), `leaf`, `on`));
        // al repintar, cada fila sigue por donde estaba
        const antes = [...panel.querySelectorAll(`.lv-jd-fila`)].map((f) => f.scrollLeft),
          misma = panel.dataset.cat === cat;
        panel.dataset.cat = cat;
        panel.replaceChildren(arriba, abajo, pie);
        ((arriba.scrollLeft = antes[0] ?? 0), misma && (abajo.scrollLeft = antes[1] ?? 0));
      }
      const foto = () => (act.edita.atras = [...(act.edita.atras ?? []).slice(-19), JSON.stringify(act.j)]);
      function editar(e) {
        if (!act) return;
        if (act.edita && !e) (guiaFuera(), act.sucio && confirmar());
        act.edita = e;
        ((tarjeta.hidden = !0), pintarBarra());
      }
      function guiaFuera() {
        const g = act.guia;
        g && (act.root.remove(g.g), soltar(g.g), (act.guia = null));
        act.root.remove(marca);
      }
      function rehacerGuia() {
        const e = act.edita;
        guiaFuera();
        if (!e?.o) return;
        ((act.guia = poner(e.o)), act.root.add(act.guia.g, marca), marca.scale.setScalar(Math.max(0.45, OBJETOS[e.o[1]][2] + 0.25)), seguirGuia());
      }
      function coger(k) {
        if (act.j.o.length >= MAX) return ui.notify(`Su jardín está lleno. Quita algo para poner más.`);
        if (k === `marco` && !act.fotos.length) return ui.notify(`Añade antes alguna foto en su ficha.`);
        const usadas = act.j.o.filter((o) => o[1] === `marco`).map((o) => o[5]);
        const f = k === `marco` ? Math.max(0, act.fotos.findIndex((_, i) => !usadas.includes(i))) : 0;
        ((act.edita.o = [nuevoId(), k, 0, 0, 0, f]), (act.edita.movido = null), rehacerGuia(), pintarBarra());
      }
      function mover(p) {
        if (!p) return;
        ((act.edita.o = [...p.o]), (act.edita.movido = p.o), (act.edita.libre = !1), (p.g.visible = !1), (act.edita.pieza = p), rehacerGuia(), pintarBarra());
      }
      // La guía va dos metros por delante de quien decora
      function seguirGuia() {
        const g = act.guia,
          e = act.edita,
          p = E.player();
        if (!g || !e?.o || !p) return;
        const [hx, hz] = LIM(act.j.p),
          d = 1.6 + OBJETOS[e.o[1]][2],
          x = clamp(p.x - O.x + Math.sin(p.yaw) * d, -hx + 0.1, hx - 0.1),
          z = clamp(p.z - O.z + Math.cos(p.yaw) * d, -hz + 0.1, hz - 0.1);
        ((e.o[2] = Math.round(x * 10)), (e.o[3] = Math.round(z * 10)));
        const w = e.o[1] === `marco` ? aPared(x, z) : null;
        if (!!w !== !!g.pared && e.o[1] === `marco`) {
          (guiaFuera(), (act.guia = poner(e.o)), (act.guia.pared = !!w), act.root.add(act.guia.g, marca));
          return;
        }
        w ? (g.g.position.set(w.x, 1.65, w.z), (g.g.rotation.y = (w.giro * Math.PI) / 12)) : g.g.position.set(x, 0, z);
        marca.position.set(x, 0.05, z);
      }
      function colocar() {
        const e = act.edita;
        if (!e?.o) return;
        foto();
        ((act.j.o = [...act.j.o.filter((o) => o[0] !== e.o[0]), [...e.o]]), fin(), lv.chime?.(), guardarPronto());
      }
      function quitar() {
        const e = act.edita;
        (foto(), (act.j.o = act.j.o.filter((o) => o[0] !== e.o[0])), fin(), guardarPronto());
      }
      function cancelar() {
        fin();
      }
      function fin() {
        const e = act.edita;
        e.pieza && (e.pieza.g.visible = !0);
        (guiaFuera(), (e.o = e.movido = e.pieza = null), montarObjetos(!0), pintarBarra());
      }
      function deshacer() {
        const e = act.edita,
          s = e.atras?.pop();
        s && (aplicar(JSON.parse(s)), guardarPronto(), pintarBarra());
      }

      // ================================================================ momentos
      let enParada = null;
      function parada(p) {
        if (p === enParada) return;
        enParada = p;
        if (!p) return void (tarjeta.hidden = !0);
        const c = [];
        if (typeof p.mo.photo === `string` && p.mo.photo.startsWith(`data:image/`)) {
          const i = ui.el(`img`);
          ((i.src = p.mo.photo), (i.alt = ``), c.push(i));
        }
        const d = ui.el(`div`);
        (p.mo.date && d.append(ui.el(`time`, E.recuerdos?.fecha?.(p.mo.date) ?? p.mo.date)), d.append(ui.el(`p`, p.mo.text)), c.push(d));
        (tarjeta.replaceChildren(...c), (tarjeta.hidden = !1));
        tarjeta.dataset.sinTraducir = `1`;
        p.vista || ((p.vista = !0), lv.chime?.());
      }

      // ================================================================ cada fotograma
      const M = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), S = new T.Vector3(), C1 = new T.Color(), EJE = new T.Vector3(0.6, 0.6, 0.5).normalize();
      E.bus.on(`frame`, ({ dt = 0.016, player: pl }) => {
        if (!act) return;
        if (!pl?.deck || pl.space !== `earth` || Math.abs(pl.x - O.x) > 60) {
          // se ha ido por otro camino (el mapa, volver a casa)
          (act.sucio && confirmar(), cerrar());
          return;
        }
        dt = Math.min(0.1, dt);
        const a = act,
          t = (a.t += dt),
          calm = !!lv.calm?.(),
          x = pl.x - O.x,
          z = pl.z - O.z,
          yo = { x, z };
        if (!calm) (a.cielo && (a.cielo.material.uniforms.t.value = t), a.mar && (a.mar.material.uniforms.t.value = t));
        // no atravesar árboles y muebles
        let cx = x,
          cz = z;
        for (const p of a.piezas) {
          if (!p.r || !p.g.visible) continue;
          const dx = cx - p.x, dz = cz - p.z, d = Math.hypot(dx, dz), R = p.r + 0.26;
          d < R && d > 0.001 && ((cx = p.x + (dx / d) * R), (cz = p.z + (dz / d) * R));
        }
        (cx !== x || cz !== z) && cubierta([cx, cz]);
        for (const p of a.piezas) {
          p.brota < 1 && ((p.brota = Math.min(1, p.brota + dt * 2.2)), p.g.scale.setScalar(Math.max(0.01, 1 - (1 - p.brota) ** 3)));
          const l = p.g.userData.llama;
          if (l && !calm) {
            const k = 1 + Math.sin(t * 9 + p.x) * 0.1 + Math.sin(t * 14.3 + p.z) * 0.07;
            (l[0].scale.set(l[2][1] * k, l[2][1] * 1.9 * (2 - k), l[2][1] * k), l[1].scale.set(l[2][2] * k, l[2][2] * k, 1));
          }
          if (p.bote) {
            const b = p.bote;
            b.t = Math.min(1, b.t + dt * 1.1);
            const k = 1 - (1 - b.t) ** 2.4;
            ((p.x = b.x0 + (b.x1 - b.x0) * k), (p.z = b.z0 + (b.z1 - b.z0) * k), p.g.position.set(p.x, calm ? 0 : Math.abs(Math.sin(b.t * Math.PI * 3)) * 0.22 * (1 - b.t), p.z), (p.g.rotation.x = k * 9 * (p.k === `pelota` ? 1 : 0)));
            b.t >= 1 && ((p.bote = null), (p.g.rotation.x = 0));
          }
        }
        // tres luces de verdad para lo que brilla más cerca
        const brillan = a.piezas.filter((p) => LUCES_DE[p.k]).sort((p, q) => Math.hypot(p.x - x, p.z - z) - Math.hypot(q.x - x, q.z - z));
        a.puntos.forEach((l, i) => {
          const p = brillan[i];
          if (!p) return void (l.intensity = 0);
          (l.position.set(O.x + p.x, O.y + LUCES_DE[p.k][0], O.z + p.z), (l.intensity = (a.j.l === `noche` ? 7 : a.j.l === `tarde` ? 3 : a.j.p === `casa` ? 1.5 : 0.8) * (p.k === `vela` ? 0.35 : 1)));
        });
        // copos, pétalos o motas
        if (a.motas) {
          const { m, p } = a.motas,
            n = a.j.p === `nieve`,
            c = a.j.p === `casa`;
          p.forEach(([u, v, w, q], i) => {
            const H = c ? 3 : 8, y = H - ((v * H + t * (n ? 0.7 + q * 0.5 : 0.12 + q * 0.12)) % H), px = (u - 0.5) * (c ? 13 : 34) + Math.sin(t * 0.6 + q * 20) * 0.6, pz = (w - 0.5) * (c ? 10 : 34) + Math.cos(t * 0.5 + q * 14) * 0.6, k = (n ? 0.05 : c ? 0.012 : 0.06) * (0.6 + q * 0.7);
            m.setMatrixAt(i, M.compose(V.set(px, y, pz), Q.setFromAxisAngle(EJE, t * (0.6 + q) + q * 9), S.set(k, k, k)));
          });
          m.instanceMatrix.needsUpdate = !0;
        }
        figura(dt, yo, t);
        // huellas: se encienden por delante según se avanza
        if (a.senda && a.huellas) {
          let cerca = null;
          for (const p of a.paradas) {
            const d = Math.hypot(p.x - x, p.z - z), k = p.vista ? 1 : 0.55 + (calm ? 0 : 0.2 * Math.sin(t * 2 + p.t * 9));
            (p.h.scale.set(0.9 * k + 0.3, 0.9 * k + 0.3, 1), d < 1.7 && (!cerca || d < cerca.d) && (cerca = { p, d }));
          }
          a.edita || parada(cerca?.p ?? null);
          if ((a.hs = (a.hs ?? 0) + dt) > 0.12) {
            a.hs = 0;
            const { im, pts } = a.huellas;
            let mej = 1e9, tt = a.huellas.luz;
            for (const q of pts) {
              const d = Math.hypot(q[0] - x, q[1] - z);
              d < mej && d < 2 && ((mej = d), (tt = Math.max(tt, q[3])));
            }
            a.huellas.luz = tt;
            pts.forEach((q, i) => {
              const v = q[3] <= tt ? 1 : clamp(1 - (q[3] - tt) * 9, 0, 1);
              im.setColorAt(i, C1.set(a.j.l === `noche` ? `#ffe6a8` : `#ffb52e`).lerp(a.huellas.mate, 1 - v));
            });
            im.instanceColor.needsUpdate = !0;
          }
        }
        if (a.edita) {
          a.guia && seguirGuia();
          if (!a.edita.o && (a.busca = (a.busca ?? 0) + dt) > 0.25) {
            a.busca = 0;
            const fx = x + Math.sin(pl.yaw) * 1.1, fz = z + Math.cos(pl.yaw) * 1.1;
            const c = a.piezas.map((p) => [Math.hypot(p.x - fx, p.z - fz) - p.r, p]).filter((q) => q[0] < 1.3).sort((p, q) => p[0] - q[0])[0]?.[1] ?? null;
            c !== a.edita.cerca && ((a.edita.cerca = c), pintarBarra());
          }
        } else if ((a.sinc += dt) > 20) ((a.sinc = 0), traerCambios());
      });

      // ================================================================ botones de acción
      const lejos = 1 / 0;
      E.actions.add({
        id: `jardin-acariciar`,
        radius: 1.9,
        get label() {
          return `Acariciar a ${act?.m.name ?? ``}`;
        },
        distance: () => {
          const p = E.player();
          return act?.fig && !act.edita ? Math.hypot(p.x - O.x - act.pet.x, p.z - O.z - act.pet.z) : lejos;
        },
        run: () => ((act.pet.hacer = `ven`), (act.pet.t = 0), (act.pet.salta = 1.1), lv.chime?.(), corazones()),
      });
      E.actions.add({
        id: `jardin-lanzar`,
        radius: 1.7,
        label: `Lanzarle la pelota`,
        distance: () => {
          const p = E.player();
          if (!act?.fig || act.edita) return lejos;
          act.bola = act.piezas.filter((q) => q.k === `pelota` && !q.bote).map((q) => [Math.hypot(p.x - O.x - q.x, p.z - O.z - q.z), q]).sort((a, b) => a[0] - b[0])[0];
          return act.bola ? act.bola[0] - 0.4 : lejos;
        },
        run: () => {
          const q = act.bola?.[1], p = E.player(), [hx, hz] = LIM(act.j.p);
          if (!q) return;
          q.bote = { t: 0, x0: q.x, z0: q.z, x1: clamp(q.x + Math.sin(p.yaw) * 6, -hx + 1, hx - 1), z1: clamp(q.z + Math.cos(p.yaw) * 6, -hz + 1, hz - 1) };
          ((act.pet.hacer = `jugar`), (act.pet.meta = q), (act.pet.t = 0), (act.pet.dura = 12));
        },
      });
      // Sentarse: el banco y el sofá del jardín, con dos sitios cada uno
      (E.asientosDe ??= []).push(() =>
        !act || act.edita
          ? []
          : act.piezas
              .filter((q) => q.k === `banco` || q.k === `sofa`)
              .flatMap((q) => {
                const a = ((q.giro ?? 0) * Math.PI) / 12;
                return [-0.4, 0.4].map((e) => ({ x: O.x + q.x + Math.cos(a) * e, y: O.y + (q.k === `sofa` ? 0.5 : 0.485), z: O.z + q.z - Math.sin(a) * e, yaw: a, kind: q.k }));
              }),
      );
      E.actions.add({
        id: `jardin-sentarse`,
        radius: 1.3,
        label: `Sentarse`,
        distance: () => {
          const p = E.player();
          return act && !act.edita ? Math.min(lejos, ...act.piezas.filter((q) => q.k === `banco` || q.k === `sofa`).map((q) => Math.hypot(p.x - O.x - q.x, p.z - O.z - q.z))) : lejos;
        },
        run: () => (lv.gesture?.(`sit`), act.fig && ((act.pet.hacer = `ven`), (act.pet.t = 0))),
      });
      function corazones() {
        if (!act || lv.calm?.()) return;
        const c = document.createElement(`canvas`);
        c.width = c.height = 64;
        const g = c.getContext(`2d`);
        if (!g?.bezierCurveTo) return;
        ((g.fillStyle = `#ff8aa0`), g.beginPath(), g.moveTo(32, 54), g.bezierCurveTo(4, 34, 8, 10, 24, 12), g.bezierCurveTo(30, 13, 32, 20, 32, 22), g.bezierCurveTo(32, 20, 34, 13, 40, 12), g.bezierCurveTo(56, 10, 60, 34, 32, 54), g.fill());
        const mat = new T.SpriteMaterial({ map: new T.CanvasTexture(c), transparent: !0, depthWrite: !1 }),
          G = new T.Group(),
          a = act;
        for (let i = 0; i < 5; i++) {
          const s = new T.Sprite(mat);
          (s.scale.set(0.16, 0.16, 1), s.position.set(a.pet.x + (Math.random() - 0.5) * 0.5, 0.6 + Math.random() * 0.2, a.pet.z + (Math.random() - 0.5) * 0.5), G.add(s));
        }
        a.root.add(G);
        let t = 0;
        const fuera = E.bus.on(`frame`, ({ dt = 0.016 }) => {
          t += dt;
          G.children.forEach((s, i) => ((s.position.y += dt * (0.35 + i * 0.05)), (s.position.x += Math.sin(t * 3 + i) * dt * 0.1)));
          mat.opacity = Math.max(0, 1 - t / 1.8);
          if (t > 1.8 || act !== a) (a.root.remove(G), mat.map.dispose(), mat.dispose(), typeof fuera === `function` && fuera(), (t = -1e9));
        });
      }

      // ================================================================ el arco junto a su piedra
      const arcos = new Map();
      const sitioArco = (s) => [s.x - Math.sin(s.yaw) * 2.3, s.z - Math.cos(s.yaw) * 2.3];
      let arcoGeo = null;
      function arco(s) {
        if (!arcoGeo) {
          const b = new Shape(),
            r = azar(31);
          for (const e of [-1, 1]) b.line([[e * 0.62, -0.1, 0], [e * 0.66, 0.9, 0], [e * 0.5, 1.6, 0], [0, 1.98, 0]], 0.055, `#8a6242`, 0.7, 7);
          b.effects(0.12, 0, 0.3);
          for (let i = 0; i < 36; i++) {
            const t = r(), e = r() > 0.5 ? 1 : -1, y = t * 1.9, x = e * (y < 0.9 ? 0.64 : 0.66 - ((y - 0.9) / 1) * 0.6);
            b.oval([x + (r() - 0.5) * 0.12, y, (r() - 0.5) * 0.14], i % 3 ? [0.085, 0.06, 0.08] : [0.05, 0.045, 0.05], i % 3 ? `#6fae6c` : [`#f6a6b8`, `#fff3e6`, `#f2c14e`][i % 7 % 3], [r(), r() * 6, 0], 6);
          }
          arcoGeo = b.build(lv.uniforms().lit);
        }
        const g = new T.Group(),
          m = new T.Mesh(arcoGeo.geometry, arcoGeo.material),
          h = new T.Sprite(haloMat),
          [x, z] = sitioArco(s);
        ((m.castShadow = !0), h.position.set(0, 0.95, 0), h.scale.set(1.5, 2.1, 1), g.add(m, h), g.position.set(x, lv.ground(x, z), z), (g.rotation.y = s.yaw), (g.name = `Arco del jardín`));
        return { g, h, x, z, s };
      }
      let acc = 9;
      E.bus.on(`frame`, ({ dt = 0.016, player: pl }) => {
        if ((acc += dt) < 0.8 || !pl) return;
        acc = 0;
        const hay = new Set();
        if (!act && pl.space === `earth` && !pl.inside && !pl.deck)
          for (const s of api.memorials.spots()) {
            if (Math.hypot(s.x - pl.x, s.z - pl.z) > 60) continue;
            if (!leer(api.memorials.get(s.id))) continue;
            hay.add(s.id);
            const a = arcos.get(s.id);
            if (a && a.s.x === s.x && a.s.z === s.z && a.s.yaw === s.yaw) continue;
            a && E.world.remove(a.g);
            const n = arco(s);
            (E.world.add(n.g), arcos.set(s.id, n));
          }
        for (const [id, a] of arcos) hay.has(id) || (E.world.remove(a.g), arcos.delete(id));
      });
      const arcoCerca = () => {
        const p = E.player();
        if (act || !p || p.space !== `earth` || p.inside || p.deck || p.flying) return null;
        let r = null;
        for (const [id, a] of arcos) {
          const d = Math.hypot(a.x - p.x, a.z - p.z);
          d < (r?.d ?? 1.8) && (r = { id, d });
        }
        return r;
      };
      E.actions.add({
        id: `jardin-entrar`,
        radius: 1.8,
        get label() {
          return `Entrar en el jardín de ${api.memorials.get(arcoCerca()?.id)?.name ?? ``}`;
        },
        distance: () => {
          const r = arcoCerca();
          return r ? r.d * 0.6 : lejos;
        },
        run: () => {
          const r = arcoCerca();
          r && entrar(r.id);
        },
      });

      // ================================================================ en la ficha
      E.bus.on(`card`, ({ memorial: m, mine, content }) => {
        const j = leer(m),
          cuida = mine && !m.ajeno;
        if ((!j && !cuida) || !api.memorials.spots().some((s) => s.id === m.id)) return;
        const box = ui.el(`section`, ``, `lv-rc`);
        box.append(ui.el(`h3`, `Su jardín`));
        if (j) {
          box.append(ui.el(`p`, `Un pequeño mundo solo suyo, con sus cosas, sus fotos y sus huellas.`));
          const fila = ui.el(`div`, ``, `row`);
          fila.append(ui.button(`Entrar en su jardín`, () => entrar(m.id), `leaf`, `primary`));
          E.recuerdos?.base && fila.append(ui.button(`Copiar enlace al jardín`, async () => {
                const l = E.recuerdos.base() + `#jardin=` + encodeURIComponent(m.id);
                ui.notify((await E.recuerdos.copy(l)) ? `Enlace copiado. Funciona para otros si el recuerdo es público.` : l);
              }, `leaf`, `line`));
          box.append(fila);
        } else {
          box.append(ui.el(`p`, `Elige por dónde empezar. Lo encontrarás ya preparado y podrás cambiarlo todo.`));
          const g = ui.el(`div`, ``, `lv-jd-paisajes`);
          for (const [k, t] of Object.entries(PAISAJES)) {
            const b = ui.button(t, () => entrar(m.id, { nuevo: deSerie(api.memorials.get(m.id) ?? m, k) }), undefined, `lv-jd-p ` + k);
            g.append(b);
          }
          box.append(g);
        }
        content.append(box);
      });
      // Llegar por un enlace …/#jardin=<id>
      async function desdeEnlace() {
        const id = /(?:^#|&)jardin=([^&]+)/.exec(globalThis.location?.hash ?? ``)?.[1];
        if (!id || act) return;
        const k = decodeURIComponent(id).slice(0, 80);
        let m = api.memorials.get(k);
        if (!m && E.nube?.traer) m = await E.nube.traer(k).catch(() => null);
        if (!m || !leer(m)) return ui.notify(`Ese jardín no se puede abrir aquí. Si es de otra persona, pídele que haga público el recuerdo.`);
        (api.memorials.focus(m.id), setTimeout(() => entrar(m.id), 900));
      }
      (setTimeout(desdeEnlace, 1800), globalThis.addEventListener?.(`hashchange`, desdeEnlace));

      // ================================================================ sonido: mar, viento o fuego muy suaves
      let nota = null;
      function sonar(p) {
        (nota?.g.gain.setTargetAtTime(0, nota.c.currentTime, 0.5), nota && ((n) => setTimeout(() => n.s.forEach((x) => x.stop?.()), 2500))(nota), (nota = null));
        const A = p && p !== `casa` ? lv.audio?.() : null,
          c = A?.ctx,
          out = A?.out;
        if (!c?.createBufferSource || !out) return;
        try {
          const b = c.createBuffer(1, c.sampleRate * 4, c.sampleRate),
            d = b.getChannelData(0);
          let u = 0;
          for (let i = 0; i < d.length; i++) d[i] = u = u * 0.97 + (Math.random() * 2 - 1) * 0.09;
          const s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(), l = c.createOscillator(), lg = c.createGain();
          ((s.buffer = b), (s.loop = !0), (f.type = `lowpass`), (f.frequency.value = p === `playa` ? 900 : p === `nieve` ? 420 : 600), (g.gain.value = 0));
          const v = p === `playa` ? 0.5 : p === `nieve` ? 0.28 : 0.16;
          (g.gain.setTargetAtTime(v, c.currentTime, 1.2), (l.frequency.value = p === `playa` ? 0.11 : 0.07), (lg.gain.value = v * 0.55), l.connect(lg).connect(g.gain), s.connect(f).connect(g).connect(out), s.start(), l.start());
          nota = { c, g, s: [s, l] };
        } catch {}
      }

      // ================================================================ estilo
      const css = document.createElement(`style`);
      css.textContent = `
.lv-jd-velo{position:fixed;inset:0;z-index:60;display:grid;place-items:center;background:#f6ead2;color:#153c33;transition:opacity .6s;font-family:Fraunces,Georgia,serif;font-size:1.7rem;text-align:center;padding:24px}
.lv-jd-velo[hidden]{display:none}.lv-jd-velo.fuera{opacity:0;pointer-events:none}
.lv-jd{position:fixed;z-index:30;left:50%;transform:translateX(-50%);top:calc(74px + env(safe-area-inset-top,0px));width:max-content;max-width:min(720px,calc(100vw - 16px));display:flex;flex-direction:column;gap:6px}
.lv-jd[hidden]{display:none}
.lv-jd.abierto{padding:8px;border-radius:20px;background:rgba(250,246,234,.94);box-shadow:0 6px 24px rgba(21,60,51,.22);color:#1f3a33}
.lv-jd-fila{display:flex;gap:6px;align-items:center;overflow-x:auto;scrollbar-width:none;padding:2px}.lv-jd-fila::-webkit-scrollbar{display:none}
.lv-jd-fila.dobla{flex-wrap:wrap}.lv-jd-fila i{flex:0 0 1px;height:26px;background:rgba(21,60,51,.2)}.lv-jd-fila strong{padding:0 8px;white-space:nowrap}
.lv-jd-b{flex:0 0 auto;display:inline-flex;align-items:center;gap:6px;min-height:44px;margin:0;padding:8px 14px;border:0;border-radius:22px;background:rgba(250,246,234,.94);color:#1f3a33;font:600 .94rem DM,system-ui,sans-serif;white-space:nowrap;box-shadow:0 2px 8px rgba(21,60,51,.18);cursor:pointer;width:auto}
.lv-jd.abierto .lv-jd-b{background:#fff;box-shadow:inset 0 0 0 1px rgba(21,60,51,.16)}
.lv-jd .lv-jd-b.on,.lv-jd.abierto .lv-jd-b.on{background:#2f6b5f;color:#fffaf0;box-shadow:none}
.lv-jd-b svg{width:18px;height:18px}.lv-jd-b:focus-visible{outline:3px solid #f2c14e;outline-offset:2px}
.lv-jd-fila.pie{justify-content:flex-end}.lv-jd-nota{margin:0;padding:0 8px;font-size:.86rem;opacity:.8}.lv-jd-fila.pie .lv-jd-nota{margin-right:auto}
.lv-jd-momento{position:fixed;z-index:29;left:50%;transform:translateX(-50%);top:calc(130px + env(safe-area-inset-top,0px));width:max-content;max-width:min(440px,calc(100vw - 24px));display:flex;gap:12px;align-items:center;padding:12px 16px 12px 12px;border-radius:20px;background:rgba(250,246,234,.95);color:#1f3a33;box-shadow:0 8px 28px rgba(21,60,51,.25)}
.lv-jd-momento[hidden]{display:none}.lv-jd-momento img{width:92px;height:92px;flex:none;object-fit:cover;border-radius:12px}.lv-jd-momento time{font-size:.84rem;opacity:.75}.lv-jd-momento p{margin:2px 0 0;font-size:1.04rem;line-height:1.35}
body.lv-en-jardin :is(.lv-crear,.lv-mini,.inscription,.minimap,.rail,.lv-pasos){display:none!important}
.lv-jd-paisajes{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.lv-jd-p{min-height:92px;margin:0;padding:12px;border:0;border-radius:18px;display:flex;align-items:flex-end;font-weight:700;color:#12332b;cursor:pointer;width:100%;text-align:start}
.lv-jd-p.bosque{background:linear-gradient(#bfe3f0 0 38%,#7fae55 39% 62%,#a9c56a 63%)}.lv-jd-p.playa{background:linear-gradient(#bfe3f0 0 36%,#46aebf 37% 58%,#f0dcae 59%)}
.lv-jd-p.nieve{background:linear-gradient(#a9cdea 0 40%,#d3e1f2 41% 60%,#f8fbff 61%)}.lv-jd-p.casa{background:linear-gradient(#f4ead6 0 58%,#d0a675 59%)}`;
      document.head.append(css);
      Object.assign(E.jardin, { entrar, salir, editar, coger, colocar, mover, confirmar, traerCambios, activo: () => act });
    },
  });
})();
