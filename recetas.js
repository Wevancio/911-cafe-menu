/* Datos del menú. Para cambiar una bebida solo se toca este archivo.

   Bebida: { id, nombre, precio, nota, forma: 'frio' | 'taza', tapa: 'plana' | 'domo', pasos: [...] }
           foto: true   usa fotos/<id>.webp en lugar del dibujo (vaso sin fondo, 9:16, apoyado en el borde de abajo)
           tresD: true  la ficha usa vaso3d.js (solo si todos sus pasos existen en 3D; la prueba lo revisa)

   Pasos, en el orden en que se preparan:
     vierte  líquido que sube. con: jarra | shot | bowl | botella | refresco | licuadora
             alto: fracción del vaso (0 a 1), color, a: opacidad del líquido,
             vetas: hilos que bajan a la capa anterior, mezcla: color al que se funde todo,
             gas: burbujas, grano: color de los trocitos
     cae     sólidos. que: hielo | boba | naranja | limon | frutos | galleta | cereza | menta, n: cantidad
     pared   salsa en espiral por dentro del vaso
     crema   crema batida
     hilo    salsa en zigzag por encima
     polvo   canela, cacao...
     arte    latte art

   extras: true en una sección ofrece los EXTRAS en sus bebidas. La leche se puede cambiar en toda
   bebida que tenga un paso "Leche".

   Nombres de temporada y categorías: vistos en su Instagram. Recetas, precios y notas: de muestra. */

/* A quién le llega el pedido, con lada y sin signos. Vacío = demo: WhatsApp deja elegir el contacto.
   En su Instagram publican el 631 302 0899 para pedir y recoger; ponerlo aquí ('526313020899')
   solo cuando la cafetería lo autorice y los precios sean los suyos. */
globalThis.WHATSAPP = '';

/* Lo que cuesta de más. De muestra. */
globalThis.LECHES = [['entera', 0], ['deslactosada', 0], ['de avena', 12]];
globalThis.EXTRAS = { shot: ['Shot extra', 15], crema: ['Crema batida', 10] };
/* Se ofrece al final del pedido. Crepa y precio de muestra: confirmar con la cafetería que la venden. */
globalThis.ACOMPANA = [{ id: 'crepa-dulce', nombre: 'Crepa dulce', precio: 105, nota: 'Calientita y con chocolate.' }];
/* Horario de su Instagram, [abre, cierra] de domingo a sábado. */
globalThis.HORAS = [[11, 20], [9, 21], [9, 21], [9, 21], [9, 21], [9, 21], [10, 21]];

const LECHE = '#F4E7D6', ESPRESSO = '#3A1C0E', CARAMELO = '#C06A14', CHOCOLATE = '#3E1F14', CANELA = '#8A4A1F';
const hielo = (n = 8) => ({ tipo: 'cae', que: 'hielo', n, nombre: 'Hielo', cant: `${n} cubos`, color: '#DCEBEF' });
const leche = (alto, ml, extra) => ({ tipo: 'vierte', con: 'jarra', nombre: 'Leche', cant: `${ml} ml`, alto, color: LECHE, ...extra });
const espresso = (alto = 0.17, extra) => ({ tipo: 'vierte', con: 'shot', nombre: 'Espresso doble', cant: '60 ml', alto, color: ESPRESSO, vetas: true, ...extra });
const crema = { tipo: 'crema', nombre: 'Crema batida', cant: '40 g', color: '#FFF6E8' };

globalThis.MENU = [
  {
    id: 'cafe', titulo: 'Café', extras: true, bebidas: [
      {
        id: 'cold-brew', nombre: 'Cold Brew', precio: 72, forma: 'frio', tapa: 'plana', foto: true, tresD: true,
        nota: 'Intenso, poco ácido y con crema dulce. Café lento para gente con prisa.',
        pasos: [
          hielo(10),
          { tipo: 'vierte', con: 'jarra', nombre: 'Cold brew', cant: '260 ml', alto: 0.66, color: '#2B140B' },
          { tipo: 'vierte', con: 'jarra', nombre: 'Crema dulce', cant: '50 ml', alto: 0.16, color: '#F0DDC2', vetas: true },
        ],
      },
      {
        id: 'latte', nombre: 'Latte', precio: 65, forma: 'taza', foto: true, tresD: true,
        nota: 'Espresso suave con mucha leche cremosa. El de siempre, con hojita arriba.',
        pasos: [
          { tipo: 'vierte', con: 'shot', nombre: 'Espresso doble', cant: '60 ml', alto: 0.2, color: ESPRESSO },
          leche(0.56, 220, { nombre: 'Leche vaporizada', mezcla: '#B47B4E' }),
          { tipo: 'vierte', con: 'jarra', nombre: 'Microespuma', cant: '1 cm', alto: 0.12, color: '#E9CDA8' },
          { tipo: 'arte', nombre: 'Latte art', cant: 'a pulso', color: '#FFF8EC' },
        ],
      },
      {
        id: 'caramel-macchiato', nombre: 'Caramel Macchiato', precio: 82, forma: 'frio', tapa: 'plana', foto: true, tresD: true,
        nota: 'Vainilla abajo, espresso arriba y caramelo por todos lados. Tú decides si lo revuelves.',
        pasos: [
          { tipo: 'pared', nombre: 'Caramelo en el vaso', cant: '15 ml', color: CARAMELO },
          { tipo: 'vierte', con: 'botella', nombre: 'Jarabe de vainilla', cant: '20 ml', alto: 0.08, color: '#E2B26A' },
          hielo(8), leche(0.5, 200), espresso(0.24),
          { tipo: 'hilo', nombre: 'Caramelo', cant: '10 ml', color: '#D98324' },
        ],
      },
    ],
  },
  {
    id: 'temporada', titulo: 'Temporada', extras: true, bebidas: [
      {
        id: 'pumpkin-spice-latte', nombre: 'Pumpkin Spice Latte', precio: 89, forma: 'frio', tapa: 'domo', foto: true,
        nota: 'Calabaza, canela y espresso con crema batida. Sabe a suéter.',
        pasos: [
          { tipo: 'vierte', con: 'botella', nombre: 'Calabaza especiada', cant: '30 ml', alto: 0.1, color: '#CB651B' },
          hielo(8), leche(0.46, 180), espresso(0.2), crema,
          { tipo: 'hilo', nombre: 'Caramelo', cant: '10 ml', color: CARAMELO },
          { tipo: 'polvo', nombre: 'Canela', cant: 'al gusto', color: CANELA },
        ],
      },
      {
        id: 'maple-salted', nombre: 'Maple Salted', precio: 89, forma: 'frio', tapa: 'plana', foto: true,
        nota: 'Miel de maple con espuma fría salada. Dulce primero, salado después.',
        pasos: [
          { tipo: 'pared', nombre: 'Maple', cant: '20 ml', color: '#9A4A12' },
          hielo(8), leche(0.44, 170), espresso(0.2),
          { tipo: 'vierte', con: 'jarra', nombre: 'Espuma fría con sal', cant: '60 ml', alto: 0.17, color: '#FBF1E2' },
          { tipo: 'hilo', nombre: 'Más maple', cant: '5 ml', color: '#9A4A12' },
        ],
      },
      {
        id: 'dirty-chai-pumpkin', nombre: 'Dirty Chai Pumpkin', precio: 95, forma: 'frio', tapa: 'domo', foto: true,
        nota: 'Chai con calabaza y un shot que nadie pidió, pero todos agradecen.',
        pasos: [
          { tipo: 'vierte', con: 'botella', nombre: 'Calabaza especiada', cant: '20 ml', alto: 0.08, color: '#CB651B' },
          { tipo: 'vierte', con: 'jarra', nombre: 'Chai concentrado', cant: '120 ml', alto: 0.26, color: '#A8683A' },
          hielo(7), leche(0.28, 120), espresso(0.15), crema,
          { tipo: 'polvo', nombre: 'Canela', cant: 'al gusto', color: CANELA },
        ],
      },
    ],
  },
  {
    id: 'matcha-chai', titulo: 'Matcha y chai', extras: true, bebidas: [
      {
        id: 'matcha-latte', nombre: 'Matcha Latte', precio: 85, forma: 'frio', tapa: 'plana', foto: true,
        nota: 'Matcha batido sobre leche fría. Sí, te ponemos hasta la última gotita.',
        pasos: [
          hielo(9), leche(0.52, 210),
          { tipo: 'vierte', con: 'bowl', nombre: 'Matcha batido', cant: '80 ml', alto: 0.3, color: '#7C9C2A', vetas: true },
        ],
      },
      {
        id: 'matcha-fresa', nombre: 'Matcha Fresa', precio: 92, forma: 'frio', tapa: 'plana', foto: true,
        nota: 'Fresa dulce, leche y matcha. El popote decide por cuál piso empiezas.',
        pasos: [
          { tipo: 'vierte', con: 'licuadora', nombre: 'Puré de fresa', cant: '60 ml', alto: 0.2, color: '#CF3A4A', grano: '#F3B9A0' },
          hielo(8), leche(0.36, 150),
          { tipo: 'vierte', con: 'bowl', nombre: 'Matcha batido', cant: '80 ml', alto: 0.26, color: '#7C9C2A', vetas: true },
        ],
      },
      {
        id: 'chai-latte', nombre: 'Chai Latte', precio: 70, forma: 'taza', foto: true,
        nota: 'Té negro especiado con leche espumosa. Clavo, cardamomo y cero pendientes.',
        pasos: [
          { tipo: 'vierte', con: 'jarra', nombre: 'Té chai', cant: '120 ml', alto: 0.32, color: '#8C4B22' },
          leche(0.42, 160, { nombre: 'Leche vaporizada', mezcla: '#C48D5C' }),
          { tipo: 'vierte', con: 'jarra', nombre: 'Espuma', cant: '1 cm', alto: 0.14, color: '#F6E6CF' },
          { tipo: 'polvo', nombre: 'Canela', cant: 'al gusto', color: CANELA },
        ],
      },
    ],
  },
  {
    id: 'frappe-malteada', titulo: 'Frappé y malteada', bebidas: [
      {
        id: 'frappe-moka', nombre: 'Frappé Moka', precio: 88, forma: 'frio', tapa: 'domo',
        nota: 'Espresso con chocolate, bien frío y con crema. Café que se disfrazó de postre.',
        pasos: [
          { tipo: 'pared', nombre: 'Chocolate en el vaso', cant: '20 ml', color: CHOCOLATE },
          { tipo: 'vierte', con: 'licuadora', nombre: 'Espresso, leche, cacao y hielo', cant: '350 ml', alto: 0.84, color: '#8F5F41', grano: '#D9BB9C', dur: 2.8 },
          crema,
          { tipo: 'hilo', nombre: 'Chocolate', cant: '10 ml', color: CHOCOLATE },
        ],
      },
      {
        id: 'malteada-galleta', nombre: 'Malteada de Galleta', precio: 90, forma: 'frio', tapa: 'domo',
        nota: 'Helado de vainilla con trozos de galleta. El popote es ancho por algo.',
        pasos: [
          { tipo: 'pared', nombre: 'Chocolate en el vaso', cant: '20 ml', color: CHOCOLATE },
          { tipo: 'vierte', con: 'licuadora', nombre: 'Helado de vainilla y galleta', cant: '340 ml', alto: 0.84, color: '#DCCDBB', grano: '#3B2A25', dur: 2.8 },
          crema,
          { tipo: 'cae', que: 'galleta', n: 3, nombre: 'Galleta', cant: '3 piezas', color: '#33231F' },
        ],
      },
      {
        id: 'malteada-fresa', nombre: 'Malteada de Fresa', precio: 90, forma: 'frio', tapa: 'domo',
        nota: 'Helado con fresa, crema y su cereza. Rosa sin pedir perdón.',
        pasos: [
          { tipo: 'pared', nombre: 'Salsa de fresa', cant: '20 ml', color: '#B81F35' },
          { tipo: 'vierte', con: 'licuadora', nombre: 'Helado, leche y fresa', cant: '340 ml', alto: 0.84, color: '#EFA4A6', grano: '#C93F50', dur: 2.8 },
          crema,
          { tipo: 'cae', que: 'cereza', n: 1, nombre: 'Cereza', cant: '1 pieza', color: '#B3122B' },
        ],
      },
    ],
  },
  {
    id: 'smoothie-boba', titulo: 'Smoothie y boba', bebidas: [
      {
        id: 'smoothie-mango-fresa', nombre: 'Smoothie Mango Fresa', precio: 86, forma: 'frio', tapa: 'plana',
        nota: 'Fresa abajo, mango arriba y nada de café. Para no elegir bando.',
        pasos: [
          { tipo: 'vierte', con: 'licuadora', nombre: 'Fresa con hielo', cant: '180 ml', alto: 0.44, color: '#D9414D', grano: '#F2A58F' },
          { tipo: 'vierte', con: 'licuadora', nombre: 'Mango con hielo', cant: '180 ml', alto: 0.44, color: '#F5A81C', grano: '#FFD77A', vetas: true },
          { tipo: 'cae', que: 'menta', n: 1, nombre: 'Hierbabuena', cant: '1 ramita', color: '#3F7D3A' },
        ],
      },
      {
        id: 'boba-taro', nombre: 'Boba Taro', precio: 88, forma: 'frio', tapa: 'plana',
        nota: 'Taro cremoso, dulce y suave como vainilla. Las perlas esperan en el fondo.',
        pasos: [
          { tipo: 'cae', que: 'boba', n: 24, nombre: 'Perlas de tapioca', cant: '60 g', color: '#2A1512' },
          hielo(6),
          { tipo: 'vierte', con: 'jarra', nombre: 'Taro', cant: '200 ml', alto: 0.54, color: '#A987C2' },
          leche(0.28, 110, { vetas: true }),
        ],
      },
      {
        id: 'boba-azucar-morena', nombre: 'Boba Azúcar Morena', precio: 88, forma: 'frio', tapa: 'plana',
        nota: 'Té con leche y azúcar morena tostada. Las rayitas del vaso también se toman.',
        pasos: [
          { tipo: 'pared', nombre: 'Azúcar morena', cant: '25 ml', color: '#54240C' },
          { tipo: 'cae', que: 'boba', n: 24, nombre: 'Perlas de tapioca', cant: '60 g', color: '#2A1512' },
          hielo(6), leche(0.56, 220),
          { tipo: 'vierte', con: 'jarra', nombre: 'Té negro', cant: '100 ml', alto: 0.26, color: '#9C5527', vetas: true },
        ],
      },
    ],
  },
  {
    id: 'tonicos-sodas', titulo: 'Tónicos, sodas y aguas', bebidas: [
      {
        id: 'espresso-tonic', nombre: 'Espresso Tonic', precio: 78, forma: 'frio', tapa: 'plana',
        nota: 'Espresso, tónica y naranja: amargo y fresco. Burbujas que quitan el sueño.',
        pasos: [
          hielo(9),
          { tipo: 'cae', que: 'naranja', n: 2, nombre: 'Naranja', cant: '2 rodajas', color: '#F08A1D' },
          { tipo: 'vierte', con: 'refresco', nombre: 'Agua tónica', cant: '200 ml', alto: 0.6, color: '#E8E4C9', a: 0.5, gas: true },
          espresso(0.22),
        ],
      },
      {
        id: 'soda-frutos-rojos', nombre: 'Soda de Frutos Rojos', precio: 68, forma: 'frio', tapa: 'plana',
        nota: 'Moras, burbujas y hierbabuena. Pica tantito. De eso se trata.',
        pasos: [
          { tipo: 'vierte', con: 'botella', nombre: 'Jarabe de frutos rojos', cant: '40 ml', alto: 0.18, color: '#A3123A', suave: 0.09 },
          hielo(8),
          { tipo: 'cae', que: 'frutos', n: 6, nombre: 'Frutos rojos', cant: '6 piezas', color: '#7E1138' },
          { tipo: 'vierte', con: 'refresco', nombre: 'Agua mineral', cant: '240 ml', alto: 0.64, color: '#F2A7B2', a: 0.6, gas: true, suave: 0.12 },
          { tipo: 'cae', que: 'menta', n: 1, nombre: 'Hierbabuena', cant: '1 ramita', color: '#3F7D3A' },
        ],
      },
      {
        id: 'agua-jamaica', nombre: 'Agua de Jamaica', precio: 48, forma: 'frio', tapa: 'plana',
        nota: 'Jamaica fresca con limón. La que siempre se acaba primero.',
        pasos: [
          hielo(9),
          { tipo: 'vierte', con: 'jarra', nombre: 'Infusión de jamaica', cant: '120 ml', alto: 0.3, color: '#6E0C24', a: 0.95 },
          { tipo: 'vierte', con: 'jarra', nombre: 'Agua fría', cant: '220 ml', alto: 0.54, color: '#E7D5D6', a: 0.85, mezcla: '#A11B3B' },
          { tipo: 'cae', que: 'limon', n: 2, nombre: 'Limón', cant: '2 rodajas', color: '#9DBB3A' },
        ],
      },
    ],
  },
];
