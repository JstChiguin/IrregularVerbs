const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { version } = require("../package.json");
const { VERSION_APP } = require("../web/js/configuracion.js");

const leer = ruta => fs.readFileSync(path.join(__dirname, "..", ruta), "utf8");
const html = leer("web/index.html");
const css = leer("web/css/firma.css");
const componente = leer("web/js/interfaz/firma.js");
const reglas = [...css.matchAll(/\.hero-brand\s*\{([^}]*)\}/g)].map(regla => regla[1]).join("\n");

test("la firma se monta una sola vez desde el componente compartido", () => {
  assert.equal(html.split('src="js/configuracion.js"').length - 1, 1);
  assert.equal(html.split('src="js/interfaz/firma.js"').length - 1, 1);
  assert.doesNotMatch(html, /hero-brand/);
  for (const pagina of [html, leer("index.html")]) {
    assert.equal(pagina.split('css/firma.css"').length - 1, 1);
    assert.equal(pagina.split('js/interfaz/firma.js"').length - 1, 1);
    assert.doesNotMatch(pagina.replace(/<title>.*<\/title>/, ""), /by Chiguin/);
  }
  assert.equal(componente.split("FirmaAutoria.montar(document.body)").length - 1, 1);
  assert.ok(componente.includes('firma.append("by ", autor, etiquetaVersion)'));
  assert.ok(componente.includes('autor.textContent = "Chiguin"'));
});

test("la firma flota en la esquina inferior derecha y no está oculta", () => {
  assert.match(reglas, /position:\s*fixed/);
  assert.match(reglas, /bottom:\s*1rem/);
  assert.match(reglas, /right:\s*1rem/);
  assert.match(reglas, /z-index:\s*50/);
  assert.doesNotMatch(reglas, /display:\s*none|visibility:\s*hidden|opacity:\s*0[;\s]|\b(top|left):/);
  assert.match(css, /\.hero-brand small\s*\{[^}]*display:\s*block/);
});

test("la firma es independiente del pie de página", () => {
  assert.doesNotMatch(leer("web/js/interfaz/pie.js"), /hero-brand|by Chiguin/);
});

test("web, paquete y Android usan la misma versión centralizada", () => {
  assert.equal(VERSION_APP, version);
  const gradle = leer("android/app/build.gradle.kts");
  assert.match(gradle, /versionName = versionApp/);
  assert.ok(gradle.includes("web/js/configuracion.js"));
});
