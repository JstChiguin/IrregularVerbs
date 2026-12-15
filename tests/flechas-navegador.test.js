const test = require("node:test");
const assert = require("node:assert/strict");
const { abrirNavegador, servir, carpetaTemporal, cerrarEntorno } = require("./ayudas/navegador.js");
const { inspeccionarFirma } = require("./ayudas/inspeccionar-firma.js");
const { construir } = require("../herramientas/construir.js");
const { version } = require("../package.json");

const VISTAS = [[320, 640], [375, 700], [640, 360], [800, 360], [800, 480], [915, 412], [959, 600], [960, 540], [1024, 600], [1440, 900]];
const inspeccion = `(${inspeccionarFirma})(${JSON.stringify(version)})`;

let navegador, servidor;
const evaluar = expresion => navegador.evaluar(expresion);
const pulsar = selector => evaluar(`document.querySelector(${JSON.stringify(selector)}).click()`);
const visibles = () => evaluar("[...document.querySelectorAll('.flecha-lista')].map(b => !b.hidden)");
const desplazar = arriba => evaluar(`document.querySelector('.pagina').scrollTo({ top: ${arriba}, behavior: 'instant' })`);
const esperarFlechas = (subir, bajar) => navegador.esperarCondicion(
  `document.querySelector('.flecha-subir').hidden === ${!subir} && document.querySelector('.flecha-bajar').hidden === ${!bajar}`, 3000);
const scroll = () => evaluar("document.querySelector('.pagina').scrollTop");

async function abrir(ancho, alto) {
  await navegador.vista(ancho, alto);
  await navegador.ir(servidor.url);
}

test.before(async () => {
  servidor = await servir(construir(carpetaTemporal()));
  navegador = await abrirNavegador();
  await navegador.pagina("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
});
test.after(async () => {
  await cerrarEntorno(navegador, servidor);
});

test("no aparecen cuando toda la lista cabe en pantalla", async () => {
  await abrir(1024, 6000);
  assert.deepEqual(await visibles(), [false, false]);
});

test("solo aparece la dirección en la que queda lista por recorrer", async () => {
  await abrir(800, 480);
  await esperarFlechas(false, true);
  await desplazar(600);
  await esperarFlechas(true, true);
  await desplazar(1e6);
  await esperarFlechas(true, false);
});

test("bajar recorre la lista y subir termina de vuelta en el inicio", async () => {
  await abrir(800, 480);
  const altura = await evaluar("document.querySelector('.pagina').clientHeight");
  await pulsar(".flecha-bajar");
  await navegador.esperarCondicion(`Math.abs(document.querySelector('.pagina').scrollTop - ${altura * 0.8}) < 2`, 3000);
  for (let vez = 0; vez < 30 && !await evaluar("document.querySelector('.flecha-bajar').hidden"); vez++) await pulsar(".flecha-bajar");
  await esperarFlechas(true, false);
  for (let vez = 0; vez < 30 && await scroll() > 0; vez++) await pulsar(".flecha-subir");
  assert.equal(await scroll(), 0);
  await esperarFlechas(false, true);
});

test("se actualizan al cambiar los grupos visibles", async () => {
  await abrir(1024, 6000);
  await pulsar(".group-btn.select-all");
  await esperarFlechas(false, true);
  await pulsar(".group-btn.select-all");
  await esperarFlechas(false, false);
});

test("son botones pequeños con nombre accesible y no se pierde el foco al ocultarse", async () => {
  await abrir(800, 480);
  assert.deepEqual(await evaluar("[...document.querySelectorAll('.flecha-lista')].map(b => b.getAttribute('aria-label'))"),
    ["Subir en la lista de verbos", "Bajar en la lista de verbos"]);
  assert.ok(await evaluar("document.querySelector('.flecha-bajar').getBoundingClientRect().width <= 36"));
  await evaluar("document.querySelector('.flecha-bajar').focus()");
  await desplazar(1e6);
  await esperarFlechas(true, false);
  assert.match(await evaluar("document.activeElement.className"), /flecha-subir/);
});

const CHOQUES = `(() => {
  const chocan = (a, b) => a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom;
  const firma = document.querySelector(".hero-brand").getBoundingClientRect();
  const marco = document.querySelector(".pagina").getBoundingClientRect();
  const contenido = [...document.querySelectorAll(".pagina button, .pagina input, .pagina a, .pagina label, .verb-card")]
    .map(e => e.getBoundingClientRect())
    .map(r => ({ left: r.left, right: r.right, top: Math.max(r.top, marco.top), bottom: Math.min(r.bottom, marco.bottom) }))
    .filter(r => r.bottom > r.top);
  return [...document.querySelectorAll(".flecha-lista:not([hidden])")].flatMap(flecha => {
    const r = flecha.getBoundingClientRect();
    const problemas = [];
    if (chocan(r, firma)) problemas.push("sobre la firma");
    if (contenido.some(c => chocan(r, c))) problemas.push("sobre un control o tarjeta");
    if (r.left < 0 || r.right > innerWidth || r.bottom > innerHeight || r.top < 0) problemas.push("fuera de la pantalla");
    return problemas;
  });
})()`;

test("nunca tapan la firma, las tarjetas ni los controles, en vertical y horizontal", async () => {
  const fallos = new Set();
  for (const [ancho, alto] of VISTAS) {
    await abrir(ancho, alto);
    await pulsar(".group-btn.select-all");
    const maximo = await evaluar("document.querySelector('.pagina').scrollHeight - document.querySelector('.pagina').clientHeight");
    for (let paso = 0; paso <= 40; paso++) {
      await desplazar(maximo * paso / 40);
      for (const problema of await evaluar(CHOQUES)) fallos.add(`${ancho}x${alto}: ${problema}`);
    }
    for (const problema of await evaluar(inspeccion)) fallos.add(`${ancho}x${alto}: firma ${problema}`);
  }
  assert.deepEqual([...fallos], []);
});
