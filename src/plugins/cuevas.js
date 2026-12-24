// Plugin: cuevas (y motor de lugares cerrados para explorar con calma)
// ------------------------------------------------------------------------------
// Dos cuevas para recorrer despacio, con su luz y su sonido:
//   · Cova da Moura, junto al sendeiro de As Eiras a Belesar, en la ladera del cañón:
//     la boca con luz de día, la sala de las gotas (estalactitas y charcas que tiemblan),
//     el lago de la moura con su pasarela de tablas, la sala de los gusanos de luz y el
//     rincón del hilo de oro, donde se pueden dejar velas encendidas.
//   · Cova das Fontes, junto al atajo de Burgueira al cruce del Miño: helechos y musgo
//     en la boca, un regato que corre por dentro, la dolina (un agujero en el techo por
//     donde entra el sol del día, o la luna) y una fuente vieja que brota del suelo.
// Este archivo también tiene el motor que usan los fondos bajo el agua (fondos-agua.js):
// E.lugares.add({ id, nombre, origen, entrada, salas, tuneles, ... }).
//
// Cómo funciona (igual que la Estación Espacial): el juego deja al paseante en la Tierra y
// este plugin lo sube a una cubierta con lv.deck(), lejos de todo y en el aire. Cada sala y
// cada túnel tienen su rectángulo pisable con techo (room); al llegar al borde de uno se
// pasa al de al lado si se camina hacia él. Mientras se está dentro, el juego dibuja la
// escena de este plugin (E._alt, encadenado con el de la estación) y el nombre del sitio
// (E._place). Las paredes son cúpulas y tubos de roca con relieve, unidos quitando los
// triángulos que quedan dentro del vecino. La luz va por vértice en un sombreador propio:
// faroles que tiemblan, la luz del agua, el sol de la dolina y un farolillo suave que lleva
// el paseante; con niebla oscura al fondo. Todo se construye la primera vez que se entra y
// solo se guarda un lugar a la vez. Con calidad baja hay menos partículas y menos detalle.
// Sonido por Web Audio en el canal de ambiente (lv.audio): rumor de la sala, eco, gotas,
// agua cerca de lagos y regatos, y en la dolina algún pájaro de día.
// Se entra con el botón «Entrar en …» junto a la boca y se sale por donde se entró (o con
// «Volver a casa», como siempre). Las bocas salen en el mapa.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `cuevas`,
    setup(E) {
      const T = E.three();
      if (!T?.BufferGeometry || !T.ShaderMaterial || !T.Points || !T.PointLight || !T.InstancedMesh) return;
      const lv = () => E.api?.lv;
      const say = (t) => E.ui?.notify?.(t);
      const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
      const TAU = Math.PI * 2;
      const rnd = (seed) => {
        let s = (seed * 2654435761) >>> 0 || 1;
        return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
      };
      const lin = (h) => {
        const c = new T.Color(h);
        return [c.r, c.g, c.b];
      };
      const mixc = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
      const mulc = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
      const quality = () => lv()?.quality?.() ?? 1;

      // ---------------------------------------------------------------- geometría
      // Triángulos sueltos (caras planas, estilo del juego) con color y brillo propio.
      class Geo {
        constructor() {
          this.P = [];
          this.C = [];
          this.G = [];
          this.S = []; // cuánto se mece cada vértice con el agua (algas, juncos)
        }
        get tris() {
          return this.P.length / 9;
        }
        tri(a, b, c, col, glow = 0, sw) {
          this.P.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
          for (let i = 0; i < 3; i++) this.C.push(col[0], col[1], col[2]), this.G.push(glow), this.S.push(sw ? sw[i] : 0);
        }
        quad(a, b, c, d, col, glow = 0) {
          this.tri(a, b, c, col, glow);
          this.tri(a, c, d, col, glow);
        }
        // piedra: anillo deformado con tapa arriba y abajo
        rock(x, y, z, s, sy, k, col, glow = 0) {
          const r = rnd(k * 31 + 7),
            n = 6,
            top = [x + (r() - 0.5) * s * 0.3, y + sy * (0.8 + r() * 0.4), z + (r() - 0.5) * s * 0.3],
            bot = [x, y - sy * 0.35, z],
            ring = [];
          for (let i = 0; i < n; i++) {
            const a = (i / n) * TAU + k,
              j = 0.7 + r() * 0.55;
            ring.push([x + Math.cos(a) * s * j, y + sy * (0.15 + r() * 0.3), z + Math.sin(a) * s * j * 0.85]);
          }
          for (let i = 0; i < n; i++) {
            const a = ring[i],
              b = ring[(i + 1) % n],
              sh = 0.86 + 0.14 * r();
            this.tri(top, b, a, mulc(col, sh), glow);
            this.tri(bot, a, b, mulc(col, 0.7), glow);
          }
        }
        // cono de n lados: estalactita (tip por debajo) o estalagmita (tip por encima)
        cone(x, y, z, tipY, r, n, col, colTip, glow = 0, lean = [0, 0]) {
          const tip = [x + lean[0], tipY, z + lean[1]],
            mid = (y + tipY) / 2,
            ring = [],
            ring2 = [];
          for (let i = 0; i < n; i++) {
            const a = (i / n) * TAU + x * 3.1;
            ring.push([x + Math.cos(a) * r, y, z + Math.sin(a) * r]);
            ring2.push([x + lean[0] * 0.5 + Math.cos(a) * r * 0.48, mid, z + lean[1] * 0.5 + Math.sin(a) * r * 0.48]);
          }
          const up = tipY > y;
          for (let i = 0; i < n; i++) {
            const a = ring[i],
              b = ring[(i + 1) % n],
              c = ring2[(i + 1) % n],
              d = ring2[i];
            up ? this.quad(a, d, c, b, col, glow * 0.4) : this.quad(a, b, c, d, col, glow * 0.4);
            up ? this.tri(d, tip, c, colTip, glow) : this.tri(d, c, tip, colTip, glow);
          }
        }
        // tubo de a a b (troncos, postes, ramas)
        tube(a, b, r0, r1, n, col, col2 = col, glow = 0) {
          const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
            L = Math.hypot(d[0], d[1], d[2]) || 1,
            w = [d[0] / L, d[1] / L, d[2] / L],
            h = Math.abs(w[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0],
            u = norm(cross(w, h)),
            v = cross(w, u);
          const ring = (c, r) => {
            const o = [];
            for (let i = 0; i < n; i++) {
              const t = (i / n) * TAU,
                cs = Math.cos(t) * r,
                sn = Math.sin(t) * r;
              o.push([c[0] + u[0] * cs + v[0] * sn, c[1] + u[1] * cs + v[1] * sn, c[2] + u[2] * cs + v[2] * sn]);
            }
            return o;
          };
          const A = ring(a, r0),
            B = ring(b, r1);
          for (let i = 0; i < n; i++) {
            const j = (i + 1) % n;
            this.quad(A[i], A[j], B[j], B[i], i % 2 ? col : col2, glow);
          }
          r1 > 0.02 && B.length && B.forEach((p, i) => i > 1 && this.tri(B[0], B[i - 1], p, col2, glow));
        }
        // caja girada en Y
        box(cx, cy, cz, hx, hy, hz, yaw, col, glow = 0) {
          const c = Math.cos(yaw),
            s = Math.sin(yaw),
            P = (x, y, z) => [cx + x * c + z * s, cy + y, cz - x * s + z * c];
          const v = [P(-hx, -hy, -hz), P(hx, -hy, -hz), P(hx, -hy, hz), P(-hx, -hy, hz), P(-hx, hy, -hz), P(hx, hy, -hz), P(hx, hy, hz), P(-hx, hy, hz)];
          const f = [
            [4, 7, 6, 5, 1],
            [0, 1, 2, 3, 0.6],
            [0, 4, 5, 1, 0.82],
            [2, 6, 7, 3, 0.9],
            [1, 5, 6, 2, 0.86],
            [3, 7, 4, 0, 0.78],
          ];
          for (const [a, b, d, e, k] of f) this.quad(v[a], v[b], v[d], v[e], mulc(col, k), glow);
        }
        // hoja (helecho, alga, junco): dos triángulos inclinados
        blade(x, y, z, h, w, yaw, bend, col, colTip, glow = 0, sway = 0) {
          const c = Math.cos(yaw),
            s = Math.sin(yaw),
            bx = Math.sin(yaw + 1.2) * bend,
            bz = Math.cos(yaw + 1.2) * bend;
          const a = [x - c * w, y, z + s * w],
            b = [x + c * w, y, z - s * w],
            m = [x + bx * 0.5, y + h * 0.55, z + bz * 0.5],
            t = [x + bx, y + h, z + bz];
          const sm = sway * 0.45;
          this.tri(a, b, m, col, glow * 0.5, sway && [0, 0, sm]);
          this.tri(a, m, t, colTip, glow, sway && [0, sm, sway]);
          this.tri(m, b, t, colTip, glow, sway && [sm, 0, sway]);
        }
        // disco plano (n lados) con borde de otro color
        disk(cx, y, cz, rx, rz, n, col, edge = col, jit = 0, seed = 1, glow = 0) {
          const r = rnd(seed),
            ring = [];
          for (let i = 0; i < n; i++) {
            const a = (i / n) * TAU,
              j = 1 + (r() - 0.5) * jit;
            ring.push([cx + Math.cos(a) * rx * j, y, cz + Math.sin(a) * rz * j]);
          }
          const c0 = [cx, y, cz];
          for (let i = 0; i < n; i++) this.tri(c0, ring[(i + 1) % n], ring[i], i % 3 ? col : mixc(col, edge, 0.5), glow);
        }
        build(mat, extra) {
          const m = new T.Mesh(this.geometry(), mat);
          m.frustumCulled = !1;
          extra && Object.assign(m, extra);
          return m;
        }
        geometry() {
          const g = new T.BufferGeometry();
          g.setAttribute(`position`, new T.BufferAttribute(new Float32Array(this.P), 3));
          g.setAttribute(`tint`, new T.BufferAttribute(new Float32Array(this.C), 3));
          g.setAttribute(`glow`, new T.BufferAttribute(new Float32Array(this.G), 1));
          g.setAttribute(`sway`, new T.BufferAttribute(new Float32Array(this.S), 1));
          g.computeVertexNormals();
          return g;
        }
      }
      const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      const norm = (a) => {
        const l = Math.hypot(a[0], a[1], a[2]) || 1;
        return [a[0] / l, a[1] / l, a[2] / l];
      };

      // ---------------------------------------------------------------- materiales
      const NL = 8;
      const vtxLight = `
        uniform vec3 uLP[${NL}];uniform vec3 uLC[${NL}];uniform float uLR[${NL}];uniform vec3 uAmb;uniform vec3 uSky;uniform vec3 uLanP;uniform vec3 uLanC;uniform float uLanR;uniform float uClock;
        attribute vec3 tint;attribute float glow;attribute float sway;uniform float uCalm;
        varying vec3 vCol;varying vec3 vTint;varying vec3 vW;varying vec3 vN;varying float vGlow;
        vec3 lightAt(vec3 w,vec3 n){
          vec3 L=uAmb+uSky*(.35+.65*max(n.y,0.));
          for(int i=0;i<${NL};i++){
            float r=uLR[i];if(r<=0.)continue;
            vec3 d=uLP[i]-w;float k=length(d);
            float a=1./(1.+k*k/(r*r));a*=1.-smoothstep(r*2.2,r*3.4,k);
            L+=uLC[i]*a*(max(dot(n,d/max(k,.001)),0.)*.7+.3);
          }
          vec3 d=uLanP-w;float k=length(d);float r=uLanR;
          L+=uLanC*(1./(1.+k*k/(r*r)))*(1.-smoothstep(r*2.,r*3.2,k))*(max(dot(n,d/max(k,.001)),0.)*.6+.4);
          return L;
        }`;
      const fragCommon = `
        uniform vec3 uFog;uniform float uFogD;uniform float uCaus;uniform float uClock;uniform float uPulse;
        varying vec3 vCol;varying vec3 vTint;varying vec3 vW;varying vec3 vN;varying float vGlow;
        float cz(vec2 q){vec2 a=q;float c=0.;for(int i=0;i<3;i++){float t=uClock*(.35+.13*float(i));a=q*(1.+float(i)*.55)+vec2(sin(t+a.y*.9),cos(t*.8+a.x*.7));c+=1./(1.+abs(sin(a.x)+sin(a.y))*6.);}return c/3.;}
        vec3 finish(vec3 c){
          if(uCaus>0.)c+=vTint*uCaus*pow(cz(vW.xz*.5),2.)*1.7*clamp(vN.y,0.,1.);
          float p=1.-uPulse+uPulse*(.6+.4*sin(uClock*1.1+vW.x*1.3+vW.z*1.7+vW.y*.9));
          c+=vTint*vGlow*p;
          float f=1.-exp(-uFogD*distance(vW,cameraPosition));
          return mix(c,uFog,f);
        }`;
      function stdMaterial(U) {
        const m = new T.ShaderMaterial({
          uniforms: U,
          vertexShader:
            vtxLight +
            `void main(){
              vec4 w=modelMatrix*vec4(position,1.);vec3 n=normal;vec3 tt=tint;
              #ifdef USE_INSTANCING
                w=modelMatrix*instanceMatrix*vec4(position,1.);n=mat3(instanceMatrix)*normal;
              #endif
              #ifdef USE_INSTANCING_COLOR
                tt*=instanceColor;
              #endif
              n=normalize(mat3(modelMatrix)*n);
              if(sway>0.){float t=uClock*(1.-.6*uCalm);w.x+=sway*sin(t*.9+w.x*.45+w.z*.2)*.32;w.z+=sway*cos(t*.7+w.z*.45-w.x*.15)*.32;}
              vW=w.xyz;vN=n;vTint=tt;vGlow=glow;vCol=tt*lightAt(w.xyz,n);
              gl_Position=projectionMatrix*viewMatrix*w;
            }`,
          fragmentShader:
            fragCommon +
            `void main(){gl_FragColor=vec4(finish(vCol),1.);
              #include <colorspace_fragment>
            }`,
        });
        m.userData.owned = !0;
        return m;
      }
      // agua vista desde arriba (lagos, charcas, regatos): ondas, brillos y ondas al tocarla
      function waterMaterial(U, deep, shallow, opts = {}) {
        const m = new T.ShaderMaterial({
          transparent: !0,
          depthWrite: !1,
          uniforms: {
            ...U,
            uDeep: { value: new T.Color(deep) },
            uShal: { value: new T.Color(shallow) },
            uFlow: { value: new T.Vector3(...(opts.flow ?? [0, 0, 0])) },
            uRip: { value: new T.Vector3(0, 0, -99) },
            uAlpha: { value: opts.alpha ?? 0.82 },
          },
          vertexShader: `varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
          fragmentShader: `uniform vec3 uDeep,uShal,uFog,uFlow,uRip,uLanP,uAmb,uLanC;uniform float uClock,uFogD,uAlpha,uLanR;varying vec3 vW;
            void main(){
              vec2 q=vW.xz+uFlow.xy*uClock;
              float w=sin(q.x*1.7+uClock*.9)*sin(q.y*1.3-uClock*.7)+.6*sin(q.x*3.1-q.y*2.3+uClock*1.6);
              float rr=distance(vW.xz,uRip.xy),age=uClock-uRip.z;
              float rip=age<0.||age>5.?0.:sin(rr*5.-age*7.)*exp(-age*.7)*(1.-smoothstep(age*1.6-.4,age*1.6+.6,rr))*smoothstep(0.,.4,rr);
              vec3 v=normalize(cameraPosition-vW);
              float fr=pow(1.-clamp(v.y,0.,1.),2.2);
              vec3 c=mix(uDeep,uShal,.35+.25*w+.4*rip);
              float lk=length(uLanP-vW);c+=uLanC*.25/(1.+lk*lk/(uLanR*uLanR));
              c+=uAmb*.6;
              float gl=pow(max(0.,w*.5+.5),10.)*.35+max(rip,0.)*.4;
              c+=vec3(gl)*(.4+fr);
              float f=1.-exp(-uFogD*distance(vW,cameraPosition));
              gl_FragColor=vec4(mix(c,uFog,f),mix(uAlpha,1.,fr*.6));
              #include <colorspace_fragment>
            }`,
        });
        m.userData.owned = !0;
        return m;
      }
      // haz de luz (sol por la dolina, luz bajo el agua): cono suave aditivo
      function shaftMaterial(U, color, power = 0.35) {
        const m = new T.ShaderMaterial({
          transparent: !0,
          depthWrite: !1,
          blending: T.AdditiveBlending,
          side: 2,
          uniforms: { ...U, uC: { value: new T.Color(color) }, uPow: { value: power } },
          vertexShader: `varying float vY;varying vec3 vW;varying vec3 vN;void main(){vY=uv.y;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`,
          fragmentShader: `uniform vec3 uC;uniform float uPow,uClock;varying float vY;varying vec3 vW;varying vec3 vN;
            void main(){vec3 v=normalize(cameraPosition-vW);float e=pow(abs(dot(vN,v)),1.6);
              float a=uPow*e*smoothstep(0.,.35,vY)*(1.-smoothstep(.75,1.,vY))*(.8+.2*sin(uClock*.6+vW.x*.7+vW.z*.5));
              gl_FragColor=vec4(uC*a,a);
              #include <colorspace_fragment>
            }`,
        });
        m.userData.owned = !0;
        return m;
      }
      // partículas: 0 gusanos de luz, 1 motas que flotan, 2 gotas que caen, 3 burbujas, 4 nieve del agua
      function pointsOf(U, pts, kind, color, size, box) {
        const pos = [],
          seed = [];
        for (const p of pts) pos.push(p[0], p[1], p[2]), seed.push(p[3] ?? Math.random());
        const g = new T.BufferGeometry();
        g.setAttribute(`position`, new T.BufferAttribute(new Float32Array(pos), 3));
        g.setAttribute(`seed`, new T.BufferAttribute(new Float32Array(seed), 1));
        const m = new T.ShaderMaterial({
          transparent: !0,
          depthWrite: !1,
          blending: T.AdditiveBlending,
          uniforms: { uClock: U.uClock, uC: { value: new T.Color(color) }, uK: { value: kind }, uS: { value: size }, uH: { value: box ?? 6 }, uCalm: U.uCalm },
          vertexShader: `uniform float uClock,uK,uS,uH,uCalm;attribute float seed;varying float vA;
            void main(){vec3 p=position;float t=uClock*(1.-.6*uCalm);
              if(uK<.5){vA=.55+.45*sin(t*(.6+seed)+seed*40.);}
              else if(uK<1.5){p.x+=sin(t*.13+seed*50.)*1.2;p.y+=sin(t*.17+seed*20.)*.6;p.z+=cos(t*.15+seed*40.)*1.2;vA=.5+.5*sin(t*.7+seed*30.);}
              else if(uK<2.5){float h=fract(t*.32+seed*7.);p.y-=h*h*uH;vA=step(.08,h)*(1.-h);}
              else if(uK<3.5){float h=fract(t*(.05+.05*seed)+seed);p.y+=h*uH;p.x+=sin(t*1.3+seed*40.)*.1;p.z+=cos(t*1.1+seed*30.)*.1;vA=smoothstep(0.,.05,h)*(1.-smoothstep(.85,1.,h));}
              else{float h=fract(t*.02*(.5+seed)+seed);p.y-=h*uH;p.x+=sin(t*.2+seed*20.)*.5;vA=smoothstep(0.,.1,h)*(1.-smoothstep(.8,1.,h))*.6;}
              vec4 mv=viewMatrix*modelMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
              gl_PointSize=clamp(uS*(.6+.8*seed)/max(.5,-mv.z),1.,28.);}`,
          fragmentShader: `uniform vec3 uC;uniform float uK;varying float vA;
            void main(){vec2 u=gl_PointCoord-.5;float r=length(u);
              float a=uK>2.5&&uK<3.5?(1.-smoothstep(.36,.5,r))*(.35+.65*smoothstep(.25,.4,r)):1.-smoothstep(.05,.5,r);
              a*=vA;if(a<.01)discard;gl_FragColor=vec4(uC*a,a);
              #include <colorspace_fragment>
            }`,
        });
        m.userData.owned = !0;
        const o = new T.Points(g, m);
        o.frustumCulled = !1;
        return o;
      }

      // ---------------------------------------------------------------- formas de las salas
      // Sala: cúpula elíptica con paredes que caen casi rectas; túnel: medio tubo elíptico.
      const PROF = 0.55; // cuánto se abomban las paredes
      const roomLim = (y, h) => (y < 0 ? 1 : y >= h ? 0 : Math.pow(Math.cos((y / h) * (Math.PI / 2)), PROF));
      const inRoom = (R, x, y, z, k = 0.97) => y > (R.fondo ?? -0.5) - 0.1 && Math.hypot((x - R.x) / R.rx, (z - R.z) / R.rz) < roomLim(y, R.h) * k;
      const inTube = (U, x, y, z, k = 0.97) => {
        if (y < -0.6) return !1;
        const t = ((x - U.ax) * U.dx + (z - U.az) * U.dz) / (U.L * U.L);
        if (t < 0.02 || t > 0.98) return !1;
        const lat = Math.abs((x - U.ax) * U.dz - (z - U.az) * U.dx) / U.L;
        return (lat / U.w) ** 2 + (Math.max(y, 0) / U.h) ** 2 < k * k;
      };
      // relieve periódico de la roca (sin costuras alrededor)
      const bump = (a, s, k) =>
        0.55 * Math.sin(3 * a + k) * Math.cos(2.3 * s + k * 0.7) +
        0.3 * Math.sin(7 * a + k * 1.9 + 4 * s) +
        0.18 * Math.sin(13 * a - k * 0.6 - 7 * s) +
        0.12 * Math.sin(23 * a + 11 * s + k);

      function shellRoom(geo, R, others, pal, seed) {
        const NA = quality() === 0 ? 22 : 30,
          NS = quality() === 0 ? 7 : 10,
          V = [];
        for (let j = 0; j <= NS; j++) {
          const row = [],
            s = j / NS;
          for (let i = 0; i < NA; i++) {
            const a = (i / NA) * TAU;
            let y, rad;
            if (j === 0) (y = R.fondo ?? -0.5), (rad = 1.04);
            else {
              const ss = (j - 1) / (NS - 1);
              y = R.h * Math.sin(ss * (Math.PI / 2));
              rad = Math.pow(Math.cos(ss * (Math.PI / 2)), PROF);
            }
            const n = 1 + 0.09 * bump(a, s * 3, seed) * (j === NS ? 0 : 1),
              ny = 1 + 0.05 * bump(a + 1, s * 5, seed + 3);
            row.push([R.x + Math.cos(a) * R.rx * rad * n, y * (j === 0 ? 1 : ny), R.z + Math.sin(a) * R.rz * rad * n, s, a]);
          }
          V.push(row);
        }
        for (let j = 0; j < NS; j++)
          for (let i = 0; i < NA; i++) {
            const i2 = (i + 1) % NA,
              a = V[j][i],
              b = V[j][i2],
              c = V[j + 1][i2],
              d = V[j + 1][i];
            const col = rockCol(pal, (a[1] + c[1]) / 2, R.h, a[4] * 3 + j, seed);
            // un triángulo de la sala se quita si su centro cae dentro de un túnel (la boca del túnel)
            for (const t of [
              [a, c, b],
              [a, d, c],
            ]) {
              const mx = (t[0][0] + t[1][0] + t[2][0]) / 3,
                my = (t[0][1] + t[1][1] + t[2][1]) / 3,
                mz = (t[0][2] + t[1][2] + t[2][2]) / 3;
              if (!others.some((o) => (o.tube ? o.inside(mx, my, mz, 1.02) : t.every((p) => o.inside(p[0], p[1], p[2]))))) geo.tri(t[0], t[1], t[2], col);
            }
          }
      }
      function shellTube(geo, U, others, pal, seed) {
        const NL2 = Math.max(4, Math.ceil(U.L / 1.3)),
          NA = quality() === 0 ? 9 : 12,
          V = [],
          nx = U.dz / U.L,
          nz = -U.dx / U.L;
        for (let j = 0; j <= NL2; j++) {
          const t = j / NL2,
            cx = U.ax + U.dx * t,
            cz = U.az + U.dz * t,
            row = [];
          for (let i = 0; i <= NA + 2; i++) {
            // i = 0 y NA+2: pie de la pared bajo el suelo; en medio, el arco
            const al = i === 0 ? 0 : i === NA + 2 ? Math.PI : ((i - 1) / NA) * Math.PI,
              n = 1 + 0.1 * bump(al * 2, t * U.L * 0.35, seed),
              lat = Math.cos(al) * U.w * n * (i === 0 || i === NA + 2 ? 1.05 : 1),
              y = i === 0 || i === NA + 2 ? -0.5 : Math.sin(al) * U.h * (1 + 0.06 * bump(al * 3 + 1, t * U.L * 0.5, seed + 2));
            row.push([cx + nx * lat, y, cz + nz * lat]);
          }
          V.push(row);
        }
        for (let j = 0; j < NL2; j++)
          for (let i = 0; i < NA + 2; i++) {
            const a = V[j][i],
              b = V[j][i + 1],
              c = V[j + 1][i + 1],
              d = V[j + 1][i];
            const col = rockCol(pal, (a[1] + c[1]) / 2, U.h, i * 1.7 + j * 2.3, seed);
            for (const t of [
              [a, b, c],
              [a, c, d],
            ])
              if (!others.some((o) => t.every((p) => o.inside(p[0], p[1], p[2])))) geo.tri(t[0], t[1], t[2], col);
          }
      }
      // color de la roca: más oscura y húmeda abajo, vetas por arriba
      function rockCol(pal, y, h, k, seed) {
        const r = rnd(Math.floor(k * 97 + seed * 13));
        const v = r();
        let c = pal.rock[Math.floor(v * pal.rock.length) % pal.rock.length];
        const hy = clamp(y / Math.max(1, h));
        c = mixc(pal.low ?? c, c, clamp(hy * 2.5));
        pal.vein && r() < 0.12 && (c = mixc(c, pal.vein, 0.6));
        return mulc(c, 0.88 + 0.18 * r());
      }

      // ---------------------------------------------------------------- lugares
      const DEFS = new Map();
      let built = null, // { def, scene, root, rects, ticks, U, ... }
        cur = null, // rectángulo en el que está el paseante
        on = !1,
        clock = 0,
        visited = E.storage.get(`cuevas:visitas`, {});

      // Cada lugar: { id, nombre, origen: {x,y,z}, entrada: {x,z, cara, puesto, etiqueta, dibujar},
      //   salas: [{ id, nombre, x, z, rx, rz, h, pisable?: [cx,cz,hx,hz,yaw], suelo? }],
      //   tuneles: [{ a, b, w, h }], paleta, luces: [{x,y,z,color,r,tiembla}], ambiente:{...},
      //   construir(ctx) para el detalle, sonido: {...}, acciones: [...], llegada: texto }
      function add(def) {
        DEFS.set(def.id, def);
        return def;
      }

      function rectsOf(def) {
        const out = [],
          byId = new Map(def.salas.map((s) => [s.id, s]));
        for (const s of def.salas) {
          const w = s.pisable;
          const r = w
            ? { cx: w[0], cz: w[1], hx: w[2], hz: w[3], yaw: w[4] ?? 0 }
            : { cx: s.x, cz: s.z, hx: s.rx * 0.6, hz: s.rz * 0.6, yaw: 0 };
          out.push({ ...r, id: s.id, nombre: s.nombre, sala: s, top: Math.max(2.2, s.techo ?? s.h * 0.68), far: s.lejos ?? 5.2, pitch: s.mirar ?? [-0.42, 0.5] });
        }
        for (const t of def.tuneles ?? []) {
          const A = byId.get(t.a),
            B = byId.get(t.b),
            a = t.desde ?? [A.x, A.z],
            b = t.hasta ?? [B.x, B.z],
            dx = b[0] - a[0],
            dz = b[1] - a[1],
            L = Math.hypot(dx, dz);
          t.U = { ax: a[0], az: a[1], dx, dz, L, w: t.w, h: t.h };
          out.push({
            id: `${t.a}-${t.b}`,
            nombre: t.nombre ?? def.pasadizo ?? `Pasadizo`,
            tunel: t,
            cx: (a[0] + b[0]) / 2,
            cz: (a[1] + b[1]) / 2,
            hx: L / 2,
            hz: t.w * 0.42,
            yaw: Math.atan2(-dz, dx),
            top: Math.max(2.15, t.h * 0.7),
            far: 3.4,
            pitch: [-0.4, 0.3],
          });
        }
        return out;
      }
      // coordenadas propias de un rectángulo (las mismas cuentas que el juego, h())
      const toLocal = (R, x, z) => {
        const ux = x - R.cx,
          uz = z - R.cz,
          c = Math.cos(R.yaw),
          s = Math.sin(R.yaw);
        return [ux * c - uz * s, uz * c + ux * s];
      };
      const inRect = (R, x, z, m = 0) => {
        const [a, b] = toLocal(R, x, z);
        return Math.abs(a) <= R.hx + m && Math.abs(b) <= R.hz + m;
      };

      function build(def) {
        const t0 = performance.now();
        const scene = new (Object.getPrototypeOf(lv().scene()).constructor)();
        const A = def.ambiente ?? {};
        scene.background = new T.Color(A.niebla ?? `#07090b`);
        const root = new T.Group();
        root.position.set(def.origen.x, def.origen.y, def.origen.z);
        scene.add(root);
        const U = {
          uLP: { value: Array.from({ length: NL }, () => new T.Vector3()) },
          uLC: { value: Array.from({ length: NL }, () => new T.Vector3()) },
          uLR: { value: new Float32Array(NL) },
          uAmb: { value: new T.Color(A.ambiente ?? `#16130f`) },
          uSky: { value: new T.Color(A.cielo ?? `#000000`) },
          uLanP: { value: new T.Vector3() },
          uLanC: { value: new T.Vector3() },
          uLanR: { value: 3 },
          uFog: { value: new T.Color(A.niebla ?? `#07090b`) },
          uFogD: { value: A.densidad ?? 0.045 },
          uCaus: { value: A.causticas ?? 0 },
          uClock: { value: 0 },
          uPulse: { value: 1 },
          uCalm: { value: 0 },
        };
        const mat = stdMaterial(U),
          matI = mat,
          geo = new Geo(),
          rects = rectsOf(def);
        // volúmenes para recortar paredes
        const vols = [
          ...def.salas.map((s) => ({ src: s, inside: (x, y, z) => inRoom(s, x, y, z) })),
          ...(def.tuneles ?? []).map((t) => ({ src: t, tube: !0, inside: (x, y, z, k) => inTube(t.U, x, y, z, k) })),
        ];
        const pal = def.paleta;
        // Pulido: que la cámara no se salga de la roca. El juego la limita al rectángulo pisable
        // (más un margen), pero las cúpulas y los túneles se estrechan hacia arriba y hacia los
        // lados, así que a veces quedaba fuera y se veía la cueva por fuera. Justo antes de dibujar,
        // si el ojo cae fuera de todo hueco, se acerca al paseante por la misma línea de mirada.
        if (!def.abierto) {
          const dentro = (x, y, z) => vols.some((v) => (v.tube ? v.inside(x, y, z, 0.84) : inRoom(v.src, x, y, z, 0.86)));
          scene.onBeforeRender = (r, s, cam) => {
            const p = E.player?.();
            if (!p?.deck || !cam?.position) return;
            const O = def.origen,
              tx = p.x - O.x,
              ty = p.y - O.y + 1.6,
              tz = p.z - O.z,
              ex = cam.position.x - O.x,
              ey = cam.position.y - O.y,
              ez = cam.position.z - O.z;
            if (dentro(ex, ey, ez) || !dentro(tx, ty, tz)) return;
            let lo = 0,
              hi = 1;
            for (let i = 0; i < 12; i++) {
              const m = (lo + hi) / 2;
              dentro(tx + (ex - tx) * m, ty + (ey - ty) * m, tz + (ez - tz) * m) ? (lo = m) : (hi = m);
            }
            const k = Math.max(0, lo - 0.04);
            cam.position.set(O.x + tx + (ex - tx) * k, O.y + ty + (ey - ty) * k, O.z + tz + (ez - tz) * k);
            cam.updateMatrixWorld(!0);
          };
        }
        if (!def.abierto) {
          def.salas.forEach((s, i) => s.sinParedes || shellRoom(geo, s, vols.filter((v) => v.src !== s), pal, i * 7 + 3));
          (def.tuneles ?? []).forEach((t, i) => shellTube(geo, t.U, vols.filter((v) => v.src !== t), pal, i * 5 + 11));
          // suelos
          def.salas.forEach((s, i) => {
            if (s.suelo === !1) return;
            const y = s.sueloY ?? 0;
            geo.disk(s.x, y, s.z, s.rx * 1.18, s.rz * 1.18, 28, pal.floor[0], pal.floor[1] ?? pal.floor[0], 0.08, i + 1);
            // manchas de arena y piedrecillas
            const r = rnd(i * 17 + 5);
            for (let k = 0; k < 9; k++) {
              const a = r() * TAU,
                d = Math.sqrt(r()) * 0.75;
              geo.disk(s.x + Math.cos(a) * s.rx * d, y + 0.012, s.z + Math.sin(a) * s.rz * d, 0.6 + r() * 1.4, 0.5 + r() * 1.1, 7, pal.floor[2] ?? pal.floor[1], pal.floor[0], 0.3, k + i * 9);
            }
          });
          for (const t of def.tuneles ?? []) {
            const U2 = t.U,
              nx = U2.dz / U2.L,
              nz = -U2.dx / U2.L,
              w = U2.w * 1.08,
              n = Math.max(2, Math.ceil(U2.L / 2));
            for (let j = 0; j < n; j++) {
              const t0 = j / n,
                t1 = (j + 1) / n,
                p = (tt, s) => [U2.ax + U2.dx * tt + nx * w * s, -0.012, U2.az + U2.dz * tt + nz * w * s];
              geo.quad(p(t0, -1), p(t0, 1), p(t1, 1), p(t1, -1), j % 2 ? pal.floor[0] : pal.floor[1] ?? pal.floor[0]);
            }
          }
        }
        const ctx = {
          T,
          U,
          geo,
          mat,
          matI,
          root,
          rects,
          def,
          rnd,
          lin,
          mixc,
          mulc,
          clamp,
          q: quality(),
          ticks: [],
          spots: [],
          lights: (def.luces ?? []).slice(),
          water: (deep, shallow, o) => waterMaterial(U, deep, shallow, o),
          shaft: (c, p) => shaftMaterial(U, c, p),
          points: (pts, kind, color, size, box) => pointsOf(U, pts, kind, color, size, box),
          inRoom,
          Geo,
          // ¿queda fuera de todo lo pisable? (para no poner rocas donde se camina)
          free: (x, z, m = 0.5) => !rects.some((R) => inRect(R, x, z, m)),
          // altura del techo de una sala en (x, z)
          ceil: (s, x, z) => s.h * Math.sin(Math.acos(Math.min(0.999, Math.pow(Math.hypot((x - s.x) / s.rx, (z - s.z) / s.rz), 1 / PROF)))),
        };
        def.construir?.(ctx);
        root.add(geo.build(mat));
        // luces para el paseante y su mascota (sus materiales son del juego)
        const key = new T.PointLight(new T.Color(A.luzPaseante ?? `#ffe2b8`), A.fuerzaPaseante ?? 1.5, 0, 0),
          fill = new T.PointLight(new T.Color(A.relleno ?? `#7f8fa8`), 0.5, 0, 0);
        scene.add(key, fill);
        const tris = geo.tris + (ctx.extraTris ?? 0);
        const ms = Math.round(performance.now() - t0);
        return { def, scene, root, U, rects, ctx, key, fill, tris, ms, ripple: ctx.ripple };
      }
      function dispose(b) {
        b?.scene.traverse((o) => {
          o.geometry?.dispose?.();
          o.material?.userData?.owned && o.material.dispose?.();
        });
      }

      const W = (def, R) => ({
        x: def.origen.x + R.cx,
        y: def.origen.y,
        z: def.origen.z + R.cz,
        yaw: R.yaw,
        hx: R.hx,
        hz: R.hz,
        room: { top: R.top, pad: def.abierto ? 1.2 : 0.42, eye: 1.85, far: R.far, pitch: R.pitch },
      });
      function board(R, at, face) {
        const L = lv();
        if (!L?.deck || !built) return !1;
        const o = W(built.def, R);
        at && (o.at = at);
        Number.isFinite(face) && (o.face = face);
        built.def.libre?.cubierta(o, R, at); // Aldea: sitio abierto, con su relieve y sus muros
        if (!L.deck(o)) return !1;
        cur = R;
        return !0;
      }

      function go(id) {
        const def = DEFS.get(id),
          L = lv(),
          p = E.player();
        if (!def || !L?.deck || !p) return !1;
        if (p.flying) return say(`Aterriza primero para entrar.`), !1;
        if (p.space !== `earth` || p.inside) return !1;
        if (!built || built.def !== def) {
          try {
            dispose(built);
            built = null;
            built = build(def);
          } catch (e) {
            console.warn(`[Evergrove] cuevas: ${id}`, e);
            built = null;
            return say(`Ahora no se puede entrar.`), !1;
          }
        }
        const R0 = built.rects.find((r) => r.id === def.llegada.rect) ?? built.rects[0];
        const [lx, lz] = def.llegada.at ?? [0, 0];
        if (!board(R0, [lx, lz], def.llegada.cara ?? 0)) return say(`Ahora no se puede entrar.`), !1;
        on = !0;
        snd.enter(def);
        const first = !visited[id];
        visited[id] = (visited[id] ?? 0) + 1;
        E.storage.set(`cuevas:visitas`, visited);
        say(first ? def.bienvenida : def.vuelta ?? def.bienvenida);
        E.bus.emit(`cuevas`, { id, dentro: !0 });
        return !0;
      }
      function leave(quiet) {
        const def = built?.def,
          L = lv();
        if (!on || !def) return !1;
        on = !1;
        cur = null;
        L?.deck?.(null);
        const e = def.entrada,
          [sx, sz] = e.puesto,
          vx = sx - e.x,
          vz = sz - e.z,
          head = (Math.atan2(vx, -vz) * 180) / Math.PI;
        L?.teleport?.(sx, sz, head);
        snd.leave();
        quiet || say(def.despedida ?? `De vuelta al aire libre.`);
        E.bus.emit(`cuevas`, { id: def.id, dentro: !1 });
        return !0;
      }

      // la escena y el nombre del sitio mientras se está dentro (encadenados con la estación)
      const mine = () => on && built && E.player()?.deck;
      // (en el primer fotograma: para entonces todos los plugins, la estación incluida, ya han puesto los suyos)
      E.bus.once(`frame`, () => {
        const prevAlt = E._alt,
          prevPlace = E._place,
          prevFly = E._noFly;
        E._alt = () => (mine() ? built.scene : prevAlt?.() ?? null);
        E._place = () => {
          if (!mine()) return prevPlace?.() ?? null;
          const n = cur?.nombre ?? cur?.sala?.nombre;
          return n ? `${built.def.nombre} · ${n}` : built.def.nombre;
        };
        E._noFly = () => (mine() ? built.def.sinVolar ?? `Aquí dentro no se vuela: se va despacio, a pie.` : prevFly?.() ?? null);
      });

      // ---------------------------------------------------------------- cada fotograma
      let lightPick = 0;
      E.bus.on(`frame`, ({ dt, env, player: p }) => {
        dt = Math.min(0.1, dt || 0.016);
        clock += dt;
        snd.tick(dt, p, env);
        if (!on || !built) return;
        const def = built.def,
          O = def.origen;
        if (!p || !p.deck || p.space !== `earth` || p.inside || Math.abs(p.x - O.x) > 300 || Math.abs(p.z - O.z) > 300) {
          on = !1;
          cur = null;
          snd.leave();
          E.bus.emit(`cuevas`, { id: def.id, dentro: !1 });
          return;
        }
        const x = p.x - O.x,
          z = p.z - O.z;
        // de un rectángulo al de al lado, si se camina hacia él
        if (def.libre) cur = def.libre.zona(x, z, p.y - O.y);
        else if (cur) {
          const fx = Math.sin(p.yaw),
            fz = Math.cos(p.yaw),
            qx = x + fx * 0.75,
            qz = z + fz * 0.75;
          if (!inRect(cur, qx, qz, -0.02))
            for (const R of built.rects) {
              if (R === cur || !inRect(R, x, z, 0.3) || !inRect(R, qx, qz, -0.05)) continue;
              const [a, b] = toLocal(R, x, z);
              board(R, [clamp(a, -R.hx + 0.06, R.hx - 0.06), clamp(b, -R.hz + 0.06, R.hz - 0.06)]);
              break;
            }
        }
        const U = built.U,
          calm = !!lv()?.calm?.();
        U.uClock.value = clock;
        U.uCalm.value = calm ? 1 : 0;
        const light = env?.light ?? 1;
        // farolillo del paseante (algo más fuerte de noche en los fondos)
        U.uLanP.value.set(p.x, p.y + 2.1, p.z);
        const lc = def.ambiente?.farol ?? [1, 0.8, 0.55, 3.2];
        const boost = def.abierto ? 1 + (1 - light) * 0.8 : 1;
        U.uLanC.value.set(lc[0] * boost, lc[1] * boost, lc[2] * boost);
        U.uLanR.value = lc[3];
        // luces: las ocho más cercanas, con su temblor
        const Ls = built.ctx.lights;
        if ((lightPick -= dt) <= 0) {
          lightPick = 0.4;
          built.near = Ls.map((l, i) => [i, (l.x - x) ** 2 + (l.z - z) ** 2]).sort((a, b) => a[1] - b[1]).slice(0, NL).map((a) => a[0]);
        }
        for (let k = 0; k < NL; k++) {
          const l = Ls[built.near?.[k]];
          if (!l) {
            U.uLR.value[k] = 0;
            continue;
          }
          const c = l.c ?? (l.c = new T.Color(l.color)),
            fl = l.tiembla ? 1 - l.tiembla * (0.5 + 0.5 * Math.sin(clock * 9.1 + k * 3) * Math.sin(clock * 5.3 + k)) : 1,
            dayk = l.dia ? l.dia(light) : 1,
            ik = (l.k ?? 1) * fl * dayk;
          U.uLP.value[k].set(O.x + l.x, O.y + l.y, O.z + l.z);
          U.uLC.value[k].set(c.r * ik, c.g * ik, c.b * ik);
          U.uLR.value[k] = l.r;
        }
        // luces del paseante: delante y arriba, y un relleno por detrás
        built.key.position.set(p.x + Math.sin(p.yaw) * 3, p.y + 5, p.z + Math.cos(p.yaw) * 3);
        built.fill.position.set(p.x - Math.sin(p.yaw) * 4, p.y + 1.5, p.z - Math.cos(p.yaw) * 4);
        for (const f of built.ctx.ticks) f(clock, dt, { x, y: p.y - O.y, z, light, calm, env });
      });

      // ---------------------------------------------------------------- botones
      const dEarth = (p, ex, ez) => (!p || on || p.space !== `earth` || p.inside || p.deck || p.flying ? 1 / 0 : Math.hypot(p.x - ex, p.z - ez));
      function addActions(def) {
        const e = def.entrada;
        E.actions.add({
          id: `entrar-${def.id}`,
          radius: e.radio ?? 5,
          label: e.etiqueta ?? `Entrar en ${def.nombre}`,
          distance: (p) => dEarth(p, e.x, e.z),
          run: () => go(def.id),
        });
        E.actions.add({
          id: `salir-${def.id}`,
          radius: def.salida?.radio ?? 2.4,
          label: def.salida?.etiqueta ?? `Salir de la cueva`,
          distance: (p) => (on && built?.def === def ? Math.hypot(p.x - def.origen.x - def.salida.x, p.z - def.origen.z - def.salida.z) : 1 / 0),
          run: () => leave(),
        });
        for (const a of def.acciones ?? [])
          E.actions.add({
            id: `${def.id}-${a.id}`,
            radius: a.radio ?? 2.2,
            label: a.etiqueta,
            distance: (p) => (on && built?.def === def ? Math.hypot(p.x - def.origen.x - a.x, p.z - def.origen.z - a.z) : 1 / 0),
            run: () => a.hacer(built.ctx, { say, lv: lv(), E, snd }),
          });
      }
      E.map.add((pl) =>
        !pl || pl.space === `earth` ? [...DEFS.values()].map((d) => ({ x: d.entrada.x, z: d.entrada.z, kind: `special`, label: d.nombre })) : [],
      );

      // ---------------------------------------------------------------- bocas en la Tierra
      // Se dibujan con la luz del mundo (MeshLambert), en un grupo que solo se ve cerca.
      const outside = new T.Group();
      outside.name = `Bocas de cuevas y fondos`;
      outside.visible = !1;
      E.world.add(outside);
      let outsideBuilt = !1;
      const lam = new T.MeshLambertMaterial({ vertexColors: !0, side: 2 });
      lam.userData.owned = !0;
      function buildOutside() {
        outsideBuilt = !0;
        const L = lv();
        if (!L?.ground) return;
        for (const def of DEFS.values()) {
          try {
            const g = new Geo();
            def.entrada.dibujar?.(g, { ground: L.ground, rnd, lin, mixc, mulc, T, label, group: outside, wet: L.wet });
            if (!g.P.length) continue;
            const geom = new T.BufferGeometry();
            geom.setAttribute(`position`, new T.BufferAttribute(new Float32Array(g.P), 3));
            geom.setAttribute(`color`, new T.BufferAttribute(new Float32Array(g.C), 3));
            geom.computeVertexNormals();
            const m = new T.Mesh(geom, lam);
            m.name = `Entrada ${def.nombre}`;
            outside.add(m);
          } catch (e) {
            console.warn(`[Evergrove] cuevas: entrada de ${def.id}`, e);
          }
        }
      }
      // cartel de madera con el nombre (textura de lienzo)
      function label(text, sub, w = 1.6) {
        let tex = null;
        try {
          const c = document.createElement(`canvas`);
          c.width = 512;
          c.height = 192;
          const k = c.getContext(`2d`);
          if (k?.fillRect) {
            k.fillStyle = `#6e4a2e`;
            k.fillRect(0, 0, 512, 192);
            k.fillStyle = `#5b3c25`;
            for (let i = 0; i < 9; i++) k.fillRect(0, i * 22 + 6, 512, 3);
            k.fillStyle = `#f3e6cf`;
            k.textAlign = `center`;
            k.font = `600 58px system-ui, sans-serif`;
            k.fillText(text, 256, sub ? 92 : 112);
            if (sub) {
              k.font = `400 34px system-ui, sans-serif`;
              k.fillText(sub, 256, 150);
            }
          }
          tex = new T.CanvasTexture(c);
          T.SRGB && (tex.colorSpace = T.SRGB);
        } catch {}
        const m = new T.MeshLambertMaterial({ map: tex, side: 2 });
        m.userData.owned = !0;
        return new T.Mesh(new T.PlaneGeometry(w, w * 0.375), m);
      }
      let outsideTick = 0;
      E.bus.on(`frame`, ({ dt, player: p }) => {
        if ((outsideTick -= dt || 0.016) > 0) return;
        outsideTick = 0.5;
        const earth = !!p && p.space === `earth` && !p.inside && !on && !E._alt?.();
        let near = !1;
        if (earth) for (const d of DEFS.values()) if (Math.hypot(p.x - d.entrada.x, p.z - d.entrada.z) < 420) near = !0;
        if (near && !outsideBuilt) buildOutside();
        outside.visible = near;
      });

      // ---------------------------------------------------------------- sonido
      // Grafo propio en el canal de ambiente: rumor de fondo, agua cercana, eco y sonidos sueltos.
      const snd = (() => {
        let A = null,
          prof = null,
          inside = !1,
          acc = 0,
          idle = 0,
          next = {};
        function make(ctx, out) {
          const sr = ctx.sampleRate,
            nb = ctx.createBuffer(1, (sr * 3) | 0, sr),
            ch = nb.getChannelData(0);
          for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
          const gain = (v, to) => {
            const g = ctx.createGain();
            g.gain.value = v;
            to && g.connect(to);
            return g;
          };
          const filt = (type, f, q, to) => {
            const b = ctx.createBiquadFilter();
            b.type = type;
            b.frequency.value = f;
            b.Q.value = q;
            to && b.connect(to);
            return b;
          };
          const srcs = [];
          const noise = (to, off = 0) => {
            const s = ctx.createBufferSource();
            s.buffer = nb;
            s.loop = !0;
            s.connect(to);
            s.start(0, off);
            srcs.push(s);
            return s;
          };
          const master = gain(0, out);
          // eco: respuesta al impulso hecha con ruido que se apaga
          const verb = ctx.createConvolver();
          const len = (sr * 2.8) | 0,
            ir = ctx.createBuffer(2, len, sr);
          for (let c = 0; c < 2; c++) {
            const d = ir.getChannelData(c);
            let lp = 0;
            for (let i = 0; i < len; i++) {
              const k = i / len;
              lp += ((Math.random() * 2 - 1) - lp) * (0.5 - 0.42 * k);
              d[i] = lp * Math.pow(1 - k, 3.2) * (i < 40 ? i / 40 : 1);
            }
          }
          verb.buffer = ir;
          const wet = gain(0.6, master);
          verb.connect(wet);
          const send = gain(1, verb),
            dry = gain(1, master);
          const bed = gain(0, master),
            bedF = filt(`lowpass`, 180, 0.7, bed);
          noise(bedF, 0.3);
          const water = gain(0, master),
            waterF = filt(`bandpass`, 1100, 0.9, water);
          noise(waterF, 1.4);
          const waterS = gain(0, send);
          water.connect(waterS);
          // un acorde muy bajito para los rincones mágicos
          const hum = gain(0, master);
          for (const f of [98, 147, 196.5]) {
            const o = ctx.createOscillator();
            o.type = `sine`;
            o.frequency.value = f;
            o.connect(hum);
            o.start();
            srcs.push(o);
          }
          return { srcs, ctx, out, master, verb, send, dry, wet, bed, bedF, water, waterF, waterS, hum, gain, filt, noise, nb };
        }
        const to = (p, v, tau) => {
          try {
            p.setTargetAtTime(v, A.ctx.currentTime, tau);
          } catch {}
        };
        // sonido suelto: tono con caída de altura y de volumen, con paneo y eco
        function blip({ f0, f1, dur, vol, type = `sine`, pan = 0, verb = 0.7, lp, delay = 0 }) {
          if (!A) return;
          const { ctx } = A,
            t = ctx.currentTime + delay,
            o = ctx.createOscillator(),
            g = ctx.createGain();
          o.type = type;
          o.frequency.setValueAtTime(f0, t);
          o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
          g.gain.setValueAtTime(0.0001, t);
          g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.012, dur * 0.2));
          g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
          let node = g;
          if (lp) {
            const f = ctx.createBiquadFilter();
            f.type = `lowpass`;
            f.frequency.value = lp;
            g.connect(f);
            node = f;
          }
          let outN = node;
          if (ctx.createStereoPanner) {
            const pn = ctx.createStereoPanner();
            pn.pan.value = clamp(pan, -1, 1);
            node.connect(pn);
            outN = pn;
          }
          outN.connect(A.dry);
          const s = A.gain(verb, A.send);
          outN.connect(s);
          o.connect(g);
          o.start(t);
          o.stop(t + dur + 0.05);
          o.onended = () => {
            try {
              g.disconnect();
              s.disconnect();
            } catch {}
          };
        }
        // golpe de ruido filtrado (crujidos de madera, piedras)
        function thump({ f, q = 6, dur = 0.5, vol = 0.03, pan = 0, verb = 0.8 }) {
          if (!A) return;
          const { ctx } = A,
            t = ctx.currentTime,
            s = ctx.createBufferSource(),
            b = ctx.createBiquadFilter(),
            g = ctx.createGain();
          s.buffer = A.nb;
          b.type = `bandpass`;
          b.frequency.setValueAtTime(f, t);
          b.frequency.linearRampToValueAtTime(f * 0.7, t + dur);
          b.Q.value = q;
          g.gain.setValueAtTime(0.0001, t);
          g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.3);
          g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
          s.connect(b);
          b.connect(g);
          let o = g;
          if (ctx.createStereoPanner) {
            const pn = ctx.createStereoPanner();
            pn.pan.value = clamp(pan, -1, 1);
            g.connect(pn);
            o = pn;
          }
          o.connect(A.dry);
          const sd = A.gain(verb, A.send);
          o.connect(sd);
          s.start(t, Math.random() * 2);
          s.stop(t + dur + 0.05);
        }
        const api = {
          blip,
          thump,
          enter(def) {
            prof = def.sonido ?? {};
            inside = !0;
            next = {};
          },
          leave() {
            inside = !1;
          },
          // una campanada lejana y apagada (la aldea asolagada)
          bell(vol = 0.02, f = 196) {
            for (const [k, m, d] of [
              [1, 1, 4.5],
              [2.4, 0.5, 3],
              [3, 0.35, 2.5],
              [4.2, 0.2, 1.8],
            ])
              blip({ f0: f * k, f1: f * k * 0.995, dur: d, vol: vol * m, lp: 900, verb: 1.2 });
          },
          tick(dt, p, env) {
            acc += dt;
            if (acc < 0.1) return;
            const step = acc;
            acc = 0;
            const io = lv()?.audio?.();
            if (!io || io.ctx.state !== `running`) return;
            const here = inside && on && built && p?.deck;
            // el grafo solo existe mientras se está dentro (y un momento después, para el fundido)
            if (!here) {
              if (A && (idle += step) > 2.5) {
                for (const s of A.srcs)
                  try {
                    s.stop();
                  } catch {}
                try {
                  A.master.disconnect();
                } catch {}
                A = null;
              } else if (A) to(A.master.gain, 0, 0.4);
              return;
            }
            idle = 0;
            if (!A || A.ctx !== io.ctx) A = make(io.ctx, io.out);
            to(A.master.gain, 1, 1.2);
            if (!prof) return;
            const def = built.def,
              O = def.origen,
              x = p.x - O.x,
              z = p.z - O.z,
              S = prof,
              light = env?.light ?? 1;
            // rumor de fondo (con su respiración lenta bajo el agua)
            const br = S.respira ? 0.75 + 0.25 * Math.sin(clock * 0.45) * Math.sin(clock * 0.17 + 1) : 1;
            to(A.bedF.frequency, S.rumor?.[0] ?? 170, 0.6);
            to(A.bed.gain, (S.rumor?.[1] ?? 0.08) * br, 0.8);
            to(A.wet.gain, S.eco ?? 0.6, 0.8);
            // agua cercana: lagos, regatos y fuentes del lugar
            let wv = 0;
            for (const w of def.aguas ?? []) {
              const d = Math.hypot(x - w.x, z - w.z);
              wv = Math.max(wv, (w.vol ?? 1) * Math.pow(clamp(1 - d / (w.r ?? 14)), 1.5));
            }
            to(A.waterF.frequency, (S.agua?.[0] ?? 1100) * (0.85 + Math.random() * 0.3), 0.08);
            to(A.water.gain, (S.agua?.[1] ?? 0.08) * wv * (0.8 + Math.random() * 0.4), 0.1);
            to(A.waterS.gain, 0.5, 0.5);
            // acorde de los rincones mágicos
            let hv = 0;
            for (const h of def.zumbidos ?? []) hv = Math.max(hv, clamp(1 - Math.hypot(x - h.x, z - h.z) / h.r) * (h.vol ?? 0.006));
            to(A.hum.gain, hv, 1.5);
            // sonidos sueltos
            const t = clock,
              due = (k, a, b) => {
                if (!(k in next)) next[k] = t + a + Math.random() * (b - a);
                if (t < next[k]) return !1;
                next[k] = t + a + Math.random() * (b - a);
                return !0;
              };
            const gotas = typeof S.gotas === `function` ? S.gotas(x, z) : S.gotas ?? 0;
            if (gotas > 0 && due(`gota`, 0.5 / gotas, 2.6 / gotas)) {
              const f = 1300 + Math.random() * 1400;
              blip({ f0: f, f1: f * 0.55, dur: 0.09 + Math.random() * 0.08, vol: 0.05 + Math.random() * 0.05, pan: Math.random() * 1.6 - 0.8, verb: 1.1 });
              Math.random() < 0.3 && blip({ f0: f * 0.6, f1: f * 0.4, dur: 0.12, vol: 0.02, pan: Math.random() - 0.5, verb: 1.2, delay: 0.05 });
            }
            if (S.burbujas && due(`burbuja`, 3, 9)) {
              const n = 2 + ((Math.random() * 4) | 0);
              for (let i = 0; i < n; i++) {
                const f = 260 + Math.random() * 300;
                blip({ f0: f, f1: f * 2.4, dur: 0.1 + Math.random() * 0.06, vol: 0.022, pan: Math.random() - 0.5, verb: 0.5, lp: 1400, delay: i * (0.07 + Math.random() * 0.1) });
              }
            }
            if (S.crujidos && due(`cruje`, 9, 22)) thump({ f: 180 + Math.random() * 160, q: 9, dur: 0.7 + Math.random() * 0.6, vol: 0.03, pan: Math.random() * 1.4 - 0.7 });
            if (S.piedras && due(`piedra`, 14, 30)) thump({ f: 500 + Math.random() * 300, q: 3, dur: 0.18, vol: 0.02, pan: Math.random() - 0.5, verb: 1.3 });
            if (S.campana && due(`campana`, S.campana[0], S.campana[1])) api.bell(S.campana[2] ?? 0.016, 174 + Math.random() * 12);
            // pájaros que se oyen por la dolina, de día
            if (S.pajaros && light > 0.35) {
              const d = Math.hypot(x - S.pajaros.x, z - S.pajaros.z);
              if (d < S.pajaros.r && due(`pajaro`, 2.5, 8)) {
                const v = 0.014 * clamp(1 - d / S.pajaros.r),
                  base = 2600 + Math.random() * 1600,
                  n = 2 + ((Math.random() * 4) | 0);
                for (let i = 0; i < n; i++) blip({ f0: base * (1 + Math.random() * 0.2), f1: base * (0.8 + Math.random() * 0.5), dur: 0.07 + Math.random() * 0.08, vol: v, pan: Math.random() * 0.6 - 0.3, verb: 0.6, delay: i * 0.13 });
              }
            }
          },
        };
        return api;
      })();

      // ---------------------------------------------------------------- API
      E.lugares = {
        add: (def) => (add(def), addActions(def), def),
        go,
        leave,
        get on() {
          return on;
        },
        get id() {
          return on ? built?.def.id ?? null : null;
        },
        get sala() {
          return on ? cur?.id ?? null : null;
        },
        get tris() {
          return built?.tris ?? 0;
        },
        get buildMs() {
          return built?.ms ?? 0;
        },
        list: () => [...DEFS.keys()],
        def: (id) => DEFS.get(id),
        local() {
          const p = E.player(),
            O = built?.def.origen;
          return p && O ? { x: p.x - O.x, y: p.y - O.y, z: p.z - O.z } : null;
        },
        rects: () => built?.rects.map((r) => ({ id: r.id, cx: r.cx, cz: r.cz, hx: r.hx, hz: r.hz, yaw: r.yaw })) ?? [],
        // para pruebas: poner al paseante en un rectángulo (coordenadas propias) mirando hacia «cara»
        pisar: (id, at, cara) => {
          const R = on && built?.rects.find((r) => r.id === id);
          return R ? board(R, at, cara) : !1;
        },
        snd,
        Geo,
        rnd,
        lin,
        mixc,
        mulc,
        label,
      };

      // ================================================================ las cuevas
      const PIEDRA = {
        rock: [`#6b5f52`, `#7a6c5c`, `#5d5249`, `#857563`, `#6f6256`].map(lin),
        low: lin(`#3e3630`),
        vein: lin(`#a58f74`),
        floor: [`#5a4f44`, `#665a4c`, `#7b6d5a`].map(lin),
      };
      const MUSGO = {
        rock: [`#5d5a4c`, `#6a6553`, `#55524a`, `#737059`, `#5f5d50`].map(lin),
        low: lin(`#3b3d2f`),
        vein: lin(`#6f7f4a`),
        floor: [`#4f4c3e`, `#5c5a47`, `#6d6a52`].map(lin),
      };

      // boca de cueva en la ladera: arco de piedras, garganta oscura, montón de tierra encima,
      // helechos y un cartel en el camino
      function mouth(spec) {
        return (g, k) => {
          const { ground, rnd: R0, lin: L0 } = k,
            r = R0(spec.seed),
            [ux, uz] = spec.u, // hacia dentro de la ladera
            px = -uz,
            pz = ux, // a lo ancho
            mx = spec.x,
            mz = spec.z,
            y0 = ground(mx, mz) - 0.2,
            rock = [`#7a7266`, `#8b8274`, `#6c655b`, `#958b7b`].map(L0),
            dark = L0(`#0d0b09`),
            grass = [`#5f7a3e`, `#6d8a45`, `#55703a`].map(L0);
          // garganta: un medio tubo que entra 5 m en la ladera y se va oscureciendo
          const W2 = 1.9,
            H2 = 2.9,
            NA = 10,
            NL3 = 6;
          for (let j = 0; j < NL3; j++)
            for (let i = 0; i < NA; i++) {
              const p = (jj, ii) => {
                const t = (jj / NL3) * 5,
                  a = (ii / NA) * Math.PI,
                  s = 1 - jj * 0.06,
                  x = mx + ux * t + px * Math.cos(a) * W2 * s,
                  z = mz + uz * t + pz * Math.cos(a) * W2 * s;
                return [x, y0 + Math.sin(a) * H2 * s - jj * 0.05, z];
              };
              const c = k.mixc(rock[(i + j) % rock.length], dark, Math.min(1, j / (NL3 - 1.5)));
              g.quad(p(j, i), p(j, i + 1), p(j + 1, i + 1), p(j + 1, i), c);
            }
          // fondo negro
          const back = (a, s) => [mx + ux * 5 + px * Math.cos(a) * W2 * s, y0 + Math.sin(a) * H2 * s, mz + uz * 5 + pz * Math.cos(a) * W2 * s];
          for (let i = 0; i < NA; i++) g.tri([mx + ux * 5, y0, mz + uz * 5], back(((i + 1) / NA) * Math.PI, 0.7), back((i / NA) * Math.PI, 0.7), dark);
          // suelo de la garganta
          g.quad([mx - px * W2, y0 + 0.03, mz - pz * W2], [mx + px * W2, y0 + 0.03, mz + pz * W2], [mx + px * W2 + ux * 5, y0 - 0.2, mz + pz * W2 + uz * 5], [mx - px * W2 + ux * 5, y0 - 0.2, mz - pz * W2 + uz * 5], L0(`#3a332c`));
          // arco de piedras grandes
          for (let i = 0; i <= 11; i++) {
            const a = (i / 11) * Math.PI,
              s = 0.42 + r() * 0.3,
              x = mx + px * Math.cos(a) * (W2 + 0.5) - ux * 0.1,
              z = mz + pz * Math.cos(a) * (W2 + 0.5) - uz * 0.1;
            g.rock(x, y0 + Math.sin(a) * (H2 + 0.35) - 0.1, z, s, s * 0.8, i * 3 + spec.seed, rock[i % rock.length]);
          }
          // velo oscuro justo detrás del arco: desde fuera se ve la boca negra
          for (let i = 0; i < NA; i++) {
            const a0 = (i / NA) * Math.PI,
              a1 = ((i + 1) / NA) * Math.PI,
              q = (a) => [mx + ux * 1.6 + px * Math.cos(a) * W2 * 0.92, y0 + Math.sin(a) * H2 * 0.92, mz + uz * 1.6 + pz * Math.cos(a) * W2 * 0.92];
            g.tri([mx + ux * 1.6, y0, mz + uz * 1.6], q(a1), q(a0), k.mixc(dark, rock[0], 0.12));
          }
          // montón de tierra y roca sobre la garganta (tapa lo que asoma de la ladera)
          for (let i = 0; i < 14; i++) {
            const t = 1.6 + r() * 4,
              w = (r() * 2 - 1) * 3.4,
              x = mx + ux * t + px * w,
              z = mz + uz * t + pz * w,
              y = Math.max(ground(x, z), y0 + H2 * (1 - (w / 3.6) ** 2) * 0.95);
            g.rock(x, y - 0.2, z, 1.1 + r() * 1.3, 0.7 + r() * 0.6, i * 7 + spec.seed, i % 3 ? grass[i % grass.length] : rock[i % rock.length]);
          }
          // helechos a los lados
          for (let i = 0; i < 22; i++) {
            const sd = i % 2 ? 1 : -1,
              w = sd * (W2 + 0.6 + r() * 1.8),
              t = -0.8 + r() * 1.6,
              x = mx + px * w + ux * t,
              z = mz + pz * w + uz * t,
              y = ground(x, z);
            for (let f = 0; f < 5; f++) g.blade(x, y, z, 0.5 + r() * 0.4, 0.08, (f / 5) * TAU + r(), 0.35, grass[f % 3], L0(`#8fae55`));
          }
          // cartel en el camino
          const [sx, sz] = spec.cartel;
          const sy = ground(sx, sz);
          g.tube([sx, sy - 0.3, sz], [sx, sy + 1.55, sz], 0.06, 0.05, 6, L0(`#5d3d24`));
          const lb = k.label(spec.nombre, spec.sub, 1.25);
          lb.position.set(sx, sy + 1.35, sz);
          lb.rotation.y = Math.atan2(mx - sx, mz - sz) + Math.PI;
          k.group.add(lb);
        };
      }

      // ---------------------------------------------------------------- Cova da Moura
      {
        // en la ladera del sendeiro entre As Eiras y el cruce (ver los cálculos en la cabecera)
        const P = [3258, 4706],
          u = [0.891, -0.454],
          M = [P[0] + u[0] * 4.6, P[1] + u[1] * 4.6];
        const salas = [
          { id: `boca`, nombre: `La boca`, x: 0, z: 0, rx: 4.4, rz: 5.2, h: 4.3 },
          { id: `pingas`, nombre: `Sala de las gotas`, x: 1, z: 17, rx: 8.5, rz: 7.5, h: 7.5 },
          { id: `lago`, nombre: `Lago de la moura`, x: -13, z: 31, rx: 11, rz: 8.5, h: 8, pisable: [-13, 31, 10.2, 0.85, 0], suelo: !1, fondo: -1.8 },
          { id: `vagalumes`, nombre: `Sala de los gusanos de luz`, x: -26, z: 48, rx: 9, rz: 8, h: 6.6 },
          { id: `fio`, nombre: `El hilo de oro`, x: -9, z: 61, rx: 6, rz: 6, h: 5.2 },
        ];
        const tuneles = [
          { a: `boca`, b: `pingas`, w: 2.1, h: 3.2 },
          { a: `pingas`, b: `lago`, w: 2.3, h: 3.3, hasta: [-3.2, 31] },
          { a: `lago`, b: `vagalumes`, w: 2.2, h: 3.2, desde: [-22.8, 31] },
          { a: `vagalumes`, b: `fio`, w: 2, h: 3 },
        ];
        // Día: la luz de la boca entra fría por detrás (en -z, donde estaría la salida)
        const luces = [
          { x: 0, y: 2.6, z: -6.5, color: `#cfe0ff`, r: 5.5, k: 1.3, dia: (l) => 0.25 + 0.95 * l },
          { x: 6.8, y: 2.2, z: 15, color: `#ffb866`, r: 4.5, k: 1.6, tiembla: 0.18 },
          { x: -4.8, y: 2.2, z: 19.5, color: `#ffb866`, r: 4, k: 1.1, tiembla: 0.2 },
          { x: -13, y: -0.6, z: 31, color: `#4fc6d8`, r: 7.5, k: 0.9 },
          { x: -4, y: 1.4, z: 31.2, color: `#ffb866`, r: 3, k: 1.2, tiembla: 0.2 },
          { x: -22.5, y: 1.4, z: 30.8, color: `#ffb866`, r: 3, k: 1.2, tiembla: 0.2 },
          { x: -26, y: 5.5, z: 48, color: `#3fd4c0`, r: 7.5, k: 0.55 },
          { x: -4.7, y: 1.6, z: 62.6, color: `#ffcf70`, r: 4.5, k: 1.5, tiembla: 0.12 },
        ];
        const velas = { n: E.storage.get(`cuevas:velas-moura`, 0) };
        const SITIOS_MOURA = [];
        (E.asientosDe ??= []).push(() => {
          if (E.lugares.id !== `moura`) return [];
          const O = { x: -1800, y: 1200, z: -1800 };
          return SITIOS_MOURA.map(([x, y, z, yaw]) => ({ x: O.x + x, y: O.y + y, z: O.z + z, yaw, kind: `banco`, side: 1 }));
        });
        E.lugares.add({
          id: `moura`,
          nombre: `Cova da Moura`,
          origen: { x: -1800, y: 1200, z: -1800 },
          paleta: PIEDRA,
          salas,
          tuneles,
          luces,
          ambiente: { niebla: `#0a0908`, densidad: 0.04, ambiente: `#2e261d`, farol: [1.05, 0.82, 0.55, 4] },
          aguas: [
            { x: -13, z: 31, r: 16, vol: 0.9 },
            { x: 4, z: 21, r: 6, vol: 0.25 },
          ],
          zumbidos: [{ x: -4.7, z: 62.6, r: 7, vol: 0.006 }],
          sonido: {
            rumor: [150, 0.07],
            eco: 0.75,
            agua: [700, 0.07],
            gotas: (x, z) => (z > 9 && z < 25 ? 1.6 : z > 42 && z < 55 ? 0.35 : 0.8),
            piedras: !0,
          },
          entrada: {
            x: M[0],
            z: M[1],
            puesto: P,
            etiqueta: `Entrar en la Cova da Moura`,
            dibujar: mouth({ x: M[0], z: M[1], u, seed: 11, cartel: [P[0] - u[1] * 1.6 - u[0] * 0.8, P[1] + u[0] * 1.6 - u[1] * 0.8], nombre: `Cova da Moura`, sub: `Cueva · a pie` }),
          },
          llegada: { rect: `boca`, at: [0, -2.4], cara: 0 },
          salida: { x: 0, z: -2.6, radio: 2.2, etiqueta: `Salir de la cueva` },
          bienvenida: `La Cova da Moura. Dicen que una moura guarda aquí un hilo de oro. Ve despacio: las gotas marcan el camino.`,
          vuelta: `De nuevo en la Cova da Moura.`,
          despedida: `Sales de la Cova da Moura al sendeiro.`,
          acciones: [
            {
              id: `agua`,
              x: -13,
              z: 31.9,
              radio: 2,
              etiqueta: `Tocar el agua del lago`,
              hacer(ctx, { lv, snd: S }) {
                lv?.gesture?.(`flower`);
                ctx.ripple?.(-13 + (Math.random() - 0.5) * 2, 32.6);
                S.blip({ f0: 900, f1: 420, dur: 0.25, vol: 0.05, verb: 1.2 });
              },
            },
            {
              id: `sentarse`,
              x: -26,
              z: 48,
              radio: 3.2,
              etiqueta: `Sentarse a mirar el techo`,
              hacer(ctx, { lv, say: s }) {
                lv?.gesture?.(`sit`);
                s(`Los puntitos del techo son gusanos de luz: brillan para atraer a los mosquitos.`);
              },
            },
            {
              id: `vela`,
              x: -5.8,
              z: 61.4,
              radio: 2.3,
              etiqueta: () => (velas.n >= 12 ? `Mirar las velas` : `Encender una vela`),
              hacer(ctx, { lv, say: s, snd: S }) {
                if (velas.n >= 12) return s(`Doce velas encendidas junto al hilo de oro. Se quedan aquí cuando te vas.`);
                velas.n++;
                E.storage.set(`cuevas:velas-moura`, velas.n);
                lv?.gesture?.(`flower`);
                lv?.chime?.();
                ctx.velas?.(velas.n);
                S.blip({ f0: 660, f1: 650, dur: 1.4, vol: 0.02, verb: 1.3 });
                s(velas.n === 1 ? `Una vela junto al hilo de oro. Se queda encendida aunque te vayas.` : `${velas.n} velas encendidas.`);
              },
            },
          ],
          construir(ctx) {
            const { geo, rnd: R0, lin: L0, mixc: mx, root, T: TT, U, q } = ctx,
              r = R0(5),
              stone = PIEDRA.rock,
              wetc = L0(`#4a4038`),
              calc = [`#c9b894`, `#d8c8a4`, `#b8a37f`].map(L0);
            // estalactitas y estalagmitas por las paredes (fuera de lo pisable)
            const deco = (s, nT, nG) => {
              for (let i = 0; i < nT; i++) {
                const a = r() * TAU,
                  d = 0.3 + r() * 0.62,
                  x = s.x + Math.cos(a) * s.rx * d,
                  z = s.z + Math.sin(a) * s.rz * d,
                  top = s.h * Math.sin(Math.acos(Math.min(0.999, Math.pow(d, 1 / PROF))) ) * 0.98,
                  len = 0.4 + r() * (1.2 + (1 - d) * 1.6);
                if (top - len < 2.4) continue;
                geo.cone(x, top + 0.3, z, top - len, 0.12 + r() * 0.22, 5, calc[i % 3], L0(`#efe3c6`), 0);
              }
              for (let i = 0; i < nG; i++) {
                const a = r() * TAU,
                  d = 0.72 + r() * 0.24,
                  x = s.x + Math.cos(a) * s.rx * d,
                  z = s.z + Math.sin(a) * s.rz * d,
                  hh = 0.4 + r() * 1.8;
                if (!ctx.free(x, z, 0.55)) continue;
                geo.cone(x, -0.1, z, hh, 0.2 + r() * 0.3, 6, calc[(i + 1) % 3], L0(`#e6d7b4`), 0);
                r() < 0.5 && geo.rock(x + 0.4, 0, z + 0.3, 0.4 + r() * 0.5, 0.3, i + 50, stone[i % stone.length]);
              }
            };
            const S = Object.fromEntries(salas.map((s) => [s.id, s]));
            deco(S.boca, 6, 6);
            deco(S.pingas, q ? 46 : 26, 18);
            deco(S.vagalumes, 8, 10);
            deco(S.fio, 10, 8);
            // boca: piedras caídas y una franja de luz de día en el suelo
            for (let i = 0; i < 7; i++) geo.rock(-3 + r() * 6, 0, -4.2 - r() * 0.6, 0.5 + r() * 0.8, 0.5, i + 80, stone[i % 5]);
            geo.disk(0, 0.02, -3.4, 1.4, 1.2, 10, L0(`#9b9384`), L0(`#7d766a`), 0.2, 3);
            // pared del fondo de la boca brillante como la luz de fuera
            const sky = L0(`#bfd3f0`);
            for (let i = 0; i < 8; i++) {
              const a0 = (i / 8) * Math.PI,
                a1 = ((i + 1) / 8) * Math.PI,
                p = (a, s) => [Math.cos(a) * 1.5 * s, Math.sin(a) * 2.4 * s + 0.05, -5.15];
              geo.tri([0, 0.05, -5.15], p(a1, 1), p(a0, 1), sky, 1.2);
            }
            // sala de las gotas: charcas que tiemblan
            const pools = [];
            for (const [x, z, rr] of [
              [4.5, 20.5, 1.1],
              [-4.8, 14.5, 0.8],
              [2.5, 12.2, 0.6],
            ]) {
              geo.disk(x, 0.01, z, rr * 1.25, rr, 12, wetc, stone[1], 0.2, x * 10);
              pools.push([x, z, rr]);
            }
            const poolMat = ctx.water(`#18303a`, `#5d8f9a`, { alpha: 0.8 });
            for (const [x, z, rr] of pools) {
              const m = new TT.Mesh(new TT.CircleGeometry(rr, 18).rotateX(-Math.PI / 2), poolMat);
              m.position.set(x, 0.05, z);
              m.scale.set(1.15, 1, 1);
              root.add(m);
            }
            // gotas que caen sobre las charcas
            const drips = [];
            for (let i = 0; i < (q ? 40 : 18); i++) {
              const [x, z] = pools[i % pools.length];
              drips.push([x + (r() - 0.5) * 0.8, 5 + r() * 1.5, z + (r() - 0.5) * 0.6, r()]);
            }
            root.add(ctx.points(drips, 2, `#bfe6ff`, 22, 5.5));
            // faroles de aceite en la sala de las gotas y en la pasarela
            const lantern = (x, z, y = 0) => {
              geo.tube([x, y, z], [x, y + 1.3, z], 0.04, 0.035, 5, L0(`#3b2b1e`));
              geo.box(x, y + 1.42, z, 0.13, 0.17, 0.13, 0.4, L0(`#3b2b1e`));
              geo.box(x, y + 1.42, z, 0.09, 0.12, 0.09, 0.4, L0(`#ffcf7a`), 2.2);
            };
            lantern(6.8, 15);
            lantern(-4.8, 19.5);
            // lago: lecho hundido, agua con su luz, pasarela de tablas sobre postes y orilla
            const L = S.lago;
            geo.disk(L.x, -1.6, L.z, L.rx * 1.08, L.rz * 1.08, 30, L0(`#2c3a3c`), L0(`#3d4a46`), 0.08, 9);
            for (let i = 0; i < 18; i++) {
              const a = r() * TAU,
                d = 0.25 + r() * 0.7;
              geo.rock(L.x + Math.cos(a) * L.rx * d, -1.5, L.z + Math.sin(a) * L.rz * d, 0.4 + r() * 0.9, 0.4 + r() * 0.5, i + 120, L0(`#4a5856`));
            }
            // la orilla: rocas por el borde, que asoman del agua
            for (let i = 0; i < 26; i++) {
              const a = (i / 26) * TAU + r() * 0.2;
              if (Math.abs(Math.sin(a)) < 0.25) continue; // los dos extremos de la pasarela
              geo.rock(L.x + Math.cos(a) * L.rx * 0.93, -0.5, L.z + Math.sin(a) * L.rz * 0.93, 0.8 + r() * 0.9, 0.8 + r() * 0.5, i + 200, stone[i % 5]);
            }
            const lakeMat = ctx.water(`#0b2a33`, `#3aa6b4`, { alpha: 0.86 });
            const lake = new TT.Mesh(new TT.CircleGeometry(1, 36).rotateX(-Math.PI / 2), lakeMat);
            lake.scale.set(L.rx * 1.02, 1, L.rz * 1.02);
            lake.position.set(L.x, -0.28, L.z);
            root.add(lake);
            ctx.ripple = (x, z) => lakeMat.uniforms.uRip.value.set(x, z, U.uClock.value);
            const plank = L0(`#7b5a3c`),
              plank2 = L0(`#6a4b31`);
            for (let i = 0; i < 46; i++) {
              const x = L.x - 10.4 + i * 0.46;
              geo.box(x, -0.03, L.z, 0.2, 0.05, 0.95 + (i % 3) * 0.03, (r() - 0.5) * 0.04, i % 2 ? plank : plank2);
            }
            // barandilla, abierta en los dos extremos por donde llegan los pasadizos
            for (let i = 0; i <= 10; i++)
              for (const sd of [-1, 1]) {
                const x = L.x - 10.2 + i * 2.04,
                  open = (i >= 9 && sd < 0) || (i <= 1 && sd > 0);
                (i === 10 && sd < 0) || (i === 0 && sd > 0) || geo.tube([x, -1.6, L.z + sd * 0.95], [x, 0.55, L.z + sd * 0.95], 0.07, 0.06, 5, plank2);
                i < 10 && !(open && (i === 9 || i === 0)) && geo.tube([x, 0.5, L.z + sd * 0.95], [x + 2.04, 0.5, L.z + sd * 0.95], 0.04, 0.04, 4, plank);
              }
            lantern(-4, 32.1, 0);
            lantern(-22.5, 30.1, 0);
            // luz que sube del agua en el techo
            const glow = [];
            for (let i = 0; i < (q ? 70 : 35); i++) {
              const a = r() * TAU,
                d = Math.sqrt(r()) * 0.8;
              glow.push([L.x + Math.cos(a) * L.rx * d, 0.1 + r() * 4, L.z + Math.sin(a) * L.rz * d, r()]);
            }
            root.add(ctx.points(glow, 1, `#6fd8e6`, 18));
            // sala de los gusanos de luz: el techo lleno de puntitos azul verdoso, y dos bancos de piedra
            const V = S.vagalumes,
              worms = [];
            for (let i = 0; i < (q === 0 ? 320 : q === 1 ? 600 : 900); i++) {
              const a = r() * TAU,
                d = Math.sqrt(r()) * 0.86,
                y = V.h * Math.sin(Math.acos(Math.min(0.999, Math.pow(d, 1 / PROF)))) * 0.95;
              y > 2.6 && worms.push([V.x + Math.cos(a) * V.rx * d, y, V.z + Math.sin(a) * V.rz * d, r()]);
            }
            root.add(ctx.points(worms, 0, `#7ff5df`, 26));
            // hilos que cuelgan de los gusanos
            for (let i = 0; i < worms.length; i += q ? 6 : 12) {
              const [x, y, z] = worms[i];
              geo.tube([x, y, z], [x, y - 0.25 - r() * 0.35, z], 0.006, 0.004, 3, L0(`#9ff6e6`), L0(`#9ff6e6`), 0.5);
            }
            SITIOS_MOURA.length = 0;
            for (const [x, z, yaw] of [
              [V.x - 6.3, V.z + 1, Math.PI / 2 + 0.15],
              [V.x + 6.3, V.z - 1, Math.PI / 2 + 0.15],
            ])
              {
              geo.box(x, 0.24, z, 0.9, 0.24, 0.34, yaw, L0(`#837766`));
              // dos sitios en cada banco (sentarse.js)
              for (const o of [-0.45, 0.45]) SITIOS_MOURA.push([x + Math.cos(yaw) * o, 0.48, z - Math.sin(yaw) * o, yaw]);
            }
            // el hilo de oro: mesa de piedra con un ovillo que brilla y un hilo que cruza la sala
            const F = S.fio,
              gold = L0(`#ffcf6a`),
              TX = F.x + 4.3,
              TZ = F.z + 1.6,
              TY = Math.atan2(F.x - TX, F.z - TZ) + Math.PI / 2;
            geo.box(TX, 0.42, TZ, 0.9, 0.42, 0.55, TY, L0(`#8e8070`));
            geo.rock(TX, 0.95, TZ, 0.22, 0.2, 7, gold, 1.6);
            // el hilo sube del ovillo, cruza el techo de la sala y se pierde por la pared
            let prev = [TX, 1.0, TZ];
            for (let i = 1; i <= 18; i++) {
              const t = i / 18,
                nxt = [TX + (F.x - 4 - TX) * t + Math.sin(t * 7) * 0.6, 1.0 + Math.sin(t * Math.PI * 0.9) * 2.6 + t * 0.6, TZ + (F.z - 3.5 - TZ) * t + Math.cos(t * 5) * 0.5];
              geo.tube(prev, nxt, 0.012, 0.012, 3, gold, gold, 1.4);
              prev = nxt;
            }
            // velas encendidas (se guardan)
            const cy = Math.cos(TY),
              sy = Math.sin(TY),
              candleSpots = Array.from({ length: 12 }, (_, i) => {
                const lx = -0.75 + (i % 6) * 0.3,
                  lz = i < 6 ? 0.32 : -0.32;
                return [TX + lx * cy + lz * sy, TZ - lx * sy + lz * cy];
              });
            const flames = [];
            const cmesh = new TT.Group();
            root.add(cmesh);
            ctx.velas = (n) => {
              cmesh.children.forEach((o) => o.geometry?.dispose?.());
              cmesh.clear();
              flames.length = 0;
              const g2 = new ctx.Geo();
              for (let i = 0; i < Math.min(12, n); i++) {
                const [x, z] = candleSpots[i];
                g2.tube([x, 0.83, z], [x, 0.98 + (i % 3) * 0.03, z], 0.035, 0.035, 6, L0(`#f3ead6`));
                flames.push([x, 1.06 + (i % 3) * 0.03, z, r()]);
              }
              g2.P.length && cmesh.add(g2.build(ctx.mat));
              flames.length && cmesh.add(ctx.points(flames, 0, `#ffc061`, 34));
              ctx.lights[7].k = 1.2 + Math.min(12, n) * 0.08;
            };
            ctx.velas(velas.n);
            // musgo y helechos cerca de la boca (llega la luz)
            const moss = [`#4c6331`, `#5a7238`, `#3f5629`].map(L0);
            for (let i = 0; i < 30; i++) {
              const x = (i % 2 ? 1 : -1) * (1.5 + r() * 2.2),
                z = -3.5 - r() * 1.4,
                y = 0;
              geo.blade(x, y, z, 0.35 + r() * 0.3, 0.07, r() * TAU, 0.25, moss[i % 3], L0(`#7c9a4a`));
            }
            // polvo en la luz de la boca
            const dust = [];
            for (let i = 0; i < (q ? 60 : 25); i++) dust.push([(r() - 0.5) * 4, r() * 3.5, -4.5 + r() * 4, r()]);
            root.add(ctx.points(dust, 1, `#e8ecf2`, 10));
            const shaft = new TT.Mesh(new TT.CylinderGeometry(1.2, 2.2, 6, 14, 1, !0), ctx.shaft(`#cfdcff`, 0.16));
            shaft.rotation.x = -Math.PI / 2 + 0.35;
            shaft.position.set(0, 1.6, -2.2);
            root.add(shaft);
            ctx.ticks.push((t, dt, s) => {
              shaft.material.uniforms.uPow.value = 0.05 + 0.14 * s.light;
            });
          },
        });
      }

      // ---------------------------------------------------------------- Cova das Fontes
      {
        const P = [2079, 3951],
          u = [0.139, -0.99],
          M = [P[0] + u[0] * 4.6, P[1] + u[1] * 4.6];
        const salas = [
          { id: `boca`, nombre: `La boca de los helechos`, x: 0, z: 0, rx: 4.6, rz: 5, h: 4.2 },
          { id: `regato`, nombre: `El regato`, x: 13, z: 12, rx: 9.5, rz: 6.2, h: 5.6, pisable: [11.8, 12.9, 6.6, 2.4, 0] },
          { id: `dolina`, nombre: `La dolina`, x: 28, z: 27, rx: 10.5, rz: 10, h: 11 },
          { id: `fonte`, nombre: `La fuente vieja`, x: 18, z: 44, rx: 6.2, rz: 6, h: 5, pisable: [18, 43.2, 3.6, 2.6, 0] },
        ];
        const tuneles = [
          { a: `boca`, b: `regato`, w: 2.1, h: 3.1, hasta: [8, 12.8] },
          { a: `regato`, b: `dolina`, w: 2.3, h: 3.4, desde: [17, 13] },
          { a: `dolina`, b: `fonte`, w: 2, h: 3.1 },
        ];
        const D = salas[2],
          HX = D.x + 6,
          HZ = D.z;
        const luces = [
          { x: 0, y: 2.6, z: -6.5, color: `#d8f0c4`, r: 5.5, k: 1.2, dia: (l) => 0.25 + 0.95 * l },
          { x: 13, y: 0.2, z: 9.4, color: `#5fb6c4`, r: 5, k: 0.6 },
          // el sol (o la luna) que entra por el agujero del techo
          { x: HX, y: 9, z: HZ, color: `#fff0c8`, r: 7, k: 2.1, dia: (l) => 0.18 + 1.0 * l },
          { x: HX + 1.5, y: 1, z: HZ, color: `#d9f0a8`, r: 5, k: 0.8, dia: (l) => 0.1 + 0.9 * l },
          { x: 18, y: 0.8, z: 47.9, color: `#59d0c8`, r: 4.5, k: 1.1 },
          { x: 13.6, y: 2, z: 44.5, color: `#ffbe6e`, r: 3.6, k: 1.2, tiembla: 0.2 },
        ];
        E.lugares.add({
          id: `fontes`,
          nombre: `Cova das Fontes`,
          origen: { x: -1800, y: 1200, z: -2400 },
          paleta: MUSGO,
          salas,
          tuneles,
          luces,
          ambiente: { niebla: `#090b08`, densidad: 0.035, ambiente: `#282c1f`, farol: [1, 0.86, 0.62, 4], relleno: `#8aa07a` },
          aguas: [
            { x: 13, z: 9.2, r: 13, vol: 1 },
            { x: 18, z: 47.9, r: 7, vol: 0.5 },
          ],
          sonido: {
            rumor: [190, 0.06],
            eco: 0.6,
            agua: [1500, 0.11],
            gotas: (x, z) => (z > 38 ? 0.9 : 0.4),
            pajaros: { x: HX, z: HZ, r: 13 },
          },
          entrada: {
            x: M[0],
            z: M[1],
            puesto: P,
            etiqueta: `Entrar en la Cova das Fontes`,
            dibujar: mouth({ x: M[0], z: M[1], u, seed: 23, cartel: [P[0] - u[1] * 1.6 - u[0] * 0.8, P[1] + u[0] * 1.6 - u[1] * 0.8], nombre: `Cova das Fontes`, sub: `Cueva · a pie` }),
          },
          llegada: { rect: `boca`, at: [0, -2.4], cara: 0 },
          salida: { x: 0, z: -2.6, radio: 2.2, etiqueta: `Salir de la cueva` },
          bienvenida: `La Cova das Fontes. Sigue el ruido del regato: más adentro, el sol entra por un agujero del techo.`,
          vuelta: `De nuevo en la Cova das Fontes.`,
          despedida: `Sales de la Cova das Fontes al camino.`,
          acciones: [
            {
              id: `sol`,
              x: D.x + 5.4,
              z: D.z + 0.6,
              radio: 3,
              etiqueta: `Sentarse bajo la luz`,
              hacer(ctx, { lv, say: s, E: EE }) {
                lv?.gesture?.(`sit`);
                const l = EE.api?.lv?.env?.()?.light ?? 1;
                s(l > 0.35 ? `El sol entra por la dolina, un hundimiento del monte que abrió el techo de la cueva.` : `Por el agujero del techo se ven las estrellas.`);
              },
            },
            {
              id: `fonte`,
              x: 18,
              z: 45.5,
              radio: 2.2,
              etiqueta: `Mojarse las manos en la fuente`,
              hacer(ctx, { lv, snd: S }) {
                lv?.gesture?.(`flower`);
                ctx.ripple?.(18, 47.4);
                S.blip({ f0: 1100, f1: 500, dur: 0.22, vol: 0.05, verb: 1 });
                S.blip({ f0: 800, f1: 380, dur: 0.18, vol: 0.03, verb: 1, delay: 0.12 });
              },
            },
          ],
          construir(ctx) {
            const { geo, rnd: R0, lin: L0, root, T: TT, U, q } = ctx,
              r = R0(9),
              stone = MUSGO.rock,
              moss = [`#486230`, `#56703a`, `#3c5428`, `#62803f`].map(L0),
              fern = L0(`#86a94e`);
            const S = Object.fromEntries(salas.map((s) => [s.id, s]));
            // musgo y helechos: muchos en la boca y en la dolina, pocos en lo oscuro
            const greens = (s, n, ring = [0.55, 0.95]) => {
              for (let i = 0; i < n; i++) {
                const a = r() * TAU,
                  d = ring[0] + r() * (ring[1] - ring[0]),
                  x = s.x + Math.cos(a) * s.rx * d,
                  z = s.z + Math.sin(a) * s.rz * d;
                if (!ctx.free(x, z, 0.45)) continue;
                for (let f = 0; f < 4; f++) geo.blade(x, 0, z, 0.35 + r() * 0.45, 0.07, (f / 4) * TAU + r(), 0.3, moss[f % 4], fern);
                r() < 0.35 && geo.rock(x, 0, z, 0.35 + r() * 0.5, 0.3, i + 300, moss[i % 4]);
              }
            };
            greens(S.boca, 26);
            greens(S.dolina, q ? 60 : 34);
            // estalactitas finas en el regato y la fuente
            const calc = [`#b9b49a`, `#cbc6aa`].map(L0);
            for (const [s, n] of [
              [S.regato, q ? 30 : 16],
              [S.fonte, 14],
            ])
              for (let i = 0; i < n; i++) {
                const a = r() * TAU,
                  d = 0.3 + r() * 0.6,
                  x = s.x + Math.cos(a) * s.rx * d,
                  z = s.z + Math.sin(a) * s.rz * d,
                  top = s.h * Math.sin(Math.acos(Math.min(0.999, Math.pow(d, 1 / PROF)))) * 0.98,
                  len = 0.3 + r() * 1.1;
                top - len > 2.5 && geo.cone(x, top + 0.3, z, top - len, 0.08 + r() * 0.14, 5, calc[i % 2], L0(`#e7e2c8`));
              }
            // luz de la boca en la pared del fondo
            const sky = L0(`#d5ecc0`);
            for (let i = 0; i < 8; i++) {
              const a0 = (i / 8) * Math.PI,
                a1 = ((i + 1) / 8) * Math.PI,
                p = (a) => [Math.cos(a) * 1.5, Math.sin(a) * 2.4 + 0.05, -4.95];
              geo.tri([0, 0.05, -4.95], p(a1), p(a0), sky, 1.2);
            }
            // el regato: un cauce hundido a lo largo de la sala, con piedras y agua que corre
            const R = S.regato,
              z0 = R.z - 3.3;
            // el agua corre por encima del suelo de la sala, entre cantos y musgo
            for (let i = 0; i < 24; i++) geo.rock(R.x - R.rx + r() * R.rx * 2, -0.12, z0 + (r() - 0.5) * 2.4, 0.18 + r() * 0.3, 0.22, i + 400, stone[i % 5]);
            for (let i = 0; i < 16; i++) {
              const x = R.x - R.rx + (i / 15) * R.rx * 2;
              geo.rock(x, -0.2, z0 + 1.15, 0.32 + r() * 0.18, 0.35, i + 440, moss[i % 4]);
            }
            const stream = new TT.Mesh(new TT.PlaneGeometry(R.rx * 2.1, 2.6).rotateX(-Math.PI / 2), ctx.water(`#16323a`, `#5ab0b8`, { alpha: 0.78, flow: [1.4, 0, 0] }));
            stream.position.set(R.x, 0.05, z0);
            root.add(stream);
            // murciélagos dormidos colgados del techo del regato
            const bat = L0(`#2a221d`);
            for (let i = 0; i < 9; i++) {
              const x = R.x - 3 + r() * 6,
                z = R.z + 1 + r() * 2.5,
                y = R.h * 0.86 + r() * 0.3;
              geo.cone(x, y + 0.05, z, y - 0.28, 0.07, 5, bat, bat);
            }
            // la dolina: el agujero del techo (a un lado de la sala), raíces que cuelgan y, debajo,
            // un montículo de tierra con un arbolito, fuera de lo pisable
            const HY = ctx.ceil(D, HX, HZ) - 0.15,
              glowSky = L0(`#e9f3ff`);
            for (let i = 0; i < 16; i++) {
              const a0 = (i / 16) * TAU,
                a1 = ((i + 1) / 16) * TAU;
              geo.tri([HX, HY + 0.6, HZ], [HX + Math.cos(a1) * 2.2, HY, HZ + Math.sin(a1) * 2.2], [HX + Math.cos(a0) * 2.2, HY, HZ + Math.sin(a0) * 2.2], glowSky, 1.6);
              geo.quad([HX + Math.cos(a0) * 2.2, HY, HZ + Math.sin(a0) * 2.2], [HX + Math.cos(a1) * 2.2, HY, HZ + Math.sin(a1) * 2.2], [HX + Math.cos(a1) * 3, HY - 0.5, HZ + Math.sin(a1) * 3], [HX + Math.cos(a0) * 3, HY - 0.5, HZ + Math.sin(a0) * 3], moss[i % 4]);
            }
            for (let i = 0; i < 16; i++) {
              const a = r() * TAU,
                x = HX + Math.cos(a) * 2.6,
                z = HZ + Math.sin(a) * 2.6;
              geo.tube([x, HY - 0.3, z], [x + (r() - 0.5) * 0.6, HY - 1.6 - r() * 2.8, z + (r() - 0.5) * 0.6], 0.04, 0.01, 4, L0(`#5d4330`));
            }
            const mound = (x, z) => {
              geo.disk(x, 0.03, z, 1.9, 1.8, 16, moss[0], moss[2], 0.2, 77);
              geo.disk(x, 0.25, z, 1.3, 1.2, 12, moss[1], moss[3], 0.2, 78);
              for (let i = 0; i < 22; i++) {
                const a = r() * TAU,
                  d = r() * 1.7;
                for (let f = 0; f < 3; f++) geo.blade(x + Math.cos(a) * d, d < 1.2 ? 0.25 : 0.03, z + Math.sin(a) * d, 0.3 + r() * 0.3, 0.05, r() * TAU, 0.2, moss[(i + f) % 4], fern);
              }
              geo.tube([x, 0.2, z], [x - 0.2, 1.8, z + 0.1], 0.1, 0.06, 6, L0(`#6b4e35`));
              geo.tube([x - 0.15, 1.3, z], [x - 0.8, 2.1, z + 0.3], 0.05, 0.03, 5, L0(`#6b4e35`));
              for (let i = 0; i < 10; i++) geo.rock(x - 0.3 + (r() - 0.5) * 1.4, 1.8 + r() * 0.8, z + (r() - 0.5) * 1.4, 0.45, 0.35, i + 500, moss[(i + 1) % 4]);
              for (let i = 0; i < 6; i++) geo.blade(x + (r() - 0.5) * 2, 0.03, z + (r() - 0.5) * 2, 0.15, 0.04, r() * TAU, 0.05, L0(`#f2e9a0`), L0(`#fff6c0`), 0.4);
            };
            mound(D.x + 8.2, D.z);
            // haz de luz y motas dentro
            const shaft = new TT.Mesh(new TT.CylinderGeometry(2.1, 3.1, HY + 0.4, 18, 1, !0), ctx.shaft(`#fff2cf`, 0.32));
            shaft.position.set(HX + 0.6, (HY + 0.4) / 2, HZ);
            shaft.rotation.z = -0.07;
            root.add(shaft);
            const pollen = [];
            for (let i = 0; i < (q ? 120 : 50); i++) {
              const a = r() * TAU,
                d = Math.sqrt(r()) * 2.6;
              pollen.push([HX + 0.6 + Math.cos(a) * d, r() * HY * 0.9, HZ + Math.sin(a) * d, r()]);
            }
            const motes = ctx.points(pollen, 1, `#fff4d0`, 12);
            root.add(motes);
            const day = new TT.Color(`#fff2cf`),
              night = new TT.Color(`#9fb2ff`);
            ctx.ticks.push((t, dt, s) => {
              shaft.material.uniforms.uPow.value = 0.07 + 0.3 * s.light;
              shaft.material.uniforms.uC.value.copy(night).lerp(day, ctx.clamp(s.light * 1.6));
              motes.material.uniforms.uC.value.setScalar(0.25 + 0.75 * s.light);
            });
            // la fuente vieja: pila de piedra al fondo, con agua que brota del suelo
            const FX = 18,
              FZ = 47.9;
            // pila de piedra (el agua brota del fondo y rebosa un poco)
            geo.disk(FX, 0.02, FZ, 1.25, 0.95, 16, L0(`#3e4c42`), L0(`#5a6b5c`), 0.1, 5);
            for (let i = 0; i < 12; i++) {
              const a = (i / 12) * TAU;
              geo.box(FX + Math.cos(a) * 1.35, 0.3, FZ + Math.sin(a) * 1.05, 0.36, 0.3, 0.18, -a + Math.PI / 2, L0(`#8c8576`));
            }
            geo.disk(FX + 1.4, 0.015, FZ - 0.9, 0.9, 0.5, 10, L0(`#3a4a40`), L0(`#4d5e52`), 0.3, 6);
            const fw = ctx.water(`#164243`, `#7fe0d8`, { alpha: 0.7 });
            const pool = new TT.Mesh(new TT.CircleGeometry(1, 20).rotateX(-Math.PI / 2), fw);
            pool.scale.set(1.25, 1, 0.97);
            pool.position.set(FX, 0.48, FZ);
            root.add(pool);
            ctx.ripple = (x, z) => fw.uniforms.uRip.value.set(x, z, U.uClock.value);
            const boil = [];
            for (let i = 0; i < 30; i++) boil.push([FX + (r() - 0.5) * 1.3, 0.05, FZ + (r() - 0.5) * 1, r()]);
            root.add(ctx.points(boil, 3, `#c9fff6`, 14, 0.45));
            // farol junto a la fuente
            geo.tube([13.6, 0, 44.5], [13.6, 1.3, 44.5], 0.04, 0.035, 5, L0(`#3b2b1e`));
            geo.box(13.6, 1.42, 44.5, 0.09, 0.12, 0.09, 0.4, L0(`#ffcf7a`), 2.2);
            const dust = [];
            for (let i = 0; i < (q ? 60 : 25); i++) dust.push([(r() - 0.5) * 4, r() * 3.5, -4.5 + r() * 4, r()]);
            root.add(ctx.points(dust, 1, `#eef5e4`, 10));
          },
        });
      }
    },
  });
})();
