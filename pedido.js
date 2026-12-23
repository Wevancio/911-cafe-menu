/* Reglas del pedido, sin pantalla: qué se puede pedir, cuánto cuesta, cuándo se recoge y qué dice el mensaje.
   Línea: { id, leche, extras: ['shot'], cant }. Los precios salen siempre de recetas.js, nunca de lo guardado. */
globalThis.Pedido = (() => {
  const productos = new Map([...MENU.flatMap(m => m.bebidas.map(b => [b.id, {
    ...b,
    leches: b.pasos.some(s => s.nombre.startsWith('Leche')) ? LECHES : [],
    extras: m.extras ? Object.keys(EXTRAS).filter(e => !b.pasos.some(s => s.tipo === e)) : [],
  }])), ...ACOMPANA.map(p => [p.id, { ...p, leches: [], extras: [] }])]);

  const pesos = n => `$${n.toLocaleString('es-MX')}`;
  const linea = (id, leche, extras = [], cant = 1) => ({ id, leche: leche ?? productos.get(id).leches[0]?.[0] ?? null, extras, cant });
  const clave = l => [l.id, l.leche, ...l.extras].join('|');
  const unitario = l => {
    const p = productos.get(l.id);
    return p.precio + (p.leches.find(([n]) => n === l.leche)?.[1] ?? 0) + l.extras.reduce((n, e) => n + EXTRAS[e][1], 0);
  };
  const total = ls => ls.reduce((n, l) => n + unitario(l) * l.cant, 0);
  const piezas = ls => ls.reduce((n, l) => n + l.cant, 0);
  const detalle = l => {
    const p = productos.get(l.id), partes = l.extras.map(e => EXTRAS[e][0].toLowerCase());
    if (l.leche && l.leche !== p.leches[0][0]) partes.unshift(`leche ${l.leche}`);
    return partes.join(', ');
  };

  /* Junta líneas iguales y descarta lo que ya no exista: el menú pudo cambiar desde que se guardó. */
  function limpia(ls) {
    const juntas = new Map();
    for (const l of Array.isArray(ls) ? ls : []) {
      const p = productos.get(l?.id);
      if (!p || !(l.cant >= 1)) continue;
      const n = linea(l.id, p.leches.some(([x]) => x === l.leche) ? l.leche : undefined, p.extras.filter(e => l.extras?.includes(e)), Math.min(20, Math.floor(l.cant)));
      const igual = juntas.get(clave(n));
      if (igual) igual.cant = Math.min(20, igual.cant + n.cant); else juntas.set(clave(n), n);
    }
    return [...juntas.values()];
  }

  const hora12 = h => `${Math.floor(h) % 12 || 12}:${h % 1 ? '30' : '00'}\u00a0${h < 12 ? 'a.m.' : 'p.m.'}`;
  const alas = h => `${Math.floor(h) % 12 === 1 ? 'a la' : 'a las'} ${hora12(h)}`;
  /* Cada media hora, con 15 minutos para prepararlo. Ya cerrado, ofrece el día siguiente. */
  function turnos(ahora) {
    const h = ahora.getHours() + ahora.getMinutes() / 60, dia = ahora.getDay(), [abre, cierra] = HORAS[dia];
    const manana = h + 0.25 >= cierra, abierto = h >= abre && !manana, [a, c] = manana ? HORAS[(dia + 1) % 7] : [abre, cierra];
    const lista = abierto ? ['lo antes posible'] : [];
    for (let t = abierto ? Math.ceil((h + 0.25) * 2) / 2 : a; t < c; t += 0.5) lista.push(`${manana ? 'mañana' : 'hoy'} ${alas(t)}`);
    return lista;
  }
  function estado(ahora) {
    const h = ahora.getHours() + ahora.getMinutes() / 60, dia = ahora.getDay(), [abre, cierra] = HORAS[dia];
    return h >= abre && h < cierra ? `Abierto hasta las ${hora12(cierra)}` : h < abre ? `Abrimos hoy ${alas(abre)}` : `Abrimos mañana ${alas(HORAS[(dia + 1) % 7][0])}`;
  }

  const mensaje = (ls, nombre, hora) => [
    `${WHATSAPP ? '' : '(Prueba del menú demo) '}Hola, quiero un pedido para recoger:`, '',
    ...ls.map(l => `${l.cant} x ${productos.get(l.id).nombre}${detalle(l) ? ` (${detalle(l)})` : ''}: ${pesos(unitario(l) * l.cant)}`), '',
    `Total: ${pesos(total(ls))}`, `A nombre de: ${nombre}`, `Paso por él: ${hora}`,
  ].join('\n');
  const enlace = texto => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(texto)}`;

  return { productos, pesos, linea, clave, unitario, total, piezas, detalle, limpia, turnos, estado, mensaje, enlace };
})();
