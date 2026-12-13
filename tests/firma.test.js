/* Integridad de la firma de autoría: texto, ubicación y versión. */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const leer = ruta => fs.readFileSync(path.join(__dirname, "..", ruta), "utf8");
const html = leer("web/index.html");
const css = leer("web/css/estilos.css");
const { version } = require("../package.json");
const firma = html.match(/<div class="hero-brand">([\s\S]*?)<\/div>/);
const reglas = [...css.matchAll(/\.hero-brand\s*\{([^}]*)\}/g)].map(regla => regla[1]).join("\n");

test("la firma exacta aparece una sola vez con la versión real debajo", () => {
  assert.equal(html.split('class="hero-brand"').length - 1, 1);
  assert.equal(firma[1], `by <span>Chiguin</span><small>v${version}</small>`);
  assert.match(css, /\.hero-brand small\s*\{[^}]*display:\s*block/);
});

test("la firma flota en la esquina inferior derecha y no está oculta", () => {
  assert.match(reglas, /position:\s*fixed/);
  assert.match(reglas, /bottom:\s*1rem/);
  assert.match(reglas, /right:\s*1rem/);
  assert.match(reglas, /z-index:\s*50/);
  assert.doesNotMatch(reglas, /display:\s*none|visibility:\s*hidden|opacity:\s*0[;\s]|\b(top|left):/);
});

test("la firma es independiente del pie de página", () => {
  const pie = html.match(/<footer[\s\S]*?<\/footer>/)[0];
  assert.doesNotMatch(pie, /hero-brand|Chiguin/);
  assert.doesNotMatch(leer("web/js/interfaz/pie.js"), /hero-brand/);
});

test("Android declara la misma versión que la web", () => {
  assert.ok(leer("android/app/build.gradle.kts").includes(`versionName = "${version}"`));
});
