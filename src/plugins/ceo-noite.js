// Plugin: ceo de noite
// ------------------------------------------------------------------------------
// En las noches despejadas de la Tierra se ve la Vía Láctea como una franja suave de
// estrellitas y polvo de luz, y sobre ella Orión, la Osa Mayor, Casiopea, la Polar,
// Sirio, Aldebarán y las Pléyades, titilando un poco. La luna del cielo del juego
// muestra su fase real del día (creciente, llena, menguante), y en las noches de
// Gemínidas (13 y 14 de diciembre), Perseidas (11 a 13 de agosto) y alguna noche
// suelta caen más estrellas fugaces, saliendo todas del mismo punto del cielo.
// Todo se apaga de día, con lluvia, niebla o nubes, dentro de las casas y fuera de
// la Tierra, y las nubes sueltas del cielo tapan las estrellas que pasan por detrás.
// Coste: dos dibujados (unos 3.200 puntos y una malla de seis cuadraditos), sin
// texturas, sin luces y sin crear nada en cada fotograma.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `ceo-noite`,
    setup(E) {
      const T = E.three(),
        lv = E.api?.lv;
      if (!T?.Points || !T.ShaderMaterial || !T.BufferGeometry || !T.Mesh) return;

      // Orientación del cielo: latitud de Galicia, hora sidérea de una noche de invierno
      // y un giro de acimut para que nada choque con la luna del juego, que está fija al
      // nornordeste (dirección 0.4, 0.42, -1 del sombreador del cielo).
      const LAT = (42.6 * Math.PI) / 180,
        LST = 6,
        GIRO = (120 * Math.PI) / 180;
      function dirEq(raH, decG, out) {
        const H = ((LST - raH) * 15 * Math.PI) / 180,
          d = (decG * Math.PI) / 180;
        const alt = Math.asin(Math.sin(LAT) * Math.sin(d) + Math.cos(LAT) * Math.cos(d) * Math.cos(H));
        const az = Math.atan2(-Math.sin(H) * Math.cos(d), Math.cos(LAT) * Math.sin(d) - Math.sin(LAT) * Math.cos(d) * Math.cos(H)) + GIRO;
        // En el juego el norte es z negativa y el este x positiva.
        out[0] = Math.sin(az) * Math.cos(alt);
        out[1] = Math.sin(alt);
        out[2] = -Math.cos(az) * Math.cos(alt);
        return out;
      }
      // De coordenadas galácticas a ecuatoriales (J2000), para trazar la Vía Láctea real.
      const R = [-0.0548755604, -0.873437090, -0.4838350155, 0.4941094279, -0.44482963, 0.7469822445, -0.867666149, -0.1980763734, 0.4559837762];
      function dirGal(l, b, out) {
        const gx = Math.cos(b) * Math.cos(l),
          gy = Math.cos(b) * Math.sin(l),
          gz = Math.sin(b);
        const ex = R[0] * gx + R[3] * gy + R[6] * gz,
          ey = R[1] * gx + R[4] * gy + R[7] * gz,
          ez = R[2] * gx + R[5] * gy + R[8] * gz;
        const ra = ((Math.atan2(ey, ex) * 12) / Math.PI + 24) % 24,
          dec = (Math.asin(Math.max(-1, Math.min(1, ez))) * 180) / Math.PI;
        return dirEq(ra, dec, out);
      }
      // Azar con semilla fija: el cielo es siempre el mismo.
      let sem = 20261221;
      const rnd = () => {
        sem = (sem + 0x6d2b79f5) | 0;
        let t = Math.imul(sem ^ (sem >>> 15), 1 | sem);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
      const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.2831853 * rnd());

      // Estrellas con nombre: ascensión recta (h), declinación (grados), magnitud.
      const NOMBRADAS = [
        // Orión
        [5.919, 7.41, 0.5, 1], [5.242, -8.2, 0.13, 0], [5.419, 6.35, 1.64, 0], [5.796, -9.67, 2.06, 0],
        [5.679, -1.94, 1.77, 0], [5.604, -1.2, 1.69, 0], [5.533, -0.3, 2.23, 0], [5.585, 9.93, 3.4, 0],
        // Osa Mayor (el Carro)
        [11.062, 61.75, 1.8, 0.6], [11.031, 56.38, 2.37, 0], [11.897, 53.69, 2.44, 0], [12.257, 57.03, 3.31, 0],
        [12.9, 55.96, 1.77, 0], [13.399, 54.93, 2.04, 0], [13.792, 49.31, 1.86, 0],
        // Casiopea
        [0.153, 59.15, 2.27, 0.3], [0.675, 56.54, 2.24, 0.8], [0.945, 60.72, 2.47, 0], [1.43, 60.24, 2.68, 0], [1.907, 63.67, 3.37, 0],
        // La Polar, Sirio y Aldebarán
        [2.53, 89.26, 2.0, 0.4], [6.752, -16.72, -1.46, 0], [4.599, 16.51, 0.85, 1],
        // Las Pléyades, un racimo pequeño
        [3.791, 24.11, 2.9, 0], [3.749, 24.37, 3.7, 0], [3.82, 24.05, 3.6, 0], [3.763, 24.47, 4.3, 0], [3.774, 23.95, 4.2, 0], [3.736, 24.11, 4.6, 0],
      ];
      // Las mismas nubes que dibuja el cielo del juego, para que tapen lo que pasa por detrás.
      const NUBES = `
float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));p3+=dot(p3,p3.yzx+19.19);return fract((p3.x+p3.y)*p3.z);}
float field(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),u.x),u.y);}
float clouds(vec2 p){float v=field(p)*.49;mat2 r=mat2(.8,-.6,.6,.8);p=r*p*2.13+12.;v+=field(p)*.27;p=r*p*2.23+37.;v+=field(p)*.15;p=r*p*2.45+6.;v+=field(p)*.065;p=r*p*2.2+16.;return v+field(p)*.025;}
float cover(vec3 d,float clock,float cloudiness){
 if(d.y<=.008)return 0.;
 vec2 q=d.xz/(d.y+.075)*1.13+vec2(clock*.005,1.7);
 return smoothstep(.465-cloudiness,.561-cloudiness,clouds(q))*smoothstep(.01,.16,clamp(d.y,0.,1.));
}`;
      const uS = { clock: { value: 0 }, amount: { value: 0 }, cloudiness: { value: -0.035 }, px: { value: 1 } };
      const starMat = new T.ShaderMaterial({
        transparent: !0,
        depthWrite: !1,
        fog: !1,
        blending: T.AdditiveBlending ?? 2,
        uniforms: uS,
        vertexShader: `attribute float size,bri,seed,tint,soft;uniform float clock,amount,cloudiness,px;varying vec3 col;varying float a,sf;${NUBES}
  void main(){
   vec3 d=position;
   // Cerca del horizonte la luz se apaga y se enrojece un poco, como en el cielo de verdad.
   float hz=smoothstep(-.01,.16,d.y);
   float tw=soft>.5?1.:.72+.28*sin(clock*(1.3+seed*3.7)+seed*53.)*sin(clock*(.7+seed*1.9)+seed*11.);
   a=bri*amount*hz*tw*(1.-cover(d,clock,cloudiness)*.97);
   sf=soft;
   col=soft>.5?mix(vec3(.5,.56,.86),vec3(.78,.7,.88),tint):mix(vec3(.74,.83,1.),vec3(1.,.83,.62),tint);
   col=mix(col*vec3(1.,.78,.62),col,hz);
   if(a<.003){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;return;}
   vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*d,1.);
   gl_Position=p.xyww;
   gl_PointSize=size*px*(soft>.5?1.:.85+.3*tw);
  }`,
        fragmentShader: `varying vec3 col;varying float a,sf;
  void main(){
   float r=length(gl_PointCoord-.5)*2.;
   float f=sf>.5?exp(-r*r*3.2)*(1.-r):(1.-smoothstep(.15,1.,r))+exp(-r*r*14.)*.6;
   float o=a*f;
   if(o<.002)discard;
   // Suma en el espacio de la pantalla (sin conversión de color): así las luces muy
   // tenues no se disparan al pasar a sRGB.
   gl_FragColor=vec4(col*o,1.);
  }`,
      });
      const NB = 2600, // estrellitas de la Vía Láctea
        NG = 520; // manchas de luz suave de la Vía Láctea
      const NC = NOMBRADAS.length,
        N = NC + NB + NG;
      // Arranque rápido: las ~3.100 estrellas se calculan la primera vez que anochece
      // (unos 70 ms menos al abrir el juego, sobre todo en el móvil).
      let NT = 0,
        geo = null,
        stars = null;
      function creaEstrellas() {
        const pos = new Float32Array(N * 3),
          size = new Float32Array(N),
          bri = new Float32Array(N),
          seed = new Float32Array(N),
          tint = new Float32Array(N),
          soft = new Float32Array(N);
        const v = [0, 0, 0];
        let k = 0;
        for (const [ra, dec, mag, warm] of NOMBRADAS) {
          dirEq(ra, dec, v);
          pos.set(v, k * 3);
          size[k] = Math.max(2.2, 5.6 - mag * 0.95);
          bri[k] = Math.min(1.7, 0.55 + Math.pow(2.512, -mag) * 0.9);
          seed[k] = rnd();
          tint[k] = warm;
          soft[k] = 0;
          k++;
        }
        // Densidad a lo largo del plano galáctico: más hacia el centro, con nudos y la
        // grieta oscura (Cisne y Águila) que parte la franja en dos.
        const dens = (l, b) => {
          const nudos = 0.55 + 0.25 * Math.sin(l * 7.3 + 1.1) * Math.sin(l * 3.1 + 0.4) + 0.2 * Math.sin(l * 17 + b * 40);
          const grieta = l > 0.3 && l < 1.1 ? 1 - 0.75 * Math.exp(-Math.pow((b - 0.02) / 0.03, 2)) : 1;
          return Math.max(0.05, (0.45 + 0.55 * Math.cos(l * 0.5) ** 2) * nudos * grieta);
        };
        let tries = 0;
        while (k < NC + NB + NG && tries++ < 200000) {
          const glow = k >= NC + NB;
          const l = rnd() * 6.2831853,
            b = gauss() * (glow ? 0.085 : 0.11) + (rnd() < 0.08 ? gauss() * 0.35 : 0);
          if (rnd() > dens(l, b)) continue;
          dirGal(l, b, v);
          if (v[1] < -0.03) continue;
          pos.set(v, k * 3);
          seed[k] = rnd();
          if (glow) {
            size[k] = 16 + rnd() * 20;
            bri[k] = 0.035 + 0.04 * dens(l, b);
            tint[k] = 0.15 + rnd() * 0.25;
            soft[k] = 1;
          } else {
            const r = rnd();
            size[k] = 1 + r * r * 1.6;
            bri[k] = 0.2 + 0.5 * r * r * r + 0.12 * rnd();
            tint[k] = rnd() < 0.3 ? 0.4 + rnd() * 0.6 : rnd() * 0.25;
            soft[k] = 0;
          }
          k++;
        }
        NT = k; // por si no se llenó del todo
        geo = new T.BufferGeometry();
        geo.setAttribute(`position`, new T.BufferAttribute(pos, 3));
        geo.setAttribute(`size`, new T.BufferAttribute(size, 1));
        geo.setAttribute(`bri`, new T.BufferAttribute(bri, 1));
        geo.setAttribute(`seed`, new T.BufferAttribute(seed, 1));
        geo.setAttribute(`tint`, new T.BufferAttribute(tint, 1));
        geo.setAttribute(`soft`, new T.BufferAttribute(soft, 1));
        geo.setDrawRange(0, NT);
        stars = new T.Points(geo, starMat);
        stars.frustumCulled = !1;
        // Después del cielo y antes que las cordilleras lejanas, que lo tapan.
        stars.renderOrder = -60;
        stars.name = `Ceo de noite`;
        stars.visible = !1;
        geo.setDrawRange(0, (lv?.quality?.() ?? 1) > 0 ? NT : Math.min(NT, NC + NB));
        E.world.add(stars);
      }

      // Malla pequeña: cinco cuadraditos para estrellas fugaces y uno para la sombra de la luna.
      const MET = 5,
        qp = [],
        qi = [];
      for (let i = 0; i <= MET; i++) {
        const id = i < MET ? i : -1,
          b = i * 4;
        qp.push(0, -1, id, 1, -1, id, 1, 1, id, 0, 1, id);
        qi.push(b, b + 1, b + 2, b, b + 2, b + 3);
      }
      const qgeo = new T.BufferGeometry();
      qgeo.setAttribute(`position`, new T.BufferAttribute(new Float32Array(qp), 3));
      qgeo.setIndex(qi);
      const uM = {
        clock: { value: 0 },
        rate: { value: 0 },
        meteors: { value: 0 },
        moonOn: { value: 0 },
        phase: { value: 0.5 },
        day: { value: 1 },
        cloudiness: { value: -0.035 },
        radiant: { value: new T.Vector3(0, 1, 0) },
        topSky: { value: new T.Color(`#122151`) },
        edgeSky: { value: new T.Color(`#555e95`) },
      };
      const skyMat = new T.ShaderMaterial({
        transparent: !0,
        depthWrite: !1,
        fog: !1,
        side: 2,
        uniforms: uM,
        vertexShader: `uniform float clock,rate,meteors;uniform vec3 radiant;varying vec2 vq;varying vec3 dir;varying float glow,kind;
  float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  void main(){
   vec3 d;kind=0.;glow=0.;vq=position.xy;
   if(position.z<0.){
    // La luna del juego: mismo centro y mismo radio que en el sombreador del cielo.
    kind=1.;
    vec3 mc=normalize(vec3(.4,.42,-1.));vec3 ms=normalize(cross(mc,vec3(0.,1.,0.)));vec3 mu=cross(ms,mc);
    vq=vec2(position.x*2.-1.,position.y)*1.08;
    d=normalize(mc+(ms*vq.x+mu*vq.y)*.0831);
   }else{
    float id=position.z;float u=clock/8.+id/${MET}.;float s=floor(u);float ph=fract(u);float dur=.11;
    float on=step(ph,dur)*step(h1(vec2(s,id)),rate)*step(.001,rate)*meteors;
    float k=ph/dur;
    vec3 e1=normalize(abs(radiant.y)>.98?vec3(1.,0.,0.):cross(radiant,vec3(0.,1.,0.)));vec3 e2=cross(radiant,e1);
    float ang=h1(vec2(s,id+7.))*6.2832,th0=.14+.55*h1(vec2(s,id+3.)),len=.3+.25*h1(vec2(s,id+5.));
    vec3 tg=e1*cos(ang)+e2*sin(ang);
    float thH=th0+k*len;float thT=max(th0,thH-.2);float th=mix(thT,thH,position.x);
    d=radiant*cos(th)+tg*sin(th);
    d+=normalize(cross(radiant,tg))*position.y*.0026*(.25+.75*position.x);
    glow=on*position.x*position.x*sin(k*3.1416)*step(.06,d.y);
    if(glow<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
   }
   dir=d;
   vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*d,1.);
   gl_Position=p.xyww;
  }`,
        fragmentShader: `uniform float clock,moonOn,phase,day,cloudiness;uniform vec3 topSky,edgeSky;varying vec2 vq;varying vec3 dir;varying float glow,kind;${NUBES}
  void main(){
   if(kind<.5){
    float a=glow*(1.-vq.y*vq.y);
    if(a<.003)discard;
    gl_FragColor=vec4(vec3(1.,.95,.86),min(1.,a*1.5));
   }else{
    float r=length(vq);
    if(r>1.06)discard;
    // Fase: la parte en sombra se pinta con el cielo que hay detrás (más una pizca de luz
    // cenicienta), así el creciente y el menguante salen solos sin tocar el cielo del juego.
    float xt=sqrt(max(0.,1.-vq.y*vq.y)),c=cos(phase*6.2832);
    float sx=phase<.5?vq.x:-vq.x;
    float lit=smoothstep(c*xt-.05,c*xt+.05,sx);
    float disc=1.-smoothstep(.97,1.035,r);
    vec3 d=normalize(dir);
    float t=clamp(d.y,0.,1.);
    vec3 col=mix(edgeSky,topSky,pow(smoothstep(-.12,.86,t),.46));
    float m=dot(d,normalize(vec3(.4,.42,-1.)));
    col+=vec3(.38,.52,.59)*pow(m,180.)*(1.-day)*.34+vec3(.55,.62,.75)*pow(m,40.)*(1.-day)*.08;
    col+=vec3(.96,.94,.72)*.03*disc;
    float a=(1.-lit)*disc*moonOn*(1.-cover(d,clock,cloudiness));
    if(a<.003)discard;
    gl_FragColor=vec4(col,a);
   }
   #include <colorspace_fragment>
  }`,
      });
      const extra = new T.Mesh(qgeo, skyMat);
      extra.frustumCulled = !1;
      extra.renderOrder = -59;
      extra.name = `Lúa e estrelas fugaces`;
      extra.visible = !1;
      E.world.add(extra);

      // Fase de la luna (0 nueva, 0.5 llena) a partir de una luna nueva conocida.
      const fase = (ms) => {
        const x = (ms / 864e5 + 2440587.5 - 2451550.1) / 29.530588853;
        return x - Math.floor(x);
      };
      // Noches de lluvia de estrellas: Gemínidas y Perseidas, y alguna noche suelta.
      const RAD_GEM = dirEq(7.5, 32.5, [0, 0, 0]),
        RAD_PER = dirEq(3.2, 58, [0, 0, 0]);
      function lluvia(fecha) {
        // La noche empieza a mediodía: las 3 de la madrugada cuentan como la noche anterior.
        const n = new Date(fecha.getTime() - 12 * 36e5),
          m = n.getMonth(),
          d = n.getDate();
        if (m === 11 && (d === 13 || d === 14)) return { nombre: `Gemínidas`, rate: 0.7, rad: RAD_GEM };
        if (m === 7 && d >= 11 && d <= 13) return { nombre: `Perseidas`, rate: d === 12 ? 0.75 : 0.55, rad: RAD_PER };
        const dia = Math.floor((n.getTime() - n.getTimezoneOffset() * 6e4) / 864e5),
          h = Math.sin(dia * 12.9898) * 43758.5453;
        if (h - Math.floor(h) < 0.04) return { nombre: `noche de estrellas fugaces`, rate: 0.35, rad: (dia & 1) ? RAD_GEM : RAD_PER };
        return null;
      }

      let cielo = null,
        espera = 0,
        hoy = null,
        noche = 0;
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
        const fuera = !!p && p.space === `earth` && !p.inside;
        if ((espera -= dt ?? 0.016) <= 0) {
          espera = 5;
          const ahora = new Date();
          uM.phase.value = fase(ahora.getTime());
          hoy = lluvia(ahora);
          uM.rate.value = hoy?.rate ?? 0;
          hoy && uM.radiant.value.set(hoy.rad[0], hoy.rad[1], hoy.rad[2]);
          cielo || buscaCielo(lv?.scene?.());
          uS.px.value = lv?.renderer?.()?.getPixelRatio?.() ?? 1;
          // En calidad baja no se dibujan las manchas grandes de luz, que son las que más pintan.
          geo?.setDrawRange(0, (lv?.quality?.() ?? 1) > 0 ? NT : Math.min(NT, NC + NB));
        }
        const light = env?.light ?? 1,
          claro = (1 - Math.min(1, env?.cloud ?? 0)) * (1 - Math.max(0, Math.min(1, ((env?.fog ?? 0) - 0.008) / 0.012))),
          oscuro = Math.max(0, Math.min(1, (0.42 - light) / 0.3)),
          want = fuera ? oscuro * oscuro * (3 - 2 * oscuro) * claro : 0;
        if (!stars && want > 0.001) creaEstrellas();
        noche += (want - noche) * 0.04;
        uS.amount.value = noche;
        uS.clock.value = uM.clock.value = t;
        const cl = cielo ? cielo.cloudiness.value : -0.035 + 0.159 * (env?.cloud ?? 0);
        uS.cloudiness.value = uM.cloudiness.value = cl;
        if (stars) stars.visible = noche > 0.004;
        // La sombra de la luna sigue al disco del juego, que solo se ve de noche.
        const dayV = cielo ? cielo.day.value : light;
        uM.day.value = dayV;
        uM.moonOn.value = fuera ? Math.max(0, Math.min(1, (1 - dayV) * 4)) : 0;
        uM.meteors.value = noche;
        if (cielo) (uM.topSky.value.copy(cielo.topSky.value), uM.edgeSky.value.copy(cielo.edgeSky.value));
        extra.visible = fuera && uM.moonOn.value > 0.01 && (uM.phase.value < 0.47 || uM.phase.value > 0.53 || uM.rate.value > 0);
      });

      E.ceoNoite = {
        get amount() { return noche; },
        get phase() { return uM.phase.value; },
        get shower() { return hoy?.nombre ?? null; },
        get skyLinked() { return !!cielo; },
        get stars() { return NT; },
        named: NC,
        fase,
        lluvia,
      };
    },
  });
})();
