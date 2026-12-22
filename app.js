/* Une los datos (recetas.js) con el vaso (vaso.js, o vaso3d.js si la bebida tiene tresD). La ficha abierta vive en el hash,
   así el botón Atrás del celular la cierra y cada bebida tiene su propio enlace. */
(() => {
  const $ = s => document.querySelector(s);
  const bebidas = MENU.flatMap(m => m.bebidas);
  const ficha = $('#ficha');

  $('.tablillas').innerHTML = MENU.map(m => `<a href="#${m.id}">${m.titulo}</a>`).join('');
  $('#secciones').innerHTML = MENU.map(m => `
    <section class="repisa ${m.muro}" id="${m.id}">
      <h2>${m.titulo}</h2>
      <ul>${m.bebidas.map(b => `
        <li><a href="#${b.id}">
          <canvas data-id="${b.id}" width="244" height="522"></canvas>
          <span class="rotulo"><span class="nombre">${b.nombre}</span><span class="precio">$${b.precio}</span></span>
        </a></li>`).join('')}
      </ul>
    </section>`).join('');
  $('.tarjeta ol').innerHTML = Array.from({ length: 10 }, (_, i) => `<li>${i === 9 ? 'Café gratis' : ''}</li>`).join('');

  const miniaturas = () => document.querySelectorAll('canvas[data-id]')
    .forEach(c => Vaso.miniatura(c, bebidas.find(b => b.id === c.dataset.id)));

  /* Horario tomado de su bio. Índice = getDay(). */
  const HORAS = [[11, 20], [9, 21], [9, 21], [9, 21], [9, 21], [9, 21], [10, 21]];
  const hora12 = h => `${h % 12 || 12}:00\u00a0${h < 12 ? 'a.m.' : 'p.m.'}`;
  const ahora = new Date(), [abre, cierra] = HORAS[ahora.getDay()], h = ahora.getHours();
  $('#horario').textContent = h >= abre && h < cierra ? `Abierto hasta las ${hora12(cierra)}`
    : h < abre ? `Abrimos hoy a las ${hora12(abre)}` : `Abrimos mañana a las ${hora12(HORAS[(ahora.getDay() + 1) % 7][0])}`;

  /* Ficha */
  let vaso = null, portada = null, turno = 0;
  /* Lienzo nuevo en cada bebida: un canvas que ya dibujó en 2D no puede pasar a 3D, ni al revés. */
  function lienzo(tres) {
    const viejo = $('#vaso-ficha'), c = viejo.cloneNode();
    c.removeAttribute('style'); c.classList.toggle('tres', tres); viejo.replaceWith(c);
    return c;
  }
  /* El 3D se descarga hasta que alguien abre una de esas bebidas. Si falla o tarda, entra la versión 2D. */
  async function servir(b, opciones) {
    const mio = ++turno, estado = $('#f-estado');
    vaso?.destruir(); vaso = null; estado.textContent = '';
    let c = lienzo(false);
    if (b.tresD) {
      estado.textContent = 'Preparando la barra…';
      try {
        const Vaso3D = await Promise.race([cargarVaso3D(b.forma), new Promise((_, no) => setTimeout(no, 6000, new Error('El 3D tardó demasiado')))]);
        if (mio !== turno) return;
        vaso = new Vaso3D(lienzo(true), b, opciones);
      } catch (e) {
        if (mio !== turno) return;
        console.warn(e); c = lienzo(false);
      }
      estado.textContent = vaso ? 'Arrastra la bebida para verla por todos lados.' : '';
    }
    vaso ??= new Vaso(c, b, opciones);
    vaso.reproducir();
  }
  function abrir(b) {
    const i = bebidas.indexOf(b), sig = bebidas[(i + 1) % bebidas.length];
    $('#f-nombre').textContent = b.nombre;
    $('#f-precio').textContent = `$${b.precio}`;
    $('#f-nota').textContent = b.nota;
    $('#f-sig').textContent = `Sigue: ${sig.nombre}`;
    $('#f-sig').href = `#${sig.id}`;
    $('#vaso-ficha').setAttribute('aria-label', `${b.nombre}: ${b.pasos.map(s => s.nombre.toLowerCase()).join(', ')}`);
    $('#f-pasos').innerHTML = b.pasos.map(s => `
      <li><button type="button"><i style="background:${s.color}"></i><span>${s.nombre}</span><small>${s.cant}</small></button></li>`).join('');
    const filas = [...$('#f-pasos').children];
    filas.forEach((li, n) => li.firstElementChild.onclick = () => vaso?.irA(n));

    if (!ficha.open) ficha.showModal();
    ficha.scrollTop = 0;
    $('#f-nombre').focus({ preventScroll: true });
    portada?.terminar();
    servir(b, {
      alCambiarPaso: n => filas.forEach((li, j) => {
        li.className = j < n ? 'listo' : j === n ? 'activo' : '';
        j === n ? li.setAttribute('aria-current', 'step') : li.removeAttribute('aria-current');
      }),
    });
  }

  let entroDesdeElMenu = false;
  function ruta() {
    const b = bebidas.find(x => x.id === location.hash.slice(1));
    if (b) abrir(b);
    else if (ficha.open) ficha.close();
  }
  function cerrar() {
    if (entroDesdeElMenu) history.back();
    else { history.replaceState(null, '', location.pathname + location.search); ruta(); }
  }
  $('main').addEventListener('click', e => { if (e.target.closest('a')) entroDesdeElMenu = true; });
  $('#f-sig').addEventListener('click', e => { e.preventDefault(); location.replace(e.currentTarget.href); });
  $('#repetir').onclick = () => vaso?.reproducir();
  $('.cerrar').onclick = cerrar;
  ficha.addEventListener('cancel', e => { e.preventDefault(); cerrar(); });
  ficha.addEventListener('close', () => { turno++; vaso?.destruir(); vaso = null; });
  addEventListener('hashchange', ruta);

  /* Categoría visible en la barra */
  const espia = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    document.querySelectorAll('.tablillas a').forEach(a => {
      const si = a.hash === `#${e.target.id}`;
      a.toggleAttribute('aria-current', si);
      if (si) a.parentElement.scrollTo({ left: a.offsetLeft - 16, behavior: 'smooth' });
    });
  }), { rootMargin: '-45% 0px -50%' });
  document.querySelectorAll('.repisa').forEach(s => espia.observe(s));

  let ancho = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== ancho) { ancho = innerWidth; miniaturas(); } });

  /* El 911 del vaso usa la tipografía de la página: hay que esperarla (o seguir sin ella si falla). */
  const fuentes = Promise.all(['700 80px Rokkitt', '500 12px Lexend'].map(f => document.fonts.load(f, '911')));
  Promise.race([fuentes, new Promise(r => setTimeout(r, 2500))]).catch(() => {}).then(() => {
    miniaturas();
    portada = new Vaso($('#vaso-portada'), bebidas.find(b => b.id === 'caramel-macchiato'));
    ruta();
    if (!ficha.open) portada.reproducir(); else portada.terminar();
  });
  fuentes.then(miniaturas, () => {});
})();
