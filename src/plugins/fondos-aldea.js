// Plugin: a aldea asolagada (la aldea bajo el encoro de Belesar)
// ------------------------------------------------------------------------------
// Se baja por una cuerda desde la presa a una aldea inventada que quedó bajo el agua, y se
// explora entera a tu aire: andando por el fondo o nadando, en todas direcciones, desde el
// pie de la presa hasta la garganta del río. Las ruinas son de verdad: se entra por la puerta,
// por una ventana, por un muro caído o por el tejado, y dentro hay muebles, faroles que se
// encienden al llegar y catorce recuerdos de la gente que vivía allí.
//
// Cómo funciona: el lugar es de E.lugares (motor de cuevas.js), pero en vez de rectángulos
// pisables lleva «libre», un objeto que el juego consulta en lv.deck():
//   suelo(p)   dónde queda de pie quien va a p: aparta de los muros y da la altura
//   puede(p)   si ahí se cabe
//   tapa(x,y,z) si ahí hay algo que tape la cámara
//   nadar(sube, dt, anda, f)  altura en cada fotograma: subir, bajar, flotar y posarse
//   peso       postura (0 andando, 1 nadando)
// El relieve es una rejilla de alturas y los muros son cajas giradas en una rejilla de 4 m.
// El contorno no es una pared: el valle sube hasta la superficie, y desde cualquier sitio se
// puede subir nadando y salir. La geometría va a trozos de 24 m que se dejan de dibujar lejos
// o a la espalda. Para subir y bajar: botones «Subir» y «Bajar», o Espacio y C en el teclado.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `fondos-aldea`,
    setup(E, ui = E.ui) {
      const T = E.three(),
        Lg = E.lugares,
        F = E.fondos;
      if (!T?.InstancedMesh || !Lg?.add || !F) return;
      const { Geo, rnd, lin, mixc, mulc } = Lg;
      const { surface, shafts, rope, fish, life, daylight, lifeRing, weeds, sstep } = F;
      const TAU = Math.PI * 2;
      const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);

      const RES = globalThis.__LV_RS?.res ?? -210,
        EX = 5643, // en el escalón de la coronación, a unos pasos de donde se llega con «Embalse de Belesar»
        EZ = 1043.5,
        TOP = 15, // la superficie del agua
        TECHO = TOP - 1.95, // hasta dónde suben los pies
        RAD = 0.3, // cuerpo del paseante
        PASO = 0.26, // escalón que se sube andando
        ALTO = 1.55; // lo que ocupa de alto
      const LIM = { x0: -74, z0: -22, x1: 88, z1: 128 };
      const O = { x: -2400, y: 1200, z: -1800 };

      // ================================================================ relieve
      const rioX = (z) => 27 + 3.5 * Math.sin(z * 0.05);
      const presaZ = (x) => -21.5 + ((x - 10) * (x - 10)) / 420; // cara de la presa, en arco
      const pads = []; // sitios llanos para los edificios: { x, z, hx, hz, c, s, y }
      function relieve(x, z) {
        const cauce = -6.4 * (1 - sstep(3.2, 10.5, Math.abs(x - rioX(z)))) * (1 - sstep(96, 120, z));
        const oeste = Math.max(0, -29 - x),
          este = Math.max(0, x - 49),
          sur = Math.max(0, z - 90);
        const centro = sstep(30, 40, Math.hypot(Math.max(0, Math.abs(x + 4) - 16), Math.max(0, Math.abs(z - 40) - 34)) + 30);
        let y = 0.0095 * oeste * oeste + 0.0135 * este * este + 0.0125 * sur * sur;
        y += centro * (0.35 * Math.sin(x * 0.17 + z * 0.09) + 0.3 * Math.sin(z * 0.23 - x * 0.12) + 0.25);
        y += cauce;
        for (const p of pads) {
          const ux = x - p.x,
            uz = z - p.z,
            d = Math.hypot(Math.max(Math.abs(ux * p.c - uz * p.s) - p.hx, 0), Math.max(Math.abs(uz * p.c + ux * p.s) - p.hz, 0));
          if (d < 7) y = p.y + (y - p.y) * sstep(3.3, 7, d);
        }
        return y;
      }
      let malla = null; // { S, nx, nz, H } alturas ya calculadas: lo que se ve es lo que se pisa
      function hacerMalla(q) {
        const S = q === 0 ? 3.2 : q === 1 ? 2.6 : 2.2,
          nx = Math.ceil((LIM.x1 - LIM.x0) / S),
          nz = Math.ceil((LIM.z1 - LIM.z0 + 4) / S),
          H = new Float32Array((nx + 1) * (nz + 1));
        for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) H[j * (nx + 1) + i] = relieve(LIM.x0 + i * S, LIM.z0 - 4 + j * S);
        malla = { S, nx, nz, H };
      }
      function terreno(x, z) {
        if (!malla) return relieve(x, z);
        const { S, nx, nz, H } = malla,
          u = clamp((x - LIM.x0) / S, 0, nx - 0.001),
          v = clamp((z - LIM.z0 + 4) / S, 0, nz - 0.001),
          i = Math.floor(u),
          j = Math.floor(v),
          fx = u - i,
          fz = v - j,
          k = j * (nx + 1) + i,
          a = H[k],
          b = H[k + 1],
          d = H[k + nx + 1],
          c = H[k + nx + 2];
        return fz > fx ? a + (c - d) * fx + (d - a) * fz : a + (b - a) * fx + (c - b) * fz;
      }

      // ================================================================ sólidos
      // cajas giradas { x, z, hx, hz, c, s, y0, y1, cam } en una rejilla de 4 m
      const CEL = 4;
      let solidos = [],
        rejilla = new Map();
      const clave = (i, j) => i * 4096 + j;
      function solido(x, z, hx, hz, yaw, y0, y1, cam = !0) {
        const c = Math.cos(yaw),
          s = Math.sin(yaw),
          o = { x, z, hx, hz, c, s, y0, y1, cam, n: 0 },
          ex = Math.abs(c) * hx + Math.abs(s) * hz + 0.6,
          ez = Math.abs(s) * hx + Math.abs(c) * hz + 0.6;
        solidos.push(o);
        for (let i = Math.floor((x - ex) / CEL); i <= Math.floor((x + ex) / CEL); i++)
          for (let j = Math.floor((z - ez) / CEL); j <= Math.floor((z + ez) / CEL); j++) {
            const k = clave(i + 100, j + 100);
            rejilla.has(k) ? rejilla.get(k).push(o) : rejilla.set(k, [o]);
          }
        return o;
      }
      const NADA = [];
      const cerca = (x, z) => rejilla.get(clave(Math.floor(x / CEL) + 100, Math.floor(z / CEL) + 100)) ?? NADA;
      // suelo bajo (x, z) para quien tiene los pies a la altura y: relieve o lo alto de algo bajo
      function piso(x, z, y) {
        let f = terreno(x, z);
        for (const o of cerca(x, z)) {
          if (o.y1 <= f || o.y1 > y + PASO + 0.01) continue;
          const ux = x - o.x,
            uz = z - o.z;
          if (Math.abs(ux * o.c - uz * o.s) <= o.hx + 0.06 && Math.abs(uz * o.c + ux * o.s) <= o.hz + 0.06) f = o.y1;
        }
        return f;
      }
      // ¿choca un cuerpo de radio r con los pies a la altura y?
      const estorba = (o, y) => o.y1 > y + PASO + 0.01 && o.y0 < y + ALTO;
      const BAJO = -99;
      let tropiezo = BAJO; // altura de lo último con lo que se ha chocado, si es bajo
      function apartar(x, z, y, r = RAD) {
        for (let v = 0; v < 4; v++) {
          let hubo = !1;
          for (const o of cerca(x, z)) {
            if (!estorba(o, y)) continue;
            const ux = x - o.x,
              uz = z - o.z,
              a = ux * o.c - uz * o.s,
              b = uz * o.c + ux * o.s,
              qa = clamp(a, -o.hx, o.hx),
              qb = clamp(b, -o.hz, o.hz);
            let da = a - qa,
              db = b - qb,
              d = Math.hypot(da, db);
            if (d >= r) continue;
            let na, nb;
            if (d > 1e-5) ((na = qa + (da / d) * r), (nb = qb + (db / d) * r));
            else {
              // dentro de la caja: se sale por el lado más cercano
              const pa = o.hx - Math.abs(a),
                pb = o.hz - Math.abs(b);
              pa < pb ? ((na = (a < 0 ? -1 : 1) * (o.hx + r)), (nb = b)) : ((na = a), (nb = (b < 0 ? -1 : 1) * (o.hz + r)));
            }
            ((x = o.x + na * o.c + nb * o.s), (z = o.z - na * o.s + nb * o.c), (hubo = !0));
            o.y1 - y < 1.5 && o.y1 > tropiezo && (tropiezo = o.y1);
          }
          if (!hubo) break;
        }
        return [x, z];
      }
      function libreEn(x, z, y, r = RAD) {
        for (const o of cerca(x, z)) {
          if (!estorba(o, y)) continue;
          const ux = x - o.x,
            uz = z - o.z,
            da = Math.max(Math.abs(ux * o.c - uz * o.s) - o.hx, 0),
            db = Math.max(Math.abs(uz * o.c + ux * o.s) - o.hz, 0);
          if (da * da + db * db < (r - 0.02) * (r - 0.02)) return !1;
        }
        return !0;
      }
      // lo más arriba que caben los pies en (x, z) sin dar con la cabeza
      function cielo(x, z, y) {
        let t = TECHO;
        for (const o of cerca(x, z)) {
          if (o.y0 < y + ALTO - 0.3 || o.y0 - ALTO - 0.05 >= t) continue;
          const ux = x - o.x,
            uz = z - o.z;
          if (Math.abs(ux * o.c - uz * o.s) < o.hx + 0.2 && Math.abs(uz * o.c + ux * o.s) < o.hz + 0.2) t = o.y0 - ALTO - 0.05;
        }
        return t;
      }
      const enLimites = (x, z) => x > LIM.x0 + 1 && x < LIM.x1 - 1 && z > presaZ(x) + 0.7 && z < LIM.z1 - 1;

      // ================================================================ andar y nadar
      const agua = { vy: 0, flota: !1, alto: 0, parado: 0, reloj: 0, impulso: 0, lx: 0, lz: 0, salto: BAJO };
      // cámara: distancia a la que ya no se acerca más, cuánto sube o baja la mirada y hueco abierto en los muros
      const CERCA = 3.1,
        SUBE = [0.16, 0.32, 0.48, 0.64, 0.8, 0.96],
        BAJA = [-0.12, -0.24, -0.36, -0.5, -0.7, -0.9, -1.1],
        VD = new T.Vector3(),
        ver = new T.Vector3(), // el paseante
        abre = { value: 0 }; // cuánto se abre el hueco
      let alza = 0;
      // lo que nunca se atraviesa con la cámara: el fondo, la presa y la superficie
      const macizo = (wx, wy, wz) => wy - O.y > TOP - 0.3 || wy - O.y < terreno(wx - O.x, wz - O.z) + 0.2 || wz - O.z < presaZ(wx - O.x) + 0.3;
      // en el material de la aldea: el hueco redondo delante del paseante y lo que roza la cámara, difuminados
      function conHueco(ctx) {
        ((ctx.U.uVer = { value: ver }), (ctx.U.uAbre = abre));
        ctx.mat.fragmentShader = ctx.mat.fragmentShader.replace(
          `void main(){`,
          `uniform vec3 uVer;uniform float uAbre;
          void hueco(){
            vec3 r=vW-cameraPosition;
            float q=(uAbre<0.||(vN.y>.5&&vW.y<cameraPosition.y))?0.:1.-smoothstep(.5,.68,length(r));
            if(uAbre>.01&&!(vN.y>.6&&vW.y<uVer.y-.8)){
              vec3 e=uVer-cameraPosition;
              float t=dot(r,e)/dot(e,e);
              if(t>0.&&t<.95){
                float d=length(r-e*t)/max(t,.02),R=2.35*uAbre;
                q=max(q,(1.-smoothstep(R*.86,R,d))*(1.-smoothstep(.82,.95,t)));
              }
            }
            if(q>0.&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))<q)discard;
          }
          void main(){hueco();`,
        );
      }
      const libre = {
        cam: null,
        peso: 0,
        suelo(e) {
          let x = e.x - O.x,
            z = e.z - O.z,
            y = Number.isFinite(e.y) ? clamp(e.y - O.y, -9, TECHO) : 0;
          x = clamp(x, LIM.x0 + 1.1, LIM.x1 - 1.1);
          z = clamp(z, presaZ(x) + 0.8, LIM.z1 - 1.1);
          [x, z] = apartar(x, z, y);
          const f = piso(x, z, y);
          // cuesta: se pisa; si el fondo queda más abajo, se sigue a la misma altura y ya se baja
          return new T.Vector3(O.x + x, O.y + (f > y - 0.3 && !agua.flota ? f : Math.max(f, y)), O.z + z);
        },
        puede(e) {
          const x = e.x - O.x,
            z = e.z - O.z,
            y = e.y - O.y;
          return enLimites(x, z) && y <= TECHO + 0.01 && libreEn(x, z, y);
        },
        tapa(wx, wy, wz) {
          const x = wx - O.x,
            y = wy - O.y,
            z = wz - O.z;
          if (y > TOP - 0.3 || y < terreno(x, z) + 0.2 || z < presaZ(x) + 0.3) return !0;
          for (const o of cerca(x, z)) {
            if (!o.cam || y < o.y0 - 0.12 || y > o.y1 + 0.12) continue;
            const ux = x - o.x,
              uz = z - o.z;
            if (Math.abs(ux * o.c - uz * o.s) < o.hx + 0.14 && Math.abs(uz * o.c + ux * o.s) < o.hz + 0.14) return !0;
          }
          return !1;
        },
        // ¿hay algo sólido ahí, aunque la cámara lo pueda cruzar (muebles, tablas)?
        hay(wx, wy, wz) {
          const x = wx - O.x,
            y = wy - O.y,
            z = wz - O.z;
          for (const o of cerca(x, z)) {
            if (y < o.y0 || y > o.y1) continue;
            const ux = x - o.x,
              uz = z - o.z;
            if (Math.abs(ux * o.c - uz * o.s) < o.hx && Math.abs(uz * o.c + ux * o.s) < o.hz) return !0;
          }
          return !1;
        },
        // La cámara nunca se pega a la nuca: si un muro la frena, primero sube por encima (casas sin
        // techo) y, si no puede, se queda detrás del muro y se abre en él un hueco para ver al paseante.
        // «a» es la dirección de la mirada (se cambia aquí); devuelve la distancia.
        encuadre(f, i, a, P, o, d, dt, ya) {
          const M = Math.min(o, CERCA),
            dir = (t) => VD.copy(f.forward).multiplyScalar(-Math.cos(t)).addScaledVector(f.up, Math.sin(t)),
            rayo = (v, choca) => {
              for (let e = 0.15; e < o + 0.13; e += 0.146) if (choca(i.x + v.x * e, i.y + v.y * e, i.z + v.z * e)) return Math.max(0.12, e - 0.21);
              return o;
            };
          // flotando arriba del todo, la mirada baja un poco para no salirse del agua
          i.y > O.y + TOP - 1.1 && ((i.y = O.y + TOP - 1.1), (d = rayo(a, libre.tapa)));
          let q = 0;
          if (d < M - 0.05) {
            const gira = (choca, L) => L.find((t) => P + t <= 1.22 && rayo(dir(P + t), choca) >= M) ?? 0;
            q = gira(libre.tapa, SUBE) || (rayo(a, macizo) < M ? gira(macizo, SUBE) || gira(macizo, BAJA) : 0);
          }
          alza = ya ? q : alza + (q - alza) * (1 - Math.exp(-dt * (Math.abs(q) > Math.abs(alza) ? 7 : 2.2)));
          Math.abs(alza) < 0.004 && (alza = 0);
          alza && (a.copy(dir(P + alza)), (d = rayo(a, libre.tapa)));
          const fin = d < M ? Math.min(M, rayo(a, macizo)) : d,
            ve = ya ? fin : Math.min(fin, f.currentDistance + 0.3);
          // ¿hay algo entre el ojo y su espalda, a la altura de los hombros o de las rodillas?
          let tras = d < ve - 0.04;
          const ex = i.x + a.x * ve,
            ey = i.y + a.y * ve,
            ez = i.z + a.z * ve,
            bx = f.pos.x - f.forward.x * 0.36,
            bz = f.pos.z - f.forward.z * 0.36;
          for (const h of [1.35, 0.5])
            for (let e = 0.1, y = f.pos.y + h; e < 0.97 && !tras; e += 0.12 / ve) tras = libre.hay(bx + (ex - bx) * e, y + (ey - y) * e, bz + (ez - bz) * e);
          abre.value = ya ? +tras : abre.value + (+tras - abre.value) * (1 - Math.exp(-dt * (tras ? 14 : 6)));
          abre.value < 0.01 && !tras && (abre.value = 0);
          ver.set(f.pos.x, f.pos.y + 1.2, f.pos.z);
          return fin;
        },
        nadar(sube, dt, anda, f) {
          dt = Math.min(dt, 0.1);
          sube = clamp(sube + mano, -1, 1);
          const x = f.pos.x - O.x,
            z = f.pos.z - O.z;
          let y = f.pos.y - O.y;
          const calma = !!E.api?.lv?.calm?.(),
            fondo = piso(x, z, y);
          agua.reloj += dt;
          // Si se empuja contra algo bajo (un muro de finca, una mesa) o no se avanza, se pasa por encima.
          const avance = Math.hypot(x - agua.lx, z - agua.lz);
          ((agua.lx = x), (agua.lz = z));
          if (anda > 0.3 && avance < 0.4 * dt) {
            agua.parado += dt;
            agua.parado > 0.3 && tropiezo > y + PASO && (agua.salto = tropiezo + 0.05);
          } else agua.parado = 0;
          tropiezo = BAJO;
          if (agua.salto > y && anda > 0.3) sube = Math.max(sube, 0.85);
          else agua.salto = BAJO;
          if (agua.impulso > 0) ((agua.impulso -= dt), (sube = 1));
          sube > 0 && agua.salto === BAJO && (agua.flota = !0);
          const v = sube ? sube * 2.3 : agua.flota ? (calma ? 0 : 0.07 * Math.cos(agua.reloj * 1.3)) : y > fondo + 0.02 ? -1.5 : 0;
          agua.vy += (v - agua.vy) * (1 - Math.exp(-dt * 5));
          y += agua.vy * dt;
          const techo = cielo(x, z, f.pos.y - O.y);
          y > techo && ((y = Math.max(techo, fondo)), (agua.vy = Math.min(0, agua.vy)));
          if (y <= fondo + 0.02 && sube <= 0) ((y = fondo), (agua.vy = 0), (agua.flota = !1));
          y < fondo && (y = fondo);
          f.pos.y = O.y + y;
          agua.alto = y - fondo;
          // postura: brazos abiertos al nadar, con brazadas lentas si se avanza
          const nada = agua.alto > 0.3 ? (calma ? 0.7 : 0.6 + 0.3 * Math.sin(agua.reloj * (anda > 0.1 || sube ? 3.4 : 1.5))) : 0;
          libre.peso += (nada - libre.peso) * Math.min(1, dt * 6);
          libre.peso < 0.02 && !nada && (libre.peso = 0);
          camara(x, z, y, dt);
        },
        // zona para el rótulo: el edificio en el que se está o el sitio de la aldea
        zona(x, z, y) {
          for (const b of edificios) if (b.dentro(x, z, -0.1) && y < b.y + b.h + 2.5) return b;
          for (const s of SITIOS) if (Math.abs(x - s.x) < s.rx && Math.abs(z - s.z) < s.rz) return s;
          return FUERA;
        },
        // lo llama cuevas.js antes de lv.deck(): convierte el sitio pisable en todo el valle
        cubierta(o, R, at) {
          const cx = (LIM.x0 + LIM.x1) / 2,
            cz = (LIM.z0 + LIM.z1) / 2,
            [lx, lz] = at ?? [0, 0],
            x = R.cx + lx,
            z = R.cz + lz;
          Object.assign(o, { x: O.x + cx, z: O.z + cz, yaw: 0, hx: (LIM.x1 - LIM.x0) / 2, hz: (LIM.z1 - LIM.z0) / 2, at: [x - cx, z - cz], y: O.y + piso(x, z, 2) });
          o.room = { top: 40, pad: 1, eye: 1.85, far: 6.5, pitch: [-0.17, 1.1] };
          o.libre = libre;
          Object.assign(agua, { vy: 0, flota: !1, alto: 0, parado: 0, impulso: 0, salto: BAJO, lx: x, lz: z });
          libre.peso = 0;
          pic = -0.17;
          alza = abre.value = 0;
        },
      };
      // Dentro de una ruina la cámara mira más desde arriba (o se acerca, si hay techo).
      let pic = -0.17,
        lej = 6.5;
      function camara(x, z, y, dt) {
        const c = libre.cam;
        if (!c) return;
        let b = null;
        for (const e of edificios) if (e.dentro(x, z, 0.1) && y < e.y + e.h - 0.6) b = e;
        const p = b ? (b.mira ?? (b.techo > 0.5 ? 0.2 : clamp(0.74 + (b.h - 3) * 0.18, 0.66, 0.95))) : -0.17,
          l = b ? (b.techo > 0.5 ? 3.6 : 5) : 6.5,
          k = 1 - Math.exp(-dt * 2.6);
        ((pic += (p - pic) * k), (lej += (l - lej) * k));
        ((c.pitch[0] = pic), (c.pitch[1] = b?.techo > 0.5 ? 0.75 : 1.1), (c.far = lej));
      }

      // ================================================================ sitios y edificios
      let edificios = [];
      const ASIENTOS = [];
      (E.asientosDe ??= []).push(() => (aqui() ? ASIENTOS : []));
      const FUERA = { id: `val`, nombre: `El valle` };
      const SITIOS = [
        { id: `cuerda`, nombre: `Al pie de la cuerda`, x: 0, z: 0, rx: 6, rz: 5 },
        { id: `rua`, nombre: `Rúa da Fonte`, x: 0, z: 22, rx: 3, rz: 18.5 },
        { id: `praza`, nombre: `La plaza`, x: 1, z: 48, rx: 14, rz: 7.5 },
        { id: `carreiro`, nombre: `El callejón de atrás`, x: -14.5, z: 26, rx: 3.6, rz: 20 },
        { id: `ponte`, nombre: `El puente viejo`, x: 30, z: 46.5, rx: 12.5, rz: 2.6 },
        { id: `cauce`, nombre: `El cauce viejo`, x: 28, z: 40, rx: 9.5, rz: 62 },
        { id: `adro`, nombre: `El atrio`, x: 0, z: 70, rx: 13, rz: 14.5 },
        { id: `horreos`, nombre: `La eira de los hórreos`, x: -36, z: 32, rx: 9, rz: 11 },
        { id: `presa`, nombre: `Al pie de la presa`, x: 6, z: -14, rx: 60, rz: 9 },
        { id: `souto`, nombre: `El souto dormido`, x: 56, z: 78, rx: 14, rz: 13 },
        { id: `garganta`, nombre: `La garganta`, x: 26, z: 108, rx: 30, rz: 18 },
      ];

      // ---------------------------------------------------------------- recuerdos
      // Catorce cosas de quienes vivían aquí (todo inventado). Se guardan en este equipo.
      const RECUERDOS = {
        pescador: `Un flotador de corcho con un nombre tallado: «Para Tino, que pesca siestas».`,
        taberna: `El cuaderno de cuentas. Casi todas las deudas están tachadas y pone «olvidado».`,
        costureira: `Una caja de botones y un abrigo pequeñito a medio coser. Era para un perro.`,
        forno: `La pala del pan, con la marca de cada familia. Así sabían de quién era cada hogaza.`,
        lareira: `El cuenco del gato, en el sitio más caliente de la casa. Nadie lo movió nunca.`,
        escola: `La última lección sigue en la pizarra: «Mañana, excursión al río. Traed merienda».`,
        balcon: `Un baúl con cartas atadas. La última dice: «Nos vamos a la casa nueva. Desde aquí se ve el agua».`,
        adega: `Una botella con etiqueta escrita a mano: «Para el día que volvamos a juntarnos todos».`,
        ferraria: `Una herradura de la suerte, recién hecha y sin clavar.`,
        corte: `La caseta de Careto. En la tabla pone «buen perro», dos veces.`,
        campanario: `La cuerda de la campana, gastada por muchas manos.`,
        pazo: `Un retrato de toda la familia. El perro sale en el mejor sitio.`,
        muino: `Una piedra de moler con una fecha, 1788, y la huella de una gallina.`,
        barca: `Una barca con el nombre pintado en la proa: «Boa volta».`,
      };
      const NREC = Object.keys(RECUERDOS).length;
      let hallados = new Set(E.storage.get(`aldea:recuerdos`, []).filter((k) => RECUERDOS[k]));
      let puestos = []; // { id, x, y, z, malla, luz }
      let faroles = []; // { x, y, z, malla, luz, b, k }
      let fiesta = 0;

      function hallar(p, { say, snd, lv }) {
        const nuevo = !hallados.has(p.id);
        if (nuevo) {
          hallados.add(p.id);
          E.storage.set(`aldea:recuerdos`, [...hallados]);
          lv?.gesture?.(`flower`);
          [523, 659, 784].forEach((f, i) => snd.blip({ f0: f, f1: f * 0.998, dur: 1.4, vol: 0.02, verb: 1.1, lp: 2200, delay: i * 0.14 }));
        }
        const n = hallados.size;
        say(nuevo ? `${RECUERDOS[p.id]} (${n} de ${NREC} recuerdos)` : RECUERDOS[p.id]);
        if (nuevo && n === NREC) {
          fiesta = 1;
          setTimeout(() => {
            if (Lg.id !== `aldea`) return;
            snd.bell(0.05, 174);
            say(`Has encontrado todos los recuerdos. Por un rato, la aldea vuelve a tener las luces encendidas.`);
          }, 5200);
        }
      }

      // ================================================================ definición del lugar
      const texto = (s) => (_, { say }) => say(s);
      let rueda = null,
        campana = null;
      const def = {
        id: `aldea`,
        nombre: `A aldea asolagada`,
        abierto: !0,
        libre,
        origen: O,
        salas: [{ id: `cuerda`, nombre: `Al pie de la cuerda`, x: 0, z: 0, rx: 4, rz: 4, h: TOP, pisable: [0, 0, 2.5, 2.5, 0] }],
        tuneles: [],
        luces: [],
        ambiente: { niebla: `#1f5058`, densidad: 0.034, ambiente: `#33555a`, cielo: `#5a9a98`, farol: [0.8, 0.85, 0.8, 4.5], luzPaseante: `#d8f0ea`, fuerzaPaseante: 1.5, relleno: `#7fb4b8` },
        get sinVolar() {
          agua.impulso = 0.9;
          return ui?.button ? `Bajo el agua se nada: mantén pulsado «Subir» o «Bajar».` : `Bajo el agua se nada: Espacio sube y C baja.`;
        },
        pasadizo: null,
        sonido: { rumor: [300, 0.11], respira: !0, eco: 0.35, burbujas: !0, piedras: !0, campana: [28, 55, 0.014] },
        entrada: {
          x: EX,
          z: EZ,
          radio: 5.5,
          puesto: [5644, 1046],
          etiqueta: `Bajar a la aldea asolagada`,
          dibujar(g, k) {
            const { ground, lin: L0 } = k;
            // poste con argolla, cartel y una boya amarilla en el agua delante de la presa
            const y = ground(EX, EZ);
            g.tube([EX, y - 0.2, EZ], [EX, y + 1.1, EZ], 0.09, 0.08, 6, L0(`#6a6e70`));
            g.tube([EX, y + 1.05, EZ], [EX + 0.2, y + 1.05, EZ - 0.1], 0.03, 0.03, 4, L0(`#c9b68a`));
            g.tube([EX, y + 1.1, EZ], [EX, y + 1.9, EZ], 0.07, 0.06, 6, L0(`#6a6e70`));
            lifeRing(g, EX, y + 1.45, EZ + 0.12, 0, L0);
            let bx = EX,
              bz = EZ;
            for (let d = 4; d < 80; d += 2)
              if (k.wet?.(EX, EZ - d) || ground(EX, EZ - d) < RES - 0.4) {
                bz = EZ - d - 7;
                break;
              }
            g.rock(bx, RES - 0.25, bz, 0.55, 0.55, 4, L0(`#f2a93b`));
            g.tube([bx, RES + 0.3, bz], [bx, RES + 1.2, bz], 0.04, 0.03, 4, L0(`#f2a93b`));
            // la cuerda de la boya hasta el poste
            g.tube([bx, RES + 0.1, bz], [EX + 0.2, y + 1.05, EZ - 0.1], 0.025, 0.025, 3, L0(`#c9b68a`));
            const sx = EX + 3.2,
              sz = EZ + 2.4,
              sy = ground(sx, sz);
            const lb = k.label(`A aldea asolagada`, `Bajo el agua · andando o a nado`, 1.25);
            lb.position.set(sx, sy + 1.3, sz);
            g.tube([sx, sy - 0.2, sz], [sx, sy + 1.1, sz], 0.06, 0.05, 6, L0(`#5d3d24`));
            k.group.add(lb);
          },
        },
        llegada: { rect: `cuerda`, at: [0, 0.4], cara: 0 },
        salida: { x: 2.4, z: 0, radio: 2.3, etiqueta: `Subir a la superficie` },
        bienvenida: `Aquí había una aldea antes de que llegara el agua. Anda o nada a tu aire: puedes entrar en todas las ruinas.`,
        vuelta: `De nuevo en la aldea asolagada.`,
        despedida: `Sales del agua, otra vez en la presa.`,
        acciones: [],
        construir,
      };

      // ================================================================ construcción
      // Dos capas a trozos: la obra (muros, tejados, fondo) se ve de lejos; los muebles y las algas,
      // que quedan dentro o a ras de suelo, solo de cerca.
      let geos = null, // trozos de 24 m
        ctxA = null,
        menudo = 0; // 1 mientras se amuebla
      const G = (x, z, capa = menudo) => {
        const k = capa * 4096 + Math.floor((x + 96) / 24) * 64 + Math.floor((z + 72) / 24);
        geos.has(k) || geos.set(k, Object.assign(new Geo(), { capa }));
        return geos.get(k);
      };
      const obra = (f) => {
        const m = menudo;
        ((menudo = 0), f(), (menudo = m));
      };
      const matas = (x, z, ...a) => weeds(G(x, z, 1), ...a);
      const gran = [`#8b8f82`, `#7c8076`, `#979b8c`, `#71766c`, `#84887a`, `#9da08f`].map(lin),
        limo = [`#5f7a5a`, `#6b8560`, `#53704f`].map(lin),
        alga = [`#4f7a3e`, `#5d8c44`, `#3f6a38`, `#6c9a4a`].map(lin),
        lousa = [`#3f4a4c`, `#48555a`, `#364246`, `#505c5e`].map(lin),
        madera = [`#6b4f36`, `#5a4230`, `#7a5c40`].map(lin),
        hierro = lin(`#4a4340`),
        cobre = lin(`#8a6a3c`),
        cal = lin(`#c9c6b4`),
        mortero = lin(`#585c52`);

      // cara orientada hacia N (para no depender del orden de los vértices)
      function cara(g, a, b, c, d, nx, ny, nz, col, glow) {
        const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
          e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
          k = (e1[1] * e2[2] - e1[2] * e2[1]) * nx + (e1[2] * e2[0] - e1[0] * e2[2]) * ny + (e1[0] * e2[1] - e1[1] * e2[0]) * nz;
        k > 0 ? g.quad(a, b, c, d, col, glow) : g.quad(a, d, c, b, col, glow);
      }

      // Muro de sillería de A a B: hiladas de piedras trabadas, con huecos y coronación rota.
      // op: huecos [{ c, w, y0, y1 }] (c = metros desde A), ruina 0..1, pico (piñón), brecha { c, w, y }
      function muro(A, B, y, h, op = {}) {
        const L = Math.hypot(B[0] - A[0], B[1] - A[1]);
        if (L < 0.3) return;
        const ux = (B[0] - A[0]) / L,
          uz = (B[1] - A[1]) / L,
          nx = -uz,
          nz = ux,
          yaw = Math.atan2(-uz, ux),
          gr = op.grosor ?? 0.27,
          q = ctxA.q,
          cw = q === 0 ? 1.15 : q === 1 ? 0.85 : 0.72,
          ch = q === 0 ? 0.62 : 0.46,
          rr = rnd(op.semilla ?? Math.round(A[0] * 31 + A[1] * 17 + B[0])),
          f1 = rr() * 9,
          ru = op.ruina ?? 0.35,
          hu = op.huecos ?? [],
          tinte = op.color ?? null,
          g = G((A[0] + B[0]) / 2, (A[1] + B[1]) / 2);
        const alto = (s) => {
          let k = h * (1 - ru * clamp(0.5 + 0.38 * Math.sin(s * 0.75 + f1) + 0.22 * Math.sin(s * 1.9 + f1 * 2)));
          op.pico && (k += op.pico * (1 - Math.abs((2 * s) / L - 1)) * (ru > 0.5 ? 0.45 : 1));
          for (const o of hu) if (Math.abs(s - o.c) < o.w / 2 + 0.5 && !o.roto) k = Math.max(k, Math.min(h, o.y1 + 0.55));
          if (op.brecha) k = Math.min(k, op.brecha.y + Math.max(0, Math.abs(s - op.brecha.c) - op.brecha.w / 2) * 1.6);
          return Math.max(0.25, k);
        };
        const enHueco = (s, yy) => hu.some((o) => Math.abs(s - o.c) < o.w / 2 && yy > o.y0 && yy < o.y1);
        // tramos entre bordes de huecos
        const cortes = [0, L];
        for (const o of hu) cortes.push(clamp(o.c - o.w / 2, 0, L), clamp(o.c + o.w / 2, 0, L));
        cortes.sort((a, b) => a - b);
        const filas = Math.ceil((h + (op.pico ?? 0)) / ch),
          P = (s, d, yy) => [A[0] + ux * s + nx * d, y + yy, A[1] + uz * s + nz * d];
        const filasP = [];
        for (let j = 0; j < filas; j++) {
          const fila = [];
          for (let t = 0; t + 1 < cortes.length; t++) {
            const a = cortes[t],
              b = cortes[t + 1];
            if (b - a < 0.05) continue;
            const n = Math.max(1, Math.round((b - a) / cw)),
              bs = [a];
            for (let i = j % 2 ? 0.5 : 1; i < n; i++) bs.push(a + ((b - a) * i) / n);
            bs.push(b);
            for (let i = 0; i + 1 < bs.length; i++) {
              const m = (bs[i] + bs[i + 1]) / 2,
                yy = (j + 0.5) * ch;
              fila.push([bs[i], bs[i + 1], yy < alto(m) + (rr() - 0.5) * 0.25 * ru && !enHueco(m, yy)]);
            }
          }
          filasP.push(fila);
        }
        for (let j = 0; j < filas; j++) {
          const fila = filasP[j],
            sobre = filasP[j + 1],
            y0 = j * ch,
            y1 = y0 + ch;
          for (let i = 0; i < fila.length; i++) {
            const [a, b, hay] = fila[i];
            if (!hay) continue;
            const o = gr + (rr() - 0.4) * 0.055;
            let col = mulc(tinte && rr() < 0.8 ? tinte : gran[(rr() * 6) | 0], 0.86 + rr() * 0.22);
            j === 0 && (col = mixc(col, limo[2], 0.35));
            const libreArriba = !sobre || sobre.some((p) => !p[2] && p[0] < b - 0.02 && p[1] > a + 0.02);
            cara(g, P(a, o, y0), P(b, o, y0), P(b, o, y1), P(a, o, y1), nx, 0, nz, col);
            cara(g, P(a, -o, y0), P(b, -o, y0), P(b, -o, y1), P(a, -o, y1), -nx, 0, -nz, mulc(col, 0.95));
            if (libreArriba) cara(g, P(a, o, y1), P(b, o, y1), P(b, -o, y1), P(a, -o, y1), 0, 1, 0, rr() < 0.45 ? limo[(rr() * 3) | 0] : mulc(col, 1.06));
            fila[i - 1]?.[2] || cara(g, P(a, o, y0), P(a, -o, y0), P(a, -o, y1), P(a, o, y1), -ux, 0, -uz, mulc(col, 0.8));
            fila[i + 1]?.[2] || cara(g, P(b, o, y0), P(b, -o, y0), P(b, -o, y1), P(b, o, y1), ux, 0, uz, mulc(col, 0.8));
            if (j > 0) {
              const m = (a + b) / 2;
              enHueco(m, y0 - 0.1) && cara(g, P(a, o, y0), P(b, o, y0), P(b, -o, y0), P(a, -o, y0), 0, -1, 0, mulc(col, 0.6));
            }
          }
          // mortero: un fondo oscuro tras las piedras, para que no se vea a través de las juntas
          for (let i = 0; i < fila.length; i++) {
            if (!fila[i][2]) continue;
            const a = fila[i][0];
            while (fila[i + 1]?.[2]) i++;
            const b = fila[i][1],
              m = gr - 0.055;
            for (const e of [-1, 1]) cara(g, P(a, e * m, y0), P(b, e * m, y0), P(b, e * m, y1), P(a, e * m, y1), nx * e, 0, nz * e, mortero);
          }
        }
        // dinteles y jambas
        for (const o of hu) {
          if (o.roto) continue;
          const [x, , z] = P(o.c, 0, 0);
          g.box(x, y + o.y1 + 0.13, z, o.w / 2 + 0.28, 0.16, gr + 0.07, yaw, gran[5]);
          o.y0 > 0.2 && g.box(x, y + o.y0, z, o.w / 2 + 0.16, 0.07, gr + 0.1, yaw, gran[2]);
        }
        // algas en lo alto y al pie
        for (let i = 0; i < L / (q ? 2.2 : 4); i++) {
          const s = rr() * L,
            [x, , z] = P(s, gr + 0.12, 0);
          if (!enHueco(s, 0.3)) matas(x, z, rr, x, z, y, 3, 0.7, alga);
          if (rr() < 0.5) weeds(G(x, z, 1), rr, ...((p) => [p[0], p[2]])(P(s, 0, 0)), y + Math.floor(alto(s) / ch) * ch, 3, 0.5, alga);
        }
        // lo que choca: tramos de 1,2 m
        const sc = cortes.slice();
        for (let s = 1.2; s < L; s += 1.2) sc.push(s);
        sc.sort((a, b) => a - b);
        for (let i = 0; i + 1 < sc.length; i++) {
          const a = sc[i],
            b = sc[i + 1];
          if (b - a < 0.02) continue;
          const m = (a + b) / 2,
            t = alto(m),
            [x, , z] = P(m, 0, 0),
            hb = (b - a) / 2 + 0.01;
          let y0 = -0.5;
          for (const o of hu.filter((o) => Math.abs(m - o.c) < o.w / 2).sort((a, b) => a.y0 - b.y0)) {
            o.y0 > 0.05 && solido(x, z, hb, gr, yaw, y + y0, y + Math.min(t, o.y0));
            y0 = o.y1;
          }
          t > y0 + 0.1 && solido(x, z, hb, gr, yaw, y + y0, y + t);
        }
      }

      // Edificio: cuatro muros en su propio giro, con puerta, ventanas, tejado y lo de dentro.
      // La fachada (lado 0) mira a -z propio; 1 derecha, 2 detrás, 3 izquierda.
      function casa(o) {
        const yaw = o.yaw ?? 0,
          c = Math.cos(yaw),
          s = Math.sin(yaw),
          { x: cx, z: cz, w, d } = o,
          y = o.y ?? 0,
          h = o.h ?? 3,
          rr = rnd(o.semilla ?? 7);
        const P = (lx, lz) => [cx + lx * c + lz * s, cz - lx * s + lz * c];
        const b = {
          id: o.id,
          nombre: o.nombre,
          x: cx,
          z: cz,
          w,
          d,
          yaw,
          y,
          h,
          techo: o.techo ?? 0,
          mira: o.mira, // inclinación de la cámara dentro, si no vale la normal
          P,
          rr,
          puerta: null,
          dentro(x, z, m = 0) {
            const ux = x - cx,
              uz = z - cz;
            return Math.abs(ux * c - uz * s) < w / 2 + m && Math.abs(uz * c + ux * s) < d / 2 + m;
          },
          // piezas en coordenadas propias
          caja(lx, ly, lz, hx, hy, hz, dy, col, glow) {
            const [x, z] = P(lx, lz);
            G(x, z).box(x, y + ly, z, hx, hy, hz, yaw + (dy ?? 0), col, glow);
          },
          tubo(a, e, r0, r1, n, col, glow) {
            const [x0, z0] = P(a[0], a[2]),
              [x1, z1] = P(e[0], e[2]);
            G(x0, z0).tube([x0, y + a[1], z0], [x1, y + e[1], z1], r0, r1, n, col, col, glow);
          },
          piedra(lx, ly, lz, r, sy, k, col, glow) {
            const [x, z] = P(lx, lz);
            G(x, z).rock(x, y + ly, z, r, sy, k, col, glow);
          },
          disco(lx, ly, lz, rx, rz, n, col) {
            const [x, z] = P(lx, lz);
            G(x, z).disk(x, y + ly, z, rx, rz, n, col);
          },
          choca(lx, lz, hx, hz, y0, y1, dy = 0, cam = !1) {
            const [x, z] = P(lx, lz);
            solido(x, z, hx, hz, yaw + dy, y + y0, y + y1, cam);
          },
          // caja que además choca
          mueble(lx, lz, hx, hz, y0, y1, col, dy = 0) {
            b.caja(lx, (y0 + y1) / 2, lz, hx, (y1 - y0) / 2, hz, dy, col);
            b.choca(lx, lz, hx, hz, y0, y1, dy);
          },
          hierbas(lx, lz, n = 5, a = 0.8) {
            const [x, z] = P(lx, lz);
            matas(x, z, rr, x, z, y, n, a, alga);
          },
          mesa(lx, lz, hx, hz, alto = 0.78, dy = 0, col = madera[2]) {
            b.caja(lx, alto, lz, hx, 0.05, hz, dy, col);
            const cc = Math.cos(dy),
              ss = Math.sin(dy);
            for (const [a, e] of [
              [-1, -1],
              [1, -1],
              [1, 1],
              [-1, 1],
            ]) {
              const mx = a * (hx - 0.1),
                mz = e * (hz - 0.08);
              b.caja(lx + mx * cc + mz * ss, alto / 2, lz - mx * ss + mz * cc, 0.05, alto / 2, 0.05, dy, madera[1]);
            }
            b.choca(lx, lz, hx, hz, 0, alto + 0.05, dy);
          },
          banco(lx, lz, hx, dy = 0, col = madera[0]) {
            b.caja(lx, 0.42, lz, hx, 0.05, 0.18, dy, col);
            const cc = Math.cos(dy),
              ss = Math.sin(dy);
            for (const e of [-1, 1]) b.caja(lx + e * (hx - 0.15) * cc, 0.2, lz - e * (hx - 0.15) * ss, 0.06, 0.2, 0.15, dy, madera[1]);
            // sitios para sentarse (sentarse.js)
            for (const e of hx > 0.75 ? [-0.45, 0.45] : [0]) {
              const [x, z] = P(lx + e * cc, lz - e * ss),
                [x1, z1] = P(lx + e * cc + ss, lz - e * ss + cc);
              ASIENTOS.push({ x: O.x + x, y: O.y + (b.y ?? 0) + 0.47, z: O.z + z, yaw: Math.atan2(x1 - x, z1 - z), kind: `banco`, side: 1 });
            }
            b.choca(lx, lz, hx, 0.18, 0, 0.47, dy);
          },
          barrica(lx, lz, r = 0.42, a = 1.05) {
            b.tubo([lx, 0, lz], [lx, a / 2, lz], r * 0.84, r, 9, madera[2]);
            b.tubo([lx, a / 2, lz], [lx, a, lz], r, r * 0.84, 9, madera[0]);
            b.disco(lx, a + 0.005, lz, r * 0.82, r * 0.82, 9, madera[1]);
            for (const k of [0.25, 0.75]) b.tubo([lx, a * k - 0.03, lz], [lx, a * k + 0.03, lz], r * 0.97, r * 0.97, 9, hierro);
            b.choca(lx, lz, r * 0.85, r * 0.85, 0, a);
          },
          recuerdo(id, lx, ly, lz) {
            const [x, z] = P(lx, lz);
            recuerdo(id, x, y + ly, z);
          },
          farol(lx, ly, lz) {
            const [x, z] = P(lx, lz);
            farol(b, x, y + ly, z);
          },
        };
        edificios.push(b);
        const X = w / 2,
          Z = d / 2,
          lados = [
            [-X, -Z, X, -Z],
            [X, -Z, X, Z],
            [X, Z, -X, Z],
            [-X, Z, -X, -Z],
          ];
        const pend = o.pend ?? 0.55,
          sube = (Z + 0.35) * pend;
        lados.forEach(([ax, az, bx, bz], i) => {
          const L = Math.hypot(bx - ax, bz - az),
            hu = [];
          for (const p of o.puertas ?? [[0, 0]]) p[0] === i && hu.push({ c: L / 2 + p[1], w: p[2] ?? 1.6, y0: p[4] ?? -1, y1: p[3] ?? 2.35 });
          for (const v of o.ventanas ?? []) v[0] === i && hu.push({ c: L / 2 + v[1], w: v[2] ?? 1.1, y0: v[3] ?? 1.05, y1: v[4] ?? 2.25 });
          const br = o.brecha?.[0] === i ? { c: L / 2 + o.brecha[1], w: o.brecha[2], y: o.brecha[3] ?? 0.2 } : null;
          muro(P(ax, az), P(bx, bz), y, h, { huecos: hu, ruina: o.techo > 0.5 ? 0.04 : o.ruina ?? 0.45, pico: i % 2 ? sube * 0.95 : 0, brecha: br, semilla: (o.semilla ?? 7) * 11 + i, color: o.color });
          if (br) {
            // las piedras del muro caído, por fuera
            const ox = (bz - az) / L,
              oz = -(bx - ax) / L;
            for (let k = 0; k < 9; k++) {
              const t = br.c + (rr() - 0.5) * br.w * 1.5,
                e = 0.5 + rr() * 1.5;
              b.piedra(ax + ((bx - ax) * t) / L + ox * e, 0, az + ((bz - az) * t) / L + oz * e, 0.18 + rr() * 0.22, 0.2, k + 3, gran[k % 6]);
            }
          }
          for (const p of o.puertas ?? [[0, 0]])
            if (p[0] === i && !b.puerta) {
              const t = (L / 2 + p[1]) / L,
                ox = (bz - az) / L,
                oz = -(bx - ax) / L,
                mx = ax + (bx - ax) * t,
                mz = az + (bz - az) * t;
              b.puerta = { fuera: P(mx + ox * 1.3, mz + oz * 1.3), dentro: P(mx - ox * 1.3, mz - oz * 1.3) };
            }
        });
        // suelo de losas, tablas o tierra
        const base = { piedra: [gran[1], gran[4]], madera: [madera[0], madera[2]], tierra: [lin(`#6b6350`), lin(`#5d5a48`)] }[o.suelo ?? `piedra`],
          g = G(cx, cz, 1),
          nx = Math.round(w / (o.suelo === `madera` ? 0.6 : 1.1)),
          nz = o.suelo === `madera` ? 2 : Math.round(d / 1.1);
        for (let i = 0; i < nx; i++)
          for (let j = 0; j < nz; j++) {
            const p = (a, e) => {
              const [x, z] = P(-X + (w * a) / nx, -Z + (d * e) / nz);
              return [x, y + 0.04, z];
            };
            if (rr() < 0.07) continue;
            cara(g, p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1), 0, 1, 0, mulc(mixc(base[0], base[1], rr()), 0.82 + rr() * 0.25));
          }
        // tejado de lousa por hiladas; donde falta, se entra nadando
        if (b.techo > 0) {
          const n = 4,
            paso = (Z + 0.35) / n,
            m = Math.max(3, Math.round((w + 0.5) / 1.15)),
            ancho = (w + 0.5) / m;
          for (const lado of [-1, 1])
            for (let k = 0; k < n; k++) {
              const lz = lado * (Z + 0.35 - paso * (k + 0.5)),
                yy = h + 0.08 + ((k + 0.5) / n) * sube;
              for (let i = 0; i < m; i++) {
                const hueco = o.agujero && Math.hypot((-(w + 0.5) / 2 + ancho * (i + 0.5) - o.agujero[0]) / o.agujero[2], (lz - o.agujero[1]) / o.agujero[2]) < 1;
                if (hueco || (b.techo < 0.95 && rr() > b.techo + 0.25 * (1 - k / n))) continue;
                const lx = -(w + 0.5) / 2 + ancho * (i + 0.5);
                b.caja(lx, yy, lz, ancho / 2 + 0.02, 0.07, paso / 2 + 0.09, 0, mixc(lousa[(rr() * 4) | 0], limo[0], rr() * 0.35));
                b.choca(lx, lz, ancho / 2 + 0.02, paso / 2 + 0.09, yy - 0.07, yy + 0.07, 0, !0);
              }
            }
          // cumio y vigas
          b.tubo([-X, h + sube - 0.05, 0], [X, h + sube - 0.05, 0], 0.11, 0.11, 6, madera[1]);
          for (let i = 1; i < 4; i++) {
            const lx = -X + (w * i) / 4;
            b.tubo([lx, h - 0.02, -Z], [lx, h - 0.02, Z], 0.1, 0.1, 6, madera[1]);
          }
        } else if (o.vigas !== 0) {
          // vigas caídas, apoyadas en el muro
          for (let i = 0; i < (o.vigas ?? 2); i++) {
            const sx = i % 2 ? 1 : -1,
              lz = (rr() - 0.5) * (d - 2.4);
            b.tubo([sx * (X - 0.35), 0.1, lz + 0.8], [sx * (X - 0.05), h * 0.85, lz - 0.3], 0.1, 0.08, 6, madera[1]);
          }
        }
        for (const [sx, sz] of [
          [-1, 1],
          [1, 1],
        ])
          b.hierbas(sx * (X - 0.5), sz * (Z - 0.5), 4, 0.7);
        menudo = 1;
        o.interior?.(b);
        menudo = 0;
        return b;
      }

      // ---------------------------------------------------------------- recuerdos y faroles
      let chispaG = null;
      function chispa() {
        if (!chispaG) {
          const g = new Geo();
          g.cone(0, 0, 0, 0.17, 0.09, 6, lin(`#ffe2a0`), lin(`#fff6d8`), 1.4);
          g.cone(0, 0, 0, -0.17, 0.09, 6, lin(`#ffd27a`), lin(`#fff0c0`), 1.4);
          chispaG = g.geometry();
        }
        return chispaG;
      }
      function recuerdo(id, x, y, z) {
        const m = new T.Mesh(chispa(), ctxA.mat);
        m.position.set(x, y + 0.45, z);
        ctxA.root.add(m);
        const luz = { x, y: y + 0.5, z, color: `#ffd890`, r: 2.6, k: 0.5 };
        ctxA.lights.push(luz);
        puestos.push({ id, x, y, z, malla: m, luz });
      }
      function farol(b, x, y, z) {
        const g = G(x, z);
        g.box(x, y + 0.2, z, 0.12, 0.02, 0.12, 0, hierro);
        g.box(x, y - 0.17, z, 0.1, 0.02, 0.1, 0, hierro);
        for (const [a, e] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ])
          g.box(x + a * 0.09, y + 0.02, z + e * 0.09, 0.012, 0.18, 0.012, 0, hierro);
        const gl = new Geo();
        gl.rock(0, -0.1, 0, 0.065, 0.2, 3, lin(`#ffc46a`), 2.2);
        const m = new T.Mesh(gl.geometry(), ctxA.mat);
        m.position.set(x, y, z);
        m.visible = !1;
        ctxA.root.add(m);
        const luz = { x, y: y + 0.05, z, color: `#ffbe74`, r: 4.2, k: 0, tiembla: 0.12 };
        ctxA.lights.push(luz);
        faroles.push({ x, y, z, b, malla: m, luz, k: 0 });
      }

      // ---------------------------------------------------------------- árboles y rocas
      function arbol(x, z, h, k, ancho = 1) {
        const g = G(x, z),
          r = rnd(k * 7 + 3),
          y = terreno(x, z),
          tr = 0.24 * ancho,
          col = mixc(lin(`#6d675a`), lin(`#827c6c`), r());
        g.tube([x, y - 0.3, z], [x + 0.1, y + h * 0.45, z], tr * 1.3, tr * 0.8, 7, col, mulc(col, 0.85));
        const rama = (p, a, e, l, gr, n) => {
          const q = [p[0] + Math.cos(a) * Math.cos(e) * l, p[1] + Math.sin(e) * l, p[2] + Math.sin(a) * Math.cos(e) * l];
          g.tube(p, q, gr, gr * 0.55, 5, col, mulc(col, 0.85));
          if (r() < 0.8) for (let i = 0; i < 3; i++) g.blade(q[0], q[1], q[2], -(0.5 + r() * 0.9), 0.05, r() * TAU, 0.15, alga[i], alga[i + 1], 0, 1);
          if (n > 0) for (let i = 0; i < 2; i++) rama(q, a + (r() - 0.5) * 1.7, clamp(e + (r() - 0.4) * 0.7, -0.1, 1.35), l * 0.68, gr * 0.55, n - 1);
        };
        const nr = ctxA.q ? 5 : 3;
        for (let i = 0; i < nr; i++) rama([x + 0.1, y + h * (0.36 + r() * 0.1), z], (i / nr) * TAU + r(), 0.5 + r() * 0.6, h * 0.32, tr * 0.6, ctxA.q ? 1 : 0);
        solido(x, z, tr, tr, 0.4, y - 1, y + h * 0.45, !1);
      }
      function penedo(x, z, r, sy, k) {
        const y = terreno(x, z);
        G(x, z).rock(x, y - 0.15, z, r, sy, k, mixc(gran[k % 6], limo[k % 3], 0.25));
        r > 0.55 && solido(x, z, r * 0.72, r * 0.62, k, y - 1, y + sy * 0.75, r > 1.2);
      }

      function construir(ctx) {
        conHueco(ctx);
        ctxA = ctx;
        ((geos = new Map()), (solidos = []), (rejilla = new Map()), (edificios = []), (puestos = []), (faroles = []), (fiesta = 0));
        chispaG = null;
        const r = rnd(31),
          q = ctx.q,
          { root } = ctx;
        pads.length = 0;
        const pad = (x, z, hx, hz, yaw = 0, y = 0) => (pads.push({ x, z, hx, hz, c: Math.cos(yaw), s: Math.sin(yaw), y }), y);
        const W = -Math.PI / 2,
          EE = Math.PI / 2;
        // llanos: la calle con sus casas, la iglesia y los edificios sueltos
        pad(0, 24, 12, 20);
        pad(-20, 26, 6, 18);
        pad(0, 47, 12, 7);
        pad(-2, 71, 9, 11);
        const yPazo = pad(-43, 62, 5.5, 8.5, 0, 1.7),
          yMuino = pad(48.5, 48, 4, 4, 0, 0.35),
          yAlv = pad(60, 28, 5.6, 5.6, 0, 1.7),
          yEira = pad(-36.5, 32, 6.5, 8.5, 0, 0.55);
        hacerMalla(q);

        // ---------------------------------------------- el fondo, a trozos
        {
          const { S, nx, nz, H } = malla,
            c1 = lin(`#6d7a63`),
            c2 = lin(`#8a9474`),
            hondo = lin(`#46584f`),
            arena = lin(`#a39a78`),
            at = (i, j) => [LIM.x0 + i * S, H[j * (nx + 1) + i], LIM.z0 - 4 + j * S];
          for (let j = 0; j < nz; j++)
            for (let i = 0; i < nx; i++) {
              const a = at(i, j),
                b = at(i + 1, j),
                c = at(i + 1, j + 1),
                d = at(i, j + 1),
                x = (a[0] + c[0]) / 2,
                z = (a[2] + c[2]) / 2,
                y = (a[1] + c[1]) / 2;
              if (z < presaZ(x) - 3) continue;
              const k = 0.5 + 0.5 * Math.sin(x * 0.7 + z * 0.4) * Math.sin(z * 0.5 - x * 0.3);
              let col = mixc(c1, c2, k);
              col = mixc(col, hondo, sstep(-1.5, -5, y) * 0.8);
              col = mixc(col, arena, sstep(-5.4, -6.2, y) * 0.6);
              G(x, z).quad(a, d, c, b, mulc(col, 0.94 + r() * 0.1));
            }
        }
        // ---------------------------------------------- la presa, vista por dentro
        {
          const hor = [`#8d928c`, `#9a9e96`, `#858a85`].map(lin),
            g0 = (x) => G(x, presaZ(x) + 1);
          for (let x = LIM.x0; x < LIM.x1; x += 5)
            for (let k = 0; k < 6; k++) {
              const y0 = -8 + k * 4,
                y1 = Math.min(TOP + 1, y0 + 4),
                a = [x, y0, presaZ(x)],
                b = [x + 5, y0, presaZ(x + 5)];
              if (y1 < terreno(x + 2.5, presaZ(x + 2.5) + 1) - 1) continue;
              cara(g0(x), [a[0], y0, a[2]], [b[0], y0, b[2]], [b[0], y1, b[2]], [a[0], y1, a[2]], 0, 0, 1, mulc(mixc(hor[(r() * 3) | 0], limo[1], 0.1 + r() * 0.3), 0.92 + r() * 0.3), 0.24);
            }
          // la torre de toma, con su reja
          const tx = 22,
            tz = presaZ(22) + 2.2,
            ty = terreno(tx, tz);
          G(tx, tz).tube([tx, ty - 1, tz], [tx, TOP + 1, tz], 2.1, 2, 12, hor[1], hor[2]);
          for (let i = -4; i <= 4; i++) G(tx, tz).box(tx + i * 0.32, ty + 3.4, tz + 2.1 - i * i * 0.04, 0.04, 1.7, 0.05, 0, hierro);
          for (const k of [1.9, 3.4, 4.9]) G(tx, tz).box(tx, ty + k, tz + 2.05, 1.5, 0.05, 0.05, 0, hierro);
          solido(tx, tz, 1.9, 1.9, 0, ty - 2, TOP + 1);
          solido(tx, tz, 1.5, 1.5, Math.PI / 4, ty - 2, TOP + 1);
        }

        // ---------------------------------------------- empedrados y sendas
        const senda = (pts, ancho, dens = 1) => {
          for (let i = 0; i + 1 < pts.length; i++) {
            const [ax, az] = pts[i],
              [bx, bz] = pts[i + 1],
              L = Math.hypot(bx - ax, bz - az),
              n = Math.round(L * ancho * (q ? 1.5 : 0.7) * dens);
            for (let k = 0; k < n; k++) {
              const t = r(),
                e = (r() - 0.5) * ancho,
                x = ax + (bx - ax) * t - ((bz - az) / L) * e,
                z = az + (bz - az) * t + ((bx - ax) / L) * e,
                y = terreno(x, z);
              Math.abs(terreno(x + 0.4, z) - y) + Math.abs(terreno(x, z + 0.4) - y) < 0.12 && G(x, z).disk(x, y + 0.035, z, 0.26 + r() * 0.14, 0.22 + r() * 0.1, 6, gran[k % 6], gran[(k + 2) % 6], 0.35, k);
            }
          }
        };
        senda([[0, 2], [0, 41]], 3.6);
        senda([[-7, 47], [8, 47]], 9, 0.8);
        senda([[8, 46.5], [19, 46.5]], 2.6);
        senda([[0, 53], [0, 61]], 3);
        senda([[-14.6, 7], [-14.6, 45], [-7, 47]], 2, 0.8);
        senda([[-8, 50], [-22, 55], [-36, 61]], 1.8, 0.8);
        senda([[41, 46.5], [44.5, 46.5]], 2);
        senda([[43, 43], [52, 33], [56, 29]], 1.6, 0.7);
        senda([[45, 54], [51, 66], [56, 78]], 1.6, 0.7);
        senda([[-17, 27], [-29, 31]], 1.8, 0.7);

        // ================================================ las casas de la Rúa da Fonte
        // -------- casa do pescador
        casa({
          id: `pescador`, nombre: `La casa del pescador`, x: -6.1, z: 9, w: 7.2, d: 6.2, yaw: W, h: 3, semilla: 3, suelo: `tierra`,
          ventanas: [[0, 2.3], [2, -1.6]], puertas: [[0, -0.9]], brecha: [1, 0.6, 1.6, 0.3], ruina: 0.5,
          interior(b) {
            b.mesa(1.9, 1.7, 0.8, 0.45, 0.76, 0.1);
            b.banco(1.9, 0.85, 0.7, 0.1);
            // cama con cabecero
            b.mueble(-2.3, 1.7, 0.75, 1, 0, 0.42, madera[0]);
            b.caja(-2.3, 0.5, 1.7, 0.7, 0.09, 0.95, 0, cal);
            b.caja(-2.3, 0.75, 2.7, 0.78, 0.4, 0.05, 0, madera[1]);
            // red colgada con corchos
            for (let i = 0; i < 7; i++) {
              b.tubo([3.25, 2, -2 + i * 0.42], [3.05, 0.4, -2 + i * 0.42], 0.012, 0.012, 3, cal);
              b.piedra(3.2, 2.02, -2 + i * 0.42, 0.07, 0.07, i, lin(`#b98b52`));
            }
            for (let i = 0; i < 4; i++) b.tubo([3.2 - i * 0.05, 1.8 - i * 0.4, -2], [3.2 - i * 0.05, 1.7 - i * 0.4, 0.55], 0.012, 0.012, 3, cal);
            b.tubo([-0.4, 0.1, 2.75], [-0.1, 2.3, 2.8], 0.04, 0.04, 5, madera[2]);
            b.caja(-0.06, 2.45, 2.8, 0.1, 0.35, 0.02, 0, madera[2]);
            b.farol(1.9, 1.02, 1.95);
            b.recuerdo(`pescador`, 1.5, 0.85, 1.6);
          },
        });
        // -------- taberna
        casa({
          id: `taberna`, nombre: `La taberna de Remedios`, x: -6.6, z: 18.8, w: 8.6, d: 7.2, yaw: W, h: 3.2, semilla: 5, suelo: `piedra`, techo: 0.55,
          ventanas: [[0, 2.6], [0, -3], [3, 0.6]], puertas: [[0, 0], [2, 2.6]], agujero: [2, 1, 1.9],
          interior(b) {
            // mostrador en L, estantes con botellas y mesas con sus bancos
            b.mueble(-2.2, 1.1, 1.7, 0.32, 0, 1.05, madera[0]);
            b.caja(-2.2, 1.09, 1.1, 1.8, 0.05, 0.42, 0, gran[5]);
            for (const yy of [1.2, 1.75]) {
              b.caja(-2.2, yy, 3.15, 1.7, 0.04, 0.16, 0, madera[1]);
              for (let i = 0; i < 8; i++) if (b.rr() < 0.8) b.tubo([-3.6 + i * 0.4, yy + 0.04, 3.15], [-3.6 + i * 0.4, yy + 0.3, 3.15], 0.055, 0.03, 5, [lin(`#4f7a52`), lin(`#7a5a3a`), lin(`#9db8a8`)][i % 3]);
            }
            b.mesa(1.7, -1.9, 0.55, 0.55, 0.75, 0.3);
            b.banco(1.7, -2.8, 0.6, 0.1);
            b.mesa(2.4, 1, 0.55, 0.55, 0.75, -0.2);
            b.banco(3.5, 1, 0.6, EE);
            b.barrica(-3.6, -2.9);
            b.barrica(-2.7, -3);
            b.farol(-2.9, 1.36, 1.1);
            b.recuerdo(`taberna`, -1.5, 1.14, 1.1);
          },
        });
        // -------- casa da costureira
        casa({
          id: `costureira`, nombre: `La casa de la costurera`, x: -6.2, z: 28.6, w: 7, d: 6.4, yaw: W, h: 3, semilla: 9, suelo: `madera`,
          ventanas: [[0, 1.9, 1.3], [1, 0.4]], puertas: [[0, -1.2]], brecha: [2, 1.2, 1.5, 0.35], ruina: 0.4,
          interior(b) {
            // máquina de coser junto a la ventana
            b.mesa(1.9, -2.1, 0.55, 0.3, 0.76);
            b.caja(1.95, 0.98, -2.1, 0.25, 0.05, 0.05, 0, hierro);
            b.caja(1.72, 0.9, -2.1, 0.05, 0.1, 0.05, 0, hierro);
            b.caja(2.18, 0.9, -2.1, 0.05, 0.12, 0.05, 0, hierro);
            b.tubo([2.24, 0.96, -2.1], [2.28, 0.96, -2.1], 0.11, 0.11, 8, cobre);
            // maniquí, espejo y armario
            b.tubo([-2.5, 0, 0.2], [-2.5, 0.9, 0.2], 0.03, 0.03, 5, madera[1]);
            b.tubo([-2.5, 0.9, 0.2], [-2.5, 1.2, 0.2], 0.17, 0.13, 8, cal);
            b.tubo([-2.5, 1.2, 0.2], [-2.5, 1.52, 0.2], 0.13, 0.2, 8, cal);
            b.choca(-2.5, 0.2, 0.15, 0.15, 0, 1.5);
            b.mueble(-2.2, 2.5, 0.75, 0.32, 0, 1.95, madera[0]);
            b.caja(-2.2, 1, 2.16, 0.02, 0.85, 0.02, 0, madera[1]);
            b.caja(0.4, 1.35, 2.86, 0.32, 0.55, 0.03, 0, madera[2]);
            b.caja(0.4, 1.35, 2.82, 0.26, 0.48, 0.01, 0, lin(`#a9cfcf`), 0.12);
            b.mesa(1.6, 1.4, 0.7, 0.45, 0.72, 0.15);
            for (let i = 0; i < 4; i++) b.tubo([1.3 + i * 0.16, 0.77, 1.62], [1.3 + i * 0.16, 0.9, 1.62], 0.04, 0.04, 6, [lin(`#a4483c`), lin(`#d8b45a`), lin(`#4b7a98`), lin(`#7a5a90`)][i]);
            b.farol(2.1, 0.96, 1.4);
            b.recuerdo(`costureira`, 1.5, 0.8, 1.25);
          },
        });
        // -------- forno comunal
        casa({
          id: `forno`, nombre: `El horno del pueblo`, x: -6, z: 37.8, w: 6.4, d: 6, yaw: W, h: 2.9, semilla: 13, suelo: `piedra`, techo: 1,
          ventanas: [[1, 0.3, 1.2]], puertas: [[0, 0.4, 1.8]], agujero: [-1.7, -1.2, 1.25],
          interior(b) {
            // la bóveda del horno al fondo, con su boca encendida
            for (let j = 0; j < 4; j++) {
              const a0 = (j / 4) * 1.45,
                a1 = ((j + 1) / 4) * 1.45;
              b.tubo([-0.9, 0.85 + Math.sin(a0) * 1.15, 1.75], [-0.9, 0.85 + Math.sin(a1) * 1.15, 1.75], Math.cos(a0) * 1.3, Math.cos(a1) * 1.3, 10, mixc(gran[j], lin(`#a07c5c`), 0.35));
            }
            b.tubo([-0.9, 0, 1.75], [-0.9, 0.86, 1.75], 1.32, 1.32, 10, gran[1]);
            b.choca(-0.9, 1.75, 1.2, 1.2, 0, 1.9, 0, !1);
            b.caja(-0.9, 1.12, 0.52, 0.36, 0.26, 0.1, 0, lin(`#2a2320`));
            b.caja(-0.9, 1.44, 0.5, 0.5, 0.08, 0.14, 0, gran[5]);
            b.caja(-0.9, 0.86, 0.42, 0.55, 0.06, 0.2, 0, gran[2]);
            b.mesa(1.9, 1.2, 0.5, 1.1, 0.82);
            for (let i = 0; i < 4; i++) b.piedra(1.75 + (i % 2) * 0.3, 0.86, 0.5 + i * 0.42, 0.17, 0.13, i + 2, lin(`#a8855a`));
            b.tubo([2.8, 0.05, -0.6], [2.95, 2.1, -0.3], 0.03, 0.03, 5, madera[2]);
            b.farol(2, 1.05, 2.1);
            b.farol(-0.9, 1.72, 0.5);
            b.recuerdo(`forno`, 1.9, 0.92, 0);
          },
        });
        // -------- casa da lareira
        casa({
          id: `lareira`, nombre: `La casa de la lareira`, x: 6.2, z: 10, w: 7.6, d: 6.4, yaw: EE, h: 3.1, semilla: 17, suelo: `piedra`,
          ventanas: [[0, -2.3], [0, 2.4], [3, 0.2]], puertas: [[0, 0.2]], ruina: 0.42, brecha: [2, 2.4, 1.4, 0.25],
          interior(b) {
            // lareira: hogar alto con campana de chimenea y gramalleira
            b.mueble(-2.4, 2, 1.1, 0.85, 0, 0.32, gran[2]);
            for (let i = 0; i < 4; i++) b.caja(-2.4, 2.15 + i * 0.32, 2.15 + i * 0.09, 1.1 - i * 0.17, 0.17, 0.75 - i * 0.12, 0, mixc(cal, gran[i], 0.4));
            b.tubo([-2.4, 2, 2.1], [-2.4, 1.15, 2.1], 0.02, 0.02, 3, hierro);
            b.tubo([-2.4, 0.72, 2.1], [-2.4, 1.08, 2.1], 0.2, 0.27, 9, hierro);
            for (let i = 0; i < 4; i++) b.tubo([-2.7 + i * 0.15, 0.36, 1.8], [-2.5 + i * 0.12, 0.42, 2.4], 0.05, 0.05, 5, lin(`#2e2723`));
            // escano y alacena
            b.banco(-0.7, 2, 0.8, EE);
            b.caja(-0.52, 0.85, 2, 0.04, 0.4, 0.8, 0, madera[0]);
            b.mueble(2.6, 2.5, 0.8, 0.28, 0, 0.85, madera[0]);
            for (const yy of [1.3, 1.75]) {
              b.caja(2.6, yy, 2.66, 0.8, 0.03, 0.14, 0, madera[1]);
              for (let i = 0; i < 4; i++) b.tubo([2.05 + i * 0.36, yy + 0.03, 2.66], [2.05 + i * 0.36, yy + 0.22, 2.74], 0.02, 0.12, 8, cal);
            }
            b.mesa(1.9, -0.4, 0.9, 0.5, 0.78, 0.05);
            b.banco(1.9, -1.3, 0.8, 0.05);
            // el cuenco del gato, junto al hogar
            b.tubo([-1.25, 0.05, 0.75], [-1.25, 0.17, 0.75], 0.11, 0.18, 9, lin(`#b8743e`));
            b.farol(-3.2, 0.52, 1.5);
            b.recuerdo(`lareira`, -1.25, 0.12, 0.75);
          },
        });
        // -------- escola
        casa({
          id: `escola`, nombre: `La escuela`, x: 6.9, z: 20.5, w: 9.6, d: 7.6, yaw: EE, h: 3.5, semilla: 21, suelo: `madera`, color: mixc(cal, gran[2], 0.45),
          ventanas: [[2, -3, 1.4, 1, 2.6], [2, 0, 1.4, 1, 2.6], [2, 3, 1.4, 1, 2.6], [0, 2.8, 1.4, 1, 2.6]], puertas: [[0, -2.6, 1.7]], ruina: 0.5, vigas: 1,
          interior(b) {
            // pupitres en filas mirando a la pizarra (lado izquierdo)
            for (let f = 0; f < 3; f++)
              for (const c of [-1.7, 1.7]) {
                const lx = -0.6 + f * 1.75,
                  torc = (b.rr() - 0.5) * 0.25;
                b.mueble(lx, c, 0.24, 0.75, 0.62, 0.72, madera[2], torc);
                b.caja(lx, 0.32, c, 0.04, 0.32, 0.65, torc, madera[1]);
                b.banco(lx + 0.62, c, 0.7, EE + torc);
              }
            b.caja(-4.45, 1.65, 0, 0.04, 0.62, 1.35, 0, madera[1]);
            b.caja(-4.4, 1.65, 0, 0.03, 0.55, 1.27, 0, lin(`#2f4a40`), 0.05);
            for (let i = 0; i < 4; i++) b.caja(-4.36, 1.98 - i * 0.22, -0.15 + (i % 2) * 0.2, 0.01, 0.018, 0.8 - i * 0.12, 0, lin(`#e8ece0`), 0.35);
            b.mesa(-3.1, 1.9, 0.4, 0.8, 0.78);
            // globo terráqueo y mapa
            b.tubo([-3.1, 0.83, 2.3], [-3.1, 0.95, 2.3], 0.12, 0.03, 8, cobre);
            b.piedra(-3.1, 1.02, 2.3, 0.16, 0.24, 5, lin(`#5a90a8`));
            b.caja(4.45, 1.8, 0.3, 0.02, 0.5, 0.8, 0, lin(`#c8bd94`));
            b.farol(-3.1, 1.05, 1.5);
            b.recuerdo(`escola`, -3.85, 0.5, 0);
          },
        });
        // -------- casa dos dous andares, con patín
        casa({
          id: `balcon`, nombre: `La casa del balcón`, x: 6.4, z: 31.6, w: 7.6, d: 7, yaw: EE, h: 5.9, semilla: 27, suelo: `piedra`,
          ventanas: [[0, 2.4], [2, -1.8], [0, -2.2, 1.3, 3.95, 5.1], [2, 1.6, 1.3, 3.95, 5.1]], puertas: [[0, 0], [3, -1.3, 1.5, 5.2, 2.97]], ruina: 0.28, vigas: 0,
          interior(b) {
            // planta baja: cuadra vieja con pesebre y escalera de mano
            b.mueble(2.8, 0.6, 0.35, 1.4, 0, 0.7, madera[0]);
            b.barrica(-2.9, 2.6);
            b.barrica(-2, 2.9, 0.34, 0.85);
            // el piso de arriba cubre la mitad del fondo y todo el lado del patín
            menudo = 0;
            const piso2 = (lx, lz, hx, hz) => {
              for (let i = 0; i < Math.round(hx * 2 / 0.5); i++) b.caja(lx - hx + 0.25 + i * 0.5, 2.92, lz, 0.24, 0.05, hz - (b.rr() < 0.25 ? 0.12 : 0), 0, mulc(madera[i % 3], 0.9 + b.rr() * 0.2));
              b.choca(lx, lz, hx, hz, 2.83, 2.97, 0, !0);
            };
            piso2(-2.2, 0, 1.4, 3.3);
            piso2(1.3, 1.95, 2.1, 1.35);
            for (const lz of [-2.2, 0, 2.2]) b.tubo([-3.6, 2.74, lz], [-0.8, 2.74, lz], 0.09, 0.09, 6, madera[1]);
            b.tubo([-0.8, 2.74, 0.7], [3.5, 2.74, 0.7], 0.09, 0.09, 6, madera[1]);
            menudo = 1;
            // arriba: cama y baúl
            b.mueble(2.3, 2.3, 0.95, 0.75, 2.97, 3.4, madera[0]);
            b.caja(2.3, 3.46, 2.3, 0.9, 0.08, 0.7, 0, cal);
            b.caja(3.28, 3.75, 2.3, 0.05, 0.4, 0.78, 0, madera[1]);
            b.mueble(-2.6, 2.5, 0.55, 0.35, 2.97, 3.5, madera[2]);
            b.caja(-2.6, 3.62, 2.86, 0.57, 0.25, 0.05, 0, madera[0]);
            b.farol(-3.3, 4.5, 0.2);
            b.farol(2.6, 1, -0.3);
            b.recuerdo(`balcon`, -2.6, 3.56, 2.45);
          },
        });
        // el patín: escalera de piedra por fuera hasta el piso de arriba (lado norte de la casa)
        {
          const b = edificios.at(-1);
          for (let i = 0; i < 12; i++) {
            const lz = -3.4 + i * 0.36;
            b.mueble(-4.7, lz - 0.1, 0.62, 0.2, 0, (i + 1) * 0.247, gran[i % 6]);
          }
          b.mueble(-4.7, 1.3, 0.62, 0.55, 0, 2.97, gran[2]);
        }

        // ================================================ el callejón de atrás
        casa({
          id: `adega`, nombre: `La adega`, x: -21.5, z: 13, w: 8, d: 6.2, yaw: W, h: 2.7, semilla: 33, suelo: `tierra`, techo: 1,
          ventanas: [], puertas: [[0, -1.6, 1.8]], agujero: [2.2, 0.6, 1.5],
          interior(b) {
            for (let i = 0; i < 3; i++) b.barrica(-3 + i * 1.15, 2.4, 0.5, 1.25);
            b.barrica(3.2, 2.4, 0.5, 1.25);
            // el lagar: prensa con su huso
            b.mueble(1.5, 1.1, 0.95, 0.95, 0, 0.5, gran[2]);
            b.caja(1.5, 0.56, 1.1, 0.75, 0.05, 0.75, 0, lin(`#5a2f3c`));
            b.tubo([1.5, 0.5, 1.1], [1.5, 2.2, 1.1], 0.07, 0.07, 7, madera[0]);
            b.tubo([0.4, 1.75, 0.7], [2.8, 1.8, 1.5], 0.08, 0.07, 6, madera[2]);
            b.caja(1.5, 0.95, 1.1, 0.5, 0.1, 0.5, 0.3, madera[1]);
            b.mesa(-2.9, -0.6, 0.45, 0.7, 0.76);
            for (let i = 0; i < 3; i++) b.tubo([-3 + i * 0.13, 0.81, -0.9 + i * 0.1], [-3 + i * 0.13, 1.08, -0.9 + i * 0.1], 0.05, 0.025, 6, lin(`#4f7a52`));
            b.farol(-2.8, 0.98, -0.15);
            b.farol(3.4, 1.5, -0.6);
            b.recuerdo(`adega`, -2.85, 0.84, -0.6);
          },
        });
        casa({
          id: `ferraria`, nombre: `La herrería`, x: -21.2, z: 25, w: 7.2, d: 6, yaw: W, h: 3, semilla: 37, suelo: `tierra`,
          ventanas: [[1, 0]], puertas: [[0, 0.8, 2.4, 2.6]], ruina: 0.4, techo: 0.45, agujero: [-1.6, -0.8, 1.7],
          interior(b) {
            b.mueble(-1.9, 1.9, 0.9, 0.75, 0, 0.8, gran[3]);
            b.caja(-1.9, 0.82, 1.8, 0.6, 0.05, 0.45, 0, lin(`#3a2a24`));
            for (let i = 0; i < 6; i++) b.piedra(-2.2 + i * 0.13, 0.86, 1.7 + (i % 3) * 0.13, 0.08, 0.08, i, lin(`#c05a30`), 0.35);
            b.caja(-1.9, 2.3, 2.3, 0.8, 0.4, 0.35, 0, mixc(gran[3], hierro, 0.5));
            // fuelle
            b.caja(-3.05, 0.95, 1.5, 0.3, 0.06, 0.45, 0, madera[0]);
            b.caja(-3.05, 1.18, 1.5, 0.28, 0.17, 0.42, 0, lin(`#6a4a38`));
            b.choca(-3.05, 1.5, 0.3, 0.45, 0, 1.35);
            // yunque en su tronco
            b.tubo([0, 0, 0.6], [0, 0.55, 0.6], 0.27, 0.25, 9, madera[0]);
            b.caja(0, 0.66, 0.6, 0.12, 0.1, 0.1, 0, hierro);
            b.caja(0, 0.8, 0.6, 0.34, 0.07, 0.13, 0, hierro);
            b.choca(0, 0.6, 0.28, 0.22, 0, 0.87);
            // herramientas en la pared
            for (let i = 0; i < 5; i++) b.tubo([1 + i * 0.42, 1.2, 2.68], [1 + i * 0.42, 1.9, 2.68], 0.025, 0.04, 5, i % 2 ? hierro : madera[2]);
            b.mesa(2.2, 2.2, 0.8, 0.35, 0.8);
            b.farol(2.7, 1.02, 2.2);
            b.recuerdo(`ferraria`, 1.8, 0.88, 2.15);
          },
        });
        casa({
          id: `corte`, nombre: `La corte de los animales`, x: -21.6, z: 37, w: 8.2, d: 6.4, yaw: W, h: 2.7, semilla: 41, suelo: `tierra`,
          ventanas: [[1, 0.5]], puertas: [[0, 1.4, 2.2]], brecha: [3, 0.4, 2, 0.2], ruina: 0.55,
          interior(b) {
            // pesebres con separaciones
            for (let i = 0; i < 3; i++) {
              const lx = -2.9 + i * 1.9;
              b.mueble(lx, 2.55, 0.75, 0.3, 0.3, 0.75, madera[0]);
              b.caja(lx, 0.15, 2.55, 0.1, 0.15, 0.25, 0, gran[1]);
              for (let k = 0; k < 6; k++) b.tubo([lx - 0.5 + k * 0.2, 0.72, 2.5], [lx - 0.55 + k * 0.22, 0.95, 2.35], 0.02, 0.01, 3, lin(`#b9a45a`));
              if (i < 2) {
                b.caja(lx + 0.95, 0.75, 2, 0.05, 0.3, 0.8, 0, madera[1]);
                b.choca(lx + 0.95, 2, 0.06, 0.8, 0, 1.05);
              }
            }
            // la caseta del perro, con su tejadillo y su nombre
            b.caja(3, 0.4, 0.9, 0.5, 0.4, 0.6, 0, madera[2]);
            for (const e of [-1, 1]) b.caja(3 + e * 0.28, 0.95, 0.9, 0.36, 0.035, 0.7, 0, madera[0]);
            b.caja(3, 0.88, 0.9, 0.1, 0.12, 0.6, 0, madera[1]);
            b.caja(2.48, 0.33, 0.9, 0.02, 0.27, 0.22, 0, lin(`#231d18`));
            b.caja(2.47, 0.72, 0.9, 0.02, 0.07, 0.3, 0, cal, 0.12);
            b.choca(3, 0.9, 0.52, 0.65, 0, 1);
            b.tubo([1.9, 0.05, 1.5], [1.9, 0.16, 1.5], 0.12, 0.18, 9, hierro);
            b.farol(3, 1.17, 0.9);
            b.recuerdo(`corte`, 2.1, 0.25, 0.8);
          },
        });

        // ================================================ la eira y los hórreos
        const horreo = (x, z, yaw, L, abierto, k) => {
          const c = Math.cos(yaw),
            s = Math.sin(yaw),
            y = terreno(x, z),
            g = G(x, z),
            P = (a, e) => [x + a * c + e * s, z - a * s + e * c];
          for (let i = 0; i < 3; i++)
            for (const e of [-0.6, 0.6]) {
              const [px, pz] = P(-L + 0.35 + i * (L - 0.35), e);
              g.box(px, y + 0.6, pz, 0.14, 0.6, 0.14, yaw, gran[2]);
              g.disk(px, y + 1.26, pz, 0.36, 0.36, 8, gran[0]);
              g.box(px, y + 1.2, pz, 0.27, 0.05, 0.27, yaw, gran[0]);
              solido(px, pz, 0.14, 0.14, yaw, y - 0.3, y + 1.2, !1);
            }
          g.box(x, y + 1.36, z, L + 0.1, 0.1, 0.85, yaw, gran[1]);
          const lam = Math.round(L * 4);
          for (const e of [-0.75, 0.75])
            for (let i = 0; i < lam; i++) {
              if (abierto && e < 0 && i > lam * 0.55) continue;
              const [px, pz] = P(-L + 0.12 + (i * (2 * L - 0.24)) / (lam - 1), e);
              g.box(px, y + 2, pz, 0.09, 0.55, 0.04, yaw, mulc(madera[(i + k) % 3], 1.05));
            }
          for (const e of [-1, 1]) {
            const [px, pz] = P(e * L, 0);
            g.box(px, y + 2.05, pz, 0.1, 0.65, 0.8, yaw, gran[3]);
            for (let i = 0; i < 3; i++) {
              const [rx, rz] = P(0, e * (0.85 - i * 0.3));
              g.box(rx, y + 2.68 + i * 0.17, rz, L + 0.25, 0.06, 0.2, yaw, mixc(lousa[i], limo[0], 0.2));
            }
            const [cx, cz] = P(e * (L + 0.05), 0);
            g.box(cx, y + 3.5, cz, 0.05, 0.3, 0.05, yaw, gran[5]);
            e > 0 && g.box(cx, y + 3.58, cz, 0.05, 0.05, 0.18, yaw, gran[5]);
          }
          solido(x, z, L + 0.1, 0.85, yaw, y + 1.26, y + 3.1);
          matas(x, z, r, x + 1.6, z + 1.2, y, 6, 1, alga);
        };
        horreo(-36, 26, 0.15, 2.6, !1, 0);
        horreo(-40, 32.5, EE, 2.2, !0, 1);
        horreo(-35, 39, -0.1, 3, !1, 2);
        {
          // la eira: círculo de losas con su borde
          const g = G(-35, 32.5);
          for (let i = 0; i < 46; i++) {
            const a = i * 2.4,
              d = Math.sqrt(i / 46) * 3.7;
            g.disk(-34.5 + Math.cos(a) * d, yEira + 0.04, 32.5 + Math.sin(a) * d, 0.5, 0.45, 6, gran[i % 6], gran[(i + 3) % 6], 0.3, i);
          }
        }

        // ================================================ la plaza
        {
          const cx = -5.5,
            cz = 47,
            g = G(cx, cz);
          for (let i = 0; i < 3; i++) {
            g.box(cx, 0.12 + i * 0.24, cz, 1.4 - i * 0.35, 0.12, 1.4 - i * 0.35, 0.2, gran[i % 5]);
            solido(cx, cz, 1.4 - i * 0.35, 1.4 - i * 0.35, 0.2, -0.3, 0.24 + i * 0.24, !1);
          }
          g.box(cx, 2.3, cz, 0.13, 1.6, 0.13, 0.2, gran[2]);
          g.box(cx, 3.95, cz, 0.22, 0.12, 0.22, 0.2, gran[5]);
          g.box(cx, 4.45, cz, 0.55, 0.1, 0.1, 0.2, gran[2]);
          g.box(cx, 4.5, cz, 0.1, 0.5, 0.1, 0.2, gran[2]);
          solido(cx, cz, 0.16, 0.16, 0.2, 0, 4.9, !1);
          weeds(g, r, cx + 0.9, cz - 0.8, 0.5, 4, 0.6, alga);
          // lavadero: pila con su tejado sobre postes
          const lx = 9.5,
            lz = 51.5,
            gl = G(lx, lz);
          for (const [ax, az, hx, hz] of [
            [0, -1.35, 1.9, 0.18],
            [0, 1.35, 1.9, 0.18],
            [-1.75, 0, 0.18, 1.35],
            [1.75, 0, 0.18, 1.35],
          ]) {
            gl.box(lx + ax, 0.35, lz + az, hx, 0.35, hz, 0, gran[0]);
            solido(lx + ax, lz + az, hx, hz, 0, -0.2, 0.7, !1);
          }
          gl.box(lx, 0.07, lz, 1.6, 0.05, 1.2, 0, lin(`#55665c`));
          for (const [ax, az] of [
            [-2.3, -1.9],
            [2.3, -1.9],
            [2.3, 1.9],
            [-2.3, 1.9],
          ]) {
            gl.box(lx + ax, 1.25, lz + az, 0.13, 1.25, 0.13, 0, gran[3]);
            solido(lx + ax, lz + az, 0.13, 0.13, 0, -0.2, 2.5, !1);
          }
          for (const e of [-1, 1])
            for (let i = 0; i < 3; i++) {
              if (e > 0 && i === 1) continue;
              gl.box(lx + (e > 0 && i === 0 ? -0.7 : 0), 2.6 + i * 0.32, lz + e * (1.95 - i * 0.72), e > 0 && i === 0 ? 2 : 2.7, 0.07, 0.42, 0, lousa[i]);
              solido(lx, lz + e * (1.95 - i * 0.72), 2.7, 0.42, 0, 2.52 + i * 0.32, 2.68 + i * 0.32);
            }
          // la fuente que da nombre a la calle
          gl.box(6.5, 0.3, 42.8, 0.9, 0.3, 0.55, 0, gran[4]);
          gl.box(6.5, 1.1, 42.3, 0.95, 1.1, 0.16, 0, gran[2]);
          gl.box(6.5, 2.28, 42.3, 1.05, 0.1, 0.22, 0, gran[5]);
          gl.tube([6.5, 1.2, 42.45], [6.5, 1.15, 42.8], 0.05, 0.05, 6, cobre);
          solido(6.5, 42.65, 0.95, 0.7, 0, -0.2, 0.6, !1);
          solido(6.5, 42.3, 0.95, 0.18, 0, -0.2, 2.3);
          // bancos de piedra bajo el carballo
          for (const [bx, bz, yw] of [
            [-9.6, 50.6, 0.5],
            [2.2, 52.2, 0],
          ]) {
            G(bx, bz).box(bx, 0.42, bz, 0.95, 0.07, 0.24, yw, gran[5]);
            for (const e of [-0.65, 0.65]) G(bx, bz).box(bx + Math.cos(yw) * e, 0.18, bz - Math.sin(yw) * e, 0.13, 0.18, 0.2, yw, gran[1]);
            solido(bx, bz, 0.95, 0.24, yw, -0.2, 0.49, !1);
          }
          arbol(-11.5, 52.5, 8.5, 5, 1.9);
        }

        // ================================================ la iglesia y su campanario
        const nave = casa({
          id: `igrexa`, nombre: `La iglesia`, x: 0, z: 71, w: 9.4, d: 18, yaw: 0, h: 6, semilla: 51, suelo: `piedra`, vigas: 0, ruina: 0.34, techo: 0, mira: 0.3,
          puertas: [[0, 0, 2.2, 3], [3, 6.2, 1.7, 2.6], [1, 3, 1.5]],
          ventanas: [[1, -4.5, 0.9, 2.4, 4.6], [1, -0.6, 0.9, 2.4, 4.6], [3, 2.4, 0.9, 2.4, 4.6], [3, -1.6, 0.9, 2.4, 4.6], [3, -5.6, 0.9, 2.4, 4.6], [2, 0, 1.5, 3, 4.8]],
          interior(b) {
            // arcos de la nave: siguen en pie aunque el tejado no
            menudo = 0;
            for (const lz of [-4.4, 0, 4.4]) {
              for (const e of [-1, 1]) {
                b.mueble(e * 4.05, lz, 0.32, 0.32, 0, 3.6, gran[2]);
                b.caja(e * 4.05, 3.66, lz, 0.42, 0.1, 0.42, 0, gran[5]);
              }
              if (lz === 0) continue;
              for (let i = 0; i <= 12; i++) {
                const a = (i / 12) * Math.PI;
                b.caja(Math.cos(a) * 4, 3.75 + Math.sin(a) * 2.7, lz, 0.36, 0.3, 0.3, 0, gran[(i * 5) % 6]);
              }
            }
            // el coro, sobre la entrada
            for (let i = 0; i < 16; i++) b.caja(-4.1 + i * 0.55, 3.3, -7.3, 0.26, 0.06, 1.35, 0, mulc(madera[i % 3], 0.95));
            b.choca(0, -7.3, 4.4, 1.4, 3.2, 3.37, 0, !0);
            for (let i = 0; i < 15; i++) i % 5 !== 3 && b.caja(-4.2 + i * 0.6, 3.72, -5.95, 0.035, 0.36, 0.035, 0, madera[1]);
            b.caja(0, 4.1, -5.95, 4.3, 0.05, 0.07, 0, madera[0]);
            b.tubo([-3.9, 0, -5.95], [-3.9, 3.25, -5.95], 0.12, 0.12, 7, madera[1]);
            b.tubo([3.9, 0, -5.95], [3.9, 3.25, -5.95], 0.12, 0.12, 7, madera[1]);
            menudo = 1;
            // bancos, casi todos en su sitio
            for (let i = 0; i < 4; i++) for (const e of [-1, 1]) (i === 2 && e > 0) || b.banco(e * 2.15, -3.4 + i * 1.75, 1.15, i === 1 && e < 0 ? 0.25 : 0);
            // altar sobre dos gradas y retablo
            b.mueble(0, 7, 3.2, 1.6, 0, 0.2, gran[1]);
            b.mueble(0, 7.4, 2.4, 1.1, 0.2, 0.4, gran[4]);
            b.mueble(0, 7.5, 1.3, 0.42, 0.4, 1.35, gran[5]);
            b.caja(0, 1.39, 7.5, 1.45, 0.06, 0.52, 0, cal);
            for (const e of [-1, 1]) {
              b.tubo([e * 1.9, 0.4, 8.35], [e * 1.9, 2.7, 8.35], 0.13, 0.13, 8, cobre);
              b.caja(e * 1.9, 2.8, 8.35, 0.2, 0.09, 0.2, 0, cobre);
            }
            b.caja(0, 2.95, 8.4, 2.2, 0.08, 0.16, 0, cobre);
            // pila bautismal y armonio
            b.tubo([3.3, 0, -4.9], [3.3, 0.75, -4.9], 0.16, 0.14, 8, gran[2]);
            b.tubo([3.3, 0.75, -4.9], [3.3, 1.02, -4.9], 0.24, 0.5, 9, gran[5]);
            b.choca(3.3, -4.9, 0.35, 0.35, 0, 1);
            b.mueble(-3.4, 5.6, 0.32, 0.75, 0, 0.95, madera[0], 0);
            b.caja(-3.45, 1.15, 5.6, 0.22, 0.22, 0.75, 0, madera[1]);
            b.caja(-3.02, 0.82, 5.6, 0.13, 0.03, 0.62, 0, cal, 0.1);
            b.farol(-3.4, 1.55, 5.1);
            b.farol(1, 1.63, 7.5);
            b.farol(-1, 1.63, 7.5);
            b.farol(3, 3.6, -7.5);
          },
        });
        // campanario hueco: se entra desde la nave y se sube nadando hasta la campana
        {
          const tx = -7.35,
            tz = 64.8,
            m = 2.35,
            H = 13,
            suelo = 8.7;
          const esq = [
            [tx - m, tz - m],
            [tx + m, tz - m],
            [tx + m, tz + m],
            [tx - m, tz + m],
          ];
          for (let i = 0; i < 4; i++) {
            const huecos = [{ c: m, w: 1.6, y0: suelo + 0.45, y1: 11.9 }];
            i === 1 && huecos.push({ c: m, w: 1.7, y0: -1, y1: 2.6 });
            i === 3 && huecos.push({ c: m, w: 0.8, y0: 4.6, y1: 6 });
            i === 0 && huecos.push({ c: m, w: 0.8, y0: 5.2, y1: 6.6 });
            muro(esq[i], esq[(i + 1) % 4], 0, H, { ruina: 0, huecos, semilla: 71 + i });
          }
          const g = G(tx, tz);
          // piso de la campana, con un hueco para pasar
          for (const [ax, az, hx, hz] of [
            [-1.4, 0, 0.8, 2.15],
            [1.4, 0.85, 0.8, 1.3],
            [0, 1.5, 0.62, 0.65],
            [0, -1.75, 0.62, 0.4],
          ]) {
            g.box(tx + ax, suelo, tz + az, hx, 0.09, hz, 0, madera[0]);
            solido(tx + ax, tz + az, hx, hz, 0, suelo - 0.1, suelo + 0.09);
          }
          g.box(tx, H + 0.1, tz, m + 0.45, 0.14, m + 0.45, 0, gran[5]);
          g.cone(tx, H + 0.2, tz, H + 1.9, m + 0.2, 4, gran[4], gran[0]);
          solido(tx, tz, m + 0.4, m + 0.4, 0, H, H + 0.3);
          // la campana, que se mece al tocarla (malla aparte)
          const gc = new Geo();
          gc.tube([0, 0, 0], [0, -0.35, 0], 0.16, 0.34, 11, cobre, mulc(cobre, 0.85), 0.12);
          gc.tube([0, -0.35, 0], [0, -0.95, 0], 0.34, 0.56, 11, cobre, mulc(cobre, 0.85), 0.12);
          gc.rock(0, -1, 0, 0.09, 0.1, 3, hierro);
          gc.box(0, 0.08, 0, 1.7, 0.1, 0.12, 0, madera[1]);
          campana = new T.Mesh(gc.geometry(), ctx.mat);
          campana.position.set(tx + 0.2, 12.3, tz);
          campana.userData.gira = 0;
          root.add(campana);
          // la cuerda baja por el hueco hasta el suelo
          g.tube([tx + 0.05, 11, tz - 0.4], [tx + 0.1, 1.1, tz - 0.45], 0.025, 0.03, 4, lin(`#c8b88f`));
          recuerdo(`campanario`, tx + 0.1, 1, tz - 0.45);
          const torre = {
            id: `campanario`, nombre: `El campanario`, x: tx, z: tz, w: 4.7, d: 4.7, y: 0, h: 13, techo: 1, yaw: 0,
            dentro: (x, z, k = 0) => Math.abs(x - tx) < m + k && Math.abs(z - tz) < m + k,
            puerta: { fuera: [-3.6, 64.8], dentro: [-6.4, 64.8] },
          };
          edificios.unshift(torre);
          farol(torre, tx - 1.7, 1.9, tz + 1.7);
          farol(torre, tx + 1.6, suelo + 0.35, tz + 1.6);
          ctx.lights.push({ x: tx, y: 12, z: tz, color: `#bfe8d8`, r: 6, k: 0.45, dia: (l) => 0.2 + 0.8 * l });
        }
        // atrio: muro bajo con la entrada, cruces y la tumba de un perro bueno
        for (const [a, b] of [
          [[-12.5, 60.5], [-2, 60.5]],
          [[2, 60.5], [12, 60.5]],
          [[12, 60.5], [12, 72]],
          [[12, 75], [12, 84]],
          [[-12.5, 84], [-12.5, 60.5]],
          [[12, 84], [-12.5, 84]],
        ])
          muro(a, b, 0, 1.15, { ruina: 0.5, grosor: 0.22 });
        for (const [x, z, k] of [
          [8, 65, 0.1],
          [9.6, 68.4, -0.2],
          [7.6, 71, 0.15],
          [-9.3, 72, 0],
          [-7.6, 75.6, -0.1],
          [-10, 78.6, 0.2],
        ]) {
          const g = G(x, z);
          g.box(x, 0.1, z + 0.7, 0.4, 0.1, 0.85, k, gran[1]);
          g.box(x, 0.65, z, 0.08, 0.65, 0.08, k, gran[2]);
          g.box(x, 0.95, z, 0.32, 0.07, 0.07, k, gran[2]);
          solido(x, z, 0.12, 0.12, k, -0.2, 1.3, !1);
        }
        {
          // una lápida pequeña con una pelota de piedra
          const x = 9.3,
            z = 79.5,
            g = G(x, z);
          g.box(x, 0.32, z, 0.3, 0.32, 0.08, 0.2, gran[5]);
          g.rock(x + 0.3, 0.06, z - 0.4, 0.12, 0.2, 4, lin(`#b8584a`));
          weeds(g, r, x - 0.5, z - 0.1, 0, 5, 0.5, [lin(`#8a6aa8`), lin(`#b08ac8`), alga[0], alga[1]]);
          solido(x, z, 0.3, 0.1, 0.2, -0.2, 0.62, !1);
        }

        // ================================================ el pazo, en la ladera
        casa({
          id: `pazo`, nombre: `El pazo`, x: -43, z: 62, w: 15, d: 9, yaw: W, y: yPazo, h: 3.9, semilla: 61, suelo: `piedra`, ruina: 0.32, vigas: 1,
          puertas: [[0, 0, 2, 2.8], [2, 5]], ventanas: [[0, -3.6, 1.2, 1, 2.6], [0, 3.6, 1.2, 1, 2.6], [0, 6, 1.2, 1, 2.6], [2, -3.4, 1.2, 1, 2.6], [1, 1, 1.2, 1, 2.6]], brecha: [3, -1.5, 2, 0.3],
          interior(b) {
            // muro que separa el salón de la biblioteca
            obra(() => muro(b.P(2.2, -4.4), b.P(2.2, 4.4), b.y, 3.4, { ruina: 0.35, huecos: [{ c: 3.2, w: 1.6, y0: -1, y1: 2.4 }], semilla: 88, grosor: 0.2 }));
            b.mesa(-3, 0.4, 2, 0.6, 0.8, 0.04);
            for (const e of [-1, 1]) for (let i = 0; i < 3; i++) b.mueble(-4.3 + i * 1.3, 0.4 + e * 1.1, 0.23, 0.23, 0, 0.46, madera[0], i * 0.2 * e);
            // chimenea con el retrato
            b.mueble(-3, 4, 0.95, 0.35, 0, 1.25, gran[5]);
            b.caja(-3, 0.5, 3.63, 0.5, 0.5, 0.03, 0, lin(`#2c2622`));
            b.caja(-3, 2.1, 4.18, 0.7, 0.5, 0.04, 0, cobre);
            b.caja(-3, 2.1, 4.13, 0.6, 0.4, 0.02, 0, lin(`#7d7a5c`), 0.12);
            for (const [ex, ey, er] of [
              [-0.33, 0.05, 0.1],
              [-0.08, 0.1, 0.11],
              [0.2, 0.02, 0.09],
              [0.42, -0.14, 0.08],
            ])
              b.piedra(-3 + ex, 2.05 + ey, 4.09, er, er * 1.3, 3, ex > 0.4 ? lin(`#5a4030`) : lin(`#c8a888`), 0.12);
            // biblioteca: estanterías con libros, escritorio
            for (const [lx, lz, hx, hz] of [
              [4.8, 4.05, 2.2, 0.25],
              [7, 1.2, 0.25, 1.6],
            ]) {
              b.choca(lx, lz, hx, hz, 0, 2.3);
              for (let k = 0; k < 4; k++) {
                b.caja(lx, 0.1 + k * 0.62, lz, hx, 0.03, hz, 0, madera[0]);
                const n = Math.round(Math.max(hx, hz) * (q ? 9 : 4));
                for (let i = 0; i < n; i++) {
                  if (b.rr() < 0.3) continue;
                  const t = -1 + (2 * (i + 0.5)) / n,
                    a = 0.15 + b.rr() * 0.09;
                  b.caja(lx + (hx > hz ? t * hx : 0), 0.13 + k * 0.62 + a, lz + (hx > hz ? 0 : t * hz), hx > hz ? 0.05 : 0.15, a, hx > hz ? 0.15 : 0.05, 0, [lin(`#7a3f38`), lin(`#4a5a72`), lin(`#6a6a44`), lin(`#8a6f4a`)][(b.rr() * 4) | 0]);
                }
              }
            }
            b.mesa(4.6, -0.6, 0.85, 0.5, 0.8, 0.12);
            b.farol(5, 1.02, -0.6);
            b.farol(-2.2, 1.47, 4);
            b.farol(-3.9, 1.02, 0.4);
            b.recuerdo(`pazo`, -3, 1.3, 3.85);
            // solaina: columnas delante de la fachada
            menudo = 0;
            for (const lx of [-6.8, -4.2, -1.7, 1.7, 4.2, 6.8]) {
              b.tubo([lx, 0, -6.6], [lx, 2.6, -6.6], 0.2, 0.17, 9, gran[5]);
              b.caja(lx, 2.68, -6.6, 0.28, 0.1, 0.28, 0, gran[2]);
              b.choca(lx, -6.6, 0.18, 0.18, 0, 2.7);
            }
            b.caja(-3.2, 2.9, -6.6, 3.9, 0.12, 0.25, 0, gran[4]);
            b.choca(-3.2, -6.6, 3.9, 0.25, 2.78, 3.02);
            // escudo sobre la puerta
            b.caja(0, 3.45, -4.82, 0.45, 0.5, 0.08, 0, gran[5]);
            b.caja(0, 3.45, -4.92, 0.28, 0.32, 0.05, 0, cobre);
          },
        });

        // ================================================ el puente viejo
        {
          const z = 46.5,
            x0 = 17.6,
            x1 = 42,
            pilas = [22.6, 29.6, 36.6],
            vanos = [
              [22.6, 29.6],
              [29.6, 36.6],
            ],
            tabl = (x) => 0.12 + 1.15 * Math.sin(clamp((x - x0) / (x1 - x0)) * Math.PI) ** 0.8;
          const n = q ? 32 : 20;
          for (let i = 0; i < n; i++) {
            const a = x0 + ((x1 - x0) * i) / n,
              b = x0 + ((x1 - x0) * (i + 1)) / n,
              x = (a + b) / 2,
              top = tabl(x);
            let bajo = Math.min(top - 0.5, terreno(x, z) - 0.5);
            for (const [p0, p1] of vanos)
              if (x > p0 + 0.7 && x < p1 - 0.7) {
                const c = (p0 + p1) / 2,
                  rad = (p1 - p0) / 2 - 0.65,
                  k = clamp((x - c) / rad, -1, 1);
                bajo = Math.max(bajo, top - 0.55 - (1 - Math.sqrt(1 - k * k)) * rad * 1.05);
              }
            const g = G(x, z),
              hb = (b - a) / 2 + 0.01;
            g.box(x, (top + bajo) / 2, z, hb, (top - bajo) / 2, 1.5, 0, mulc(gran[i % 6], 0.95 + r() * 0.1));
            solido(x, z, hb, 1.5, 0, bajo, top);
            for (const e of [-1, 1]) {
              if (i % 11 === 7 && e > 0) continue;
              g.box(x, top + 0.3, z + e * 1.62, hb, 0.42, 0.14, 0, gran[(i + 2) % 6]);
              solido(x, z + e * 1.62, hb, 0.14, 0, top - 0.3, top + 0.7, !1);
            }
          }
          for (const px of pilas) {
            const y = terreno(px, z);
            G(px, z).box(px, (y + tabl(px)) / 2 - 0.6, z, 0.78, (tabl(px) - y) / 2 + 0.3, 1.56, 0, gran[3]);
            solido(px, z, 0.78, 1.56, 0, y - 2, tabl(px));
            for (const e of [-1, 1]) {
              G(px, z).box(px, y + 1.6, z + e * 1.7, 0.55, 2, 0.55, Math.PI / 4, gran[1]);
              solido(px, z + e * 1.7, 0.55, 0.55, Math.PI / 4, y - 2, y + 3.6);
            }
          }
          for (let i = 0; i < 14; i++) weeds(G(30, z), r, 19 + r() * 21, z + (r() < 0.5 ? -1.8 : 1.8), 0.2 + r() * 0.4, 3, 0.6, alga);
        }

        // ================================================ el muíño, en la otra orilla
        casa({
          id: `muino`, nombre: `El molino`, x: 48.5, z: 48, w: 6.8, d: 6, yaw: EE, y: yMuino, h: 3, semilla: 67, suelo: `piedra`, techo: 0.6, agujero: [1.8, 1, 1.8],
          puertas: [[0, 0.8]], ventanas: [[0, -2], [2, 0]],
          interior(b) {
            // las dos muelas, con su tolva encima
            b.tubo([-1.7, 0, 1.2], [-1.7, 0.5, 1.2], 0.95, 0.95, 12, gran[1]);
            b.disco(-1.7, 0.505, 1.2, 0.95, 0.95, 12, gran[4]);
            b.tubo([-1.7, 0.52, 1.2], [-1.7, 0.8, 1.2], 0.8, 0.8, 12, gran[5]);
            b.disco(-1.7, 0.805, 1.2, 0.8, 0.8, 12, gran[2]);
            b.choca(-1.7, 1.2, 0.8, 0.8, 0, 0.8);
            for (const [ax, az] of [
              [-0.8, -0.8],
              [0.8, -0.8],
              [0.8, 0.8],
              [-0.8, 0.8],
            ])
              b.tubo([-1.7 + ax, 0.4, 1.2 + az], [-1.7 + ax * 0.55, 1.6, 1.2 + az * 0.55], 0.04, 0.04, 5, madera[1]);
            b.tubo([-1.7, 1.15, 1.2], [-1.7, 1.75, 1.2], 0.12, 0.62, 4, madera[2]);
            for (let i = 0; i < 4; i++) b.piedra(2.3 + (i % 2) * 0.55, 0, 1.2 + (i >> 1) * 0.7, 0.36, 0.6, i + 4, lin(`#b0a17c`));
            b.choca(2.6, 1.55, 0.7, 0.75, 0, 0.55);
            b.farol(-2.9, 1.3, 2.4);
            b.recuerdo(`muino`, -1.4, 0.95, 0.75);
          },
        });
        {
          // la rueda del molino, que gira al empujarla
          const g = new Geo(),
            R = 1.9;
          for (const e of [-0.42, 0.42])
            for (let i = 0; i < 12; i++) {
              const a = (i / 12) * TAU,
                b = ((i + 1) / 12) * TAU;
              g.tube([Math.cos(a) * R, Math.sin(a) * R, e], [Math.cos(b) * R, Math.sin(b) * R, e], 0.07, 0.07, 5, madera[0]);
              i % 2 || g.tube([0, 0, e], [Math.cos(a) * R, Math.sin(a) * R, e], 0.06, 0.05, 5, madera[1]);
            }
          for (let i = 0; i < 12; i++) {
            const a = (i / 12) * TAU,
              p = (k, e) => [Math.cos(a) * k, Math.sin(a) * k, e];
            g.quad(p(R - 0.25, -0.42), p(R + 0.18, -0.42), p(R + 0.18, 0.42), p(R - 0.25, 0.42), madera[2]);
            g.quad(p(R - 0.25, 0.42), p(R + 0.18, 0.42), p(R + 0.18, -0.42), p(R - 0.25, -0.42), madera[2]);
          }
          g.tube([0, 0, -0.9], [0, 0, 0.7], 0.12, 0.12, 7, madera[1]);
          rueda = new T.Mesh(g.geometry(), ctx.mat);
          rueda.position.set(48.6, yMuino + 1.5, 52.6);
          rueda.userData.v = 0;
          root.add(rueda);
          solido(48.6, 52.6, 1.95, 0.5, 0, yMuino - 0.6, yMuino + 3.4, !1);
        }

        // ================================================ la barca hundida, en el cauce
        {
          const bz = 27,
            bx = rioX(bz) - 0.6,
            by = terreno(bx, bz) + 0.1,
            yaw = 0.7,
            c = Math.cos(yaw),
            s = Math.sin(yaw),
            g = G(bx, bz),
            P = (a, y, e) => [bx + a * c + e * s, by + y, bz - a * s + e * c],
            sec = [
              [-2.6, 0.12, 0.55],
              [-1.6, 0.62, 0.05],
              [0, 0.85, 0],
              [1.5, 0.72, 0.05],
              [2.5, 0.5, 0.2],
            ],
            az = lin(`#4a7088`),
            rj = lin(`#8a4a3c`);
          for (let i = 0; i + 1 < sec.length; i++) {
            const [x0, w0, y0] = sec[i],
              [x1, w1, y1] = sec[i + 1];
            for (const e of [-1, 1]) {
              for (const [k0, k1, h0, h1, col] of [
                [0.45, 0.85, 0, 0.35, rj],
                [0.85, 1.05, 0.35, 0.78, az],
              ]) {
                const a = P(x0, y0 + h0, e * w0 * k0),
                  b = P(x1, y1 + h0, e * w1 * k0),
                  d = P(x1, y1 * 0.6 + h1, e * w1 * k1),
                  f = P(x0, y0 * 0.6 + h1, e * w0 * k1);
                (g.quad(a, b, d, f, mulc(col, 0.95)), g.quad(a, f, d, b, mulc(madera[2], 0.95)));
              }
            }
            const a = P(x0, y0, -w0 * 0.45),
              b = P(x1, y1, -w1 * 0.45),
              d = P(x1, y1, w1 * 0.45),
              f = P(x0, y0, w0 * 0.45);
            (g.quad(a, f, d, b, madera[0]), g.quad(a, b, d, f, madera[0]));
          }
          for (const a of [-1.3, 0.4, 1.7]) {
            const [x, , z] = P(a, 0, 0);
            g.box(x, by + 0.55, z, 0.14, 0.03, 0.62, yaw, madera[2]);
          }
          for (const e of [-1, 1]) {
            const [x, , z] = P(0.2, 0, e * 0.86);
            solido(x, z, 2, 0.08, yaw, by - 0.5, by + 0.72, !1);
          }
          g.tube(P(-0.6, 0.6, 0.5), P(1.9, 0.3, 1.9), 0.035, 0.035, 5, madera[2]);
          weeds(g, r, bx + 1.5, bz + 1.4, terreno(bx + 1.5, bz + 1.4), 6, 1, alga);
          const [rx, , rz] = P(-1.9, 0, 0);
          recuerdo(`barca`, rx, by + 0.75, rz);
        }

        // ================================================ restos de la obra de la presa
        {
          const x = 13,
            z = -9.5,
            yaw = 0.45,
            y = terreno(x, z),
            c = Math.cos(yaw),
            s = Math.sin(yaw),
            g = G(x, z),
            P = (a, e) => [x + a * c + e * s, z - a * s + e * c],
            verde = lin(`#5d7a68`),
            oxid = lin(`#8a5c40`),
            B = (a, yy, e, hx, hy, hz, col, choca = !0) => {
              const [px, pz] = P(a, e);
              g.box(px, y + yy, pz, hx, hy, hz, yaw, col);
              choca && solido(px, pz, hx, hz, yaw, y + yy - hy, y + yy + hy, !1);
            };
          B(-2.5, 0.95, 0, 0.6, 0.35, 0.75, verde); // morro
          B(-1.4, 0.95, 0, 0.55, 0.38, 0.9, verde); // cabina
          B(-1.4, 2.05, 0, 0.6, 0.07, 0.92, oxid);
          for (const [a, e] of [
            [-1.9, -0.84],
            [-0.9, -0.84],
            [-0.9, 0.84],
            [-1.9, 0.84],
          ])
            B(a, 1.65, e, 0.05, 0.36, 0.05, oxid, !1);
          B(1.1, 0.95, 0, 1.75, 0.08, 1.05, oxid); // caja
          for (const e of [-1, 1]) B(1.1, 1.25, e * 1, 1.75, 0.25, 0.05, verde);
          B(-0.6, 1.3, 0, 0.05, 0.3, 1.02, verde);
          for (const [a, e] of [
            [-2.4, -0.85],
            [-2.4, 0.85],
            [1.7, -1],
            [1.7, 1],
          ]) {
            const [p0, z0] = P(a, e - 0.14),
              [p1, z1] = P(a, e + 0.14);
            g.tube([p0, y + 0.42, z0], [p1, y + 0.42, z1], 0.44, 0.44, 11, lin(`#2d2f2e`));
            for (const [px, pz] of [
              [p0, z0],
              [p1, z1],
            ])
              g.tube([px, y + 0.42, pz], [px + s * 0.02 * Math.sign(e), y + 0.42, pz + c * 0.02 * Math.sign(e)], 0.2, 0.18, 9, oxid);
          }
          weeds(g, r, x + 2, z + 1.7, y, 7, 1, alga);
          // vía con dos vagonetas
          for (let i = 0; i < 26; i++) {
            const vx = -34 + i * 1.3,
              vz = -11 + Math.sin(i * 0.2) * 1.2,
              vy = terreno(vx, vz),
              g2 = G(vx, vz);
            g2.box(vx, vy + 0.05, vz, 0.12, 0.05, 0.75, 0.05, madera[1]);
            for (const e of [-0.42, 0.42]) g2.tube([vx - 0.66, terreno(vx - 0.65, vz) + 0.15, vz + e], [vx + 0.66, terreno(vx + 0.65, vz) + 0.15, vz + e], 0.035, 0.035, 4, oxid);
          }
          for (const i of [7, 16]) {
            const vx = -34 + i * 1.3,
              vz = -11 + Math.sin(i * 0.2) * 1.2,
              vy = terreno(vx, vz),
              g2 = G(vx, vz);
            for (const [a, e, hx, hz] of [
              [0, -0.55, 0.8, 0.05],
              [0, 0.55, 0.8, 0.05],
              [-0.78, 0, 0.05, 0.55],
              [0.78, 0, 0.05, 0.55],
            ])
              g2.box(vx + a, vy + 0.85, vz + e, hx, 0.38, hz, 0, oxid);
            g2.box(vx, vy + 0.47, vz, 0.8, 0.05, 0.55, 0, oxid);
            i === 16 && g2.rock(vx, vy + 0.75, vz, 0.55, 0.4, 4, gran[2]);
            solido(vx, vz, 0.83, 0.6, 0, vy - 0.2, vy + 1.23, !1);
          }
        }

        // ================================================ la alvariza (colmenas) y el souto
        {
          const x = 60,
            z = 28,
            R = 5,
            n = 11;
          for (let i = 0; i < n; i++) {
            const a0 = -Math.PI + 0.32 + (i / n) * (TAU - 0.64),
              a1 = -Math.PI + 0.32 + ((i + 1) / n) * (TAU - 0.64);
            muro([x + Math.cos(a1) * R, z + Math.sin(a1) * R], [x + Math.cos(a0) * R, z + Math.sin(a0) * R], yAlv, 2.4, { ruina: 0.35, semilla: 90 + i });
          }
          edificios.push({ id: `alvariza`, nombre: `La alvariza de las abejas`, x, z, w: 9, d: 9, y: yAlv, h: 2.4, techo: 0, yaw: 0, dentro: (a, b, k = 0) => Math.hypot(a - x, b - z) < R + k, puerta: { fuera: [x - 6.6, z], dentro: [x - 3.4, z] } });
          for (let i = 0; i < 9; i++) {
            const a = -1.9 + i * 0.47,
              px = x + Math.cos(a) * 3.4,
              pz = z + Math.sin(a) * 3.4,
              g = G(px, pz);
            g.tube([px, yAlv, pz], [px, yAlv + 0.75, pz], 0.27, 0.25, 9, lin(`#8a6a48`), lin(`#7a5a3c`));
            g.box(px, yAlv + 0.8, pz, 0.36, 0.04, 0.36, a, lousa[i % 4]);
            solido(px, pz, 0.26, 0.26, 0, yAlv - 0.2, yAlv + 0.84, !1);
          }
          farol(edificios.at(-1), x + 1.2, yAlv + 0.3, z + 0.6);
        }
        for (const [x, z, h, k] of [
          [50, 70, 7.5, 2],
          [56, 73, 8.5, 9],
          [53.5, 80, 7, 11],
          [61, 78, 8, 14],
          [58, 85, 7, 17],
          [48, 87, 6.5, 19],
          [-28, 48, 7, 23],
          [-31, 14, 7.5, 29],
          [-37, 9, 6.5, 31],
          [-27, 73, 7.5, 37],
          [-34, 78, 7, 41],
          [43, 20, 7, 43],
          [47, 9, 7.5, 47],
          [16, 60, 7.5, 53],
          [18.2, 74, 7, 59],
          [13.5, 3, 6.5, 61],
          [-14, 91, 7.5, 67],
          [2, 94, 7, 71],
          [-52, 40, 6, 73],
          [70, 55, 6, 79],
        ])
          arbol(x, z, h, k, 1 + (k % 3) * 0.2);
        // muros de finca bajos: se pasan nadando por encima
        for (const [a, b] of [
          [[13.5, 7], [13.5, 38]],
          [[-27.5, 6], [-27.5, 27]],
          [[-27.5, 36], [-27.5, 44]],
          [[-20, 60], [-20, 82]],
          [[44, 60], [66, 63]],
          [[46, 24], [46, 38]],
          [[-54, 47], [-32, 47]],
        ]) {
          const m = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 5));
          for (let i = 0; i < m; i++) {
            if (r() < 0.12) continue;
            const p = (t) => [a[0] + ((b[0] - a[0]) * t) / m, a[1] + ((b[1] - a[1]) * t) / m],
              [mx, mz] = p(i + 0.5);
            muro(p(i), p(i + 1), Math.min(terreno(...p(i)), terreno(mx, mz), terreno(...p(i + 1))) - 0.1, 1.15, { ruina: 0.55, grosor: 0.2 });
          }
        }
        // garganta del río al sur: peñascos entre los que se pasa, y un arco de roca
        for (let i = 0; i < 26; i++) {
          const x = rioX(100) + (r() - 0.5) * 52,
            z = 97 + r() * 24;
          Math.abs(x - rioX(z)) < 3.4 || penedo(x, z, 0.9 + r() * 2.1, 1 + r() * 2.6, i + 3);
        }
        {
          const x = rioX(98),
            z = 98,
            g = G(x, z);
          for (let i = 0; i <= 10; i++) {
            const a = (i / 10) * Math.PI,
              px = x + Math.cos(a) * 6.2,
              py = -4 + Math.sin(a) * 8.4;
            g.rock(px, py, z + Math.sin(i * 1.7) * 0.4, 1.5 + (i % 3) * 0.25, 1.5, i + 5, mixc(gran[i % 6], limo[i % 3], 0.3));
            solido(px, z, 1.1, 1, i * 0.4, py - 0.9, py + 1.1);
          }
        }
        // cantos del cauce, rocas sueltas y praderas de algas (fuera de sendas y casas)
        const lejos = (x, z, m) => !edificios.some((b) => b.dentro(x, z, m)) && !(Math.abs(x) < 2.6 && z > -2 && z < 62) && !(Math.abs(z - 46.5) < 5 && x > -12 && x < 44);
        for (let i = 0; i < (q ? 90 : 45); i++) {
          const z = -14 + r() * 112,
            x = rioX(z) + (r() - 0.5) * 11;
          Math.abs(z - 46.5) > 3 && Math.abs(z - 27) > 3.5 && penedo(x, z, 0.25 + r() * 0.6, 0.25 + r() * 0.3, i + 7);
        }
        for (let i = 0; i < 46; i++) {
          const x = LIM.x0 + 8 + r() * (LIM.x1 - LIM.x0 - 16),
            z = -12 + r() * 125;
          lejos(x, z, 2.5) && terreno(x, z) > 0.8 && penedo(x, z, 0.5 + r() * 1.5, 0.4 + r() * 1.3, i + 9);
        }
        for (let i = 0; i < (q === 0 ? 170 : q === 1 ? 330 : 520); i++) {
          const x = LIM.x0 + 6 + r() * (LIM.x1 - LIM.x0 - 12),
            z = -16 + r() * 134;
          lejos(x, z, 0.8) && matas(x, z, r, x, z, terreno(x, z) - 0.05, 3 + ((r() * 4) | 0), 0.6 + r() * (r() < 0.2 ? 2.4 : 1.1), alga);
        }

        // ================================================ el agua y su vida
        rope({ geo: ctx.geo, lin }, 2.9, 0, TOP);
        const surf = surface(ctx, TOP, [LIM.x0 - 30, LIM.z0 - 20, LIM.x1 + 30, LIM.z1 + 30], `#cdeee4`);
        daylight(ctx, surf, `#33555a`, `#5a9a98`);
        shafts(
          ctx,
          [
            [2, 5, 1.4, 2.6, 0.12],
            [-3, 22, 1.8, 3, 0.08, 1.2],
            [4, 47, 2.2, 3.6, 0.1, 1.3],
            [0, 72, 2, 3.4, 0.05, 1.2],
            [-16, 34, 1.6, 2.8, 0.13],
            [29, 40, 2, 3.4, 0.09],
            [-34, 32, 1.8, 3, 0.1],
            [-43, 60, 1.6, 2.6, 0.06],
            [56, 77, 2, 3.4, 0.12],
          ].slice(0, q === 0 ? 5 : 9),
          TOP,
          `#cfeee6`,
        );
        fish(
          ctx,
          [
            { n: 26, x: 1, y: 5.2, z: 24, r: 7, spread: 2.6, speed: 0.16, size: 0.75, color: `#a9b8b4`, ph: 0 },
            { n: 18, x: 0, y: 6.6, z: 72, r: 6, spread: 2, speed: -0.2, size: 0.6, color: `#c0c8b8`, ph: 2 },
            { n: 22, x: 29, y: -2.6, z: 40, r: 6, spread: 2.2, speed: 0.14, size: 0.8, color: `#8fa8a0`, ph: 1, oval: 2.6 },
            { n: 12, x: 5, y: 2.2, z: 48, r: 5, spread: 1.4, speed: -0.24, size: 0.4, color: `#d8b878`, ph: 4 },
            { n: 5, x: -14, y: 3.4, z: 30, r: 9, spread: 1.6, speed: 0.1, size: 1.6, color: `#7a8a6a`, ph: 3, oval: 1.8 },
            { n: 16, x: -38, y: 5.5, z: 45, r: 8, spread: 2.2, speed: 0.15, size: 0.65, color: `#b0beb0`, ph: 5, oval: 1.6 },
            { n: 16, x: 56, y: 5.2, z: 74, r: 7, spread: 2.2, speed: -0.17, size: 0.6, color: `#b8c0a8`, ph: 6 },
          ].map((s) => (q === 0 ? { ...s, n: Math.ceil(s.n * 0.55) } : s)),
        );
        life(ctx, [LIM.x0 + 10, LIM.z0, LIM.x1 - 10, LIM.z1 - 10], TOP);
        // un relleno por detrás del paseante, para que se vea bien su ropa
        const relleno = new T.PointLight(new T.Color(`#bfe0dc`), 1.1, 0, 0);
        root.add(relleno);

        // ================================================ mallas a trozos y cada fotograma
        const trozos = [];
        let tris = 0;
        // hasta dónde se dibuja (más allá, la niebla del agua ya lo tapa)
        const lejos0 = q === 0 ? 46 : q === 1 ? 62 : 78,
          lejos1 = q === 0 ? 20 : q === 1 ? 28 : 40;
        q === 0 && (ctx.U.uFogD.value = 0.046);
        for (const g of geos.values()) {
          if (!g.P.length) continue;
          const m = new T.Mesh(g.geometry(), ctx.mat);
          m.geometry.computeBoundingSphere();
          tris += g.tris;
          m.userData.lejos = g.capa ? lejos1 : lejos0;
          root.add(m);
          trozos.push(m);
        }
        ctx.extraTris = (ctx.extraTris ?? 0) + tris;
        geos = null;
        let ver = 0;
        ctx.ticks.push((t, dt, s) => {
          relleno.position.set(s.x, s.y + 4.2, s.z - 0.5);
          if ((ver -= dt) <= 0) {
            ver = 0.35;
            for (const m of trozos) {
              const b = m.geometry.boundingSphere;
              m.visible = Math.hypot(b.center.x - s.x, b.center.z - s.z) < b.radius * 0.8 + m.userData.lejos;
            }
          }
          for (const f of faroles) {
            // se encienden al entrar y quedan encendidos; en la fiesta, todos
            const cerca = Math.abs(s.x - f.x) < 14 && Math.abs(s.z - f.z) < 14 && f.b.dentro(s.x, s.z, 0.2);
            cerca && (f.on = !0);
            const k = f.on || fiesta ? 1 : 0;
            f.k += (k - f.k) * Math.min(1, dt * 1.6);
            f.malla.visible = f.k > 0.05;
            f.luz.k = f.k * 0.62;
          }
          for (const p of puestos) {
            const ya = hallados.has(p.id);
            p.malla.visible = !ya;
            p.luz.k = ya ? 0.2 : 0.55;
            if (!ya && Math.abs(s.x - p.x) < 40) {
              p.malla.position.y = p.y + 0.45 + (s.calm ? 0 : 0.06 * Math.sin(t * 1.4 + p.x));
              p.malla.rotation.y = s.calm ? 0 : t * 0.7;
            }
          }
          if (rueda.userData.v) {
            rueda.rotation.z += rueda.userData.v * dt;
            rueda.userData.v *= Math.exp(-dt * 0.35);
            Math.abs(rueda.userData.v) < 0.01 && (rueda.userData.v = 0);
          }
          const g = campana.userData;
          if (g.gira) {
            g.gira = Math.max(0, g.gira - dt / 7);
            campana.rotation.z = s.calm ? 0 : Math.sin(t * 2.6) * 0.42 * g.gira;
          }
        });
        E.aldea.tris = tris;
      }

      Lg.add(def);

      // ================================================================ cosas que hacer
      const aqui = () => Lg.id === `aldea`;
      const ayuda = () => ({ say: (t) => E.ui?.notify?.(t), lv: E.api?.lv, snd: Lg.snd });
      // distancia con la altura en cuenta: lo de arriba no se ofrece desde abajo
      const dist = (p, x, y, z) => (aqui() && Math.abs(p.y - O.y - y) < 1.9 ? Math.hypot(p.x - O.x - x, p.z - O.z - z) : 1 / 0);
      let mirado = null;
      E.actions.add({
        id: `aldea-recuerdo`,
        radius: 1.9,
        label: () => (mirado && hallados.has(mirado.id) ? `Volver a mirar` : `Mirar de cerca`),
        distance(p) {
          if (!aqui()) return 1 / 0;
          let m = 1 / 0;
          for (const o of puestos) {
            const d = dist(p, o.x, o.y - 0.6, o.z);
            d < m && ((m = d), (mirado = o));
          }
          return m;
        },
        run: () => mirado && hallar(mirado, ayuda()),
      });
      // salir desde cualquier sitio, en cuanto se llega arriba
      E.actions.add({
        id: `aldea-arriba`,
        radius: 3,
        label: `Salir a la superficie`,
        distance: (p) => (aqui() && p.y - O.y > TECHO - 0.7 ? 2.4 : 1 / 0),
        run: () => Lg.leave(),
      });
      const cosa = (id, x, y, z, radio, etiqueta, hacer) => E.actions.add({ id: `aldea-${id}`, radius: radio, label: etiqueta, distance: (p) => dist(p, x, y, z), run: () => hacer(ayuda()) });
      cosa(`campana`, -7.15, 8.8, 64.8, 2.2, `Tocar la campana`, ({ snd, say }) => {
        campana && (campana.userData.gira = 1);
        snd.bell(0.07, 174);
        setTimeout(() => aqui() && snd.bell(0.045, 174), 2300);
        say(`La campana suena despacio y todo el valle la oye.`);
      });
      cosa(`armonio`, -2.7, 0, 76.6, 1.7, `Tocar el armonio`, ({ snd }) => {
        // una melodía corta y original, distinta según la vez
        const esc = [220, 246.9, 261.6, 293.7, 329.6, 392, 440],
          m = [
            [4, 3, 2, 4, 5, 4, 2, 0],
            [0, 2, 4, 3, 2, 1, 2, 0],
            [6, 5, 4, 2, 3, 4, 1, 0],
          ][Math.floor(Math.random() * 3)];
        m.forEach((n, i) => {
          snd.blip({ f0: esc[n], f1: esc[n], dur: 1.1, vol: 0.02, type: `triangle`, lp: 1100, verb: 0.9, delay: i * 0.46 });
          i % 2 || snd.blip({ f0: esc[n] / 2, f1: esc[n] / 2, dur: 1.5, vol: 0.014, type: `triangle`, lp: 600, verb: 0.9, delay: i * 0.46 });
        });
      });
      cosa(`rueda`, 48.6, 0.35, 54, 2.3, `Empujar la rueda del molino`, ({ snd, lv }) => {
        rueda && (rueda.userData.v = 1.5);
        lv?.gesture?.(`flower`);
        snd.thump({ f: 150, q: 8, dur: 1.3, vol: 0.05 });
      });
      cosa(`fonte`, 9.5, 0, 49.2, 1.6, `Sentarse junto al lavadero`, ({ lv }) => lv?.gesture?.(`sit`));
      cosa(`carballo`, -9.6, 0, 50.6, 1.9, `Sentarse bajo el carballo`, ({ lv }) => lv?.gesture?.(`sit`));
      cosa(`coro`, 1.4, 3.37, 63.7, 1.8, `Sentarse en el coro`, ({ lv }) => lv?.gesture?.(`sit`));
      cosa(`cauce`, 30, 1.25, 46.5, 2, `Mirar el cauce viejo`, ({ say }) => say(`Por aquí abajo corría el río antes de la presa. Se puede bajar nadando y pasar bajo los arcos.`));
      cosa(`perro`, 9.3, 0, 79.5, 2, `Leer la lápida pequeña`, ({ say, lv }) => {
        lv?.gesture?.(`flower`);
        say(`«Listón, perro del cura y de todos. Venía a misa por el pan.»`);
      });

      // ================================================================ botones de subir y bajar
      let mano = 0; // lo que piden los botones: 1 sube, -1 baja
      const caja = document.createElement(`div`);
      caja.className = `lv-nadar`;
      caja.hidden = !0;
      const css = document.createElement(`style`);
      css.textContent = `
.lv-nadar{position:absolute;right:max(24px,calc(var(--inset-right,0px) + 14px));bottom:176px;display:flex;flex-direction:column;gap:10px;z-index:4}
.lv-nadar[hidden]{display:none}
.lv-nadar button{width:58px;height:58px;min-height:0;padding:0;border-radius:50%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;font-size:.72rem;touch-action:none;user-select:none;-webkit-user-select:none}
.lv-nadar button svg{width:20px;height:20px}
.lv-nadar button[data-pulsado=true]{background:#e9c46a;color:#1c2b27}
@media (pointer:fine) and (min-width:761px){.lv-nadar{bottom:96px}.lv-nadar button{width:50px;height:50px}}
@media (max-height:470px){.lv-nadar{bottom:128px;flex-direction:row}}
body.lv-flota .lv-nadar{bottom:176px}
body.cine .lv-nadar,body.taller-open .lv-nadar{display:none}`;
      document.head.append(css);
      const flecha = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
      for (const [n, v, d, tecla] of [
        [`Subir`, 1, `M12 19V5M6 11l6-6 6 6`, `Space`],
        [`Bajar`, -1, `M12 5v14M6 13l6 6 6-6`, `C`],
      ]) {
        const b = document.createElement(`button`);
        b.type = `button`;
        b.className = `tool`;
        b.innerHTML = flecha(d) + `<span>${n}</span>`;
        b.setAttribute(`aria-label`, n);
        b.title = `${n} · ${v > 0 ? `Espacio` : `C`}`;
        b.setAttribute(`aria-keyshortcuts`, tecla);
        let id = null,
          fin = 0;
        const suelta = () => ((id = null), (mano = mano === v ? 0 : mano), (b.dataset.pulsado = `false`));
        b.addEventListener(`pointerdown`, (e) => {
          (clearTimeout(fin), (id = e.pointerId), (mano = v), (b.dataset.pulsado = `true`));
          try {
            b.setPointerCapture(id);
          } catch {}
        });
        for (const ev of [`pointerup`, `pointercancel`, `lostpointercapture`]) b.addEventListener(ev, (e) => e.pointerId === id && suelta());
        // con el teclado o el lector de pantalla, cada pulsación sube o baja un tramo
        b.addEventListener(`click`, (e) => e.detail === 0 && ((mano = v), clearTimeout(fin), (fin = setTimeout(suelta, 700))));
        b.addEventListener(`contextmenu`, (e) => e.preventDefault());
        addEventListener(`blur`, suelta);
        caja.append(b);
      }
      (ui?.railRight?.parentElement ?? document.body).append(caja);
      E._mano = () => mano;
      let avisado = E.storage.get(`aldea:nadar`, !1),
        espera = 0;
      E.bus.on(`frame`, ({ dt }) => {
        // los mismos botones sirven para flotar fuera de la estación espacial (estacion-espacial.js)
        const si = aqui(),
          ver = si || !!E._flota?.();
        if (caja.hidden === ver) {
          caja.hidden = !ver;
          document.body.classList.toggle(`lv-en-aldea`, si);
          document.body.classList.toggle(`lv-flota`, ver && !si);
          // flotando en el espacio no hay bici, vuelo ni lápidas: esos botones se quitan
          ui?.railRight && (ui.railRight.style.display = ver && !si ? `none` : ``);
          mano = 0;
          espera = 7;
        }
        if (si && !avisado && (espera -= dt) <= 0) {
          avisado = !0;
          E.storage.set(`aldea:nadar`, !0);
          E.ui?.notify?.(matchMedia?.(`(pointer: coarse)`)?.matches ? `Mantén «Subir» o «Bajar» para nadar. Hay ${NREC} recuerdos escondidos en las ruinas.` : `Espacio sube y C baja. Hay ${NREC} recuerdos escondidos en las ruinas.`);
        }
      });

      // para las pruebas (tools y pruebas/aldea.mjs)
      let encuadre;
      E.aldea = {
        libre,
        agua,
        origen: O,
        TOP,
        TECHO,
        terreno,
        piso,
        apartar,
        libreEn,
        cielo,
        enLimites,
        relieve,
        tris: 0,
        get edificios() {
          return edificios.map((b) => ({ id: b.id, nombre: b.nombre, x: b.x, z: b.z, y: b.y, h: b.h, w: b.w, d: b.d, techo: b.techo, puerta: b.puerta }));
        },
        get puestos() {
          return puestos.map((p) => ({ id: p.id, x: p.x, y: p.y, z: p.z, visto: hallados.has(p.id) }));
        },
        get faroles() {
          return faroles.map((f) => ({ id: f.b.id, x: f.x, y: f.y, z: f.z, on: !!f.on, k: f.k }));
        },
        get solidos() {
          return solidos.length;
        },
        get hueco() {
          return abre.value;
        },
        // la cámara de antes (pegada al muro), para comparar en las pruebas
        camaraVieja(si) {
          encuadre ??= libre.encuadre;
          libre.encuadre = si ? void 0 : encuadre;
          abre.value = si ? -1 : 0;
        },
        olvidar() {
          hallados = new Set();
          fiesta = 0;
          E.storage.set(`aldea:recuerdos`, []);
        },
        // coloca al paseante (coordenadas propias), para pruebas
        poner(x, z, cara, y) {
          if (!aqui()) return !1;
          const ok = Lg.pisar(`cuerda`, [x, z], cara);
          return ok;
        },
      };
    },
  });
})();
