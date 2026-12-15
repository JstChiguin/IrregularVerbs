const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");
const {
  abrirNavegador, servir, cerrarEntorno, eliminarPerfil, terminarProcesos,
} = require("./ayudas/navegador.js");

const perfilDePrueba = () => fs.mkdtempSync(path.join(os.tmpdir(), "verbos-limpieza-"));
const errorDeBorrado = codigo => Object.assign(new Error(codigo), { code: codigo });
const salida = proceso => new Promise(resolver => proceso.once("exit", resolver));

async function procesoPropio(carpeta, duracionMs) {
  const proceso = spawn(process.execPath,
    ["-e", `process.stdout.write("listo"); setTimeout(() => {}, ${duracionMs})`],
    { cwd: carpeta, stdio: ["ignore", "pipe", "ignore"] });
  await new Promise(resolver => proceso.stdout.once("data", resolver));
  return proceso;
}

test("un perfil retenido por un proceso se borra al reintentar cuando se libera", async () => {
  const perfil = perfilDePrueba();
  const retenedor = await procesoPropio(perfil, 1500);
  const terminado = salida(retenedor);
  let intentos = 0;
  const borrar = ruta => {
    intentos++;
    return fs.promises.rm(ruta, { recursive: true, force: true });
  };
  assert.equal(await eliminarPerfil(perfil, { borrar }), true);
  assert.equal(fs.existsSync(perfil), false);
  if (process.platform === "win32") assert.ok(intentos > 1, "el bloqueo no se reprodujo");
  await terminado;
});

test("un perfil que no se libera se intenta un número limitado de veces y queda registrado", async () => {
  const registros = [];
  let intentos = 0;
  const borrar = async () => {
    intentos++;
    throw errorDeBorrado("EPERM");
  };
  const eliminado = await eliminarPerfil("perfil-retenido",
    { borrar, intentos: 3, pausaMs: 1, registrar: mensaje => registros.push(mensaje) });
  assert.equal(eliminado, false);
  assert.equal(intentos, 3);
  assert.deepEqual(registros, ["Residuo sin eliminar tras 3 intentos (EPERM): perfil-retenido"]);
});

test("un error de borrado que no es un bloqueo no se oculta", async () => {
  const borrar = async () => { throw errorDeBorrado("EIO"); };
  await assert.rejects(eliminarPerfil("perfil", { borrar }), { code: "EIO" });
});

test("un proceso de prueba que no sale por sí solo se cierra a la fuerza", async () => {
  const carpeta = perfilDePrueba();
  const proceso = await procesoPropio(carpeta, 60000);
  const terminado = salida(proceso);
  const listar = async () => (proceso.exitCode === null && proceso.signalCode === null ? [proceso.pid] : []);
  await terminarProcesos(listar, { esperaMs: 200 });
  await terminado;
  assert.deepEqual(await listar(), []);
  assert.equal(await eliminarPerfil(carpeta), true);
});

test("un proceso de prueba que sigue vivo al vencer el límite no se oculta", async () => {
  await assert.rejects(terminarProcesos(async () => [process.pid], { limiteMs: 0 }),
    { message: `Procesos de prueba sin cerrar: ${process.pid}` });
});

test("el servidor local se cierra aunque falle el cierre del navegador", async () => {
  const servidor = await servir(__dirname, { cabeceras: false });
  const navegador = { cerrar: async () => { throw errorDeBorrado("EPERM"); } };
  assert.equal((await fetch(`${servidor.url}pie.test.js`)).status, 200);
  await assert.rejects(cerrarEntorno(navegador, servidor), { code: "EPERM" });
  await assert.rejects(fetch(`${servidor.url}pie.test.js`));
});

test("cerrar termina Chrome y registra el residuo aunque el perfil no se pueda borrar", async () => {
  const registros = [];
  const navegador = await abrirNavegador({ limpieza: {
    borrar: async () => { throw errorDeBorrado("EPERM"); },
    intentos: 2, pausaMs: 1, registrar: mensaje => registros.push(mensaje),
  } });
  assert.notDeepEqual(await navegador.procesos(), []);
  await navegador.cerrar();
  assert.deepEqual(await navegador.procesos(), []);
  assert.equal(registros.length, 1);
  assert.ok(registros[0].includes(navegador.perfil));
  assert.equal(await eliminarPerfil(navegador.perfil), true);
});

test("cerrar un navegador de prueba no afecta a los demás", async () => {
  const propio = await abrirNavegador();
  const ajeno = await abrirNavegador();
  try {
    await propio.cerrar();
    assert.deepEqual(await propio.procesos(), []);
    assert.equal(fs.existsSync(propio.perfil), false);
    assert.equal(await ajeno.evaluar("1 + 1"), 2);
    assert.notDeepEqual(await ajeno.procesos(), []);
  } finally {
    await ajeno.cerrar();
  }
});
