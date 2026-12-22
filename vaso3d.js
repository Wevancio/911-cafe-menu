/* Versión 3D. Mismo guion y misma receta que vaso.js; cambia solo cómo se pinta cada cuadro.
   La usan las bebidas con tresD: true en recetas.js. Pasos que entiende: vierte (botella, jarra, shot),
   cae hielo, pared, hilo y arte.

   El líquido no es un cilindro pintado: un shader recorre el interior del vaso con pasos cortos y suma
   lo que absorbe cada capa. De ahí salen los hilos de espresso y el hielo que se asoma contra el plástico.

   Uso: const Vaso3D = await cargarVaso3D(bebida.forma);  new Vaso3D(canvas, bebida, { alCambiarPaso }) */
{
const clases = {};
globalThis.cargarVaso3D = forma => clases[forma] ??= crear(forma).catch(e => { delete clases[forma]; throw e; });

async function crear(forma) {
  const THREE = await import('three');
  const { RoundedBoxGeometry } = await import('three/addons/geometries/RoundedBoxGeometry.js');

  const TAU = Math.PI * 2, lim = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
  const tramo = (p, a, b) => lim((p - a) / (b - a)), suave = x => x * x * (3 - 2 * x), sale = x => 1 - (1 - x) ** 3;
  const azar = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  // Medidas en centímetros: vaso de 16 oz o taza de vidrio de 12 oz
  const taza = forma === 'taza';
  const { H, RB, RT, PISO, PARED } = taza ? { H: 8.8, RB: 3.05, RT: 3.9, PISO: 0.75, PARED: 0.12 } : { H: 12.2, RB: 2.75, RT: 3.95, PISO: 0.35, PARED: 0.09 };
  const HI = H - PISO, LLENO = HI - 0.55;
  const rExt = y => lerp(RB, RT, y / H), rInt = y => rExt(y + PISO) - PARED;   // rInt: y desde el piso interior
  const LADO = 2.35, CAE = V(0.3, 0, 0.5);                                    // hielo y punto donde cae el chorro

  /* ---------- Texturas hechas en código ---------- */
  let datosRuido, datosGotas;
  function ruido3D() {
    const n = 48, d = datosRuido ??= calcularRuido(n);
    const t = new THREE.Data3DTexture(d, n, n, n);
    t.format = THREE.RedFormat; t.minFilter = t.magFilter = THREE.LinearFilter;
    t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true;
    return t;
  }
  function calcularRuido(n) {
    const d = new Uint8Array(n ** 3), f = new Float32Array(n ** 3);
    let min = 9, max = -9;
    const octavas = [[4, 1], [8, 0.5], [16, 0.24]].map(([c, a], k) => ({ c, a, g: Float32Array.from({ length: c ** 3 }, (_, i) => azar(i + k * 977)) }));
    for (let z = 0, i = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, i++) {
      let v = 0;
      for (const { c, a, g } of octavas) {
        const e = [x, y, z].map(q => { const u = q / n * c, k = Math.floor(u); return [k, suave(u - k)]; });
        const en = (a1, b1, c1) => g[(e[2][0] + c1) % c * c * c + (e[1][0] + b1) % c * c + (e[0][0] + a1) % c];
        const X = (b1, c1) => lerp(en(0, b1, c1), en(1, b1, c1), e[0][1]);
        v += a * lerp(lerp(X(0, 0), X(1, 0), e[1][1]), lerp(X(0, 1), X(1, 1), e[1][1]), e[2][1]);
      }
      f[i] = v; min = Math.min(min, v); max = Math.max(max, v);
    }
    f.forEach((v, i) => { d[i] = 255 * (v - min) / (max - min); });
    return d;
  }

  function lienzo(w, h, pinta) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; pinta(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return t;
  }

  const charola = () => {
    const t = lienzo(1024, 574, (c, w) => {
      c.fillStyle = '#C64E14'; c.fillRect(0, 0, w, 574); c.scale(w / 150, w / 150);
      c.fillStyle = '#1E0E08';
      for (const d of ['M8 62C14 38 34 28 56 30 50 52 32 66 8 62Z', 'M70 20C80 4 100 0 116 8 106 24 88 30 70 20Z', 'M92 74C90 54 104 40 124 38 128 58 114 74 92 74Z']) c.fill(new Path2D(d));
      for (const [x, y, r] of [[68, 56, 6], [138, 22, 5], [28, 14, 5]]) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
      c.lineWidth = 2; c.strokeStyle = '#C64E14'; c.stroke(new Path2D('M14 59C26 50 38 42 50 34M76 18C88 16 100 12 110 9M96 70C104 60 112 50 121 42'));
      c.lineWidth = 3.4; c.lineCap = 'round'; c.strokeStyle = '#1E0E08'; c.stroke(new Path2D('M58 80C76 76 82 64 78 48M132 80C146 70 148 54 140 44M36 8C46 4 54 8 56 16'));
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(9, 16);
    return t;
  };

  /* Pared azul del local fuera de foco. */
  const pared = () => lienzo(2048, 368, (c, w, h) => {
    const q = c.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#9DBDC7'); q.addColorStop(0.7, '#BCD3DA'); q.addColorStop(1, '#C9DDE2');
    c.fillStyle = q; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 170; i++) {
      const x = azar(i) * w, y = azar(i + 200) * h, R = 10 + azar(i + 400) * 24, g = c.createRadialGradient(x, y, 0, x, y, R);
      const t = ['112,160,175', '240,249,250', '255,214,165'][i % 3];
      g.addColorStop(0, `rgba(${t},.3)`); g.addColorStop(0.7, `rgba(${t},.2)`); g.addColorStop(1, `rgba(${t},0)`);
      c.fillStyle = g; c.fillRect(x - R, y - R, 2 * R, 2 * R);
    }
  });

  const impreso = () => lienzo(2048, 560, (c, w) => {
    c.fillStyle = '#fff'; c.textAlign = 'center';
    c.font = '700 560px Rokkitt, Rockwell, serif'; c.fillText('911', w / 2, 370);
    c.font = '500 46px Lexend, sans-serif'; c.letterSpacing = '8px'; c.fillText('enjoy life  •  drink coffee', w / 2, 470);
  });

  /* Enfoque de cámara: la charola se desenfoca al alejarse del vaso y se funde con la pared. */
  const matCharola = () => {
    const m = new THREE.MeshPhysicalMaterial({ map: charola(), roughness: 0.45, clearcoat: 0.3, clearcoatRoughness: 0.35, envMapIntensity: 0.3 });
    m.onBeforeCompile = s => {
      s.fragmentShader = s.fragmentShader
        .replace('#include <map_fragment>', `vec2 suelo = (vMapUv - vec2(4.5, 8.)) * vec2(18.9, 10.6);
          float foco = max(0., length(suelo) - 5.5);
          vec4 tela = vec4(0.);
          float br = min(foco * .0052, .11);
          for (int i = 0; i < 16; i++) { float a = float(i) * 2.399963, q = sqrt((float(i) + .5) / 16.); tela += texture2D(map, vMapUv + vec2(cos(a), sin(a) * 1.78) * q * br, min(foco * .3, 5.)); }
          diffuseColor *= tela / 16.;`)
        .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(.584, .723, .76), smoothstep(14., 58., length(suelo)));');
    };
    return m;
  };

  /* Hojita: rojo = pétalos, azul = la línea que los une. El shader los va descubriendo. */
  const hojita = () => lienzo(512, 512, c => {
    c.lineCap = 'round'; c.globalCompositeOperation = 'lighter'; c.strokeStyle = '#f00'; c.fillStyle = '#f00';
    for (let i = 0; i < 6; i++) {
      const y = 128 + i * 46, a = 158 * Math.sin((i + 1.4) / 7.8 * Math.PI) ** 0.8;
      c.lineWidth = 33; c.stroke(new Path2D(`M${256 - a} ${y - 34}C${256 - a * 0.9} ${y + 12} ${256 - a * 0.3} ${y + 26} 256 ${y + 36}C${256 + a * 0.3} ${y + 26} ${256 + a * 0.9} ${y + 12} ${256 + a} ${y - 34}`));
    }
    c.fill(new Path2D('M256 128C214 104 212 62 236 62 250 62 256 74 256 82 256 74 262 62 276 62 300 62 298 104 256 128Z'));
    c.strokeStyle = '#00f'; c.lineWidth = 9; c.stroke(new Path2D('M256 100V446'));
  });

  /* Condensación: gotas sembradas en un mapa de alturas y convertidas a normales. */
  function gotas() {
    const w = 1024, h = 1024, t = new THREE.DataTexture(datosGotas ??= calcularGotas(w, h), w, h);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
    return t;
  }
  function calcularGotas(w, h) {
    const a = new Float32Array(w * h), d = new Uint8Array(w * h * 4);
    for (let i = 0; i < 760; i++) {
      const r = 4 + azar(i) ** 4 * 20, cx = azar(i + 5e3) * w, cy = azar(i + 9e3) * h;
      for (let y = -r | 0; y <= r; y++) for (let x = -r | 0; x <= r; x++) {
        const q = 1 - (x * x + y * y * 0.8) / (r * r);
        if (q <= 0) continue;
        const k = ((cy + y + h) % h | 0) * w + ((cx + x + w) % w | 0);
        a[k] = Math.max(a[k], Math.sqrt(q) * r * 0.5);
      }
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const e = (u, v) => a[((y + v + h) % h) * w + (x + u + w) % w];
      const nx = e(-1, 0) - e(1, 0), ny = e(0, -1) - e(0, 1), l = 127.5 / Math.hypot(nx, ny, 1.6), k = (y * w + x) * 4;
      d[k] = 127.5 + nx * l; d[k + 1] = 127.5 + ny * l; d[k + 2] = 127.5 + 1.6 * l; d[k + 3] = 255;
    }
    return d;
  }

  /* Estudio de foto: cajas de luz que se reflejan en plástico, acero y hielo. */
  function estudio(renderer) {
    const e = new THREE.Scene();
    const caja = (w, h, d, x, y, z, color, lado) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color, side: lado })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); };
    caja(60, 40, 60, 0, 0, 0, new THREE.Color(0.4, 0.4, 0.39), THREE.BackSide);
    const luz = v => new THREE.Color(v, v * 0.97, v * 0.92);
    caja(7, 22, 0.2, -20, 6, 13, luz(9)); caja(3, 22, 0.2, 22, 5, 9, luz(7)); caja(22, 9, 0.2, 0, 19, 4, luz(5));
    caja(2.4, 18, 0.2, 13, 4, -22, luz(6)); caja(3, 26, 0.2, -11, 4, 18, luz(0.02)); caja(3, 26, 0.2, 17, 4, 15, luz(0.02)); caja(60, 0.2, 60, 0, -14, 0, new THREE.Color(0.75, 0.27, 0.07));
    const pm = new THREE.PMREMGenerator(renderer), t = pm.fromScene(e, 0.012).texture; pm.dispose();
    e.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
    return t;
  }

  /* ---------- Materiales ---------- */
  /* Plástico o vidrio delgado: casi invisible de frente, y los reflejos no se atenúan con la opacidad. */
  function cristal(opciones) {
    const m = new THREE.MeshPhysicalMaterial({ color: '#EAF3F4', roughness: 0.06, ior: 1.5, transparent: true, opacity: 0.07, depthWrite: false, ...opciones });
    m.onBeforeCompile = s => {
      s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
        float canto = pow(1. - abs(dot(normalize(normal), normalize(vViewPosition))), 3.);
        float cuerpo = clamp(opacity + canto * .3, 0., 1.);
        float brillo = max(totalSpecular.r, max(totalSpecular.g, totalSpecular.b));
        float al = clamp(cuerpo + brillo * .9, 0., 1.);
        gl_FragColor = vec4((totalSpecular + totalDiffuse * cuerpo) / max(al, .001), al);`);
    };
    return m;
  }
  const ambar = c => new THREE.Color(c).multiply(new THREE.Color('#CDBB8F'));   // el jarabe espeso oscurece su color
  const brillante = (color, extra) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.05, ...extra });

  const GLSL_LIQUIDO = `
    precision highp sampler3D;
    uniform sampler3D uRuido; uniform vec3 uCam; uniform float uNivel, uCrema, uTiempo;
    uniform sampler2D uArte; uniform float uArteK, uEspuma;
    uniform vec3 uCol[4]; uniform float uSig[4], uBase[4], uVeta[4], uSuave[4]; uniform int uCapas, uHielos; uniform mat4 uHielo[10];
    varying vec3 vL; varying float vTapa;
    float radio(float y){ return ${(RB - PARED).toFixed(3)} + ${((RT - RB) / H).toFixed(5)} * (y + ${PISO}); }
    float hielo(vec3 p){
      float d = 9.;
      for(int i=0;i<uHielos;i++){ vec3 q = abs((uHielo[i]*vec4(p,1.)).xyz) - ${(LADO / 2 - 0.34).toFixed(3)}; d = min(d, length(max(q,0.)) + min(max(q.x,max(q.y,q.z)),0.) - .34); }
      return max(d, length(p.xz) - radio(p.y) + .14);   // siempre queda una película de bebida contra el plástico
    }
    vec4 medio(vec3 p){
      float largo = texture(uRuido, vec3(p.x*.21, p.y*.032 - uTiempo*.008, p.z*.21)).r;
      float fino  = texture(uRuido, vec3(p.x*.47, p.y*.13 - uTiempo*.012, p.z*.47) + .37).r;
      float hebra = pow(smoothstep(.34, .8, largo*.7 + fino*.3), 1.5);
      vec3 col = uCol[0]; float s = uSig[0];
      for(int i=1;i<uCapas;i++){
        float y0 = uBase[i] - hebra*uVeta[i] + (fino-.5)*uSuave[i]*1.6;
        float w = uSuave[i] + hebra*uVeta[i]*.3;
        float k = smoothstep(y0-w, y0+w, p.y);
        vec3 junto = mix(col, uCol[i], k); float claro = step(col.g, uCol[i].g)*step(.5, uCol[i].g);
        col = mix(exp(mix(log(col), log(uCol[i]), k)), junto, claro*.6); s = mix(s, uSig[i], k);   // mezcla de pigmentos, no de luz
      }
      float esp = uCrema * smoothstep(uNivel-.22, uNivel-.02, p.y);
      col = mix(col, vec3(.36,.15,.045)*(.6+.8*fino), esp*(.35+.65*smoothstep(.3,.7,fino)));
      return vec4(col, s + esp*6.);
    }
    float grano(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(.06711056,.00583715)))); }
    vec3 interior(vec3 ro, vec3 rd){
      vec3 acc = vec3(0.); float T = 1., tp = 0., j = grano(gl_FragCoord.xy), antes = 1.;
      for(int i=0;i<40;i++){
        float f = (float(i)+j*.6)/40., t = f*f*7., dt = t-tp; tp = t;
        vec3 p = ro + rd*t;
        if(p.y<-.02 || p.y>uNivel+.25 || length(p.xz)>radio(p.y)+.02) break;
        float d = hielo(p);
        vec4 m = d<0. ? vec4(.5,.52,.5, .05 + .3*smoothstep(.55,.9,texture(uRuido,p*.3).r)) : medio(p);
        if(antes*d<0. && i>0) acc += T*.035*vec3(1.,.9,.78);                  // orilla del cubo
        antes = d;
        float a = 1.-exp(-m.a*dt);
        acc += T*a*m.rgb*mix(.42,1.,exp(-t*.42)); T *= 1.-a;
        if(T<.02) break;
      }
      return acc + T*mix(vec3(.34,.2,.1), min(uCol[0]*3., .5), .6);
    }`;

  function materialLiquido(u) {
    const m = new THREE.MeshPhysicalMaterial({ roughness: 0.5, ior: 1.34 });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>
          attribute vec3 dato; uniform float uNivel, uOla, uTiempo; uniform vec2 uCae; varying vec3 vL; varying float vTapa;
          float radio(float y){ return ${(RB - PARED).toFixed(3)} + ${((RT - RB) / H).toFixed(5)} * (y + ${PISO}); }
          float ola(vec2 p){ float d = length(p-uCae); return uOla*(sin(d*4.2-uTiempo*15.)*exp(-d*.7)*.13 - exp(-d*d*5.)*.16 + p.x*.022*sin(uTiempo*8.5)); }
          vec3 sitio(vec3 k){ float y = k.y*uNivel, r = k.z*radio(y); vec2 q = vec2(sin(k.x),cos(k.x))*r; return vec3(q.x, y + k.y*ola(q) + k.y*.05*smoothstep(.93,1.,k.z), q.y); }`)
        .replace('#include <beginnormal_vertex>', `vec3 L = sitio(dato); vL = L; vTapa = normal.y > .5 ? 1. : 0.;
          vec3 objectNormal = vec3(sin(dato.x), ${(-(RT - RB) / H).toFixed(4)}, cos(dato.x));
          if(vTapa>.5){ float e=.06; objectNormal = vec3(ola(L.xz-vec2(e,0.))-ola(L.xz+vec2(e,0.)), 2.*e, ola(L.xz-vec2(0.,e))-ola(L.xz+vec2(0.,e))); }
          objectNormal = normalize(objectNormal);`)
        .replace('#include <begin_vertex>', 'vec3 transformed = L;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\n' + GLSL_LIQUIDO)
        .replace('#include <color_fragment>', `
          vec3 nl = vTapa>.5 ? vec3(0.,1.,0.) : normalize(vec3(vL.x, ${(-(RT - RB) / H).toFixed(4)}*length(vL.xz), vL.z));
          diffuseColor.rgb = interior(vL, refract(normalize(vL-uCam), nl, .75));
          if(vTapa>.5 && uEspuma>0.){
            vec2 q = vL.xz/radio(uNivel);
            float f = texture(uRuido, vec3(q*.8,.3)).r*.6 + texture(uRuido, vec3(q*2.6,.6)).r*.4;
            diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.3,.115,.03), vec3(.56,.29,.11), smoothstep(.25,.75,f)), uEspuma);
            vec2 w = q + (vec2(texture(uRuido,vec3(q*.9,.1)).r, texture(uRuido,vec3(q*.9,.7)).r)-.5)*.09;
            vec3 a = texture2D(uArte, vec2(w.x*.5+.5, .5-w.y*.5)).rgb; float v = w.y*.5+.5;
            float petalo = smoothstep(.25,.7,a.r)*smoothstep(0.,.05, uArteK*1.4-v), tallo = smoothstep(.25,.7,a.b)*smoothstep(0.,.05, uArteK-.72-(1.-v)*.27);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.92,.83,.7), max(petalo, tallo)*.96);
          }`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = vTapa>.5 ? .13 : .6;');
    };
    return m;
  }

  /* ---------- Geometrías ---------- */
  const torno = (pts, seg = 72) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);

  function geoLiquido() {
    const S = 96, pos = [], nor = [], dato = [], ind = [];
    const anillo = (t, rho, ny) => { for (let i = 0; i <= S; i++) { pos.push(0, 0, 0); nor.push(0, ny, 0); dato.push(i / S * TAU, t, rho); } };
    const cose = (a, b) => { for (let i = 0; i < S; i++) { const p = a * (S + 1) + i, q = b * (S + 1) + i; ind.push(p, p + 1, q, p + 1, q + 1, q); } };
    for (let k = 0; k <= 24; k++) { anillo(k / 24, 1, 0); if (k) cose(k - 1, k); }
    for (let k = 0; k <= 22; k++) { anillo(1, 1 - k / 22, 1); if (k) cose(24 + k, 25 + k); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('dato', new THREE.Float32BufferAttribute(dato, 3)); g.setIndex(ind);
    return g;
  }

  /* Tubo con grosor variable y aplastado contra una superficie. Se revela con setDrawRange. */
  function cinta(puntos, radio, normal, aplana = 0.45, lados = 10) {
    const pos = [], ind = [], N = puntos.length;
    puntos.forEach((p, i) => {
      const t = puntos[Math.min(N - 1, i + 1)].clone().sub(puntos[Math.max(0, i - 1)]).normalize();
      const n = normal(p, i).clone().addScaledVector(t, -normal(p, i).dot(t)).normalize(), b = t.clone().cross(n), r = radio(i / (N - 1));
      for (let k = 0; k < lados; k++) { const a = k / lados * TAU, q = p.clone().addScaledVector(b, Math.cos(a) * r).addScaledVector(n, Math.sin(a) * r * aplana); pos.push(q.x, q.y, q.z); }
      if (i) for (let k = 0; k < lados; k++) { const a = (i - 1) * lados + k, a2 = (i - 1) * lados + (k + 1) % lados; ind.push(a, a2, a + lados, a2, a2 + lados, a + lados); }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ind); g.computeVertexNormals();
    return g;
  }

  /* Acomoda el hielo soltando esferas dentro del cono del vaso hasta que dejan de encimarse. */
  function acomodar(n) {
    const R = LADO * 0.56, b = Array.from({ length: n }, (_, i) => V((azar(i + 3) - 0.5) * 3, 2 + i * 1.5, (azar(i + 13) - 0.5) * 3));
    for (let k = 0; k < 900; k++) {
      for (const p of b) p.y -= 0.03;
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
        const d = b[i].clone().sub(b[j]), l = d.length() || 0.01;
        if (l < 2 * R) { d.multiplyScalar((2 * R - l) / l / 2); b[i].add(d); b[j].sub(d); }
      }
      for (const p of b) {
        p.y = Math.max(p.y, R);
        const m = rInt(p.y) - R - 0.02, l = Math.hypot(p.x, p.z);
        if (l > m) { p.x *= m / l; p.z *= m / l; }
      }
    }
    return b.map((p, i) => ({ p, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(azar(i + 31) * 3, azar(i + 37) * 3, azar(i + 41) * 3)) }));
  }

  /* ---------- Utensilios: el pico está en el origen y ahí giran ---------- */
  function utensilio(tipo, color) {
    const g = new THREE.Group(), pon = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; g.add(m); return m; };
    if (tipo === 'jarra') {
      const acero = new THREE.MeshStandardMaterial({ color: '#D9DADB', metalness: 1, roughness: 0.16, side: THREE.DoubleSide });
      const curva = new THREE.SplineCurve([[2.3, 0.02], [2.5, 0.3], [2.6, 1.2], [2.5, 2.6], [2.1, 4.2], [1.96, 5.3], [2.06, 6.3], [2.1, 6.55]].map(([x, y]) => new THREE.Vector2(x, y))).getPoints(48).map(v => [v.x, v.y]);
      const geo = torno([[0, 0], ...curva], 128), p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = tramo(y, 4.4, 6.55) ** 2 * Math.exp(-((Math.atan2(z, -x) / 0.42) ** 2));
        p.setX(i, x - k * 0.95); p.setZ(i, z * (1 - k * 0.45)); p.setY(i, y + k * 0.25);
      }
      geo.computeVertexNormals();
      const c = pon(geo, acero); c.position.set(3.0, -6.8, 0);
      const asa = pon(new THREE.TorusGeometry(1.75, 0.2, 14, 40, Math.PI * 1.12), acero); asa.scale.set(0.95, 1.15, 1.5); asa.rotation.z = -Math.PI * 0.56; asa.position.set(5.1, -3.6, 0);
      const leche = pon(new THREE.CircleGeometry(1.9, 40), brillante(color)); leche.rotation.x = -Math.PI / 2; leche.position.set(3, -1.3, 0);
    }
    if (tipo === 'shot') {
      const v = [[0, 0], [1.25, 0], [1.35, 0.2], [1.72, 4.1], [1.76, 4.2], [1.68, 4.2], [1.28, 0.55], [0, 0.5]];
      const c = pon(torno(v), cristal({ side: THREE.DoubleSide, opacity: 0.12 })); c.position.set(1.76, -4.2, 0); c.castShadow = false;
      const caf = pon(torno([[0, 0.55], [1.24, 0.6], [1.52, 3.2], [0, 3.2]]), brillante('#2A1208')); caf.position.copy(c.position); g.contenido = caf;
      const cr = new THREE.Mesh(torno([[1.45, 2.75], [1.53, 3.22], [0, 3.24]]), brillante('#A8672F')); caf.add(cr);
    }
    if (tipo === 'botella') {
      pon(torno([[0.1, 0], [0.16, 0.02], [0.3, 1.5], [0.85, 1.9], [0.9, 2.5], [0, 2.5]]), brillante('#A8371D', { roughness: 0.35 }));
      pon(torno([[0, 2.75], [1.2, 2.8], [1.32, 3.2], [1.32, 6.6], [0, 6.6]]), brillante(color));
      const c = pon(torno([[0.9, 2.5], [1.25, 2.6], [1.45, 3], [1.45, 7.6], [1.2, 8.3], [0, 8.5]]), cristal({ opacity: 0.2, roughness: 0.25 })); c.castShadow = false;
    }
    g.visible = false;
    return g;
  }

  /* ---------- Escena ---------- */
  class Vaso3D extends globalThis.Vaso {
    preparar() {
      const { pasos } = this.guion;
      const r = this.render = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
      r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
      r.transmissionResolutionScale = 0.6;
      this.pr = Math.min(devicePixelRatio || 1, 2);
      const e = this.escena = new THREE.Scene(); e.environment = estudio(r); e.environmentIntensity = 0.95;
      this.camara = new THREE.PerspectiveCamera(24, 1, 5, 200); this.vuelta = 0;

      const luz = new THREE.DirectionalLight('#FFEBD2', 1.9); luz.position.set(-12, 22, 14); luz.castShadow = true;
      luz.shadow.mapSize.set(1024, 1024); luz.shadow.radius = 9; luz.shadow.bias = -0.0008; luz.shadow.intensity = 0.9;
      Object.assign(luz.shadow.camera, { left: -14, right: 14, top: 22, bottom: -12, far: 60 }); luz.target.position.set(0, 5, 0); e.add(luz, luz.target);

      const mesa = new THREE.Mesh(new THREE.PlaneGeometry(170, 170), matCharola());
      mesa.rotation.x = -Math.PI / 2; mesa.receiveShadow = true; e.add(mesa);
      const muro = new THREE.Mesh(new THREE.CylinderGeometry(62, 62, 70, 64, 1, true), new THREE.MeshBasicMaterial({ map: pared(), side: THREE.BackSide })); muro.position.y = 34; e.add(muro);
      const mancha = (color, op, w, h, x, z) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false, alphaMap: lienzo(128, 128, c => { const q = c.createRadialGradient(64, 64, 8, 64, 64, 64); q.addColorStop(0, '#fff'); q.addColorStop(0.45, '#999'); q.addColorStop(1, '#000'); c.fillStyle = q; c.fillRect(0, 0, 128, 128); }) }));
        m.rotation.x = -Math.PI / 2; m.position.set(x, 0.02, z); m.renderOrder = -1; e.add(m); return m;
      };
      mancha('#1A0702', 0.95, 11.5, 9.5, 0.9, -0.5); mancha('#120401', 0.9, 7.4, 7.2, 0.1, 0);
      this.reflejo = mancha('#FFC27A', 0, 7, 5, 4.6, -2.2);                 // luz que atraviesa la bebida

      // Todo lo que gira junto
      const g = this.grupo = new THREE.Group(); e.add(g);
      const perfil = taza ? [[0, PISO - 0.06], [RB - 0.45, PISO - 0.06], [RB - 0.2, PISO + 0.1], [RB - 0.3, 0.04], [RB - 0.12, 0], [RB, 0.14], ...[1, 3, 5, 7].map(y => [rExt(y), y]), [RT, H]] : [[0, 0.28], [RB - 0.5, 0.28], [RB - 0.3, 0.02], [RB - 0.08, 0], [RB, 0.12], [rExt(0.9), 0.9], [rExt(1), 1.02], [rExt(6), 6], [rExt(H - 0.9), H - 0.9], [rExt(H - 0.8) + 0.05, H - 0.78], [RT, H]];
      const geoVaso = torno(perfil, 128), n = taza ? null : gotas(); n?.repeat.set(2, 1.15);
      { const a = geoVaso.attributes; for (let i = 0; i < a.uv.count; i++) a.uv.setY(i, a.position.getY(i) / H); }
      const atras = new THREE.Mesh(geoVaso, cristal({ side: THREE.BackSide, opacity: 0.1 })); atras.renderOrder = 1;
      this.frente = new THREE.Mesh(geoVaso, cristal(taza ? { opacity: 0.05, roughness: 0.03 } : { normalMap: n, normalScale: new THREE.Vector2(0, 0) })); this.frente.renderOrder = 6;
      const borde = new THREE.Mesh(new THREE.TorusGeometry(RT + 0.03, 0.11, 14, 128), cristal({ opacity: taza ? 0.3 : 0.16 })); borde.rotation.x = Math.PI / 2; borde.position.y = H; borde.renderOrder = 7;
      g.add(atras, this.frente, borde);
      if (taza) {
        const curva = new THREE.CatmullRomCurve3([V(rExt(7.1) - 0.2, 7.2, 0), V(RT + 1.1, 7.35, 0), V(RT + 2.2, 6.3, 0), V(RT + 2.2, 4.4, 0), V(RT + 1.3, 2.7, 0), V(rExt(2) - 0.2, 2, 0)]);
        const asa = new THREE.Mesh(new THREE.TubeGeometry(curva, 80, 0.4, 20), new THREE.MeshPhysicalMaterial({ color: '#F6FBFB', transmission: 1, thickness: 0.7, ior: 1.45, roughness: 0.03 }));
        asa.scale.z = 1.25; asa.castShadow = true; g.add(asa);
      }

      const y0 = taza ? 1.35 : 2.7, y1 = y0 + 5.4, tinta = lado => { const m = new THREE.Mesh(new THREE.CylinderGeometry(rExt(y1) + 0.025, rExt(y0) + 0.025, y1 - y0, 96, 1, true), new THREE.MeshPhysicalMaterial({ color: taza ? '#A92C08' : '#E4500F', alphaMap: impreso(), transparent: true, opacity: 1, roughness: 0.35, side: lado, depthWrite: false })); m.position.y = (y0 + y1) / 2; m.rotation.y = Math.PI; return m; };
      const t1 = tinta(THREE.BackSide), t2 = tinta(THREE.FrontSide); t1.renderOrder = 2; t2.renderOrder = 5; g.add(t1, t2);

      // Líquido
      const u = this.u = { uRuido: { value: ruido3D() }, uCam: { value: V(0, 0, 0) }, uNivel: { value: 0 }, uOla: { value: 0 }, uTiempo: { value: 0 }, uCrema: { value: 0 }, uArte: { value: taza ? hojita() : null }, uArteK: { value: 0 }, uEspuma: { value: 0 }, uCae: { value: new THREE.Vector2(-CAE.x, -CAE.z) },
        uCol: { value: [0, 1, 2, 3].map(() => new THREE.Color()) }, uSig: { value: [1, 1, 1, 1] }, uBase: { value: [0, 0, 0, 0] }, uVeta: { value: [0, 0, 0, 0] }, uSuave: { value: [0.1, 0.1, 0.1, 0.1] },
        uCapas: { value: 1 }, uHielos: { value: 0 }, uHielo: { value: Array.from({ length: 10 }, () => new THREE.Matrix4()) } };
      this.liquido = new THREE.Mesh(geoLiquido(), materialLiquido(u)); this.liquido.position.y = PISO; this.liquido.frustumCulled = false; g.add(this.liquido);
      // El líquido se deforma en el shader: un cilindro invisible hace su sombra.
      this.sombra = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 2.7, 1, 32).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); this.sombra.castShadow = true; g.add(this.sombra);

      // Hielo
      const geoHielo = new RoundedBoxGeometry(LADO, LADO, LADO, 6, 0.36), ph = geoHielo.attributes.position;
      for (let i = 0; i < ph.count; i++) { const v = V().fromBufferAttribute(ph, i), k = 1 + Math.sin(v.x * 2.1 + v.y * 1.3) * 0.022 + Math.sin(v.z * 2.7 - v.x) * 0.02; ph.setXYZ(i, v.x * k, v.y * k, v.z * k); }
      geoHielo.computeVertexNormals();
      const matHielo = new THREE.MeshPhysicalMaterial({ color: '#F4FBFD', transmission: 1, thickness: 1.7, ior: 1.31, roughness: 0.09, attenuationColor: '#CFE6EC', attenuationDistance: 7, specularIntensity: 1 });
      matHielo.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec4 hw = modelMatrix * vec4(position, 1.);
        float hr = length(hw.xz), hm = ${(RB - PARED - 0.15).toFixed(3)} + ${((RT - RB) / H).toFixed(5)} * hw.y;
        if (hw.y < ${H.toFixed(2)} && hr > hm) hw.xz *= hm / hr;
        hw.y = max(hw.y, ${(PISO + 0.05).toFixed(2)});
        vec3 transformed = (inverse(modelMatrix) * hw).xyz;`); };
      const iH = pasos.findIndex(s => s.que === 'hielo');
      this.hielos = iH < 0 ? [] : acomodar(pasos[iH].n).map(h => { const m = new THREE.Mesh(geoHielo, matHielo); g.add(m); return { ...h, m }; });
      this.iHielo = iH; this.puntaHielo = Math.max(0, ...this.hielos.map(h => h.p.y)) + LADO * 0.5;

      // Salsas y utensilios de cada paso
      this.piezas = pasos.map(s => {
        const o = { s };
        if (s.tipo === 'pared') {
          o.camino = Array.from({ length: 420 }, (_, i) => { const v = i / 419, a = v * TAU * 3.3 + 0.7, y = lerp(0.9, HI - 1.5, v) + Math.sin(a * 2.3) * 0.22, q = rInt(y) - 0.03; return V(Math.sin(a) * q, y + PISO, Math.cos(a) * q); });
          const mat = brillante(ambar(s.color), { roughness: 0.1, side: THREE.DoubleSide }), hacia = p => V(p.x, 0, p.z).normalize();
          o.malla = new THREE.Mesh(cinta(o.camino, v => (0.17 + 0.06 * Math.sin(v * 43) + 0.04 * Math.sin(v * 97)) * Math.sqrt(Math.min(1, v * 90, (1 - v) * 90 + 0.02)), hacia), mat); g.add(o.malla);
          o.escurre = Array.from({ length: 22 }, (_, i) => {
            const v = (i + 0.3 + azar(i) * 0.5) / 22, p = o.camino[Math.floor(v * 419)], l = Math.min(0.5 + azar(i + 60) ** 2 * 2.6, p.y - 0.6);
            const pts = Array.from({ length: 26 }, (_, k) => { const y = p.y - l * k / 25, q = rInt(y - PISO) - 0.01, m = q / Math.hypot(p.x, p.z); return V(p.x * m, y, p.z * m); });
            const m = new THREE.Mesh(cinta(pts, k => 0.075 + 0.075 * Math.exp(-(((k - 0.93) / 0.06) ** 2)) + 0.07 * Math.exp(-k * 14) - 0.07 * tramo(k, 0.97, 1), hacia), mat); g.add(m); return { m, v };
          });
        }
        if (s.tipo === 'hilo') {
          const nivel = pasos.reduce((q, x) => q + (x.alto || 0), 0) * LLENO, R = rInt(nivel) - 0.35;
          o.camino = Array.from({ length: 460 }, (_, i) => {
            const v = i / 459, a = v < 0.5 ? 0.62 : -0.62, w = v < 0.5 ? v * 2 : v * 2 - 1, x = (2 * w - 1) * R * 0.97, z = Math.sin(w * TAU * 5.5) * Math.sqrt(Math.max(0, R * R - x * x));
            return V(x * Math.cos(a) - z * Math.sin(a), PISO + nivel + 0.09, x * Math.sin(a) + z * Math.cos(a));
          });
          o.malla = new THREE.Mesh(cinta(o.camino, v => 0.125 + 0.03 * Math.sin(v * 71), () => V(0, 1, 0), 0.6), brillante(ambar(s.color), { roughness: 0.1 })); g.add(o.malla);
        }
        if (s.tipo === 'arte') {
          const nivel = pasos.reduce((q, x) => q + (x.alto || 0), 0) * LLENO, R = rInt(nivel);
          o.camino = Array.from({ length: 300 }, (_, i) => { const v = i / 299, w = v / 0.72; return v < 0.72 ? V(Math.sin(w * TAU * 8) * 0.42 * R * Math.sin((w * 0.8 + 0.15) * Math.PI), PISO + nivel, lerp(-0.6, 0.55, w) * R) : V(0, PISO + nivel, lerp(0.7, -0.6, (v - 0.72) / 0.28) * R); });
        }
        const tipo = s.con || (s.tipo === 'arte' ? 'jarra' : ['pared', 'hilo'].includes(s.tipo) && 'botella');
        if (tipo) { o.util = utensilio(tipo, s.color); o.tipo = tipo; e.add(o.util); }
        return o;
      });

      // Chorro: una sola malla que se vuelve a trazar en cada cuadro
      this.chorro = new THREE.Mesh(cinta(Array.from({ length: 48 }, (_, i) => V(0, i, 0)), () => 1, () => V(0, 0, 1), 1, 14), brillante('#fff', { side: THREE.DoubleSide, roughness: 0.14 }));
      this.chorro.frustumCulled = false; this.chorro.castShadow = true; e.add(this.chorro);
      this.salpica = Array.from({ length: 9 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), this.chorro.material); e.add(m); return m; });

      if (taza) {
        this.vapor = new THREE.Mesh(new THREE.PlaneGeometry(7, 9).translate(0, 4.5, 0), new THREE.ShaderMaterial({
          transparent: true, depthWrite: false, uniforms: { uRuido: u.uRuido, uTiempo: u.uTiempo, uK: { value: 0 } },
          vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
          fragmentShader: `precision highp sampler3D; uniform sampler3D uRuido; uniform float uTiempo, uK; varying vec2 v;
            void main(){
              float x = v.x-.5 + (texture(uRuido, vec3(.2, v.y*.5-uTiempo*.05, .1)).r-.5)*.4*v.y;
              float n = texture(uRuido, vec3(x*1.3, v.y*.42-uTiempo*.07, .5)).r*.65 + texture(uRuido, vec3(x*2.9, v.y*.9-uTiempo*.13, .8)).r*.35;
              float a = smoothstep(.44,.78,n)*smoothstep(0.,.14,v.y)*smoothstep(1.,.3,v.y)*smoothstep(.36,.08,abs(x));
              gl_FragColor = vec4(1., .99, .97, a*uK);
            }` }));
        this.vapor.position.y = H - 0.9; this.vapor.renderOrder = 10; e.add(this.vapor);
      } else {
      // Tapa y popote
      const t = this.tapa = new THREE.Group(), R = RT + 0.16, mt = cristal({ opacity: 0.16, side: THREE.DoubleSide, roughness: 0.1 });
      const lt = new THREE.Mesh(torno([[0.62, 0.42], [2.5, 0.42], [2.65, 0.36], [2.8, 0.24], [3.3, 0.24], [3.45, 0.4], [3.55, 0.62], [3.72, 0.66], [3.86, 0.58], [R - 0.05, 0.2], [R + 0.06, 0.16], [R + 0.06, -0.12], [R, -0.5], [R - 0.05, -0.55]], 128), mt); lt.renderOrder = 8;
      const aro = new THREE.Mesh(new THREE.TorusGeometry(R + 0.04, 0.07, 10, 128), cristal({ opacity: 0.4 })); aro.rotation.x = Math.PI / 2; aro.renderOrder = 9; t.add(lt, aro); g.add(t);
      this.popote = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 17.5, 28, 1, true), new THREE.MeshPhysicalMaterial({ color: '#17110F', roughness: 0.32, clearcoat: 0.4, side: THREE.DoubleSide })); this.popote.rotation.z = -0.13; this.popote.castShadow = true; g.add(this.popote);
      }

      this.arrastre();
      this.capas = pasos.map((s, i) => ({ s, i })).filter(x => x.s.tipo === 'vierte');
      r.compile(e, this.camara);   // todo listo desde el inicio: sin tirones cuando aparece el hielo o la jarra
    }

    /* Arrastrar a los lados rodea el vaso; hacia arriba y abajo la página sigue desplazándose. */
    arrastre() {
      const c = this.canvas; let x0 = null;
      c.style.touchAction = 'pan-y'; c.style.cursor = 'grab';
      this.eventos = new AbortController(); const op = { signal: this.eventos.signal };
      c.addEventListener('pointerdown', ev => { x0 = ev.clientX; c.setPointerCapture(ev.pointerId); c.style.cursor = 'grabbing'; }, op);
      c.addEventListener('pointermove', ev => { if (x0 === null) return; this.vuelta -= (ev.clientX - x0) * 0.008; x0 = ev.clientX; this.pintar(); }, op);
      for (const f of ['pointerup', 'pointercancel']) c.addEventListener(f, () => { x0 = null; c.style.cursor = 'grab'; }, op);
    }

    ajustar() {
      const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
      if (!w || !h) return;
      this.render.setPixelRatio(this.pr); this.render.setSize(w, h, false);
      this.camara.aspect = w / h; this.camara.updateProjectionMatrix();
      this.pintar();
    }

    trazarChorro(a, b, r, v0, v1, T) {
      const p = this.chorro.geometry.attributes.position, lados = 14, N = p.count / lados;
      this.chorro.visible = v1 > v0 + 0.001;
      if (!this.chorro.visible) return;
      for (let i = 0; i < N; i++) {
        const k = i / (N - 1), v = lerp(v0, v1, k), y = lerp(a.y, b.y, v), q = Math.sqrt(v);
        const x = lerp(a.x, b.x, q) + Math.sin(y * 1.7 + T * 17) * 0.02, z = lerp(a.z, b.z, q);
        const punta = Math.sqrt(1 - (1 - Math.min(1, k * 14)) ** 2) * (v1 < 1 ? Math.sqrt(1 - (1 - Math.min(1, (1 - k) * 14)) ** 2) : 1);
        const rr = r * (0.62 + 0.5 * (1 - v) ** 2) * (1 + 0.07 * Math.sin(y * 2.6 + T * 21)) * punta;
        for (let j = 0; j < lados; j++) { const an = -j / lados * TAU; p.setXYZ(i * lados + j, x + Math.cos(an) * rr, y, z + Math.sin(an) * rr); }
      }
      p.needsUpdate = true; this.chorro.geometry.computeVertexNormals();
    }

    cuadro() {
      const { T, u, guion: { pasos }, grupo: g } = this, p = pasos.map(s => tramo(T, s.t0, s.t0 + s.d)), fin = p[p.length - 1];
      u.uTiempo.value = T;
      g.rotation.y = Math.PI * (1 - suave(tramo(fin, 0.3, 0.95)));

      // Capas
      let n = 0, k = 0, ola = 0;
      const ultima = this.capas.length - 1, tinte = this.capas.map(({ s, i }, j) => {
        const c = new THREE.Color(s.color); let sig = { botella: 1.7, shot: 5.5 }[s.con] ?? (c.g < 0.1 ? 3.2 : 13);
        this.capas.slice(j).forEach(({ s: o, i: io }) => { if (o.mezcla) { const q = suave(tramo(p[io], 0.32, 1)); c.lerp(new THREE.Color(o.mezcla), q); sig = lerp(sig, 13, q); } });
        return { c, sig };
      });
      for (const [j, { s, i }] of this.capas.entries()) {
        const q = suave(tramo(p[i], 0.28, 0.88)), h = s.alto * q * LLENO;
        ola += Math.sin(tramo(p[i], 0.27, 1) * Math.PI);
        if (h < 0.002) continue;
        u.uCol.value[k].copy(tinte[j].c); u.uSig.value[k] = tinte[j].sig;
        u.uBase.value[k] = n; u.uVeta.value[k] = s.vetas ? 6 * sale(tramo(p[i], 0.3, 1)) : s.mezcla ? 3 : taza ? 0.25 : 0.5; u.uSuave.value[k] = s.vetas ? 0.45 : s.mezcla ? 0.7 : 0.2;
        u.uCrema.value = s.con === 'shot' ? tramo(p[i], 0.4, 0.8) : 0;
        if (taza && j === ultima) u.uEspuma.value = tramo(p[i], 0.3, 0.75);
        n += h; k++;
      }
      if (this.iHielo >= 0 && n) ola += 0.6 * Math.sin(tramo(p[this.iHielo], 0.3, 1) * Math.PI);
      if (k <= ultima) u.uEspuma.value = 0;
      u.uNivel.value = Math.max(n, 0.01); u.uCapas.value = Math.max(k, 1); u.uOla.value = ola;
      this.liquido.visible = n > 0.01; this.sombra.visible = n > 0.01; this.sombra.scale.y = n + 0.3;
      this.reflejo.material.opacity = 0.34 * tramo(n, 0, 6);

      // Hielo: cae, se asienta y flota con el nivel
      const sube = Math.max(0, n + 0.45 - this.puntaHielo), pi = p[this.iHielo] ?? 0;
      let activos = 0;
      this.hielos.forEach(({ p: s, q, m }, i) => {
        const v = lim(pi * 1.6 - i / this.hielos.length * 0.6), cae = tramo(v, 0, 0.72);
        m.visible = v > 0;
        if (!m.visible) return;
        const mece = sube ? Math.sin(T * 2.1 + i * 1.7) * 0.05 * ola : 0, y = s.y + sube + mece;
        const f = Math.max(0.8, Math.min(1, (rInt(y) - 0.2) / rInt(s.y)));
        m.position.set(s.x * f, PISO + lerp(24, y, cae * cae) + Math.sin(tramo(v, 0.72, 1) * Math.PI) * 0.16, s.z * f);
        m.quaternion.copy(q); m.rotateOnWorldAxis(V(0.6, 0, 0.8), (1 - cae) * (1.5 + azar(i)) + sube * 0.09 * (azar(i + 8) - 0.5));
        m.updateMatrix(); u.uHielo.value[activos++].copy(m.matrix).setPosition(m.position.x, m.position.y - PISO, m.position.z).invert();
      });
      u.uHielos.value = activos;
      if (!taza) this.frente.material.normalScale.setScalar(0.4 * tramo(pi, 0.5, 1) + 0.2 * tramo(n, 3, 8));

      // Tapa y popote, o vapor
      if (taza) {
        this.vapor.material.uniforms.uK.value = 0.5 * tramo(n, 2, 7) * (0.45 + 0.55 * tramo(fin, 0, 0.6)); this.vapor.rotation.y = this.vuelta;
      } else {
      const et = sale(tramo(fin, 0, 0.38)), ep = sale(tramo(fin, 0.22, 0.6));
      this.tapa.visible = et > 0; this.tapa.position.y = H + 0.02 + (1 - et) * 13;
      this.popote.visible = ep > 0; this.popote.position.set(0.5, 11 + (1 - ep) * 17, 0.2);
      }

      // Utensilios, salsas y chorro
      let hayChorro = false;
      this.piezas.forEach((o, i) => {
        const q = p[i], { s } = o;
        if (o.malla) { const kk = suave(tramo(q, 0.2, 0.86)), t = o.malla.geometry.index.count; o.malla.geometry.setDrawRange(0, Math.floor(kk * t / 60) * 60); o.malla.visible = kk > 0; o.avance = kk; }
        if (s.tipo === 'arte') u.uArteK.value = o.avance = q > 0 ? tramo(q, 0.24, 0.84) : 0;
        o.escurre?.forEach(({ m, v }) => { const kk = sale(tramo(o.avance - v, 0, 0.35)) * (o.avance > v ? 1 : 0); m.visible = kk > 0.02; m.geometry.setDrawRange(0, Math.floor(kk * m.geometry.index.count / 60) * 60); });
        if (!o.util) return;
        // Si el paso siguiente usa la misma jarra, no sale: se endereza y vuelve a servir.
        const viene = this.piezas[i - 1]?.tipo === o.tipo, sigue = this.piezas[i + 1]?.tipo === o.tipo, inv = o.tipo === 'botella';
        const dentro = viene ? 1 : sale(tramo(q, 0.04, 0.22)), fuera = sigue ? 0 : tramo(q, 0.86, 1) ** 2;
        o.util.visible = q > 0.04 && q < (sigue ? 0.9 : 1) && !(viene && p[i - 1] < 0.9);
        if (!o.util.visible) return;
        const inclina = suave(tramo(q, 0.13, 0.27)) - suave(tramo(q, 0.8, 0.9)), lejos = 1 - dentro + fuera;
        const pico = V(inv ? 0.3 : 1.5, H + (inv ? 1.6 : 2.2), 0.5);
        let meta = V(CAE.x, PISO + n, CAE.z);
        if (o.camino) {
          meta = o.camino[Math.floor(o.avance * (o.camino.length - 1))].clone().applyAxisAngle(V(0, 1, 0), g.rotation.y);
          pico.lerp(V(meta.x * 0.55, H + 0.9, meta.z * 0.55), viene ? suave(tramo(q, 0.15, 0.3)) : 1);
        }
        const mano = pico.clone().add(V(lejos * (inv ? 5 : 13), lejos * 7 + (inv ? 0 : (1 - inclina) * 3.4), 0));
        o.util.position.copy(mano); o.util.rotation.set(0, 0, inv ? -0.16 : inclina * 1.3);
        if (o.util.contenido) o.util.contenido.scale.y = lerp(1, 0.12, tramo(q, 0.24, 0.84));
        const c0 = tramo(q, 0.2, 0.28) ** 2, c1 = tramo(q, 0.82, 0.9) ** 2;
        if (c0 > 0 && c1 < 1) {
          hayChorro = true;
          this.chorro.material.color.copy(['vierte', 'arte'].includes(s.tipo) ? new THREE.Color(s.color) : ambar(s.color)); this.chorro.castShadow = s.tipo === 'vierte';
          this.trazarChorro(mano, meta, { jarra: s.tipo === 'arte' ? 0.13 : 0.36, shot: 0.17 }[o.tipo] ?? (s.tipo === 'vierte' ? 0.15 : 0.09), c1, c0, T);
          this.salpica.forEach((m, j) => {
            const v = (T * 2.1 + j / 9) % 1, a = j * 2.4;
            m.visible = s.tipo === 'vierte' && !inv && c0 >= 1 && c1 === 0;
            m.scale.setScalar(0.085 * (1 - v * 0.5) * (0.6 + azar(j)));
            m.position.set(meta.x + Math.cos(a) * v * 0.9, meta.y + Math.sin(v * Math.PI) * (0.5 + 0.7 * azar(j + 4)), meta.z + Math.sin(a) * v * 0.9);
          });
        }
      });
      if (!hayChorro) { this.chorro.visible = false; this.salpica.forEach(m => { m.visible = false; }); }

      // Cámara: abierta mientras se prepara, se acerca cuando la bebida está lista
      const z = suave(tramo(fin, 0.35, 1)), ia = pasos.findIndex(s => s.tipo === 'arte'), arriba = ia < 0 ? 0 : suave(tramo(p[ia], 0, 0.3));
      const ancho = this.camara.aspect, alto = taza ? lerp(22, 17, z) : lerp(25.5, 20.5, z), dist = Math.max(alto, lerp(17, taza ? 15 : 13, z) / ancho) / 2 / Math.tan(Math.PI * 12 / 180);
      const el = lerp(0.2, 0.17, z) + arriba * lerp(0.5, 0.34, z), mira = V(0, taza ? lerp(7, 4.6, Math.max(z, arriba * 0.5)) : lerp(8.8, 6.7, z), 0);
      this.camara.position.set(Math.sin(this.vuelta) * Math.cos(el) * dist, mira.y + Math.sin(el) * dist, Math.cos(this.vuelta) * Math.cos(el) * dist);
      this.camara.lookAt(mira);
      g.updateMatrixWorld(true); this.liquido.worldToLocal(u.uCam.value.copy(this.camara.position));
      this.render.render(this.escena, this.camara);
      this.medir();
    }

    /* Si el equipo no da para 40 cuadros por segundo, baja la resolución por partes. */
    medir() {
      const t = performance.now(), d = t - (this.antes || t); this.antes = t;
      if (d < 4 || d > 200) return;
      this.media = (this.media || 16) * 0.92 + d * 0.08;
      if (this.media > 25 && this.pr > 0.8) { this.pr = Math.max(0.8, this.pr * 0.8); this.media = 16; this.render.setPixelRatio(this.pr); }
    }

    destruir() {
      super.destruir(); this.eventos.abort();
      this.escena.environment.dispose();
      this.escena.traverse(o => { o.geometry?.dispose(); for (const v of Object.values(o.material || {})) if (v?.isTexture) v.dispose(); o.material?.dispose(); });
      this.u.uRuido.value.dispose(); this.u.uArte.value?.dispose(); this.render.dispose(); this.render.forceContextLoss();
    }
  }
  return Vaso3D;
}
}
