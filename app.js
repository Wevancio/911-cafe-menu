/* Une los datos (recetas.js), el pedido (pedido.js) y el vaso (vaso.js, o vaso3d.js si la bebida tiene tresD). La ficha abierta vive en el hash,
   así el botón Atrás del celular la cierra y cada bebida tiene su propio enlace. */
(() => {
  const $ = s => document.querySelector(s);
  const bebidas = MENU.flatMap(m => m.bebidas);
  const ficha = $('#ficha'), cajon = $('#pedido'), { pesos } = Pedido;
  const guarda = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin almacenamiento, el pedido dura lo que la visita */ } };
  const lee = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  let lineas = Pedido.limpia(lee('911-pedido'));

  const sabor = b => b.nota.split('. ')[0].replace(/\.$/, '');   // la nota dice primero a qué sabe

  const imagen = (b, extra = '') => b.foto
    ? `<img src="fotos/${b.id}.webp" class="${b.forma}" alt="" width="304" height="541" ${extra}>`
    : `<canvas data-id="${b.id}" class="${b.forma}" width="244" height="522" aria-hidden="true"></canvas>`;

  $('.categorias').innerHTML = MENU.map(m => `<a href="#${m.id}">${m.titulo}</a>`).join('');
  $('#secciones').innerHTML = MENU.map(m => `
    <section class="repisa" id="${m.id}">
      <h2>${m.titulo}</h2>
      <ul>${m.bebidas.map(b => `
        <li><a href="#${b.id}">
          <span class="foto">${imagen(b, 'loading="lazy"')}</span>
          <span class="rotulo"><span class="nombre">${b.nombre}</span><span class="sabor">${sabor(b)}</span><span class="precio">${pesos(b.precio)}</span></span>
        </a><button type="button" class="mas" data-suma="${b.id}"></button></li>`).join('')}
      </ul>
    </section>`).join('');

  const miniaturas = (donde = 'body') => document.querySelectorAll(`${donde} canvas[data-id]`)
    .forEach(c => Vaso.miniatura(c, bebidas.find(b => b.id === c.dataset.id)));

  $('#horario').textContent = Pedido.estado(new Date());

  /* Pedido */
  const nombre = l => Pedido.productos.get(l.id).nombre;
  const CREPA = '<svg viewBox="0 0 60 60" aria-hidden="true"><path d="M3 22C4 9 24 3 40 7 52 10 58 18 57 25L24 57C20 59 17 57 16 53Z" fill="#D99A50"/><path d="M3 22C4 9 24 3 40 7 48 9 53 13 55 18 44 15 32 20 27 30L19 56C17 56 16 55 16 53Z" fill="#F3CF93"/><path d="M27 30C32 20 44 15 55 18" fill="none" stroke="#B9783A" stroke-width="1.6"/><g fill="#C98A45"><circle cx="15" cy="20" r="2"/><circle cx="27" cy="13" r="1.6"/><circle cx="17" cy="35" r="1.7"/><circle cx="41" cy="30" r="1.8"/></g><path d="M8 25L22 10 18 33 35 9 26 44 47 12 34 44 54 21" fill="none" stroke="#3E1F14" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/></svg>';
  const dibujo = id => { const b = bebidas.find(x => x.id === id); return b ? imagen(b) : CREPA; };

  function pintarPedido() {
    const n = Pedido.piezas(lineas), total = pesos(Pedido.total(lineas));
    guarda('911-pedido', lineas);
    document.querySelectorAll('[data-suma]').forEach(b => {
      const id = b.dataset.suma, lleva = Pedido.piezas(lineas.filter(l => l.id === id));
      b.textContent = lleva || '+'; b.classList.toggle('lleva', lleva > 0);
      b.setAttribute('aria-label', `Agregar ${Pedido.productos.get(id).nombre}${lleva ? `, llevas ${lleva}` : ''}`);
    });
    $('#barra-pedido').hidden = !n;
    $('#b-piezas').textContent = n; $('#b-total').textContent = total;
    $('#p-total').textContent = total;
    $('#p-vacio').hidden = !!n; $('#p-lleno').hidden = !n;
    pintarRepite();
    if (!cajon.open) return;
    // Al repintar, el foco se queda en el mismo botón para seguir con teclado.
    const foco = document.activeElement?.dataset?.foco;
    $('#p-lineas').innerHTML = lineas.map((l, i) => `<li>${dibujo(l.id)}
      <div><b>${nombre(l)}</b><small>${Pedido.detalle(l)}</small></div>
      <span class="precio">${pesos(Pedido.unitario(l) * l.cant)}</span>
      ${Pedido.productos.get(l.id).pasos ? `<a href="#${l.id}" data-edita="${i}">Cambiar</a>` : ''}
      <span class="cuenta" role="group" aria-label="Cantidad de ${nombre(l)}"><button type="button" data-mueve="-1" data-i="${i}" data-foco="-${i}" aria-label="${l.cant > 1 ? 'Uno menos' : `Quitar ${nombre(l)}`}">−</button><output>${l.cant}</output><button type="button" data-mueve="1" data-i="${i}" data-foco="+${i}" aria-label="Uno más">+</button></span></li>`).join('');
    $('#p-acompana').innerHTML = ACOMPANA.filter(p => !lineas.some(l => l.id === p.id)).map(p => `<li>${dibujo(p.id)}
      <div><b>¿Una ${p.nombre.toLowerCase()} para acompañar?</b><small>${p.nota}</small></div>
      <button type="button" class="boton claro" data-acompana="${p.id}" aria-label="Agregar ${p.nombre}, ${pesos(p.precio)}">+ ${pesos(p.precio)}</button></li>`).join('');
    miniaturas('#p-lineas');
    if (foco) (document.querySelector(`[data-foco="${foco}"]`) ?? $('#p-titulo')).focus({ preventScroll: true });
  }
  function agregar(l, donde) {
    if (donde === null) lineas = Pedido.limpia([...lineas, l]);
    else lineas = Pedido.limpia(lineas.map((x, i) => i === donde ? l : x));
    $('#p-enviado').hidden = true;
    pintarPedido();
    $('#aviso').textContent = `${nombre(l)} en tu pedido. Total ${pesos(Pedido.total(lineas))}.`;
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) $('#barra-pedido').animate([{ translate: '0 0' }, { translate: '0 -7px' }, { translate: '0 0' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.3,1)' });
  }
  function pintarRepite() {
    const ultimo = Pedido.limpia(lee('911-ultimo'));
    $('#repite').hidden = !ultimo.length || lineas.length > 0;
    $('#repite').textContent = ultimo.length ? `Lo mismo de la otra vez, ${pesos(Pedido.total(ultimo))}` : '';
    $('#repite').onclick = () => { lineas = ultimo; pintarPedido(); ir('pedido'); };
  }
  function abrirPedido() {
    $('#p-enviado').hidden = true;
    $('#comanda [name=nombre]').value ||= lee('911-nombre') ?? '';
    $('#comanda [name=hora]').innerHTML = Pedido.turnos(new Date()).map(t => `<option value="${t}">${t[0].toUpperCase() + t.slice(1)}</option>`).join('');
    cajon.showModal(); cajon.scrollTop = 0;
    pintarPedido();
    $('#p-titulo').focus({ preventScroll: true });
  }
  $('#p-nota').textContent = WHATSAPP ? '' : 'Es una demo: eliges a quién mandarlo y no le llega a la cafetería.';
  $('#secciones').addEventListener('click', e => { const id = e.target.closest('[data-suma]')?.dataset.suma; if (id) agregar(Pedido.linea(id), null); });
  $('#comanda').addEventListener('click', e => {
    const b = e.target.closest('[data-mueve], [data-acompana], [data-edita]');
    if (!b) return;
    if (b.dataset.edita) { editando = +b.dataset.edita; return; }
    if (b.dataset.acompana) { agregar(Pedido.linea(b.dataset.acompana), null); return $('#p-titulo').focus({ preventScroll: true }); }
    const l = lineas[b.dataset.i];
    l.cant = Math.min(20, l.cant + +b.dataset.mueve);
    lineas = lineas.filter(x => x.cant);
    $('#p-enviado').hidden = true;
    pintarPedido();
    $('#aviso').textContent = `Total ${pesos(Pedido.total(lineas))}`;
  });
  $('#comanda').onsubmit = e => {
    e.preventDefault();
    const quien = e.target.nombre.value.trim();
    if (!quien) { e.target.nombre.value = ''; return e.target.reportValidity(); }
    guarda('911-nombre', quien); guarda('911-ultimo', lineas);
    open(Pedido.enlace(Pedido.mensaje(lineas, quien, e.target.hora.value)), '_blank', 'noopener');
    $('#p-enviado').hidden = false;
  };
  $('#p-otro').onclick = () => { lineas = []; pintarPedido(); cerrar(); };
  $('#p-menu').onclick = e => { e.preventDefault(); cerrar(); };

  /* Ficha */
  let elegido = null, editando = null;
  /* Leche, extras y cantidad de la bebida abierta. Si viene del pedido, guarda los cambios en su línea. */
  function gusto(b) {
    const { leches, extras } = Pedido.productos.get(b.id), donde = lineas[editando]?.id === b.id ? editando : null;
    editando = null;
    const l = elegido = donde === null ? Pedido.linea(b.id) : structuredClone(lineas[donde]);
    const chip = (tipo, name, valor, texto, precio, si) => `<label><input type="${tipo}" name="${name}" value="${valor}"${si ? ' checked' : ''}><span>${texto}${precio ? ` <b>+${pesos(precio)}</b>` : ''}</span></label>`;
    $('#f-gusto').innerHTML = (leches.length ? `<fieldset><legend>Leche</legend>${leches.map(([n, p]) => chip('radio', 'leche', n, n[0].toUpperCase() + n.slice(1), p, l.leche === n)).join('')}</fieldset>` : '')
      + (extras.length ? `<fieldset><legend>Extras</legend>${extras.map(e => chip('checkbox', 'extra', e, ...EXTRAS[e], l.extras.includes(e))).join('')}</fieldset>` : '');
    const cuenta = () => {
      $('#f-cant').textContent = l.cant; $('#f-menos').disabled = l.cant < 2; $('#f-mas').disabled = l.cant > 19;
      $('#f-agregar').textContent = `${donde === null ? 'Agregar' : 'Guardar'} ${pesos(Pedido.unitario(l) * l.cant)}`;
    };
    $('#f-gusto').onchange = () => {
      const d = new FormData($('#f-gusto'));
      l.leche = d.get('leche'); l.extras = d.getAll('extra'); cuenta();
    };
    $('#f-gusto').onsubmit = e => e.preventDefault();
    $('#f-menos').onclick = () => { l.cant--; cuenta(); };
    $('#f-mas').onclick = () => { l.cant++; cuenta(); };
    $('#f-agregar').onclick = () => { agregar(l, donde); cerrar(); };
    cuenta();
  }
  let vaso = null, turno = 0;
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
      estado.textContent = vaso ? 'Arrástrala para verla por todos lados' : '';
    }
    vaso ??= new Vaso(c, b, opciones);
    vaso.reproducir();
    return vaso;
  }
  function abrir(b) {
    $('#f-nombre').textContent = b.nombre;
    $('#f-precio').textContent = pesos(b.precio);
    $('#f-nota').textContent = b.nota;
    $('#vaso-ficha').setAttribute('aria-label', `${b.nombre}: ${b.pasos.map(s => s.nombre.toLowerCase()).join(', ')}`);
    $('#f-pasos').innerHTML = b.pasos.map(s => `
      <li><button type="button"><i style="background:${s.color}"></i><span>${s.nombre}</span><small>${s.cant}</small></button></li>`).join('');
    const filas = [...$('#f-pasos').children];
    gusto(b);

    if (!ficha.open) ficha.showModal();
    ficha.scrollTop = 0;
    $('#f-nombre').focus({ preventScroll: true });
    /* Con foto, la ficha abre con ella y la preparación empieza cuando la piden */
    const escena = $('.escena'), preparar = () => { escena.classList.remove('con-foto'); return servir(b, opciones); };
    const opciones = {
      alCambiarPaso: n => {
        $('#f-paso').textContent = b.pasos[n] ? `${b.pasos[n].nombre}, ${b.pasos[n].cant}` : '';
        filas.forEach((li, j) => {
          li.className = j < n ? 'listo' : j === n ? 'activo' : '';
          j === n ? li.setAttribute('aria-current', 'step') : li.removeAttribute('aria-current');
        });
      },
    };
    filas.forEach((li, n) => li.firstElementChild.onclick = async () => (vaso ?? await preparar())?.irA(n));
    escena.classList.toggle('con-foto', !!b.foto);
    if (!b.foto) return preparar();
    turno++; vaso?.destruir(); vaso = null;
    $('#f-paso').textContent = $('#f-estado').textContent = '';
    $('#f-foto').src = `fotos/${b.id}.webp`; $('#f-foto').alt = b.nombre;
    $('#ver').onclick = () => { preparar(); $('#repetir').focus({ preventScroll: true }); };
  }

  /* Cada paso hacia una ficha o el pedido queda marcado en el historial: así "cerrar" regresa a donde
     estaba el cliente y, si llegó por un enlace directo, lo deja en el menú. */
  function ruta() {
    const id = location.hash.slice(1), b = bebidas.find(x => x.id === id);
    if (id !== 'pedido' && cajon.open) cajon.close();
    if (b) abrir(b);
    else if (ficha.open) ficha.close();
    if (id === 'pedido' && !cajon.open) abrirPedido();
  }
  function ir(id) { history.pushState({ interno: true }, '', `#${id}`); ruta(); }
  function cerrar() {
    if (history.state?.interno) history.back();
    else { history.replaceState(null, '', location.pathname + location.search); ruta(); }
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]'), id = a?.hash.slice(1);
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || !(id === 'pedido' || bebidas.some(b => b.id === id))) return;
    e.preventDefault();
    ir(id);
  });
  $('#repetir').onclick = () => vaso?.reproducir();
  document.querySelectorAll('.cerrar').forEach(b => { b.onclick = cerrar; });
  for (const d of [ficha, cajon]) d.addEventListener('cancel', e => { e.preventDefault(); cerrar(); });
  ficha.addEventListener('close', () => { turno++; vaso?.destruir(); vaso = null; });
  addEventListener('popstate', ruta);

  /* Categoría visible en la barra */
  const espia = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    document.querySelectorAll('.categorias a').forEach(a => {
      const si = a.hash === `#${e.target.id}`;
      a.toggleAttribute('aria-current', si);
      if (si) a.parentElement.scrollTo({ left: a.offsetLeft - 16, behavior: 'smooth' });
    });
  }), { rootMargin: '-45% 0px -50%' });
  document.querySelectorAll('.repisa').forEach(s => espia.observe(s));

  const estrella = bebidas.find(b => b.id === 'caramel-macchiato');
  $('#estrella').innerHTML = `<b>${estrella.nombre}</b> ${sabor(estrella)}. Pídelo aquí y pasa a recogerlo.`;
  $('#pide-estrella').textContent = `Agregar ${pesos(estrella.precio)}`;
  $('#pide-estrella').onclick = () => agregar(Pedido.linea(estrella.id), null);
  pintarPedido();

  let ancho = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== ancho) { ancho = innerWidth; miniaturas(); } });

  /* El 911 del vaso usa la tipografía de la página: hay que esperarla (o seguir sin ella si falla). */
  const fuentes = Promise.all(['700 80px Rokkitt', '500 12px Lexend'].map(f => document.fonts.load(f, '911')));
  Promise.race([fuentes, new Promise(r => setTimeout(r, 2500))]).catch(() => {}).then(() => {
    miniaturas();
    ruta();
  });
  fuentes.then(() => miniaturas(), () => {});
})();
