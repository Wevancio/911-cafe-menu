// node --test  → revisa que cada receta quepa en el vaso y use piezas que existen
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
require('./recetas.js');
const motor3d = fs.readFileSync(`${__dirname}/vaso3d.js`, 'utf8');
const motor = fs.readFileSync(`${__dirname}/vaso.js`, 'utf8');

test('recetas válidas', () => {
  const ids = MENU.flatMap(m => [m.id, ...m.bebidas.map(b => b.id)]);
  assert.equal(new Set(ids).size, ids.length, 'ids repetidos');
  for (const b of MENU.flatMap(m => m.bebidas)) {
    const alto = b.pasos.reduce((n, s) => n + (s.alto || 0), 0);
    assert.ok(alto > 0.6 && alto <= 0.93, `${b.id}: llena ${alto}`);
    if (b.foto) assert.ok(fs.existsSync(`${__dirname}/fotos/${b.id}.webp`), `${b.id}: falta su foto`);
    for (const s of b.pasos) {
      assert.match(s.color, /^#[0-9A-F]{6}$/i, `${b.id}: color de ${s.nombre}`);
      for (const pieza of [s.con, s.que]) if (pieza) assert.ok(new RegExp(`^    ${pieza}\\(c`, 'm').test(motor), `${b.id}: falta ${pieza}`);
      if (b.tresD) {
        assert.ok(['vierte', 'cae', 'pared', 'hilo', 'arte'].includes(s.tipo) && (!s.que || s.que === 'hielo'), `${b.id}: ${s.nombre} no existe en 3D`);
        if (s.con) assert.ok(motor3d.includes(`if (tipo === '${s.con}')`), `${b.id}: falta ${s.con} en 3D`);
      }
      if (s.tipo === 'vierte') assert.ok(s.alto > 0 && s.con, `${b.id}: ${s.nombre}`);
    }
  }
});
