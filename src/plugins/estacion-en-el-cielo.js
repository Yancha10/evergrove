// Plugin: la Estación Espacial en el cielo
// ------------------------------------------------------------------------------
// En las noches despejadas de la Tierra, de vez en cuando, la Estación Espacial cruza
// el cielo como de verdad: un punto blanco y fijo (no titila, como los planetas), que
// aparece bajo por el oeste, sube despacio, cruza unos 100° de cielo en unos cuatro
// minutos hacia el este y, antes de ponerse, se apaga de golpe al entrar en la sombra
// de la Tierra (enrojeciendo un instante). Hay unas pocas pasadas por noche, a horas
// sueltas; al empezar una sale un aviso para mirar arriba. Las nubes del cielo del juego
// la tapan al pasar por detrás, y no se ve de día, con lluvia o niebla, dentro de las
// casas ni fuera de la Tierra.
// Coste: un dibujado (un solo punto) y nada creado en cada fotograma.
// Para pruebas: Evergrove.cieloIss.start() lanza una pasada ya.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `estacion-en-el-cielo`,
    setup(E) {
      const T = E.three(),
        lv = E.api?.lv;
      if (!T?.Points || !T.ShaderMaterial || !T.BufferGeometry || !T.BufferAttribute) return;

      // Las mismas nubes que dibuja el cielo del juego (copiadas de ceo-noite.js).
      const NUBES = `
float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));p3+=dot(p3,p3.yzx+19.19);return fract((p3.x+p3.y)*p3.z);}
float field(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),u.x),u.y);}
float clouds(vec2 p){float v=field(p)*.49;mat2 r=mat2(.8,-.6,.6,.8);p=r*p*2.13+12.;v+=field(p)*.27;p=r*p*2.23+37.;v+=field(p)*.15;p=r*p*2.45+6.;v+=field(p)*.065;p=r*p*2.2+16.;return v+field(p)*.025;}
float cover(vec3 d,float clock,float cloudiness){
 if(d.y<=.008)return 0.;
 vec2 q=d.xz/(d.y+.075)*1.13+vec2(clock*.005,1.7);
 return smoothstep(.465-cloudiness,.561-cloudiness,clouds(q))*smoothstep(.01,.16,clamp(d.y,0.,1.));
}`;
      const geo = new T.BufferGeometry();
      geo.setAttribute(`position`, new T.BufferAttribute(new Float32Array(3), 3));
      const U = {
        dir: { value: new T.Vector3(0, 1, 0) },
        amount: { value: 0 },
        dusk: { value: 0 },
        clock: { value: 0 },
        cloudiness: { value: -0.035 },
        px: { value: 1 },
      };
      const mat = new T.ShaderMaterial({
        transparent: !0,
        depthWrite: !1,
        fog: !1,
        blending: T.AdditiveBlending ?? 2,
        uniforms: U,
        vertexShader: `uniform vec3 dir;uniform float amount,dusk,clock,cloudiness,px;varying vec3 col;varying float a;${NUBES}
  void main(){
   vec3 d=normalize(dir);
   // Luz fija, sin titilar; cerca del horizonte se apaga y amarillea un poco por la bruma.
   float hz=smoothstep(-.005,.14,d.y);
   a=amount*hz*(1.-cover(d,clock,cloudiness)*.97);
   col=mix(vec3(1.,.86,.66),vec3(1.,.98,.95),hz);
   col=mix(col,vec3(1.,.5,.3),dusk*.75);
   if(a<.003){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;return;}
   vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*d,1.);
   gl_Position=p.xyww;
   gl_PointSize=6.5*px;
  }`,
        fragmentShader: `varying vec3 col;varying float a;
  void main(){
   float r=length(gl_PointCoord-.5)*2.;
   float o=a*((1.-smoothstep(.12,1.,r))*.55+exp(-r*r*16.)*1.1);
   if(o<.002)discard;
   gl_FragColor=vec4(col*o,1.);
  }`,
      });
      const dot = new T.Points(geo, mat);
      dot.frustumCulled = !1;
      // Después de las estrellas y la luna de ceo-noite, antes de las cordilleras lejanas.
      dot.renderOrder = -58;
      dot.name = `Estación Espacial en el cielo`;
      dot.visible = !1;
      E.world.add(dot);

      // Una pasada es un trozo de círculo máximo: R es el punto del horizonte por donde
      // saldría (al oeste) y C el punto más alto, 90° más allá. P(θ) = cos θ·R + sin θ·C.
      const R = new Float64Array(3),
        C = new Float64Array(3),
        rnd = Math.random;
      const pass = { on: !1, t: 0, dur: 240, th0: 0, th1: 0, max: 0, count: 0 };
      const dirAz = (az, alt, out) => {
        // En el juego el norte es z negativa y el este x positiva.
        out[0] = Math.sin(az) * Math.cos(alt);
        out[1] = Math.sin(alt);
        out[2] = -Math.cos(az) * Math.cos(alt);
        return out;
      };
      function start(say = !0) {
        const azR = ((270 + (rnd() - 0.5) * 70) * Math.PI) / 180,
          side = rnd() < 0.5 ? 1 : -1,
          e = ((22 + rnd() * 58) * Math.PI) / 180;
        dirAz(azR, 0, R);
        // el punto más alto, al norte o al sur según la pasada
        const h = [0, 0, 0];
        dirAz(azR + (side * Math.PI) / 2, 0, h);
        C[0] = h[0] * Math.cos(e);
        C[1] = Math.sin(e);
        C[2] = h[2] * Math.cos(e);
        // aparece a unos 3° sobre el horizonte y recorre unos 100° hasta la sombra
        pass.th0 = Math.asin(Math.min(1, Math.sin((3 * Math.PI) / 180) / Math.sin(e)));
        pass.th1 = pass.th0 + ((96 + rnd() * 10) * Math.PI) / 180;
        pass.dur = 225 + rnd() * 30;
        pass.max = e;
        pass.t = 0;
        pass.on = !0;
        pass.count++;
        say && E.ui?.notify?.(`Mira al cielo: pasa la Estación Espacial, de oeste a este.`);
        return !0;
      }

      let cielo = null,
        espera = 0,
        noche = 0,
        next = 40 + rnd() * 120; // segundos de noche despejada hasta la próxima pasada
      const buscaCielo = (s) => {
        cielo = null;
        for (const o of s?.children ?? []) {
          const u = o.material?.uniforms;
          if (u?.topSky && u.cosmos && u.cloudiness) {
            cielo = u;
            break;
          }
        }
      };
      E.bus.on(`scene`, buscaCielo);

      E.bus.on(`frame`, ({ t, dt, env, player: p }) => {
        const step = Math.min(0.1, dt ?? 0.016);
        const fuera = !!p && p.space === `earth` && !p.inside && !E._alt?.();
        if ((espera -= step) <= 0) {
          espera = 5;
          cielo || buscaCielo(lv?.scene?.());
          U.px.value = lv?.renderer?.()?.getPixelRatio?.() ?? 1;
        }
        // La misma noche que ceo-noite: oscuro, sin nubes cerradas, lluvia ni niebla.
        const light = env?.light ?? 1,
          claro = (1 - Math.min(1, env?.cloud ?? 0)) * (1 - Math.max(0, Math.min(1, ((env?.fog ?? 0) - 0.008) / 0.012))),
          oscuro = Math.max(0, Math.min(1, (0.42 - light) / 0.3)),
          want = fuera ? oscuro * oscuro * (3 - 2 * oscuro) * claro : 0;
        noche += (want - noche) * 0.04;
        // Solo cuenta el tiempo de noche despejada fuera; al llegar a cero sale una pasada.
        if (!pass.on && want > 0.6 && (next -= step) <= 0) {
          start(!0);
          next = 240 + rnd() * 600;
        }
        if (pass.on) {
          pass.t += step;
          const k = Math.min(1, pass.t / pass.dur),
            th = pass.th0 + (pass.th1 - pass.th0) * k,
            c = Math.cos(th),
            s = Math.sin(th);
          U.dir.value.set(c * R[0] + s * C[0], c * R[1] + s * C[1], c * R[2] + s * C[2]);
          // Entra poco a poco al principio; al final se apaga en unos segundos (la sombra).
          const fin = pass.dur - pass.t,
            fadeIn = Math.min(1, pass.t / 10),
            fadeOut = Math.max(0, Math.min(1, fin / 6));
          U.dusk.value = 1 - Math.max(0, Math.min(1, (fin - 1) / 9));
          U.amount.value = 1.25 * noche * fadeIn * fadeOut * fadeOut;
          if (pass.t >= pass.dur) pass.on = !1;
        } else U.amount.value = 0;
        U.clock.value = t;
        U.cloudiness.value = cielo ? cielo.cloudiness.value : -0.035 + 0.159 * (env?.cloud ?? 0);
        dot.visible = pass.on && U.amount.value > 0.004;
      });

      E.cieloIss = {
        get active() {
          return pass.on;
        },
        get visible() {
          return dot.visible;
        },
        get amount() {
          return U.amount.value;
        },
        get next() {
          return next;
        },
        get passes() {
          return pass.count;
        },
        get progress() {
          return pass.on ? pass.t / pass.dur : 0;
        },
        dir: () => U.dir.value.clone(),
        start: () => start(!0),
      };
    },
  });
})();
