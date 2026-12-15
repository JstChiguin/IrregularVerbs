const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { crearProgresoGuia, CLAVE_GUIA_COMPLETADA } = require("../web/js/estado/progresoGuia.js");
const { PASOS_GUIA } = require("../web/js/datos/pasosGuia.js");

const leer = ruta => fs.readFileSync(path.join(__dirname, "..", ruta), "utf8");

function crearRegistro() {
  const funciones = [];
  return { funciones, registrar: (componente, funcion) => funciones.push(funcion) };
}

test("la guía figura pendiente hasta que se marca, con una sola clave local", () => {
  const datos = new Map();
  const almacen = { getItem: clave => datos.get(clave) ?? null, setItem: (clave, valor) => datos.set(clave, valor) };
  const progreso = crearProgresoGuia(() => almacen, crearRegistro());
  assert.equal(progreso.completada(), false);
  progreso.marcarCompletada();
  assert.equal(progreso.completada(), true);
  assert.deepEqual([...datos], [[CLAVE_GUIA_COMPLETADA, "1"]]);
});

test("si el almacenamiento está bloqueado, se registra el error y la app continúa", () => {
  const registro = crearRegistro();
  const progreso = crearProgresoGuia(() => { throw new Error("bloqueado"); }, registro);
  assert.equal(progreso.completada(), false);
  progreso.marcarCompletada();
  assert.deepEqual(registro.funciones, ["completada", "marcarCompletada"]);
});

test("cada paso tiene título y texto", () => {
  assert.equal(PASOS_GUIA.length, 9);
  for (const paso of PASOS_GUIA) {
    assert.ok(paso.titulo && paso.texto, paso.titulo);
  }
});

test("el botón Atrás de Android consulta primero a la guía", () => {
  const actividad = leer("android/app/src/main/java/cl/chiguin/verbosirregulares/MainActivity.kt");
  assert.match(actividad, /override fun onBackPressed\(\)[\s\S]*retrocederGuia\(\)[\s\S]*if \(guiaRetrocedida != "true"\) super@MainActivity\.onBackPressed\(\)/);
  assert.match(leer("web/js/app.js"), /window\.retrocederGuia = guia\.retroceder;/);
});

test("Android sube el código de versión para instalarse sobre la 1.2.0", () => {
  assert.match(leer("android/app/build.gradle.kts"), /versionCode = 3\b/);
});
