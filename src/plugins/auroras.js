// Plugin: auroras
// ------------------------------------------------------------------------------
// Auroras de verdad: cortinas altas de luz (hasta cinco a la vez) con rayos verticales
// finos, verde abajo y violeta o magenta arriba, un borde inferior brillante con un
// filo rosado, pliegues que ondulan despacio y pulsos de luz que corren a lo largo.
// Se ven:
//   · En la Tierra: de noche y con el cielo despejado, en todo el mapa; más fuertes en
//     los Altos de la Aurora y a toda potencia cuando se elige el tiempo «Aurora».
//   · En el espacio: Vega, la Luna, Nácar y Ámbar (el Tren de estrellas), cada una con
//     su color.
//   · En los gigantes: óvalos polares sobre Júpiter, Saturno, Urano y Neptuno, con las
//     cortinas cerrándose en corona encima de la cabeza.
// Cómo es barata: una sola malla (5 tiras de 97 × 7 vértices, unos 3.400 vértices y
// 5.800 triángulos) con un ShaderMaterial; todo el movimiento ocurre en la tarjeta
// gráfica, en cada fotograma solo cambian un par de números. Se dibuja «en el infinito»
// (como las estrellas de ceo-noite): sigue a la cámara sola, la tapa el suelo y no
// escribe profundidad ni usa niebla. En calidad baja dibuja tres cortinas.
// Con «Reducir movimiento» las cortinas se mueven cinco veces más despacio y sin
// destellos.
// Otros plugins pueden usar el constructor: Evergrove.auroras.crear().
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `auroras`,
    setup(E) {
      const T = E.three(),
        lv = E.api?.lv;
      if (!T?.ShaderMaterial || !T.BufferGeometry || !T.BufferAttribute || !T.Mesh || !T.Quaternion || !T.Matrix4) return;

      const COLS = 96,
        ROWS = 6,
        RIBS = 5,
        TAU = Math.PI * 2;

      // Cortinas por sitio: [acimut inicial, acimut final, elevación de la base, alto] en
      // radianes. El acimut 0 mira al norte del cielo del juego (−z). Una cortina que da la
      // vuelta entera (2π) es un anillo, sin cortes en los extremos.
      const DISPOSICION = {
        // Tierra: un arco grande al norte, otros detrás y uno casi encima.
        // Esencial: cortinas más bajas, más altas y más abiertas para que llenen el cielo.
        norte: [
          [-2.3, 1.2, 0.07, 0.95],
          [-0.9, 2.3, 0.2, 0.85],
          [-3.0, -0.3, 0.04, 0.8],
          [0.1, 3.1, 0.12, 0.98],
          [0, TAU, 0.7, 0.7],
        ],
        // Gigantes: el óvalo polar alrededor del cénit y cortinas colgando de él.
        oval: [
          [0, TAU, 0.6, 0.66],
          [-2.2, 0.6, 0.28, 0.55],
          [0.8, 3.4, 0.22, 0.6],
          [-0.9, 1.9, 0.95, 0.5],
          [2.6, 5.4, 0.4, 0.58],
        ],
        // Espacio: cortinas por todo el horizonte y un anillo alto.
        cosmos: [
          [-1.6, 1.2, 0.14, 0.64],
          [1.0, 3.7, 0.18, 0.6],
          [3.2, 5.9, 0.11, 0.62],
          [-0.6, 2.4, 0.66, 0.6],
          [0, TAU, 1.02, 0.44],
        ],
      };
      // Colores: abajo, arriba y el filo del borde inferior.
      const PALETA = {
        tierra: [`#3dff8c`, `#b23cff`, `#ff5fa8`],
        vega: [`#4dffb0`, `#ff4fd8`, `#fff0a0`],
        luna: [`#9fd8ff`, `#8f7cff`, `#e8f4ff`],
        nacre: [`#64ffe0`, `#ff7ad0`, `#ffd0f0`],
        amber: [`#ffd25a`, `#ff3c6e`, `#fff0b0`],
        jupiter: [`#7a9cff`, `#e040ff`, `#ffffff`],
        saturn: [`#ff6ab0`, `#8a4dff`, `#ffd8f0`],
        uranus: [`#5dffd8`, `#a67cff`, `#e0fff8`],
        neptune: [`#56c8ff`, `#c06cff`, `#d8f4ff`],
      };

      const VERT = `attribute vec4 rib;attribute vec2 meta;
uniform float clock;uniform mat4 orient;
varying vec2 vUV;varying float vPh,vSeed,vRing,vHz;
void main(){
 float u=position.x,v=position.y;
 float span=rib.y-rib.x,ph=u*span,seed=meta.x;
 // Pliegues: frecuencias enteras por radián para que los anillos no tengan costura.
 float az=rib.x+ph+.10*sin(ph*2.+clock*.11+seed*3.)+.045*sin(ph*5.-clock*.19+seed)+v*.05*sin(ph*3.+clock*.23+seed*1.7);
 float el=rib.z+.035*sin(ph*4.+clock*.12+seed)+v*rib.w*(1.+.14*sin(ph*2.+clock*.09+seed*2.));
 el=min(el,1.565);
 vec3 d=vec3(cos(el)*sin(az),sin(el),-cos(el)*cos(az));
 vHz=d.y;
 d=(orient*vec4(d,0.)).xyz;
 vUV=vec2(u,v);vPh=ph;vSeed=seed;vRing=meta.y;
 vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*d,1.);
 gl_Position=p.xyww;
}`;
      const FRAG = `uniform float clock,amount,flash,gain;uniform vec3 cLow,cHigh,cEdge;
varying vec2 vUV;varying float vPh,vSeed,vRing,vHz;
void main(){
 float u=vUV.x,v=vUV.y,ph=vPh,s=vSeed,t=clock;
 // Rayos verticales: varias ondas finas que se deslizan a lo largo de la cortina.
 float r1=.5+.5*sin(ph*47.+2.3*sin(ph*7.+t*.21+s)+t*.42+s*5.);
 float r2=.5+.5*sin(ph*113.+1.7*sin(ph*3.-t*.17)-t*.63+s);
 float r3=.5+.5*sin(ph*19.+t*.15+s*2.);
 float rays=r1*r1*r1*.62+r2*r2*r2*r2*.42+r3*.3+.12;
 // Alto de la cortina, distinto en cada tramo.
 float top=(.5+.5*(.5+.5*sin(ph*3.+t*.07+s)))*(.82+.18*sin(ph*11.-t*.1+s));
 float prof=smoothstep(0.,.045,v)*exp(-v*1.05/top)*(1.-smoothstep(top*.62,top,v));
 float ev=(v-.05)/.04,edge=exp(-ev*ev);
 // Pulsos que corren y una respiración lenta; de vez en cuando, un destello.
 float pul=(.62+.38*sin(ph*3.-t*.9+s*5.))*(.78+.22*sin(t*.31+s*2.));
 pul*=1.+flash*.9*pow(max(0.,sin(t*.13+s*7.)),14.);
 float ends=vRing>.5?1.:pow(max(0.,sin(3.14159*u)),.7);
 float hz=smoothstep(-.02,.12,vHz);
 vec3 c=mix(cLow,cHigh,smoothstep(.18,.8,v));
 c=mix(c,cEdge,exp(-v*38.)*.65);
 c+=vec3(.22)*edge*r1;
 // Esencial: además de los rayos, un resplandor ancho que se ve aunque el cielo no esté negro.
 float glow=smoothstep(0.,.08,v)*(1.-smoothstep(top*.55,top*1.05,v))*.55;
 float a=(prof*rays*1.4+glow+edge*.8*(.5+r1*.8))*pul*ends*hz*amount*1.35*gain;
 if(a<.002)discard;
 c=mix(c,vec3(1.),.12*edge);
 gl_FragColor=vec4(c*min(a,2.6),1.);
}`;

      // Constructor compartido: una malla de auroras con su disposición y sus colores.
      function crear() {
        const n = RIBS * (COLS + 1) * (ROWS + 1);
        const pos = new Float32Array(n * 3),
          rib = new Float32Array(n * 4),
          meta = new Float32Array(n * 2),
          idx = [];
        let k = 0;
        for (let r = 0; r < RIBS; r++)
          for (let j = 0; j <= ROWS; j++)
            for (let i = 0; i <= COLS; i++, k++) {
              pos[k * 3] = i / COLS;
              pos[k * 3 + 1] = j / ROWS;
              meta[k * 2] = 1.3 + r * 2.17;
            }
        const per = (COLS + 1) * (ROWS + 1);
        for (let r = 0; r < RIBS; r++)
          for (let j = 0; j < ROWS; j++)
            for (let i = 0; i < COLS; i++) {
              const a = r * per + j * (COLS + 1) + i,
                b = a + COLS + 1;
              idx.push(a, b, b + 1, a, b + 1, a + 1);
            }
        const g = new T.BufferGeometry();
        g.setAttribute(`position`, new T.BufferAttribute(pos, 3));
        g.setAttribute(`rib`, new T.BufferAttribute(rib, 4));
        g.setAttribute(`meta`, new T.BufferAttribute(meta, 2));
        g.setIndex(idx);
        const C = (h) => new T.Color(h);
        const U = {
          clock: { value: 0 },
          amount: { value: 0 },
          flash: { value: 1 },
          gain: { value: 2.6 },
          orient: { value: new T.Matrix4() },
          cLow: { value: C(PALETA.tierra[0]) },
          cHigh: { value: C(PALETA.tierra[1]) },
          cEdge: { value: C(PALETA.tierra[2]) },
        };
        const mat = new T.ShaderMaterial({
          uniforms: U,
          vertexShader: VERT,
          fragmentShader: FRAG,
          transparent: !0,
          depthWrite: !1,
          fog: !1,
          side: 2,
          blending: T.AdditiveBlending ?? 2,
        });
        const mesh = new T.Mesh(g, mat);
        mesh.name = `Auroras`;
        mesh.frustumCulled = !1;
        // Detrás de las estrellas de ceo-noite y antes que las cordilleras lejanas.
        mesh.renderOrder = -59;
        mesh.visible = !1;
        const perTri = ROWS * COLS * 6;
        let layout = null;
        return {
          mesh,
          uniforms: U,
          // Cambia las cortinas (nombre de DISPOSICION o lista de [az0, az1, elev, alto]).
          disposicion(name) {
            const L = typeof name === `string` ? DISPOSICION[name] : name;
            if (!L || L === layout) return;
            layout = L;
            const a = g.attributes.rib;
            for (let r = 0; r < RIBS; r++) {
              const q = L[r] ?? [0, 0, -1, 0],
                ring = q[1] - q[0] > 6.2 ? 1 : 0;
              for (let v = r * per; v < (r + 1) * per; v++) {
                a.array.set(q, v * 4);
                g.attributes.meta.array[v * 2 + 1] = ring;
              }
            }
            a.needsUpdate = !0;
            g.attributes.meta.needsUpdate = !0;
          },
          paleta(name) {
            const p = Array.isArray(name) ? name : PALETA[name] ?? PALETA.tierra;
            U.cLow.value.set(p[0]);
            U.cHigh.value.set(p[1]);
            U.cEdge.value.set(p[2]);
          },
          // Cuántas cortinas se dibujan (1 a 5).
          cortinas(c) {
            g.setDrawRange(0, Math.max(1, Math.min(RIBS, c)) * perTri);
          },
        };
      }
      E.auroras = { crear, disposicion: DISPOSICION, paleta: PALETA };

      const A = crear();
      A.disposicion(`norte`);
      E.world.add(A.mesh);

      // Qué aurora toca en cada sitio: [disposición, paleta, intensidad].
      const ESPACIO = {
        vega: [`cosmos`, `vega`, 1.4],
        star: [`cosmos`, `vega`, 1.4],
        moon: [`cosmos`, `luna`, 0.9],
        nacre: [`cosmos`, `nacre`, 0.95],
        amber: [`cosmos`, `amber`, 0.8],
        jupiter: [`oval`, `jupiter`, 1.05],
        saturn: [`oval`, `saturn`, 0.95],
        uranus: [`oval`, `uranus`, 1],
        neptune: [`oval`, `neptune`, 1],
      };
      const UP = new T.Vector3(0, 1, 0),
        up = new T.Vector3(),
        q = new T.Quaternion();
      let clock = Math.random() * 500,
        cur = 0,
        lastQ = -1,
        donde = ``,
        ultimo = ``;
      E.bus.on(`frame`, ({ dt, env, player: p }) => {
        p = p ?? E.player?.();
        const d = Math.min(0.1, Math.max(0, dt ?? 0.016));
        let want = 0,
          sitio = null;
        if (p && !p.inside) {
          if (p.space === `earth`) {
            // Esencial: se ven en todo el mapa las noches despejadas; más en los Altos de la
            // Aurora, y a toda potencia (ya al anochecer) si se elige el tiempo «Aurora».
            const aurora = !!env?.aurora || env?.weather === 6,
              light = env?.light ?? 1,
              oscuro = Math.max(0, Math.min(1, ((aurora ? 0.62 : 0.45) - light) / 0.3)),
              claro = aurora ? 1 : 1 - Math.min(1, env?.cloud ?? 0) * 0.85;
            want = oscuro * oscuro * (3 - 2 * oscuro) * claro * (aurora ? 1.6 : env?.biome === `ice` ? 1.1 : 0.55);
            sitio = [`norte`, `tierra`];
          } else if (ESPACIO[p.space]) {
            const e = ESPACIO[p.space];
            sitio = e;
            want = e[2];
          }
        }
        // Al cambiar de mundo no se arrastra la aurora del anterior: en otro mundo aparece
        // casi de golpe y en la Tierra se enciende despacio.
        if (p && p.space !== ultimo) {
          ultimo = p.space;
          cur = p.space === `earth` ? 0 : want * 0.6;
        }
        if (sitio && donde !== sitio[0] + sitio[1]) {
          donde = sitio[0] + sitio[1];
          A.disposicion(sitio[0]);
          A.paleta(sitio[1]);
        }
        cur += (want - cur) * Math.min(1, d * 0.9);
        A.uniforms.amount.value = cur;
        A.mesh.visible = cur > 0.004;
        if (!A.mesh.visible) return;
        const calm = !!lv?.calm?.();
        clock += d * (calm ? 0.2 : 1);
        A.uniforms.clock.value = clock;
        A.uniforms.flash.value = calm ? 0 : 1;
        const ql = lv?.quality?.() ?? 1;
        ql !== lastQ && ((lastQ = ql), A.cortinas(ql > 0 ? 5 : 3));
        // En los mundos redondos el cielo se inclina con el paseante.
        if (p.space === `earth`) up.set(0, 1, 0);
        else {
          up.set(p.x, p.y, p.z);
          up.lengthSq() > 1e-6 ? up.normalize() : up.set(0, 1, 0);
        }
        q.setFromUnitVectors(UP, up);
        A.uniforms.orient.value.makeRotationFromQuaternion(q);
      });
    },
  });
})();
