// Plugin: motas de polvo
// ------------------------------------------------------------------------------
// Dentro de casas e iglesia, de día, flotan motas de polvo doradas alrededor del
// paseante, muy despacio, como en la luz que entra por las ventanas.
// Coste: 140 puntos con un sombreador mínimo; nada en calidad baja.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `motas`,
    setup(E) {
      const T = E.three(),
        lv = E.api?.lv;
      if (!T?.Points || !T.ShaderMaterial || !T.BufferGeometry) return;
      const N = 140,
        BOX = 3.2;
      const pos = new Float32Array(N * 3),
        seed = new Float32Array(N);
      for (let i = 0; i < N; i++) {
        pos[i * 3] = (Math.random() - 0.5) * 2 * BOX;
        pos[i * 3 + 1] = 0.3 + Math.random() * 2.6;
        pos[i * 3 + 2] = (Math.random() - 0.5) * 2 * BOX;
        seed[i] = Math.random();
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute(`position`, new T.BufferAttribute(pos, 3));
      geo.setAttribute(`seed`, new T.BufferAttribute(seed, 1));
      const uni = { clock: { value: 0 }, centre: { value: new T.Vector3() }, amount: { value: 0 } };
      const mat = new T.ShaderMaterial({
        transparent: !0,
        depthWrite: !1,
        blending: T.AdditiveBlending ?? 2,
        uniforms: uni,
        vertexShader: `attribute float seed;uniform float clock;uniform vec3 centre;varying float tw;
  void main(){
   vec3 p=position;
   p.x+=sin(clock*.11+seed*40.)*.35;p.z+=cos(clock*.09+seed*31.)*.35;p.y+=sin(clock*.07+seed*17.)*.25;
   // Las motas se quedan en una caja que acompaña al paseante, envolviendo de un lado al otro.
   vec3 w=centre+mod(p-centre+vec3(${BOX.toFixed(1)}),vec3(${(BOX * 2).toFixed(1)},100.,${(BOX * 2).toFixed(1)}))-vec3(${BOX.toFixed(1)},0.,${BOX.toFixed(1)});
   w.y=centre.y+p.y;
   vec4 mv=viewMatrix*vec4(w,1.);
   gl_Position=projectionMatrix*mv;
   gl_PointSize=clamp(9./-mv.z,1.,4.);
   tw=.5+.5*sin(clock*(.6+seed)+seed*90.);
  }`,
        fragmentShader: `uniform float amount;varying float tw;
  void main(){
   float d=length(gl_PointCoord-.5);
   float a=smoothstep(.5,.1,d)*amount*(.35+.65*tw);
   if(a<.01)discard;
   gl_FragColor=vec4(1.,.88,.62,a*.55);
   #include <colorspace_fragment>
  }`,
      });
      const pts = new T.Points(geo, mat);
      pts.frustumCulled = !1;
      pts.renderOrder = 7;
      pts.name = `Motas de polvo`;
      E.world.add(pts);
      E.bus.on(`frame`, ({ t, env, player: p }) => {
        uni.clock.value = t;
        const want = p.inside && (lv?.quality?.() ?? 1) > 0 ? Math.max(0, Math.min(1, ((env?.light ?? 0) - 0.35) / 0.4)) : 0;
        uni.amount.value += (want - uni.amount.value) * 0.03;
        pts.visible = uni.amount.value > 0.02;
        pts.visible && uni.centre.value.set(p.x, p.y ?? 0, p.z);
      });
    },
  });
})();
