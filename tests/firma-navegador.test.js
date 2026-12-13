const test = require("node:test");
const assert = require("node:assert/strict");
const { abrirNavegador, servir, carpetaTemporal } = require("./ayudas/navegador.js");
const { inspeccionarFirma } = require("./ayudas/inspeccionar-firma.js");
const { construir } = require("../herramientas/construir.js");
const { version } = require("../package.json");

const VISTAS = [[320, 640], [375, 700], [768, 1024], [1024, 700], [1440, 900]];
const inspeccion = `(${inspeccionarFirma})(${JSON.stringify(version)})`;

const conEstilo = css => `(() => { const hoja = new CSSStyleSheet(); hoja.replaceSync(${JSON.stringify(css)}); document.adoptedStyleSheets = [hoja]; })()`;
const conNodo = codigo => `(() => { const firma = document.querySelector(".hero-brand"); ${codigo}; })()`;

const SABOTAJES = {
  "eliminada": conNodo("firma.remove()"),
  "duplicada": conNodo("document.body.append(firma.cloneNode(true))"),
  "texto cambiado": conNodo("firma.querySelector('span').textContent = 'Otro'"),
  "en mayúsculas": conEstilo(".hero-brand { text-transform: uppercase }"),
  "en minúsculas": conNodo("firma.querySelector('span').textContent = 'chiguin'"),
  "con un espacio de más": conNodo("firma.firstChild.textContent = 'by  '"),
  "versión cambiada": conNodo("firma.querySelector('small').textContent = 'v0.0.1'"),
  "versión eliminada": conNodo("firma.querySelector('small').remove()"),
  "display none": conEstilo(".hero-brand { display: none }"),
  "visibility hidden": conEstilo(".hero-brand { visibility: hidden }"),
  "transparente": conEstilo(".hero-brand { opacity: 0 }"),
  "contenedor oculto": conEstilo("body { opacity: 0 }"),
  "color transparente": conEstilo(".hero-brand, .hero-brand * { color: transparent }"),
  "letra diminuta": conEstilo(".hero-brand { font-size: 1px }"),
  "versión oculta": conEstilo(".hero-brand small { display: none }"),
  "recortada": conEstilo(".hero-brand { clip-path: inset(100%) }"),
  "a la izquierda": conEstilo(".hero-brand { right: auto; left: 1rem }"),
  "arriba": conEstilo(".hero-brand { bottom: auto; top: 1rem }"),
  "desplazada": conEstilo(".hero-brand { transform: translateX(400px) }"),
  "no flotante": conEstilo(".hero-brand { position: static }"),
  "tapada": conEstilo("body::after { content: ''; position: fixed; inset: 0; z-index: 999 }"),
};

let navegador, servidor;
test.before(async () => {
  servidor = await servir(construir(carpetaTemporal()));
  navegador = await abrirNavegador();
});
test.after(async () => {
  await navegador?.cerrar();
  servidor?.cerrar();
});

test("la firma está intacta en todos los anchos, al inicio y al final de la página", async () => {
  for (const [ancho, alto] of VISTAS) {
    await navegador.vista(ancho, alto);
    await navegador.ir(servidor.url);
    for (const destino of [0, 1e6]) {
      await navegador.evaluar(`scrollTo({ top: ${destino}, behavior: "instant" })`);
      assert.deepEqual(await navegador.evaluar(inspeccion), [], `${ancho}x${alto} en ${destino}`);
    }
  }
});

for (const [nombre, sabotaje] of Object.entries(SABOTAJES)) {
  test(`la comprobación falla si la firma queda ${nombre}`, async () => {
    await navegador.vista(1024, 700);
    await navegador.ir(servidor.url);
    await navegador.evaluar(sabotaje);
    assert.notDeepEqual(await navegador.evaluar(inspeccion), []);
  });
}
