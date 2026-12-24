# Menú digital, 911 Café Boutique (demo)

**Ver el menú:** https://wevancio.github.io/911-cafe-menu/

También abre con doble clic en `index.html`. No hay instalación ni compilación. De internet vienen las tipografías y, en tres bebidas, el 3D.

Es una demo: las recetas, los precios y las notas son de muestra.

| Archivo | Qué contiene |
|---|---|
| `recetas.js` | Bebidas, precios, notas, extras, horario y número de WhatsApp. Es lo único que se toca para cambiar el menú |
| `pedido.js` | Reglas del pedido: precios con extras, horas para recoger y mensaje de WhatsApp |
| `vaso.js` | El componente animado, sin dependencias |
| `vaso3d.js` | La versión 3D del vaso, para las bebidas con `tresD: true` |
| `app.js` | Repisas, ficha, horario y enlaces |
| `estilos.css` | Colores, tipografía, adaptación a móvil |
| `fotos/` | Una foto por bebida con `foto: true`. Las de la demo están hechas con IA (Magnific) |
| `recetas.test.js`, `pedido.test.js` | `node --test`: avisan si una receta no se puede dibujar o si una cuenta, un horario o el mensaje salen mal |
| `versiones.test.js` | `node --test`: tras cambiar un .js o .css, dice qué `?v=` escribir en las páginas para que nadie vea archivos viejos |

## Cómo vende

| Qué hace | Por qué |
|---|---|
| Botón + en cada bebida y "Agregar" siempre visible en la ficha | [55% pide a menos de 15 minutos de decidirlo](https://baymard.com/research-articles/food-delivery-and-takeout-quantitative-ux-insights-2026): el camino debe ser corto |
| Leche y extras en la misma ficha, con su precio | En ese estudio, 1 de cada 2 agrega extras y 54% dejaría un pedido por cargos inesperados |
| "Cambiar" dentro del pedido | Si no se puede editar, [la gente cree que debe borrar y empezar de nuevo](https://baymard.com/blog/food-delivery-takeout-launch) |
| La nota dice a qué sabe y luego bromea | [Un experimento en cafés](https://www.wri.org/research/language-sustainable-diets-field-study-exploring-impact-renaming-vegetarian-dishes-uk-cafe) vendió más con nombres evocadores |
| "Lo mismo de la otra vez" y recordatorio del sello | Decisión de diseño, sin estudio detrás: que volver a pedir tome un toque |

No hay etiquetas de "más pedido". [Suben la demanda de 13 a 20%](https://isps.yale.edu/research/publications/isps09-029), pero en ese estudio salían de ventas reales. Con los datos de la cafetería se pueden agregar.

## Pasar de demo a oficial

1. Poner en `recetas.js` sus bebidas, precios, extras y sabores de temporada.
2. Escribir el número en `WHATSAPP`. Mientras esté vacío, WhatsApp deja elegir el contacto y nada le llega a la cafetería.
3. Quitar de `index.html` la línea `noindex` y las palabras "demo".

## De dónde sale el estilo

Un solo color fuerte y nada que compita con la bebida. Lo que se conserva viene de su Instagram, revisado el 22 de diciembre de 2026:

- **Naranja:** el de su charola. Es la portada, el pie y todo lo que sirve para comprar.
- **Papel azul:** el de su envoltura, muy claro y sin sellos. Es el fondo donde se paran las bebidas.
- **La repisa:** quedó en una línea, el borde donde el azul se vuelve blanco.
- **Vaso con el 911, tapa y popote negro:** el logo va más chico que en el vaso real para que se vean las capas.
- **"Enjoy life, drink coffee" y los 10 sellos:** texto de su tarjeta de lealtad.

La primera versión también usaba hojas, azulejo, madera, sellos y seis colores de fondo. Se quitaron porque distraían del producto.

Paleta: naranja `#E8601F`, papel `#E3EDF0`, blanco `#FFFFFF`, tinta `#24110A`.
Tipografía: Rokkitt (slab, como los números del logo) y Lexend (ancha, como las letras de su pizarra).

## Direcciones que se compararon

Las referencias se ubicaron por búsqueda y sirvieron para orientar, no se copió ninguna.

1. **La barra del 911 (elegida).** Los vasos viven en una repisa y cada uno se prepara al abrirlo. Hoy con el fondo liso de la opción 2.
2. **Vaso editorial.** Fondo liso, foto grande y mucho aire, como [Coffee Collective](https://www.awwwards.com/sites/coffee-collective). Elegante, pero borra el carácter de la marca y pide fotos profesionales.
3. **Relato con scroll.** Del grano al vaso, como [Cafés Oquendo](https://www.awwwards.com/sites/cafes-oquendo). Bueno para un sitio de marca, lento para pedir desde un QR.
4. **Ilustración animada.** Vaso plano tipo sticker, como [Animated Iced Coffee](https://dribbble.com/shots/604512-Animated-Iced-Coffee). Ligera, pero sin capas ni cristal creíbles.

## Decisiones de movimiento

- **El vaso es una función del tiempo.** `dibujar(T)` pinta el cuadro del segundo T. Repetir, saltar a un paso, la miniatura y el movimiento reducido usan el mismo código, y no quedan animaciones colgadas.
- **Canvas 2D en lugar de GSAP.** Hay un solo reloj que animar, así que la librería no aportaba. Si el proyecto ya usa GSAP, puede mover ese reloj: `gsap.to(vaso, { T: vaso.guion.total, ease: 'none', onUpdate: () => vaso.pintar() })`.
- **Física contenida.** Lo sólido cae con gravedad y rebota 4 px una vez. El líquido se mece 3 px y se calma. El hielo flota cuando sube el nivel.
- **Firma.** El vaso se prepara de espaldas, con el 911 al revés a través del cristal. Al cerrar la tapa gira y muestra el frente.
- **Movimiento reducido.** Aparece la bebida terminada. Tocar un paso muestra ese momento, sin animar.

## Técnica por tipo de bebida

| Bebida | Recurso |
|---|---|
| Lattes fríos, macchiato, matcha | Capas con degradado y `vetas`, los hilos que bajan a la leche |
| Latte y chai calientes, jamaica | `mezcla`: las capas se funden en un solo color |
| Frappés, malteadas, smoothies | Chorro grueso, `grano` y salsa en la pared del vaso |
| Boba | Perlas apiladas antes del líquido |
| Tónicos y sodas | Líquido translúcido (`a`) con burbujas (`gas`) |

Lottie o video transparente solo valen la pena para una bebida estrella con realismo fotográfico: pesan más y no se editan desde los datos.

## Usarlo en React o Next.js

```jsx
useEffect(() => {
  const vaso = new Vaso(ref.current, bebida, { alCambiarPaso: setPaso });
  vaso.reproducir();
  return () => vaso.destruir();
}, [bebida]);
```

Carga `vaso.js` solo en el cliente. El canvas necesita ancho por CSS y `aspect-ratio: 2 / 3`.

## Assets para la versión final

Nueve bebidas tienen foto hecha con IA; las otras nueve están dibujadas en código. Las fotos son solo para la demo: hay que cambiarlas por fotos de las bebidas reales.

**Poner una foto:** guardar `fotos/<id>.webp` y agregar `foto: true` a la bebida en `recetas.js`. El vaso va sin fondo, a 9:16, y su base toca el borde de abajo.

- [ ] Logo original en **SVG** (el de la demo está reconstruido con tipografía)
- [ ] Impresión del vaso en **SVG**, para reemplazar el 911 dibujado
- [ ] Fotos reales de las 18 bebidas en **WebP** sin fondo, de 1000 px de alto y menos de 80 KB. Las de la demo miden unos 600 px
- [ ] **PNG** solo para la imagen al compartir el enlace, 1200 × 630
- [ ] Menú, precios y gramajes reales

## Rendimiento en móvil

- [x] Un solo vaso animado a la vez, y solo cuando lo piden si la bebida tiene foto. Los dibujos de la repisa quedan fijos
- [x] Las 9 fotos pesan 180 KB en total y se cargan al acercarse a ellas
- [x] Resolución limitada a 2x
- [x] La animación se detiene al terminar y al cerrar la ficha
- [x] Si la pestaña se oculta, retoma donde iba
- [ ] Alojar las tipografías en el propio sitio
- [ ] Probar en un Android de gama baja y en un iPhone reales

## Bebidas en 3D

Latte, Caramel Macchiato y Cold Brew se ven en 3D dentro de su ficha. Las demás usan `vaso.js`. Ambas versiones comparten receta y reloj: `vaso3d.js` hereda de `Vaso` y solo cambia cómo se pinta cada cuadro.

- **Activarlo en otra bebida:** `tresD: true` en `recetas.js`. `node --test` avisa si algún paso aún no existe en 3D.
- **Pasos disponibles:** vierte (botella, jarra, shot), hielo, salsa en la pared, hilo de salsa y latte art. Faltan crema batida, polvos, fruta, tapioca, galleta y los demás utensilios.
- **Líquido:** un shader recorre el interior del vaso y suma lo que absorbe cada capa. De ahí salen los hilos de espresso y de crema.
- **Carga:** Three.js 0.170 (unos 200 KB, desde jsDelivr) se descarga hasta abrir una de estas bebidas. Si falla, tarda más de 6 segundos o no hay WebGL 2, entra la versión 2D.
- **Rendimiento:** si baja de 40 cuadros por segundo, reduce la resolución. Falta medirlo en celulares reales.
- **Comparar versiones:** `prototipo-3d.html` alterna 3D y 2D del Caramel Macchiato en el mismo segundo.
