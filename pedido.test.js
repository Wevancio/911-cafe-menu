// node --test  → precios, líneas guardadas, horarios y mensaje del pedido
const { test } = require('node:test');
const assert = require('node:assert');
require('./recetas.js');
require('./pedido.js');
const P = globalThis.Pedido;

test('suma leche y extras, y no confía en lo guardado', () => {
  const l = P.linea('latte', 'de avena', ['shot'], 2);
  assert.equal(P.total([l]), (65 + 12 + 15) * 2);
  assert.equal(P.linea('latte').leche, 'entera');
  const limpio = P.limpia([l, { ...l, cant: 1 }, { id: 'ya-no-existe', cant: 1 }, { id: 'agua-jamaica', leche: 'de avena', extras: ['shot', 'x'], cant: 1, precio: 1 }, { id: 'latte', cant: -3 }, null]);
  assert.deepEqual(limpio, [{ ...l, cant: 3 }, { id: 'agua-jamaica', leche: null, extras: [], cant: 1 }]);
  assert.deepEqual(P.limpia('basura'), []);
  assert.ok(!P.productos.get('pumpkin-spice-latte').extras.includes('crema'), 'ya trae crema');
});

test('solo ofrece horas en que está abierto', () => {
  const en = (dia, h, m = 0) => P.turnos(new Date(2026, 11, 20 + dia, h, m));   // 20 dic 2026 = domingo
  assert.deepEqual(en(1, 18, 20).slice(0, 2), ['lo antes posible', 'hoy a las 7:00\u00a0p.m.']);
  assert.equal(en(1, 7)[0], 'hoy a las 9:00\u00a0a.m.');
  assert.equal(en(1, 20, 50)[0], 'mañana a las 9:00\u00a0a.m.');
  assert.equal(en(6, 22)[0], 'mañana a las 11:00\u00a0a.m.');
  assert.equal(en(0, 12).at(-1), 'hoy a las 7:30\u00a0p.m.');
  assert.ok(en(1, 12, 30).includes('hoy a la 1:00\u00a0p.m.'));
});

test('mensaje completo', () => {
  const t = P.mensaje([P.linea('latte', 'de avena', ['shot'], 2), P.linea('crepa-dulce')], 'Ana & Leo', 'lo antes posible');
  assert.match(t, /2 x Latte \(leche de avena, shot extra\): \$184\n1 x Crepa dulce: \$105/);
  assert.match(t, /Total: \$289\nA nombre de: Ana & Leo/);
  assert.equal(new URL(P.enlace(t)).searchParams.get('text'), t);
});
