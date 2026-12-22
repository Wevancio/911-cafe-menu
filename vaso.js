/* Vaso animado. Todo el dibujo es una función del tiempo: dibujar(ctx, guion, T).
   Repetir, saltar a un paso y mostrar el resultado final son el mismo código con otra T.

   Planos, de atrás hacia adelante:
   sombra > cristal trasero e impresión del reverso > líquido (recortado al interior) > sólidos
   > cubierta (crema, salsa, polvo) > popote y chorro > reflejos > impresión 911 > tapa > utensilio

   Uso:
     const vaso = new Vaso(canvas, bebida, { alCambiarPaso: i => {} });
     vaso.reproducir();  vaso.irA(2);  vaso.terminar();  vaso.destruir(); */
(() => {
  const TAU = Math.PI * 2;
  const ANCHO = 400, ALTO = 600;          // lienzo de referencia
  const K = 0.17;                         // achatamiento de las elipses (cámara un poco arriba)
  const NARANJA = '#E4561A';

  const lim = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const tramo = (p, a, b) => lim((p - a) / (b - a));
  const sale = x => 1 - (1 - x) ** 3;
  const entra = x => x * x;
  const suave = x => x * x * (3 - 2 * x);
  const azar = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mezcla = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
  const css = (c, a = 1) => `rgba(${c.map(Math.round)},${a})`;
  const BLANCO = [255, 255, 255], NEGRO = [35, 14, 4];

  const FORMAS = {
    frio: { cx: 200, top: 196, bot: 548, rt: 106, rb: 74, cuerpo: 156, zoom: 1 },
    taza: { cx: 200, top: 340, bot: 548, rt: 92, rb: 72, cuerpo: 104, zoom: 1.16 },
  };
  const DUR = { vierte: 2, cae: 1.3, pared: 1.6, crema: 1.7, hilo: 1.3, polvo: 1.4, arte: 1.3, cierra: 2 };
  const SOLAPE = 0.42;                    // segundos que un paso se encima con el anterior

  /* Receta -> guion con tiempos. El cierre (tapa, popote y giro del 911) se agrega solo. */
  function crearGuion(bebida) {
    let t = 0.25;
    const pasos = [...bebida.pasos, { tipo: 'cierra' }].map(s => {
      const d = s.dur || DUR[s.tipo], paso = { ...s, t0: t, d };
      t += d - SOLAPE;
      return paso;
    });
    const f = FORMAS[bebida.forma];
    return { bebida, pasos, f, total: t + SOLAPE };
  }

  const radio = (f, y) => lerp(f.rb, f.rt, (f.bot - y) / (f.bot - f.top));
  const piso = f => f.bot - 9;
  const yDe = (f, n) => lerp(piso(f), f.top + 10, n);   // nivel 0..1 -> y

  function elipse(c, x, y, rx, ry = rx * K, giro = 0) { c.beginPath(); c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), giro, 0, TAU); }

  /* ---------- Líquido ---------- */
  function capas(g, p) {
    const lista = [];
    g.pasos.forEach((s, i) => {
      if (s.tipo !== 'vierte') return;
      const k = suave(tramo(p[i], 0.28, 0.88));
      let color = rgb(s.color);
      if (s.mezcla) color = mezcla(color, rgb(s.mezcla), tramo(p[i], 0.4, 1));
      lista.push({ s, i, h: s.alto * k, k, color, a: s.a ?? 1 });
    });
    lista.forEach((capa, n) => lista.slice(n + 1).forEach(otra => {
      if (otra.s.mezcla) capa.color = mezcla(capa.color, rgb(otra.s.mezcla), suave(tramo(p[otra.i], 0.32, 1)));
    }));
    let n = 0;
    lista.forEach(capa => { capa.n0 = n; n += capa.h; capa.n1 = n; });
    return { lista: lista.filter(x => x.h > 0.001), nivel: n };
  }

  function siluetaInterior(c, f, yIzq, yDer) {
    const m = 5, rb = f.rb - m, y = piso(f);
    c.beginPath();
    c.moveTo(f.cx - radio(f, yIzq) + m, yIzq);
    c.lineTo(f.cx - rb, y - rb * K);
    c.ellipse(f.cx, y - rb * K, rb, rb * K, 0, Math.PI, 0, true);
    c.lineTo(f.cx + radio(f, yDer) - m, yDer);
    c.closePath();
  }

  function liquido(c, g, p, T, L, oleaje) {
    const { f } = g, sy = yDe(f, L.nivel), rx = radio(f, sy) - 5;
    const inclina = Math.sin(T * 8.5) * oleaje;
    c.save();
    siluetaInterior(c, f, sy + inclina, sy - inclina);
    c.clip();

    const grad = c.createLinearGradient(0, piso(f), 0, f.top + 10);
    L.lista.forEach((capa, n) => {
      const borde = Math.min(capa.s.suave ?? 0.03, capa.h / 2);
      grad.addColorStop(lim(n ? capa.n0 + borde : 0), css(capa.color, capa.a));
      grad.addColorStop(lim(n < L.lista.length - 1 ? capa.n1 - borde : 1), css(capa.color, capa.a));
    });
    c.fillStyle = grad;
    c.fillRect(0, 0, ANCHO, ALTO);

    for (const capa of L.lista) {
      const y0 = yDe(f, capa.n0), y1 = yDe(f, capa.n1);
      if (capa.s.vetas) vetas(c, f, capa, y0, T);
      if (capa.s.grano) {
        c.fillStyle = capa.s.grano;
        for (let j = 0; j < 90 * capa.s.alto; j++) {
          const y = lerp(yDe(f, capa.n0), yDe(f, capa.n0 + capa.s.alto), azar(j + 7));
          if (y < y1) continue;
          c.globalAlpha = 0.35 + azar(j) * 0.4;
          elipse(c, f.cx + (azar(j + 50) * 2 - 1) * radio(f, y), y, 1.2 + azar(j + 90) * 2.6, 1 + azar(j + 91) * 2);
          c.fill();
        }
        c.globalAlpha = 1;
      }
      // Pluma: la nube que abre el chorro al entrar
      const q = tramo(p[capa.i], 0.26, 0.95);
      if (q > 0 && q < 1) {
        const r = 34 + 46 * q, x = f.cx + 6, gr = c.createRadialGradient(x, 0, 0, x, 0, r);
        gr.addColorStop(0, css(rgb(capa.s.color), 0.75 * Math.sin(q * Math.PI)));
        gr.addColorStop(1, css(rgb(capa.s.color), 0));
        c.save(); c.translate(0, y1 + 14); c.scale(1, 0.9); c.fillStyle = gr; c.fillRect(0, -r, ANCHO, r * 2); c.restore();
      }
      if (capa.s.gas) burbujas(c, f, L.nivel, T);
    }

    // Volumen del cilindro
    const sombra = c.createLinearGradient(f.cx - f.rt, 0, f.cx + f.rt, 0);
    [[0, NEGRO, 0.34], [0.2, NEGRO, 0.05], [0.32, BLANCO, 0.12], [0.5, BLANCO, 0], [0.78, NEGRO, 0.07], [1, NEGRO, 0.36]]
      .forEach(([o, col, a]) => sombra.addColorStop(o, css(col, a)));
    c.fillStyle = sombra;
    c.fillRect(0, 0, ANCHO, ALTO);
    c.restore();

    // Superficie
    const capa = L.lista[L.lista.length - 1], giro = -inclina / rx;
    elipse(c, f.cx, sy, rx, rx * K, giro);
    const sup = c.createLinearGradient(f.cx - rx, sy, f.cx + rx, sy);
    sup.addColorStop(0, css(mezcla(capa.color, NEGRO, 0.1), lim(capa.a + 0.1)));
    sup.addColorStop(0.45, css(mezcla(capa.color, BLANCO, 0.3), lim(capa.a + 0.1)));
    sup.addColorStop(1, css(mezcla(capa.color, BLANCO, 0.05), lim(capa.a + 0.1)));
    c.fillStyle = sup; c.fill();
    c.lineWidth = 1.6; c.strokeStyle = css(mezcla(capa.color, BLANCO, 0.5), 0.7); c.stroke();
    if (oleaje > 0.3) {                      // ondas donde cae el chorro
      const q = (T * 1.6) % 1;
      elipse(c, f.cx + 6, sy, rx * (0.12 + q * 0.7));
      c.strokeStyle = css(BLANCO, 0.4 * (1 - q)); c.stroke();
    }
  }

  /* Hilos que bajan a la capa anterior: cuello delgado y punta redonda, como tinta en agua. */
  function vetas(c, f, capa, y, T) {
    const espacio = piso(f) - y;
    for (let j = 0; j < 11; j++) {
      const u = -0.9 + j * 0.18 + (azar(j + 3) - 0.5) * 0.12;
      const largo = Math.min(espacio * 0.8, 18 + azar(j * 3 + 1) ** 1.6 * 120) * sale(capa.k);
      const an = 5 + azar(j + 20) * 7, x = f.cx + u * radio(f, y);
      const deriva = (azar(j + 40) - 0.5) * 34 + Math.sin(T * 1.1 + j * 1.7) * 4 * (1 - capa.k);
      const x1 = x + deriva, y1 = y + largo;
      for (const [w, a] of [[1.9, 0.26], [1, 0.6]]) {
        const an1 = an * w, gr = c.createLinearGradient(0, y - 10, 0, y1 + an1);
        gr.addColorStop(0, css(capa.color, a)); gr.addColorStop(0.5, css(capa.color, a * 0.7)); gr.addColorStop(1, css(capa.color, a * 0.12));
        c.fillStyle = gr;
        c.beginPath();
        c.moveTo(x - an1 * 3, y - 12);
        c.bezierCurveTo(x - an1 * 0.6, y + 4, x - an1 * 0.5 + deriva * 0.1, y + largo * 0.5, x1 - an1, y1 - an1 * 0.4);
        c.bezierCurveTo(x1 - an1, y1 + an1, x1 + an1, y1 + an1, x1 + an1, y1 - an1 * 0.4);
        c.bezierCurveTo(x + an1 * 0.5 + deriva * 0.1, y + largo * 0.5, x + an1 * 0.6, y + 4, x + an1 * 3, y - 12);
        c.fill();
      }
    }
  }

  function burbujas(c, f, nivel, T) {
    const alto = piso(f) - yDe(f, nivel);
    c.strokeStyle = css(BLANCO, 0.8); c.lineWidth = 1;
    for (let j = 0; j < 34; j++) {
      const y = piso(f) - ((azar(j) + T * (0.12 + azar(j + 9) * 0.16)) % 1) * alto;
      elipse(c, f.cx + (azar(j + 30) * 1.8 - 0.9) * radio(f, y) + Math.sin(T * 3 + j) * 2, y, 1.2 + azar(j + 60) * 2, 1.2 + azar(j + 60) * 2);
      c.stroke();
    }
  }

  /* ---------- Sólidos ---------- */
  const SITIOS = [ // u: -1..1 a lo ancho, n: altura en la pila
    [-0.42, 0.08, 0.2], [0.4, 0.1, -0.3], [-0.02, 0.24, 0.6], [0.62, 0.32, 0.15], [-0.62, 0.3, -0.25],
    [0.24, 0.44, -0.5], [-0.3, 0.5, 0.35], [0.6, 0.56, 0.4], [-0.66, 0.62, 0.1], [0.12, 0.66, -0.15],
  ];
  const SITIOS_FRUTA = [[0.5, 0.5, 0.3], [-0.52, 0.72, -0.4], [0.05, 0.3, 0.1], [-0.3, 0.42, 0.8], [0.62, 0.78, 0.2], [-0.66, 0.2, 0]];

  const pinta = {
    hielo(c, _, dentro) {
      const s = 46;
      c.globalAlpha *= dentro ? 0.62 : 1;
      c.beginPath(); c.roundRect(-s / 2, -s / 2, s, s, 10);
      const gr = c.createLinearGradient(-s / 2, -s / 2, s / 2, s / 2);
      gr.addColorStop(0, 'rgba(255,255,255,.62)'); gr.addColorStop(0.5, 'rgba(225,240,245,.2)'); gr.addColorStop(1, 'rgba(255,255,255,.4)');
      c.fillStyle = gr; c.fill();
      c.lineWidth = 3; c.strokeStyle = 'rgba(70,35,15,.13)'; c.stroke();
      c.lineWidth = 1.4; c.strokeStyle = 'rgba(255,255,255,.85)'; c.stroke();
      c.beginPath(); c.roundRect(-s / 2 + 8, -s / 2 + 8, s - 19, s - 20, 7); c.fillStyle = 'rgba(255,255,255,.2)'; c.fill();
      c.beginPath(); c.moveTo(-s / 2 + 8, 6); c.lineTo(-s / 2 + 8, -8); c.quadraticCurveTo(-s / 2 + 8, -s / 2 + 8, -6, -s / 2 + 8);
      c.lineWidth = 2.6; c.lineCap = 'round'; c.strokeStyle = 'rgba(255,255,255,.9)'; c.stroke();
    },
    boba(c, col) {
      const gr = c.createRadialGradient(-3, -4, 1, 0, 0, 10);
      gr.addColorStop(0, '#8A5A48'); gr.addColorStop(0.35, col); gr.addColorStop(1, '#140807');
      elipse(c, 0, 0, 9.5, 9.5); c.fillStyle = gr; c.fill();
      elipse(c, -3, -4, 2.2, 1.6); c.fillStyle = 'rgba(255,255,255,.75)'; c.fill();
    },
    citrico(c, col, pulpa) {
      elipse(c, 0, 0, 27, 27); c.fillStyle = col; c.fill();
      elipse(c, 0, 0, 23.5, 23.5); c.fillStyle = '#FFF6DC'; c.fill();
      c.fillStyle = pulpa;
      for (let j = 0; j < 8; j++) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 21, j * TAU / 8 + 0.07, (j + 1) * TAU / 8 - 0.07); c.fill(); }
      elipse(c, 0, 0, 3, 3); c.fillStyle = '#FFF6DC'; c.fill();
    },
    naranja(c, col) { pinta.citrico(c, col, '#FBB23C'); },
    limon(c, col) { pinta.citrico(c, col, '#D3E27A'); },
    frutos(c, col, _, j) {
      if (j % 2) {                           // frambuesa
        c.fillStyle = '#C5203F';
        for (let k = 0; k < 9; k++) { elipse(c, (k % 3 - 1) * 7, (Math.floor(k / 3) - 1) * 7, 5.2, 5.2); c.fill(); }
        c.fillStyle = 'rgba(255,255,255,.35)';
        for (let k = 0; k < 9; k++) { elipse(c, (k % 3 - 1) * 7 - 1.5, (Math.floor(k / 3) - 1) * 7 - 2, 1.4, 1.4); c.fill(); }
      } else {                               // mora azul
        const gr = c.createRadialGradient(-4, -4, 1, 0, 0, 13);
        gr.addColorStop(0, '#7D83B8'); gr.addColorStop(1, '#23264F');
        elipse(c, 0, 0, 12, 12); c.fillStyle = gr; c.fill();
      }
    },
    galleta(c, col) {
      elipse(c, 0, 0, 25, 25); c.fillStyle = col; c.fill();
      c.setLineDash([3, 3]); c.lineWidth = 2; c.strokeStyle = '#6A4A40'; elipse(c, 0, 0, 20, 20); c.stroke(); c.setLineDash([]);
      elipse(c, 0, 0, 11, 11); c.lineWidth = 1.6; c.stroke();
    },
    cereza(c, col) {
      c.beginPath(); c.moveTo(0, -8); c.quadraticCurveTo(4, -34, 20, -42); c.lineWidth = 2.4; c.strokeStyle = '#4B6B2A'; c.stroke();
      const gr = c.createRadialGradient(-5, -5, 1, 0, 0, 16);
      gr.addColorStop(0, '#F0707C'); gr.addColorStop(0.4, col); gr.addColorStop(1, '#5E0716');
      elipse(c, 0, 0, 14, 13); c.fillStyle = gr; c.fill();
    },
    menta(c, col) {
      for (const [a, s] of [[-1.05, 1], [0.95, 0.95], [-0.1, 1.15]]) {
        c.save(); c.rotate(a); c.scale(s, s);
        c.beginPath(); c.moveTo(0, 4); c.bezierCurveTo(-17, -8, -12, -32, 0, -40); c.bezierCurveTo(12, -32, 17, -8, 0, 4);
        c.fillStyle = col; c.fill();
        c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -34); c.lineWidth = 1.3; c.strokeStyle = 'rgba(230,250,190,.6)'; c.stroke();
        c.restore();
      }
    },
  };

  function sitio(g, s, j, L) {
    const { f } = g;
    if (s.que === 'boba') {
      let fila = 0, k = j, cabe = 8;
      while (k >= cabe) { k -= cabe; fila++; }
      const u = (k - (cabe - 1) / 2) / (cabe / 2) + (fila % 2 ? 0.09 : -0.04);
      const y = piso(f) - 14 - fila * 14 - 12 * K - (1 - Math.sqrt(1 - Math.min(1, u * u))) * 9;
      return [f.cx + u * (f.rb - 13), y, azar(j) * 3];
    }
    if (s.que === 'menta') return [f.cx - 40, yDe(f, L.nivel) + 5, -0.25];
    if (s.que === 'cereza') return [f.cx - 12, yDe(f, L.nivel) - 80, 0];
    if (s.que === 'galleta') return [[f.cx - 46, yDe(f, L.nivel) - 30, -0.4], [f.cx + 44, yDe(f, L.nivel) - 34, 0.5], [f.cx + 2, yDe(f, L.nivel) - 74, 0.15]][j];
    const lista = s.que === 'hielo' ? SITIOS : SITIOS_FRUTA;
    const [u, n, giro] = lista[j % lista.length];
    // El hielo flota: si el nivel supera la pila, la pila sube con él.
    const punta = Math.max(...SITIOS.slice(0, 8).map(x => x[1])) + 0.05;
    const perlas = g.bebida.pasos.some(x => x.que === 'boba') ? 0.15 : 0;
    let y = yDe(f, n + perlas + Math.max(0, L.nivel - punta - perlas) * 0.9);
    if (s.que !== 'hielo' && L.nivel) y = Math.max(y, yDe(f, L.nivel) + 10);   // la fruta no flota en el aire
    return [f.cx + u * (radio(f, y) - 30), y, giro];
  }

  const ENCIMA = ['menta', 'cereza', 'galleta'];
  function solidos(c, g, p, L, encima) {
    const sy = yDe(g.f, L.nivel);
    g.pasos.forEach((s, i) => {
      if (s.tipo !== 'cae' || !p[i] || ENCIMA.includes(s.que) !== encima) return;
      for (let j = 0; j < s.n; j++) {
        const q = lim(p[i] * 1.6 - (j / s.n) * 0.6), cae = tramo(q, 0, 0.72);
        if (!q) continue;
        const [x, y, giro] = sitio(g, s, j, L);
        const rebote = Math.sin(tramo(q, 0.72, 1) * Math.PI) * 4;
        const yy = lerp(-70, y, entra(cae)) - rebote;
        c.save();
        c.translate(x, yy); c.rotate(giro + (1 - cae) * (azar(j) - 0.5) * 3);
        pinta[s.que](c, s.color, yy > sy + 8, j);
        c.restore();
      }
    });
  }

  /* ---------- Salsas y cubierta ---------- */
  function pared(c, g, p, L, frente) {
    const { f } = g, sy = yDe(f, L.nivel);
    g.pasos.forEach((s, i) => {
      if (s.tipo !== 'pared' || !p[i]) return;
      const k = suave(tramo(p[i], 0.18, 0.88)), N = 150, col = rgb(s.color);
      for (let j = 0; j < N * k; j++) {
        const pt = n => {
          const v = n / N, a = v * TAU * 3.4 + 0.6, y = lerp(f.bot - 34, f.top + 34, v) + Math.sin(a * 2.3) * 5, r = radio(f, y) - 6;
          return [f.cx + Math.sin(a) * r, y + Math.cos(a) * r * K, Math.cos(a)];
        };
        const [x0, y0, z] = pt(j), [x1, y1] = pt(j + 1);
        if ((z > 0) !== frente || (!frente && y0 > sy)) continue;
        c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1);
        c.lineWidth = 5.5 + Math.sin(j * 0.35) * 2.2;
        c.lineCap = frente ? 'round' : 'butt';
        c.strokeStyle = css(col, frente ? 1 : 0.45); c.stroke();
        if (frente && j % 13 === 4) {        // escurrido
          const largo = Math.min(10 + azar(j) * 26, Math.max(0, f.bot - 24 - y0)) * sale(tramo(p[i], 0.3 + (j / N) * 0.5, 1));
          c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0 - 1, y0 + largo); c.lineWidth = 3.4; c.stroke();
        }
      }
    });
  }

  const GAJOS = [[91, 2, 27], [73, -23, 25], [51, -46, 22], [27, -66, 18]];  // rx, dy, ry
  function cubierta(c, g, p, L, T) {
    const { f } = g, sy = yDe(f, L.nivel), rx = radio(f, sy) - 5;
    const conCrema = g.pasos.some((s, i) => s.tipo === 'crema' && p[i] > 0);
    g.pasos.forEach((s, i) => {
      const q = p[i];
      if (!q) return;
      if (s.tipo === 'crema') {
        const k = tramo(q, 0.18, 0.85) * GAJOS.length;
        GAJOS.forEach(([ax, dy, ay], j) => {
          const e = sale(lim(k - j));
          if (!e) return;
          const x = f.cx + (j % 2 ? 3 : -2), y = sy + dy;
          const gr = c.createLinearGradient(x - ax, y - ay, x + ax * 0.6, y + ay);
          gr.addColorStop(0, '#FFFFFF'); gr.addColorStop(0.55, s.color); gr.addColorStop(1, '#E3CBAA');
          elipse(c, x, y, ax * e, ay * e, -0.07); c.fillStyle = gr; c.fill();
          c.lineWidth = 1.8; c.strokeStyle = 'rgba(190,150,105,.38)';
          for (let m = -2; m <= 2; m++) {
            const xx = x + (m / 2.6) * ax * e;
            c.beginPath(); c.moveTo(xx - 9 * e, y + ay * 0.72 * e * Math.sqrt(1 - (m / 2.6) ** 2));
            c.quadraticCurveTo(xx + 5, y, xx + 11 * e, y - ay * 0.7 * e); c.stroke();
          }
        });
        const pico = sale(lim(k - 3.2));
        if (pico) { c.beginPath(); c.moveTo(f.cx - 13, sy - 70); c.quadraticCurveTo(f.cx - 2, sy - 84, f.cx + 5, sy - 76 - 24 * pico); c.quadraticCurveTo(f.cx + 9, sy - 80, f.cx + 15, sy - 68); c.fillStyle = '#FFF9EF'; c.fill(); }
      }
      if (s.tipo === 'hilo') {
        const k = tramo(q, 0.2, 0.85), N = 90;
        const trazo = () => {
          c.beginPath();
          for (let j = 0; j <= N * k; j++) {
            const v = j / N, on = Math.sin(v * TAU * 4.5);
            const y = conCrema ? lerp(sy + 14, sy - 78, v) : sy + rx * K * 0.78 * (2 * v - 1);
            const w = conCrema ? lerp(84, 15, v) : rx * 0.8 * Math.sqrt(1 - (1.5 * v - 0.75) ** 2);
            c[j ? 'lineTo' : 'moveTo'](f.cx + on * w, y + (conCrema ? (1 - on * on) * 6 : 0));
          }
          c.stroke();
        };
        c.lineCap = c.lineJoin = 'round';
        c.lineWidth = conCrema ? 5 : 3.6; c.strokeStyle = s.color; trazo();
        c.save(); c.translate(-0.8, -1.2); c.lineWidth = 1.1; c.strokeStyle = 'rgba(255,255,255,.45)'; trazo(); c.restore();
      }
      if (s.tipo === 'polvo') {
        c.fillStyle = s.color;
        for (let j = 0; j < 80; j++) {
          const e = tramo(q, 0.2 + azar(j) * 0.45, 0.45 + azar(j) * 0.45);
          if (!e) continue;
          const a = azar(j + 11) * TAU, r = Math.sqrt(azar(j + 31));
          let x = f.cx + Math.cos(a) * r * rx * 0.72, y = sy + Math.sin(a) * r * rx * K * 0.7;
          if (conCrema) { const v = azar(j + 51); y = lerp(sy + 8, sy - 80, v); x = f.cx + (azar(j + 71) * 2 - 1) * lerp(78, 12, v); }
          elipse(c, x, lerp(f.top - 66, y, entra(e)), 1 + azar(j + 5) * 1.3, 0.9 + azar(j + 6)); c.fill();
        }
      }
      if (s.tipo === 'arte') {
        const e = sale(tramo(q, 0.15, 1));
        c.save(); c.translate(f.cx, sy); c.scale(1, K); c.fillStyle = s.color;
        for (let j = 0; j < 4; j++) {
          const w = (62 - j * 13) * e, y = 34 - j * 27;
          c.beginPath(); c.moveTo(0, y + 26 * e); c.bezierCurveTo(-w * 1.25, y + 8, -w, y - 40 * e, 0, y - 6);
          c.bezierCurveTo(w, y - 40 * e, w * 1.25, y + 8, 0, y + 26 * e); c.fill();
          c.lineWidth = 6; c.strokeStyle = '#B9814F'; c.stroke();
        }
        c.restore();
      }
    });
    return conCrema;
  }

  /* ---------- Cristal ---------- */
  function cuerpo(c, f) {
    c.beginPath();
    c.moveTo(f.cx - f.rt, f.top);
    c.lineTo(f.cx - f.rb, f.bot - f.rb * K);
    c.ellipse(f.cx, f.bot - f.rb * K, f.rb, f.rb * K, 0, Math.PI, 0, true);
    c.lineTo(f.cx + f.rt, f.top);
  }

  function cristalTrasero(c, f, taza) {
    elipse(c, f.cx + 8, f.bot - 3, f.rb * 1.32, f.rb * 0.2);
    const gr = c.createRadialGradient(f.cx, 0, 10, f.cx, 0, f.rb * 1.3);
    gr.addColorStop(0, css(NEGRO, 0.42)); gr.addColorStop(1, css(NEGRO, 0));
    c.save(); c.clip(); c.fillStyle = gr; c.fillRect(0, f.bot - 40, ANCHO, 80); c.restore();
    if (taza) {
      const y = lerp(f.top, f.bot, 0.42), x = f.cx + radio(f, y) - 4;
      c.beginPath(); c.moveTo(x + 4, y - 48); c.bezierCurveTo(x + 66, y - 56, x + 62, y + 62, x - 8, y + 54);
      c.lineWidth = 18; c.strokeStyle = 'rgba(80,45,25,.24)'; c.stroke();
      c.lineWidth = 16; c.strokeStyle = 'rgba(255,255,255,.75)'; c.stroke();
      c.lineWidth = 13; c.strokeStyle = 'rgba(160,185,190,.28)'; c.stroke();
      c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,.85)'; c.stroke();
    }
    cuerpo(c, f); c.ellipse(f.cx, f.top, f.rt, f.rt * K, 0, 0, Math.PI, true);
    c.fillStyle = 'rgba(255,255,255,.3)'; c.fill();
    elipse(c, f.cx, f.top, f.rt); c.fillStyle = 'rgba(255,255,255,.16)'; c.fill();
    c.lineWidth = 1.5; c.strokeStyle = 'rgba(80,45,25,.22)'; c.stroke();
  }

  function cristalFrontal(c, f, brillo) {
    c.save();
    cuerpo(c, f); c.ellipse(f.cx, f.top, f.rt, f.rt * K, 0, 0, Math.PI); c.clip();
    const franja = (u0, u1, a) => {
      const y0 = f.top + 26, y1 = f.bot - 26;
      const gr = c.createLinearGradient(0, y0, 0, y1);
      gr.addColorStop(0, css(BLANCO, 0)); gr.addColorStop(0.15, css(BLANCO, a)); gr.addColorStop(0.7, css(BLANCO, a * 0.6)); gr.addColorStop(1, css(BLANCO, 0));
      c.beginPath(); c.moveTo(f.cx + u0 * radio(f, y0), y0); c.lineTo(f.cx + u1 * radio(f, y0), y0);
      c.lineTo(f.cx + u1 * radio(f, y1), y1); c.lineTo(f.cx + u0 * radio(f, y1), y1); c.fillStyle = gr; c.fill();
    };
    franja(-0.88, -0.72, 0.62); franja(-0.67, -0.63, 0.4); franja(0.84, 0.9, 0.5);
    if (brillo > 0 && brillo < 1) {          // destello que cruza al terminar
      const x = lerp(f.cx - f.rt * 2, f.cx + f.rt * 2, suave(brillo));
      const gr = c.createLinearGradient(x - 40, 0, x + 40, 26);
      gr.addColorStop(0, css(BLANCO, 0)); gr.addColorStop(0.5, css(BLANCO, 0.5)); gr.addColorStop(1, css(BLANCO, 0));
      c.fillStyle = gr; c.fillRect(0, 0, ANCHO, ALTO);
    }
    c.restore();
    cuerpo(c, f); c.lineWidth = 3; c.strokeStyle = 'rgba(80,45,25,.16)'; c.stroke();
    c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,255,255,.9)'; c.stroke();
    c.beginPath(); c.ellipse(f.cx, f.bot - 9 - f.rb * K, f.rb - 3, f.rb * K, 0, 0.15, Math.PI - 0.15); c.strokeStyle = 'rgba(255,255,255,.6)'; c.stroke();
    c.beginPath(); c.ellipse(f.cx, f.top, f.rt, f.rt * K, 0, 0, Math.PI);
    c.lineWidth = 5; c.strokeStyle = 'rgba(255,255,255,.75)'; c.stroke();
    c.lineWidth = 1; c.strokeStyle = 'rgba(80,45,25,.3)'; c.stroke();
  }

  /* Letras proyectadas sobre el cilindro: cada una ocupa un arco y se comprime hacia la orilla. */
  function impresion(c, f, giro, frente, detalle) {
    const poner = (txt, centro, arco, y, tam) => {
      const a = ((centro + giro + Math.PI) % TAU + TAU) % TAU - Math.PI;
      if ((Math.cos(a) > 0) !== frente) return;
      const m = Math.PI / 2, pliega = v => frente ? lim(v, -m, m) : v;
      const s0 = Math.sin(pliega(a - arco / 2)), s1 = Math.sin(pliega(a + arco / 2)), r = radio(f, y);
      c.save();
      c.translate(f.cx + r * (s0 + s1) / 2, y + r * K * Math.cos(a));
      c.scale((s1 - s0) / arco * (r * arco / c.measureText(txt).width), 1);
      c.fillText(txt, 0, 0);
      c.restore();
    };
    c.save();
    c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    c.fillStyle = NARANJA; c.globalAlpha = frente ? 0.96 : 0.42;
    c.font = `700 ${f.cuerpo}px Rokkitt, "Rockwell", serif`;
    const y = lerp(f.top, f.bot, 0.66);
    ['9', '1', '1'].forEach((d, j) => poner(d, (j - 1) * 0.86, 0.84, y));
    if (detalle) {
      c.font = `500 ${f.cuerpo * 0.085}px Lexend, sans-serif`;
      [...'enjoy life   drink coffee'].forEach((l, j, t) => l.trim() && poner(l, (j - (t.length - 1) / 2) * 0.096, 0.08, y + f.cuerpo * 0.19));
    }
    c.restore();
  }

  function popote(c, f, sy, q, domo) {
    if (!q) return;
    const dy = -(1 - sale(q)) * 260, yb = lerp(sy, sy + 6, q), yt = f.top - (domo ? 142 : 112);
    c.save(); c.globalAlpha = tramo(q, 0, 0.25);
    c.beginPath(); c.moveTo(f.cx + 12, yb + dy); c.lineTo(f.cx + 40, yt + dy);
    c.lineCap = 'butt'; c.lineWidth = 11; c.strokeStyle = '#1B1412'; c.stroke();
    c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.35)'; c.translate(-2.5, 0); c.stroke();
    c.restore();
  }

  function tapa(c, f, q, domo) {
    if (!q) return;
    const e = sale(q);
    c.save(); c.globalAlpha = tramo(q, 0, 0.35); c.translate(0, -(1 - e) * 110);
    const y = f.top - 3, R = f.rt + 4;
    if (domo) {
      c.beginPath(); c.moveTo(f.cx - R + 1, y - 6);
      c.bezierCurveTo(f.cx - R + 8, y - 74, f.cx - 58, y - 98, f.cx - 26, y - 99);
      c.lineTo(f.cx + 48, y - 99); c.bezierCurveTo(f.cx + 70, y - 94, f.cx + R - 4, y - 70, f.cx + R - 1, y - 6);
      c.fillStyle = 'rgba(255,255,255,.15)'; c.fill();
      c.lineWidth = 3; c.strokeStyle = 'rgba(80,45,25,.14)'; c.stroke();
      c.lineWidth = 1.6; c.strokeStyle = 'rgba(255,255,255,.9)'; c.stroke();
      c.beginPath(); c.moveTo(f.cx - R + 20, y - 24); c.quadraticCurveTo(f.cx - R + 26, y - 66, f.cx - 58, y - 84);
      c.lineWidth = 6; c.lineCap = 'round'; c.strokeStyle = 'rgba(255,255,255,.7)'; c.stroke();
    } else {
      elipse(c, f.cx, y - 8, R - 1); c.fillStyle = 'rgba(255,255,255,.3)'; c.fill();
      c.lineWidth = 1.6; c.strokeStyle = 'rgba(255,255,255,.95)'; c.stroke();
      elipse(c, f.cx, y - 11, R - 18); c.lineWidth = 1; c.strokeStyle = 'rgba(80,45,25,.2)'; c.stroke();
    }
    c.beginPath(); c.moveTo(f.cx - R, y - 6); c.lineTo(f.cx - R, y + 5);
    c.ellipse(f.cx, y + 5, R, R * K, 0, Math.PI, 0, true); c.lineTo(f.cx + R, y - 6);
    c.ellipse(f.cx, y - 6, R, R * K, 0, 0, Math.PI);
    c.fillStyle = 'rgba(255,255,255,.55)'; c.fill();
    c.lineWidth = 1.2; c.strokeStyle = 'rgba(80,45,25,.26)'; c.stroke();
    c.restore();
  }

  /* ---------- Utensilios: el pico está en (0,0) y ahí giran ---------- */
  const acero = c => { const g = c.createLinearGradient(0, 0, 84, 0); [['0', '#F7F6F3'], ['.25', '#B4B5B3'], ['.5', '#EDECE8'], ['1', '#85878A']].forEach(([o, k]) => g.addColorStop(+o, k)); return g; };
  const contorno = c => { c.lineWidth = 1.5; c.strokeStyle = 'rgba(50,25,12,.35)'; c.stroke(); };
  const P = d => new Path2D(d);
  const UTIL = {
    jarra(c, col) {
      const cuerpo = P('M0 0L12 12C5 42 3 70 4 96Q5 106 16 106H70Q81 106 81 96C83 64 78 36 76 4Z');
      c.lineWidth = 9; c.lineCap = 'round'; c.strokeStyle = '#9B9D9E'; c.stroke(P('M79 24C116 18 114 88 82 82'));
      c.fillStyle = acero(c); c.fill(cuerpo); c.lineWidth = 1.5; c.strokeStyle = 'rgba(50,25,12,.35)'; c.stroke(cuerpo);
      c.fillStyle = col; c.fill(P('M2 1L14 13Q44 20 75 9L76 4Z'));
    },
    shot(c, col, q) {
      const v = P('M0 0L6 50Q7 58 15 58H39Q47 58 48 50L54 0Z');
      c.fillStyle = 'rgba(255,255,255,.4)'; c.fill(v);
      c.save(); c.clip(v); c.fillStyle = col; c.fillRect(-4, lerp(8, 62, q), 64, 60); c.fillStyle = '#C58A4A'; c.fillRect(-4, lerp(8, 62, q), 64, 5); c.restore();
      c.lineWidth = 2.4; c.strokeStyle = 'rgba(255,255,255,.95)'; c.stroke(v); c.lineWidth = 1; c.strokeStyle = 'rgba(50,25,12,.4)'; c.stroke(v);
    },
    bowl(c, col) {
      const v = P('M0 0C4 44 32 62 60 62C88 62 116 44 120 0Z');
      c.fillStyle = '#EFE4D2'; c.fill(v); c.fillStyle = '#D9C8AE'; c.fill(P('M42 60H78L74 70H46Z'));
      c.fillStyle = 'rgba(80,45,25,.12)'; c.fill(P('M70 61C98 58 116 40 120 0H104C102 34 90 52 70 61Z'));
      c.fillStyle = col; c.fill(P('M1 1C30 14 90 14 119 1L118 8C90 22 30 22 3 9Z')); c.lineWidth = 1.5; c.strokeStyle = 'rgba(50,25,12,.35)'; c.stroke(v);
    },
    refresco(c) {
      const v = P('M0 0H20V28C31 38 36 46 36 62V122Q36 130 28 130H-8Q-16 130 -16 122V62C-16 46 -11 38 0 28Z');
      c.fillStyle = 'rgba(214,232,228,.72)'; c.fill(v); c.fillStyle = '#A8371D'; c.fillRect(-16, 66, 52, 38);
      c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(-9, 58, 5, 64); c.lineWidth = 1.5; c.strokeStyle = 'rgba(50,25,12,.35)'; c.stroke(v);
    },
    licuadora(c, col, q) {
      const v = P('M0 0L14 12L20 116Q21 126 31 126H75Q85 126 86 116L96 4Z');
      c.lineWidth = 9; c.strokeStyle = '#2A201C'; c.stroke(P('M94 24C128 24 122 96 89 94'));
      c.fillStyle = 'rgba(255,255,255,.4)'; c.fill(v);
      c.save(); c.clip(v); c.fillStyle = col; c.fillRect(0, lerp(4, 104, q), 110, 130); c.restore();
      c.fillStyle = '#2A201C'; c.fill(P('M20 116Q21 126 31 126H75Q85 126 86 116Z'));
      c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.9)'; c.stroke(v); c.lineWidth = 1; c.strokeStyle = 'rgba(50,25,12,.4)'; c.stroke(v);
    },
    botella(c, col) {
      c.beginPath(); c.roundRect(-25, -136, 50, 104, [16, 16, 8, 8]); c.fillStyle = 'rgba(255,255,255,.75)'; c.fill();
      c.beginPath(); c.roundRect(-21, -112, 42, 78, 6); c.fillStyle = col; c.fill();
      c.beginPath(); c.roundRect(-25, -136, 50, 104, [16, 16, 8, 8]); contorno(c);
      c.fillStyle = '#A8371D'; c.fill(P('M-20 -34H20L16 -22H9L3 0H-3L-9 -22H-16Z'));
      c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(-16, -122, 5, 74);
    },
    sifon(c) {
      c.save(); c.translate(-26, 0); c.beginPath(); c.roundRect(0, -152, 52, 104, [22, 22, 6, 6]); c.fillStyle = acero(c); c.fill(); contorno(c); c.restore();
      c.fillStyle = '#A8371D'; c.fill(P('M-26 -52H26V-36H12L6 -20H-6L-12 -36H-26Z')); c.fill(P('M20 -50L52 -66L56 -58L26 -40Z'));
      c.fillStyle = '#F7F2EA'; c.fill(P('M-6 -20H6L4 0H-4Z'));
    },
    salero(c, col) {
      c.beginPath(); c.roundRect(-23, -84, 46, 70, [12, 12, 2, 2]); c.fillStyle = 'rgba(255,255,255,.7)'; c.fill();
      c.beginPath(); c.roundRect(-19, -62, 38, 46, 3); c.fillStyle = col; c.fill();
      c.save(); c.translate(-25, 0); c.beginPath(); c.roundRect(0, -18, 50, 17, [2, 2, 12, 12]); c.fillStyle = acero(c); c.fill(); contorno(c); c.restore();
    },
  };
  const HACIA_ABAJO = { pared: 'botella', hilo: 'botella', crema: 'sifon', polvo: 'salero' };
  const GROSOR = { jarra: 11, shot: 6, bowl: 9, botella: 5, refresco: 9, licuadora: 19 };

  function utensilios(c, g, p, T, L, parte) {
    const { f } = g, sy = yDe(f, L.nivel);
    g.pasos.forEach((s, i) => {
      const q = p[i], util = s.con || HACIA_ABAJO[s.tipo];
      if (!util || q <= 0 || q >= 1) return;
      const dentro = sale(tramo(q, 0.1, 0.24)), fuera = entra(tramo(q, 0.85, 0.97)), invertido = util === 'botella' || !s.con;
      let x = f.cx + 10, y = f.top - (s.tipo === 'crema' ? 88 : 58);
      if (s.tipo === 'hilo') { x += Math.sin(tramo(q, 0.2, 0.85) * TAU * 4.5) * 34; y -= 34; }
      if (s.tipo === 'crema') x += Math.sin(T * 7) * 16 * (1 - q);
      if (s.tipo === 'pared') x += Math.sin(tramo(q, 0.18, 0.88) * TAU * 3.4 + 0.6) * 54;
      if (s.tipo === 'polvo') { x += Math.sin(T * 26) * 5; y -= 24; }

      if (parte === 'chorro') {
        if (s.tipo === 'polvo' || s.tipo === 'pared') return;
        const y1 = s.tipo === 'vierte' ? sy + 3 : s.tipo === 'crema' ? sy - 60 * tramo(q, 0.2, 0.85) : sy - 40;
        const cab = lerp(y, y1, entra(tramo(q, 0.2, 0.29))), cola = lerp(y, y1, entra(tramo(q, 0.8, 0.9)));
        if (cab <= y || cola >= y1) return;
        const w = (s.tipo === 'crema' ? 15 : s.tipo === 'hilo' ? 3 : GROSOR[util]) * (0.94 + Math.sin(T * 19) * 0.06);
        const N = 10, borde = lado => j => { const v = j / N, yy = lerp(cola, cab, v); return [x - 4 * v + Math.sin(yy * 0.06 - T * 15) * 0.9 + lado * w / 2 * lerp(1, 0.66, v), yy]; };
        c.beginPath();
        for (let j = 0; j <= N; j++) c.lineTo(...borde(-1)(j));
        for (let j = N; j >= 0; j--) c.lineTo(...borde(1)(j));
        const col = rgb(s.color), gr = c.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
        gr.addColorStop(0, css(mezcla(col, NEGRO, 0.12), s.a ?? 1)); gr.addColorStop(0.35, css(mezcla(col, BLANCO, 0.35), s.a ?? 1)); gr.addColorStop(1, css(col, s.a ?? 1));
        c.fillStyle = gr; c.fill();
        if (s.tipo === 'vierte' && cab >= y1) {   // salpicadura corta
          c.fillStyle = css(col, 0.9);
          for (let j = 0; j < 5; j++) {
            const v = (T * 2.4 + j / 5) % 1;
            elipse(c, x - 4 + (j - 2) * 9 * v, y1 - Math.sin(v * Math.PI) * (9 + 7 * azar(j)), 2 * (1 - v * 0.6), 2 * (1 - v * 0.6)); c.fill();
          }
        }
        return;
      }
      const inclina = suave(tramo(q, 0.13, 0.27)) - suave(tramo(q, 0.78, 0.9)), lejos = (1 - dentro) + fuera;
      c.save();
      c.globalAlpha = dentro * (1 - fuera);
      // Sin inclinar cuelga por debajo del pico: se levanta para no tapar el borde del vaso.
      c.translate(x + lejos * (invertido ? 24 : 80), y - lejos * 40 - (invertido ? 0 : (1 - inclina) * 84));
      c.rotate(invertido ? 0.1 : -1.22 * inclina);
      UTIL[util](c, s.color, tramo(q, 0.24, 0.84));
      c.restore();
    });
  }

  function vapor(c, f, sy, T, a) {
    c.lineCap = 'round';
    for (let j = 0; j < 3; j++) {
      const x = f.cx - 34 + j * 34, y0 = sy - 24, gr = c.createLinearGradient(0, y0, 0, y0 - 110);
      gr.addColorStop(0, css(BLANCO, 0)); gr.addColorStop(0.4, css(BLANCO, 0.5 * a)); gr.addColorStop(1, css(BLANCO, 0));
      c.beginPath();
      for (let k = 0; k <= 20; k++) c.lineTo(x + Math.sin(k * 0.42 + T * 1.8 + j * 2) * (3 + k * 0.5), y0 - k * 5.5);
      c.lineWidth = 9; c.strokeStyle = gr; c.stroke();
    }
  }

  /* ---------- Cuadro completo ---------- */
  function dibujar(c, g, T, detalle = true) {
    const { f, bebida } = g, p = g.pasos.map(s => tramo(T, s.t0, s.t0 + s.d));
    const L = capas(g, p), sy = yDe(f, L.nivel), frio = bebida.forma === 'frio', domo = bebida.tapa === 'domo';
    const fin = p[p.length - 1], giro = Math.PI * (1 - suave(tramo(fin, 0.3, 0.95)));
    let oleaje = 0;
    g.pasos.forEach((s, i) => {
      if (s.tipo === 'vierte') oleaje += Math.sin(tramo(p[i], 0.26, 1) * Math.PI) * 3.4;
      if (s.tipo === 'cae' && L.nivel > 0) oleaje += Math.sin(tramo(p[i], 0.35, 1) * Math.PI) * 2;
    });

    c.save();
    c.translate(f.cx, f.bot); c.scale(f.zoom, f.zoom); c.translate(-f.cx, -f.bot);
    cristalTrasero(c, f, !frio);
    impresion(c, f, giro, false, false);
    pared(c, g, p, L, false);
    if (L.nivel > 0.002) liquido(c, g, p, T, L, oleaje);
    solidos(c, g, p, L, false);
    pared(c, g, p, L, true);
    cubierta(c, g, p, L, T);
    solidos(c, g, p, L, true);
    if (frio) popote(c, f, domo ? sy - 60 : sy, tramo(fin, 0.22, 0.6), domo);
    else vapor(c, f, sy, T, tramo(fin, 0, 0.6));
    utensilios(c, g, p, T, L, 'chorro');
    impresion(c, f, giro, true, detalle);
    cristalFrontal(c, f, tramo(fin, 0.45, 1));
    if (frio) tapa(c, f, tramo(fin, 0, 0.38), domo);
    utensilios(c, g, p, T, L, 'util');
    c.restore();
  }

  const quieto = matchMedia('(prefers-reduced-motion: reduce)');

  class Vaso {
    #pedido = 0; #antes = 0; #paso = null; #observa;
    constructor(canvas, bebida, { alCambiarPaso } = {}) {
      this.canvas = canvas; this.alCambiarPaso = alCambiarPaso;
      this.guion = crearGuion(bebida); this.T = 0;
      this.preparar();
      this.#observa = new ResizeObserver(() => this.ajustar());
      this.#observa.observe(canvas);
      this.ajustar();
    }
    /* preparar, ajustar y cuadro son lo único que cambia en la versión 3D (vaso3d.js). */
    preparar() { this.ctx = this.canvas.getContext('2d'); }
    ajustar() {
      const dpr = Math.min(devicePixelRatio || 1, 2), w = Math.round(this.canvas.clientWidth * dpr);
      if (!w) return;
      this.canvas.width = w; this.canvas.height = Math.round(w * ALTO / ANCHO);
      this.pintar();
    }
    cuadro() {
      const c = this.ctx, e = this.canvas.width / ANCHO;
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.canvas.width, this.canvas.height); c.setTransform(e, 0, 0, e, 0, 0);
      dibujar(c, this.guion, this.T);
    }
    pintar() {
      this.cuadro();
      let n = -1;
      this.guion.pasos.forEach((s, i) => { if (this.T >= s.t0 + 0.05) n = i; });
      if (this.T >= this.guion.total) n = this.guion.pasos.length;
      if (n !== this.#paso) { this.#paso = n; this.alCambiarPaso?.(n); }
    }
    reproducir(desde = 0) {
      this.pausar();
      if (quieto.matches) return this.terminar();
      this.T = desde; this.#antes = 0;
      const tic = ahora => {
        // El tope evita un salto si la pestaña estuvo oculta.
        this.T += this.#antes ? Math.min((ahora - this.#antes) / 1000, 0.05) : 0;
        this.#antes = ahora;
        this.pintar();
        this.#pedido = this.T < this.guion.total ? requestAnimationFrame(tic) : 0;
      };
      this.#pedido = requestAnimationFrame(tic);
    }
    /* Con movimiento reducido no anima: muestra el vaso tal como queda al completar ese paso. */
    irA(i) {
      const s = this.guion.pasos[i];
      if (!quieto.matches) return this.reproducir(s.t0 + 0.05);
      this.T = s.t0 + s.d; this.pintar();
      this.#paso = i; this.alCambiarPaso?.(i);   // los pasos se traslapan: marca el que se tocó
    }
    pausar() { cancelAnimationFrame(this.#pedido); this.#pedido = 0; }
    terminar() { this.pausar(); this.T = this.guion.total; this.pintar(); }
    destruir() { this.pausar(); this.#observa.disconnect(); }

    /* Miniatura fija para la repisa: recorta el aire de arriba. */
    static miniatura(canvas, bebida) {
      const taza = bebida.forma === 'taza', X = taza ? 106 : 78, Y = 42, W = 244, H = 522, dpr = Math.min(devicePixelRatio || 1, 2), w = Math.round((canvas.clientWidth || 120) * dpr);
      canvas.width = w; canvas.height = Math.round(w * H / W);
      const c = canvas.getContext('2d'), e = w / W, g = crearGuion(bebida);
      if (taza) g.f = { ...g.f, zoom: 1 };     // a su tamaño real junto a los vasos, y con el asa completa
      c.setTransform(e, 0, 0, e, -X * e, -Y * e);
      dibujar(c, g, g.total, false);
    }
  }
  globalThis.Vaso = Vaso;
})();
