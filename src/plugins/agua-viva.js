// Plugin: agua viva
// ------------------------------------------------------------------------------
// El Miño, el encoro de Belesar y la ría dejan de ser una lámina lisa: olas menudas, el cielo
// reflejado, el brillo del sol o de la luna, el fondo que se adivina en la orilla y una línea de
// espuma donde el agua toca tierra.
// La orilla sale de un mapa pequeño de alturas del terreno (96 × 96 puntos cada 3 m) alrededor
// del paseante, que se calcula a ratitos. En calidad baja el agua sigue como antes.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `agua-viva`,
    setup(E) {
      const T = E.three(),
        lv = E.api?.lv;
      if (!T?.DataTexture || !lv?.cielo || !lv.ground) return;
      const N = 96,
        PASO = 3,
        BASE = 500;
      const cielo = lv.cielo(),
        reloj = lv.uniforms().time;
      const tex = () => {
        const t = new T.DataTexture(new Uint8Array(N * N * 4), N, N);
        return ((t.needsUpdate = !0), t);
      };
      let ver = tex(),
        hacer = tex();
      const U = {
        uAlt: { value: ver },
        uOrg: { value: new T.Vector2(0, 0) }, // esquina del mapa de alturas
        uHay: { value: 0 },
        uFuerza: { value: 0 },
        uReloj: reloj,
        uSol: cielo.sunDir,
        uCima: cielo.skyTop,
        uBorde: cielo.skyEdge,
        uDia: cielo.day,
        uOro: cielo.gold,
        uLluvia: cielo.rain,
      };
      const parche = (sh) => {
        Object.assign(sh.uniforms, U);
        sh.vertexShader =
          `varying vec3 wAgua;\n` +
          sh.vertexShader.replace(`#include <begin_vertex>`, `#include <begin_vertex>\nwAgua=(modelMatrix*vec4(position,1.)).xyz;`);
        sh.fragmentShader =
          `varying vec3 wAgua;uniform sampler2D uAlt;uniform vec2 uOrg;uniform float uHay,uFuerza,uReloj,uDia,uOro,uLluvia;uniform vec3 uSol,uCima,uBorde;
float aH(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 aN(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f),d=6.*f*(1.-f);float a=aH(i),b=aH(i+vec2(1.,0.)),c=aH(i+vec2(0.,1.)),e=aH(i+vec2(1.));
 return vec3(a+(b-a)*u.x+(c-a)*u.y+(a-b-c+e)*u.x*u.y,d*(vec2(b-a,c-a)+(a-b-c+e)*u.yx));}
float aT(ivec2 i){vec4 t=texelFetch(uAlt,clamp(i,ivec2(0),ivec2(${N - 1})),0);return (floor(t.r*255.+.5)*256.+floor(t.g*255.+.5))*.02-${BASE}.;}
` +
          sh.fragmentShader.replace(
            `#include <opaque_fragment>`,
            `if(uFuerza>.01){
 vec3 d=cameraPosition-wAgua;float lej=length(d);d/=lej;
 float cl=uReloj;vec2 q=wAgua.xz;
 float cerca=1./(1.+lej*.018);
 vec3 o1=aN(q*.16+vec2(cl*.09,cl*.05)),o2=aN(q*.62+vec2(-cl*.21,cl*.13)),o3=aN(q*1.9+vec2(cl*.3,-cl*.42));
 vec2 g=o1.yz*.05+o2.yz*.075*cerca+o3.yz*.07*cerca*cerca*(1.+uLluvia*1.5);
 vec3 n=normalize(vec3(-g.x,1.,-g.y));
 // hondura del agua en este punto
 float hon=5.,tie=9.,pen0=0.; // hondura y distancia aproximada a tierra
 vec2 m=(q-uOrg)/${PASO}.;
 if(uHay>.5&&m.x>0.&&m.y>0.&&m.x<${N - 1}.&&m.y<${N - 1}.){
  ivec2 i=ivec2(floor(m));vec2 f=fract(m);
  float h0=aT(i),h1=aT(i+ivec2(1,0)),h2=aT(i+ivec2(0,1)),h3=aT(i+ivec2(1,1));
  float h=mix(mix(h0,h1,f.x),mix(h2,h3,f.x),f.y);
  float pen=length(vec2(mix(h1-h0,h3-h2,f.y),mix(h2-h0,h3-h1,f.x)))/${PASO}.;
  vec2 b=min(m,${N - 1}.-m);
  hon=mix(5.,wAgua.y-h,smoothstep(0.,8.,min(b.x,b.y)));
  tie=hon/max(pen,.02);pen0=pen;
 }
 float baj=1.-smoothstep(.1,2.4,hon);
 float luz=.22+.78*uDia;
 vec3 agua=mix(diffuseColor.rgb*.72,vec3(.33,.52,.44),baj*.75)*luz;
 agua*=.92+.16*o1.x;
 vec3 r=reflect(-d,n);
 float fr=.04+.96*pow(1.-max(0.,dot(n,d)),5.);
 vec3 ci=mix(uBorde*vec3(.72,.86,.92),uCima,clamp(.15+r.y*2.6,0.,1.));
 agua=mix(agua,ci*.94,clamp(.08+.7*fr,0.,.62));
 float s=max(0.,dot(r,uSol));
 agua+=mix(vec3(1.,.94,.8),vec3(1.,.6,.3),uOro)*(pow(s,340.)*2.4+pow(s,24.)*.1)*uDia;
 agua+=vec3(.7,.78,.95)*pow(max(0.,dot(r,normalize(vec3(.4,.42,-1.)))),260.)*(1.-uDia);
 // espuma: una línea que respira en la orilla y otra más floja que llega detrás
 float va=o2.x*.5+o3.x*.35;
 float l1=max((1.-smoothstep(1.,1.9+.5*sin(cl*.8+o1.x*8.),tie+va*1.1))*smoothstep(.12,.3,pen0),1.-smoothstep(.05,.42+.2*sin(cl*.9+o1.x*9.),hon+va*.3-.1));
 float ola=fract(hon*.9+cl*.13+o1.x*.5);
 float l2=smoothstep(.86,.95,ola)*(1.-smoothstep(.96,1.,ola))*(1.-smoothstep(.35,1.35,hon))*smoothstep(.42,.6,va);
 float es=clamp(l1*smoothstep(.2,.5,va+.12)+l2*.6,0.,1.)*smoothstep(160.,70.,lej);
 agua=mix(agua,vec3(.93,.97,.96)*(.2+.8*uDia),es*.8);
 outgoingLight=mix(outgoingLight,agua,uFuerza);
 diffuseColor.a=mix(diffuseColor.a,clamp(mix(.95,.6,baj)+fr*.3+es*.4,0.,1.),uFuerza);
}
#include <opaque_fragment>`,
          );
      };
      const puesto = new WeakSet();
      const buscar = () => {
        const s = lv.scene();
        s?.traverse?.((o) => {
          const n = o.name;
          if (!(n === `Agua` || n === `Agua del Miño` || n === `Ría do Miño`) || !o.material || puesto.has(o.material)) return;
          puesto.add(o.material);
          o.material.onBeforeCompile = parche;
          o.material.customProgramCacheKey = () => `agua-viva`;
          o.material.needsUpdate = !0;
        });
      };

      // mapa de alturas: se rellena poco a poco y se cambia de golpe al acabar
      let faena = null,
        cx = 1e9,
        cz = 1e9,
        t0 = 0;
      const O = U.uOrg.value;
      E.bus.on(`frame`, () => {
        const p = E.player(),
          on = !!p && p.space === `earth` && !p.inside && (p.z > 3000 || p.x < -900 || p.x > 2400),
          q = lv.quality?.() ?? 1;
        const quiere = on && q > 0 ? 1 : 0;
        U.uFuerza.value = quiere;
        if (!quiere) return;
        const t = performance.now();
        if (t - t0 > 1500) ((t0 = t), buscar());
        if (!faena && Math.hypot(p.x - cx, p.z - cz) > 36) {
          faena = { x: Math.round(p.x / PASO) * PASO - (N * PASO) / 2, z: Math.round(p.z / PASO) * PASO - (N * PASO) / 2, i: 0, px: p.x, pz: p.z };
        }
        if (faena) {
          const a = hacer.image.data;
          while (faena.i < N * N && performance.now() - t < 1.1) {
            for (let k = 0; k < 24 && faena.i < N * N; k++, faena.i++) {
              const x = faena.x + (faena.i % N) * PASO,
                z = faena.z + Math.floor(faena.i / N) * PASO;
              const h = Math.max(0, Math.min(65535, Math.round((lv.ground(x, z) + BASE) * 50)));
              ((a[faena.i * 4] = h >> 8), (a[faena.i * 4 + 1] = h & 255), (a[faena.i * 4 + 3] = 255));
            }
          }
          if (faena.i >= N * N) {
            hacer.needsUpdate = !0;
            [ver, hacer] = [hacer, ver];
            U.uAlt.value = ver;
            O.set(faena.x, faena.z);
            U.uHay.value = 1;
            ((cx = faena.px), (cz = faena.pz), (faena = null));
          }
        }
      });
      E.bus.on(`vuelta`, () => ((faena = null), (cx = 1e9), (U.uHay.value = 0)));
      E.aguaViva = { listo: () => U.uHay.value === 1 };
    },
  });
})();
