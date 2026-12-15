const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { abrirNavegador, servir, carpetaTemporal, cerrarEntorno } = require("./ayudas/navegador.js");
const { construir } = require("../herramientas/construir.js");

const VOZ_SIMULADA = `
  window.dicho = [];
  window.violaciones = [];
  document.addEventListener("securitypolicyviolation", e => violaciones.push(e.violatedDirective + " " + e.blockedURI));
  Object.defineProperty(window, "speechSynthesis", { value: {
    cancel() {},
    speak(locucion) { dicho.push([locucion.text, locucion.lang, locucion.rate]); setTimeout(() => locucion.onend(), 5); },
  } });
`;

let navegador, servidor;
const contar = selector => navegador.evaluar(`document.querySelectorAll(${JSON.stringify(selector)}).length`);
const pulsar = selector => navegador.evaluar(`document.querySelector(${JSON.stringify(selector)}).click()`);
const estado = () => navegador.evaluar("document.querySelector('#estadoTexto').textContent");
const sinPausa = "(() => { const d = document.querySelector('#deslizadorPausa'); d.min = 0; d.value = 0; })()";
const terminado = "!document.querySelector('#botonComenzar').hidden && document.querySelector('#estadoTexto').textContent.includes('Completado')";

test.before(async () => {
  servidor = await servir(construir(carpetaTemporal()));
  navegador = await abrirNavegador();
  await navegador.pagina("Page.addScriptToEvaluateOnNewDocument", { source: VOZ_SIMULADA });
});
test.after(async () => {
  await cerrarEntorno(navegador, servidor);
});
test.beforeEach(async () => {
  await navegador.vista(1024, 700);
  await navegador.ir(servidor.url);
});

test("reproduce en orden base, pasado y participio de cada verbo visible", async () => {
  const esperado = await navegador.evaluar(
    "GRUPOS_VERBOS[0].verbos.flatMap(v => [v.base, v.pasado, v.participio].map(f => [ServicioVoz.textoParaVoz(f), 'en-US', 0.85]))");
  await navegador.evaluar(sinPausa);
  await pulsar("#botonComenzar");
  await navegador.esperarCondicion(terminado);
  const dicho = (await navegador.evaluar("dicho")).map(([texto, idioma, velocidad]) => [texto, idioma, Number(velocidad.toFixed(2))]);
  assert.deepEqual(dicho, esperado);
  assert.equal(await navegador.evaluar("document.querySelector('#barraProgreso').style.width"), "100%");
});

test("los grupos se muestran, se ocultan y Todos muestra cada verbo", async () => {
  const total = await navegador.evaluar("GRUPOS_VERBOS.reduce((n, g) => n + g.verbos.length, 0)");
  const primero = await contar(".verb-card");
  await pulsar("#selectorGrupos button:nth-child(3)");
  assert.ok(await contar(".verb-card") > primero);
  await pulsar(".group-btn.select-all");
  assert.equal(await contar(".verb-card"), total);
  await pulsar(".group-btn.select-all");
  assert.equal(await contar(".verb-card"), primero);
});

test("silenciar y reactivar un verbo o un grupo cambia lo que se escucha", async () => {
  await navegador.evaluar(sinPausa);
  const verbos = await contar(".verb-card");
  await pulsar(".verb-card .loop-toggle-btn");
  assert.equal(await contar(".verb-card.excluded"), 1);
  await pulsar("#botonComenzar");
  await navegador.esperarCondicion(terminado);
  assert.equal(await navegador.evaluar("dicho.length"), (verbos - 1) * 3);

  await pulsar(".group-title .loop-toggle-btn");
  assert.equal(await contar(".verb-card.excluded"), verbos);
  await pulsar("#botonComenzar");
  assert.equal(await estado(), "No hay verbos incluidos para reproducir.");
  await pulsar(".verb-card .loop-toggle-btn");
  assert.equal(await contar(".verb-card.reactivated"), 1);
});

test("el bucle repite y Detener corta la voz", async () => {
  await navegador.evaluar(sinPausa);
  const porVuelta = await contar(".verb-card") * 3;
  await pulsar("#interruptorBucle");
  await pulsar("#botonComenzar");
  await navegador.esperarCondicion(`dicho.length > ${porVuelta}`);
  await pulsar("#botonDetener");
  assert.equal(await estado(), "Detenido.");
  const hasta = await navegador.evaluar("dicho.length");
  await new Promise(resolver => setTimeout(resolver, 300));
  assert.equal(await navegador.evaluar("dicho.length"), hasta);
});

test("el deslizador muestra la pausa elegida", async () => {
  await navegador.evaluar("(() => { const d = document.querySelector('#deslizadorPausa'); d.value = 3.5; d.dispatchEvent(new Event('input')); })()");
  assert.equal(await navegador.evaluar("document.querySelector('#valorPausa').textContent"), "3.5s");
});

test("el pie muestra año, mailto, portafolio y copia el correo sin solaparse con la firma", async () => {
  await navegador.enviar("Browser.grantPermissions", { origin: new URL(servidor.url).origin, permissions: ["clipboardReadWrite", "clipboardSanitizedWrite"] });
  assert.equal(await navegador.evaluar("document.querySelector('.pie-derechos').textContent"), `© ${new Date().getFullYear()} · Verbos Irregulares`);
  assert.equal(await navegador.evaluar("document.querySelector('.pie-correo a').href"), "mailto:contacto@chiguin.com");
  assert.equal(await navegador.evaluar("document.querySelector('.pie-contacto > a').rel"), "noopener noreferrer");
  await navegador.pagina("Page.bringToFront");
  await pulsar(".pie-copiar");
  await navegador.esperarCondicion("document.querySelector('.pie-aviso').textContent === 'Correo copiado'");
  assert.equal(await navegador.evaluar("navigator.clipboard.readText()"), "contacto@chiguin.com");

  for (const [ancho, alto] of [[320, 640], [375, 700], [768, 1024], [1180, 800], [1440, 900]]) {
    await navegador.vista(ancho, alto);
    await navegador.evaluar("document.querySelector('.pagina').scrollTo({ top: 1e6, behavior: 'instant' })");
    const medida = await navegador.evaluar(`(() => {
      const f = document.querySelector('.hero-brand').getBoundingClientRect();
      const choques = [...document.querySelectorAll('.pie-derechos, .pie-pregunta, .pie-enlace, .pie-copiar')].filter(e => {
        const r = e.getBoundingClientRect();
        return r.right > f.left && r.left < f.right && r.bottom > f.top && r.top < f.bottom;
      }).length;
      const pagina = document.querySelector('.pagina');
      return { choques, sobra: pagina.scrollWidth > pagina.clientWidth || document.documentElement.scrollWidth > document.documentElement.clientWidth };
    })()`);
    assert.deepEqual(medida, { choques: 0, sobra: false }, `${ancho}x${alto}`);
  }
});

test("carga las fuentes locales, sin peticiones externas, errores, cookies ni violaciones de la CSP", async () => {
  await pulsar(".group-btn.select-all");
  await navegador.evaluar("document.fonts.ready.then(() => true)");
  assert.deepEqual(await navegador.evaluar("[...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replaceAll('\"', '')).sort()"), ["Inter", "Syne"]);
  assert.deepEqual(await navegador.evaluar("violaciones"), []);
  const externas = navegador.eventos.filter(e => e.method === "Network.requestWillBeSent")
    .map(e => e.params.request.url).filter(url => !url.startsWith(servidor.url) && !url.startsWith("data:"));
  assert.deepEqual(externas, []);
  const errores = navegador.eventos.filter(e => e.method === "Runtime.exceptionThrown"
    || (e.method === "Log.entryAdded" && e.params.entry.level === "error"));
  assert.deepEqual(errores.map(e => e.params.entry?.text ?? e.params.exceptionDetails.text), []);
  assert.deepEqual((await navegador.pagina("Network.getCookies")).cookies, []);
});

test("en el APK, el aviso de fin que envía Android hace avanzar la reproducción", async () => {
  const kotlin = fs.readFileSync(path.join(__dirname, "../android/app/src/main/java/cl/chiguin/verbosirregulares/PuenteVoz.kt"), "utf8");
  const aviso = kotlin.match(/evaluateJavascript\("(.+?)", null\)/)[1];
  await navegador.evaluar("window.pendientes = []; window.AndroidVoz = { estaDisponible: () => true, detener() {}, hablar(texto, velocidad, id) { dicho.push(texto); pendientes.push(id); } };");
  await navegador.evaluar(sinPausa);
  const esperadas = await contar(".verb-card") * 3;
  await pulsar("#botonComenzar");
  for (let locucion = 0; locucion < esperadas; locucion++) {
    await navegador.esperarCondicion("pendientes.length > 0", 2000);
    const id = await navegador.evaluar("pendientes.shift()");
    await navegador.evaluar(aviso.replace("$idSeguro", JSON.stringify(id)));
  }
  await navegador.esperarCondicion(terminado, 5000);
  assert.equal(await navegador.evaluar("dicho.length"), esperadas);
});

test("la página se desplaza con el teclado desde que carga", async () => {
  await pulsar(".group-btn.select-all");
  for (const type of ["rawKeyDown", "keyUp"]) {
    await navegador.pagina("Input.dispatchKeyEvent", { type, key: "PageDown", code: "PageDown", windowsVirtualKeyCode: 34 });
  }
  await navegador.esperarCondicion("document.querySelector('.pagina').scrollTop > 0", 3000);
});
