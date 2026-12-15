const test = require("node:test");
const assert = require("node:assert/strict");
const { abrirNavegador, servir, carpetaTemporal, cerrarEntorno } = require("./ayudas/navegador.js");
const { inspeccionarFirma } = require("./ayudas/inspeccionar-firma.js");
const { construir } = require("../herramientas/construir.js");
const { version } = require("../package.json");

const VISTAS = [[320, 640], [375, 700], [640, 360], [800, 360], [800, 480], [853, 480], [915, 412], [1024, 530], [1024, 600], [1440, 900]];
const inspeccion = `(${inspeccionarFirma})(${JSON.stringify(version)})`;
const VOZ_SIMULADA = `
  Object.defineProperty(window, "speechSynthesis", { value: { cancel() {}, speak() {} } });
`;

let navegador, servidor;
const evaluar = expresion => navegador.evaluar(expresion);
const pulsar = selector => evaluar(`document.querySelector(${JSON.stringify(selector)}).click()`);
const abierta = () => evaluar("!document.querySelector('.guia').hidden");
const contador = () => evaluar("document.querySelector('.guia-contador').textContent");
const guardado = () => evaluar("JSON.stringify(Object.entries(localStorage))");
const MARCADA = JSON.stringify([["irregularverbs.guiaCompletada", "1"]]);

async function tecla(key, windowsVirtualKeyCode, modifiers = 0) {
  for (const type of ["rawKeyDown", "keyUp"]) {
    await navegador.pagina("Input.dispatchKeyEvent", { type, key, code: key, windowsVirtualKeyCode, modifiers });
  }
}

async function sesionNueva(ancho = 1024, alto = 700) {
  await navegador.pagina("Storage.clearDataForOrigin", { origin: new URL(servidor.url).origin, storageTypes: "local_storage" });
  await navegador.vista(ancho, alto);
  await navegador.ir(servidor.url);
}

test.before(async () => {
  servidor = await servir(construir(carpetaTemporal()));
  navegador = await abrirNavegador({ guiaVista: false });
  await navegador.pagina("Page.addScriptToEvaluateOnNewDocument", { source: VOZ_SIMULADA });
});
test.after(async () => {
  await cerrarEntorno(navegador, servidor);
});

test("en una sesión sin almacenamiento la guía aparece sola en el primer paso", async () => {
  await navegador.vista(1024, 700);
  await navegador.ir(servidor.url);
  assert.equal(await guardado(), "[]");
  assert.equal(await abierta(), true);
  assert.equal(await contador(), "Paso 1 de 9");
  assert.equal(await evaluar("document.activeElement.textContent"), "Siguiente");
  assert.equal(await evaluar("document.querySelector('.pagina').inert && document.querySelector('.flechas-lista').inert"), true);
  assert.equal(await evaluar("document.querySelector('.guia-anterior').hidden"), true);
});

test("si se interrumpe sin finalizar ni omitir, vuelve a aparecer al reabrir", async () => {
  await sesionNueva();
  await pulsar(".guia-siguiente");
  await pulsar(".guia-siguiente");
  assert.equal(await contador(), "Paso 3 de 9");
  await navegador.ir(servidor.url);
  assert.equal(await guardado(), "[]");
  assert.equal(await abierta(), true);
  assert.equal(await contador(), "Paso 1 de 9");
});

test("Omitir se recuerda después de recargar", async () => {
  await sesionNueva();
  await pulsar(".guia-omitir");
  assert.equal(await abierta(), false);
  assert.equal(await guardado(), MARCADA);
  await navegador.ir(servidor.url);
  assert.equal(await abierta(), false);
  assert.equal(await evaluar("document.querySelector('.pagina').inert"), false);
});

test("Finalizar se recuerda y el botón Guía permite repetir el recorrido", async () => {
  await sesionNueva();
  for (let paso = 1; paso < 9; paso++) await pulsar(".guia-siguiente");
  assert.equal(await contador(), "Paso 9 de 9");
  assert.equal(await evaluar("document.querySelector('.guia-siguiente').textContent"), "Finalizar");
  await pulsar(".guia-siguiente");
  assert.equal(await abierta(), false);
  await navegador.ir(servidor.url);
  assert.equal(await abierta(), false);

  for (let vez = 0; vez < 2; vez++) {
    await evaluar("document.querySelector('#botonGuia').focus()");
    await pulsar("#botonGuia");
    assert.equal(await abierta(), true);
    assert.equal(await contador(), "Paso 1 de 9");
    await pulsar(".guia-siguiente");
    await pulsar(".guia-omitir");
    assert.equal(await evaluar("document.activeElement.id"), "botonGuia");
  }
  assert.equal(await guardado(), MARCADA);
});

test("Atrás retrocede un paso y en el primero cierra sin darla por completada", async () => {
  await sesionNueva();
  await pulsar(".guia-siguiente");
  await pulsar(".guia-siguiente");
  assert.equal(await evaluar("retrocederGuia()"), true);
  assert.equal(await contador(), "Paso 2 de 9");
  assert.equal(await evaluar("retrocederGuia()"), true);
  assert.equal(await evaluar("retrocederGuia()"), true);
  assert.equal(await abierta(), false);
  assert.equal(await evaluar("retrocederGuia()"), false);
  assert.equal(await guardado(), "[]");
  await navegador.ir(servidor.url);
  assert.equal(await abierta(), true);
});

test("con teclado, el foco no sale del diálogo y Esc omite", async () => {
  await sesionNueva();
  await pulsar(".guia-siguiente");
  for (let vez = 0; vez < 5; vez++) {
    await tecla("Tab", 9, vez % 2 ? 8 : 0);
    assert.equal(await evaluar("document.querySelector('.guia-panel').contains(document.activeElement)"), true);
  }
  await tecla("Escape", 27);
  assert.equal(await abierta(), false);
  assert.equal(await guardado(), MARCADA);
  assert.equal(await evaluar("document.activeElement.className"), "pagina");
});

test("abrir la guía detiene la reproducción", async () => {
  await sesionNueva();
  await pulsar(".guia-omitir");
  await pulsar("#botonComenzar");
  await pulsar("#botonGuia");
  assert.equal(await evaluar("document.querySelector('#botonDetener').hidden"), true);
  assert.equal(await evaluar("document.querySelector('#estadoTexto').textContent"), "Detenido.");
});

test("con el almacenamiento bloqueado la guía funciona y se puede cerrar", async () => {
  const { identifier } = await navegador.pagina("Page.addScriptToEvaluateOnNewDocument", {
    source: "Object.defineProperty(window, 'localStorage', { get() { throw new Error('bloqueado'); } });",
  });
  try {
    await navegador.ir(servidor.url);
    assert.equal(await abierta(), true);
    await pulsar(".guia-omitir");
    assert.equal(await abierta(), false);
  } finally {
    await navegador.pagina("Page.removeScriptToEvaluateOnNewDocument", { identifier });
  }
});

const MEDIDA = `(() => {
  const caja = selector => document.querySelector(selector).getBoundingClientRect();
  const panel = caja(".guia-panel");
  const foco = caja(".guia-foco");
  const firma = caja(".hero-brand");
  const chocan = (a, b) => a.right > b.left + 1 && a.left < b.right - 1 && a.bottom > b.top + 1 && a.top < b.bottom - 1;
  const paso = PASOS_GUIA[Number(document.querySelector(".guia-contador").textContent.match(/\\d+/)[0]) - 1];
  const objetivo = paso.objetivos.map(s => document.querySelector(s)).find(e => e && e.getClientRects().length && e.getBoundingClientRect().width);
  const problemas = [];
  if (panel.left < 0 || panel.top < 0 || panel.right > innerWidth || panel.bottom > innerHeight) problemas.push("panel fuera de la pantalla");
  if (chocan(panel, firma)) problemas.push("panel sobre la firma");
  for (const boton of document.querySelectorAll(".guia-boton:not([hidden])")) {
    const r = boton.getBoundingClientRect();
    if (!boton.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))) problemas.push("botón tapado");
  }
  if (objetivo) {
    if (foco.width < 20 || foco.height < 20) problemas.push("sin resaltado");
    if (foco.bottom <= 0 || foco.top >= innerHeight) problemas.push("resaltado fuera de la pantalla");
    if (chocan(panel, foco)) problemas.push("panel sobre el resaltado");
    if (!chocan(foco, objetivo.getBoundingClientRect())) problemas.push("resaltado lejos del elemento");
    const marco = document.querySelector(".pagina").getBoundingClientRect();
    if (document.querySelector(".pagina").contains(objetivo) && foco.bottom > marco.bottom + 7) problemas.push("resaltado fuera del área visible");
  }
  return problemas;
})()`;

test("en cada paso y tamaño, el panel es usable, resalta el elemento y la firma sigue intacta", async () => {
  const fallos = [];
  for (const [ancho, alto] of VISTAS) {
    await sesionNueva(ancho, alto);
    for (let paso = 1; paso <= 9; paso++) {
      const problemas = [...await evaluar(MEDIDA), ...await evaluar(inspeccion)];
      if (problemas.length) fallos.push(`${ancho}x${alto} paso ${paso}: ${problemas.join(", ")}`);
      if (paso < 9) await pulsar(".guia-siguiente");
    }
  }
  assert.deepEqual(fallos, []);
});

test("al girar la pantalla la guía se reubica en el mismo paso", async () => {
  await sesionNueva(412, 915);
  for (let paso = 1; paso < 6; paso++) await pulsar(".guia-siguiente");
  await navegador.vista(915, 412);
  await navegador.esperarCondicion(`(${MEDIDA}).length === 0`, 3000);
  assert.equal(await contador(), "Paso 6 de 9");
});

test("la comprobación de la firma falla si la guía la cubre", async () => {
  await sesionNueva();
  await evaluar("(() => { const hoja = new CSSStyleSheet(); hoja.replaceSync('.guia { z-index: 60 }'); document.adoptedStyleSheets = [hoja]; })()");
  assert.ok((await evaluar(inspeccion)).includes("tapada"));
});

test("la guía no genera cookies, peticiones externas ni errores", async () => {
  const externas = navegador.eventos.filter(e => e.method === "Network.requestWillBeSent")
    .map(e => e.params.request.url).filter(url => !url.startsWith(servidor.url) && !url.startsWith("data:"));
  assert.deepEqual(externas, []);
  assert.deepEqual(navegador.eventos.filter(e => e.method === "Runtime.exceptionThrown"), []);
  assert.deepEqual((await navegador.pagina("Network.getCookies")).cookies, []);
});
