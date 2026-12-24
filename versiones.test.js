// node --test  → cada archivo lleva en su enlace la huella de su contenido, para que nadie vea la página nueva con estilos viejos
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const { createHash } = require('node:crypto');

const leer = f => fs.readFileSync(`${__dirname}/${f}`, 'utf8').replace(/\r\n/g, '\n');
for (const pagina of ['index.html', 'prototipo-3d.html']) test(`versiones de ${pagina}`, () => {
  const enlaces = [...leer(pagina).matchAll(/(?:src|href)="([\w-]+\.(?:js|css))(?:\?v=(\w*))?"/g)];
  assert.ok(enlaces.length > 3, 'no se encontraron los enlaces');
  const mal = enlaces.map(([, f, v]) => [f, v, createHash('sha1').update(leer(f)).digest('hex').slice(0, 8)])
    .filter(([, v, bien]) => v !== bien).map(([f, , bien]) => `${f}?v=${bien}`);
  assert.deepEqual(mal, [], `escribe estos enlaces en ${pagina}`);
});
