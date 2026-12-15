const test = require("node:test");
const assert = require("node:assert/strict");
const { abrirNavegador, servir, carpetaTemporal, cerrarEntorno } = require("./ayudas/navegador.js");
const path = require("node:path");
const { inspeccionarFirma, controlesBajoLaFirma } = require("./ayudas/inspeccionar-firma.js");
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
  "con texto agregado por CSS": conEstilo(".hero-brand span::after { content: '!' }"),
  "en versalitas": conEstilo(".hero-brand { font-variant-caps: all-small-caps }"),
  "con relleno de texto invisible": conEstilo(".hero-brand, .hero-brand * { -webkit-text-fill-color: transparent }"),
  "filtrada": conEstilo(".hero-brand { filter: opacity(0) }"),
  "encogida": conEstilo(".hero-brand { transform: scale(0.2); transform-origin: bottom right }"),
  "interceptando toques": conEstilo(".hero-brand { pointer-events: auto }"),
  "con la versión descentrada": conEstilo(".hero-brand small { text-align: left; padding-right: 30px }"),
  "con la versión más grande": conEstilo(".hero-brand small { font-size: 14px }"),
  "tapada": conEstilo("body::after { content: ''; position: fixed; inset: 0; z-index: 999 }"),
};

let navegador, servidor;
test.before(async () => {
  servidor = await servir(construir(carpetaTemporal()));
  navegador = await abrirNavegador();
});
test.after(async () => {
  await cerrarEntorno(navegador, servidor);
});

test("la firma está intacta en todos los anchos, al inicio y al final de la página", async () => {
  for (const [ancho, alto] of VISTAS) {
    await navegador.vista(ancho, alto);
    await navegador.ir(servidor.url);
    for (const destino of [0, 1e6]) {
      await navegador.evaluar(`document.querySelector(".pagina").scrollTo({ top: ${destino}, behavior: "instant" })`);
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

const desplazar = fraccion => `(() => { const p = document.querySelector('.pagina'); p.scrollTo({ top: ${fraccion} * (p.scrollHeight - p.clientHeight), behavior: 'instant' }); })()`;
const solapes = `(${controlesBajoLaFirma})()`;

async function recorrer(ancho, alto) {
  await navegador.vista(ancho, alto);
  await navegador.ir(servidor.url);
  await navegador.evaluar("document.querySelector('.group-btn.select-all').click()");
  const pasos = await navegador.evaluar("Math.ceil((document.querySelector('.pagina').scrollHeight - innerHeight) / 30)");
  const encontrados = new Set();
  for (let paso = 0; paso <= pasos; paso++) {
    await navegador.evaluar(desplazar(Math.min(1, paso / pasos)));
    for (const control of await navegador.evaluar(solapes)) encontrados.add(control);
  }
  return [...encontrados];
}

test("ningún botón queda bajo la firma en ninguna posición del desplazamiento", async () => {
  for (const [ancho, alto] of [[320, 640], [375, 700], [800, 480], [959, 700], [960, 600], [1024, 600], [1440, 900]]) {
    assert.deepEqual(await recorrer(ancho, alto), [], `${ancho}x${alto}`);
  }
});

test("la comprobación detecta los botones bajo la firma si se quita la franja reservada", async () => {
  await navegador.vista(375, 700);
  await navegador.ir(servidor.url);
  await navegador.evaluar(conEstilo("body { padding-bottom: 0 }"));
  const encontrados = new Set();
  for (let paso = 0; paso <= 60; paso++) {
    await navegador.evaluar(desplazar(paso / 60));
    for (const control of await navegador.evaluar(solapes)) encontrados.add(control);
  }
  assert.ok(encontrados.size > 0);
});

test("la página de redirección muestra la firma con la versión real", async () => {
  const redireccion = await servir(path.join(__dirname, ".."), { cabeceras: false, retener: "/web/" });
  try {
    for (const [ancho, alto] of [[375, 700], [1440, 900]]) {
      await navegador.vista(ancho, alto);
      await navegador.ir(redireccion.url);
      await new Promise(resolver => setTimeout(resolver, 300));
      assert.deepEqual(await navegador.evaluar(inspeccion), [], `${ancho}x${alto}`);
    }
  } finally {
    redireccion.cerrar();
  }
});
