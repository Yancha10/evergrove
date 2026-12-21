// Plugin: neblina de madrugada
// ------------------------------------------------------------------------------
// Bancos de niebla baja que aparecen al amanecer en los llanos, más en otoño e
// invierno, y durante todo el día cuando el tiempo es de niebla. Se quedan quietos en
// el mundo (no siguen a la cámara) y se deshacen al subir el sol.
// Coste: una sola malla instanciada con ~40 planos y un sombreador sencillo.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `neblina`,
    setup(E) {
      const T = E.three(),
        lv = E.api?.lv;
      if (!T?.ShaderMaterial || !lv?.ground) return;
      const N = 48,
        CELL = 22,
        RAD = 3;
      const geo = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
      const uni = { clock: { value: 0 }, amount: { value: 0 }, tint: { value: new T.Color(`#eef0ee`) } };
      const mat = new T.ShaderMaterial({
        transparent: !0,
        depthWrite: !1,
        uniforms: uni,
        vertexShader: `varying vec3 wp;varying vec2 st;
  void main(){st=uv;vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);wp=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
        fragmentShader: `varying vec3 wp;varying vec2 st;uniform float clock,amount;uniform vec3 tint;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1)),f.x),f.y);}
  void main(){
   vec2 q=wp.xz*.09+vec2(clock*.012,clock*.007);
   float f=n(q)*.55+n(q*2.3+4.1)*.3+n(q*5.1-2.)*.15;
   vec2 d=abs(st-.5)*2.;float edge=(1.-smoothstep(.35,1.,length(d)));
   float cam=smoothstep(2.,9.,distance(cameraPosition,wp))*(1.-smoothstep(70.,110.,distance(cameraPosition,wp)));
   float a=smoothstep(.32,.8,f)*edge*cam*amount*.42;
   if(a<.004)discard;
   gl_FragColor=vec4(tint,a);
   #include <colorspace_fragment>
  }`,
      });
      const mesh = new T.InstancedMesh(geo, mat, N);
      mesh.count = 0;
      mesh.frustumCulled = !1;
      mesh.renderOrder = 6;
      mesh.name = `Neblina`;
      E.world.add(mesh);
      const m = new T.Matrix4(),
        q = new T.Quaternion(),
        p = new T.Vector3(),
        s = new T.Vector3();
      const rnd = (a, b, k) => {
        let x = Math.sin(a * 127.1 + b * 311.7 + k * 74.7) * 43758.5453;
        return x - Math.floor(x);
      };
      let cx = 1e9,
        cz = 1e9;
      function place(px, pz) {
        let k = 0;
        for (let i = -RAD; i <= RAD && k < N; i++)
          for (let j = -RAD; j <= RAD && k < N; j++) {
            const a = cx + i,
              b = cz + j;
            if (rnd(a, b, 1) > 0.6) continue;
            const x = (a + rnd(a, b, 2)) * CELL,
              z = (b + rnd(a, b, 3)) * CELL,
              size = 14 + rnd(a, b, 4) * 14,
              g = [lv.ground(x, z), lv.ground(x + size * 0.4, z), lv.ground(x - size * 0.4, z), lv.ground(x, z + size * 0.4), lv.ground(x, z - size * 0.4)];
            if (Math.max(...g) - Math.min(...g) > 1.4) continue;
            p.set(x, Math.min(...g) + 0.35 + rnd(a, b, 5) * 1.1, z);
            q.setFromAxisAngle(new T.Vector3(0, 1, 0), rnd(a, b, 6) * 6.28);
            s.set(size, 1, size * (0.6 + rnd(a, b, 7) * 0.6));
            m.compose(p, q, s);
            mesh.setMatrixAt(k++, m);
          }
        mesh.count = k;
        mesh.instanceMatrix.needsUpdate = !0;
      }
      E.bus.on(`frame`, ({ t, env, player }) => {
        uni.clock.value = t;
        const out = player.space === `earth` && !player.inside;
        let a = 0;
        if (out && env) {
          const hr = env.hour ?? 12,
            dawn = Math.max(0, 1 - Math.abs(hr - 6.6) / 2.6),
            dusk = Math.max(0, 1 - Math.abs(hr - 20.6) / 1.6) * 0.5,
            w = env.weights ?? [0, 0, 0, 0],
            season = 0.55 * w[0] + 0.35 * w[1] + 1.25 * w[2] + 1 * w[3];
          a = Math.min(1, (dawn + dusk) * season + (env.weather === 3 ? 0.9 : 0) + (env.weather === 1 ? 0.2 : 0));
          uni.tint.value.setRGB(0.62 + 0.36 * env.light, 0.66 + 0.33 * env.light, 0.72 + 0.27 * env.light);
          env.golden && uni.tint.value.lerp(new T.Color(1, 0.86, 0.72), env.golden * 0.45);
        }
        uni.amount.value += (a - uni.amount.value) * 0.02;
        mesh.visible = uni.amount.value > 0.01;
        if (!mesh.visible) return;
        const nx = Math.floor(player.x / CELL),
          nz = Math.floor(player.z / CELL);
        (nx !== cx || nz !== cz) && ((cx = nx), (cz = nz), place(player.x, player.z));
      });
      E.bus.on(`scene`, () => ((cx = 1e9), (cz = 1e9)));
    },
  });
})();
