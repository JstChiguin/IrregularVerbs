const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { construir } = require("../herramientas/construir.js");
const { leerCabeceras, carpetaTemporal } = require("./ayudas/navegador.js");

const raiz = path.resolve(__dirname, "..");
const listar = carpeta => fs.readdirSync(carpeta, { recursive: true, withFileTypes: true })
  .filter(e => e.isFile()).map(e => path.join(e.parentPath, e.name));

test("las cabeceras de seguridad están completas", () => {
  const cabeceras = leerCabeceras(raiz);
  const csp = cabeceras["Content-Security-Policy"];
  for (const directiva of ["default-src 'none'", "script-src 'self';", "connect-src 'none'", "frame-ancestors 'none'"]) {
    assert.ok(csp.includes(directiva), directiva);
  }
  assert.doesNotMatch(csp, /unsafe|https?:/);
  assert.equal(cabeceras["X-Frame-Options"], "DENY");
  assert.equal(cabeceras["X-Content-Type-Options"], "nosniff");
  assert.equal(cabeceras["Referrer-Policy"], "no-referrer");
  assert.match(cabeceras["Strict-Transport-Security"], /max-age=31536000/);
});

test("la distribución tiene la app y las cabeceras, y nada del repositorio", () => {
  const destino = construir(carpetaTemporal());
  const archivos = listar(destino).map(a => path.relative(destino, a).split(path.sep).join("/"));
  for (const necesario of ["index.html", "_headers", "favicon.ico", "favicon.svg", "css/fuentes/OFL-inter.txt", "css/fuentes/OFL-syne.txt"]) {
    assert.ok(archivos.includes(necesario), necesario);
  }
  assert.deepEqual(archivos.filter(a => /^(tests|android|herramientas)\/|package\.json|README|\.apk$/.test(a)), []);
});

test("la app no contiene referencias a Google Fonts ni analítica", () => {
  for (const archivo of listar(construir(carpetaTemporal())).filter(a => /\.(html|css|js)$|_headers$/.test(a))) {
    assert.doesNotMatch(fs.readFileSync(archivo, "utf8"), /fonts\.googleapis|fonts\.gstatic|cloudflareinsights|googletagmanager|google-analytics/, archivo);
  }
});

test("las fuentes coinciden con las huellas registradas", () => {
  const carpeta = path.join(raiz, "web/css/fuentes");
  const registro = fs.readFileSync(path.join(carpeta, "PROCEDENCIA.md"), "utf8");
  for (const nombre of ["Inter-variable.woff2", "Syne-variable.woff2"]) {
    const datos = fs.readFileSync(path.join(carpeta, nombre));
    assert.equal(datos.toString("latin1", 0, 4), "wOF2");
    assert.ok(registro.includes(crypto.createHash("sha256").update(datos).digest("hex")), nombre);
  }
});

test("los APK no se distribuyen desde GitHub y el enlace oficial es el dominio", () => {
  const flujo = fs.readFileSync(path.join(raiz, ".github/workflows/compilar-apk.yml"), "utf8");
  assert.match(flujo, /npm test/);
  assert.match(flujo, /gradle assembleDebug assembleRelease/);
  assert.doesNotMatch(flujo, /upload-artifact|upload-release|gh release/);
  for (const nombre of ["README.md", "docs/notas-v1.2.0.md"]) {
    const texto = fs.readFileSync(path.join(raiz, nombre), "utf8");
    assert.ok(texto.includes("https://irregularverbs.chiguin.com"), nombre);
    assert.doesNotMatch(texto, /releases\/(latest|download)|Descargar APK|jstchiguin\.github\.io/i, nombre);
  }
});
