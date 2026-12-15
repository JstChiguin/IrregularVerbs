const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const http = require("node:http");
const { spawn, execFile } = require("node:child_process");

const EJECUTABLES = [
  process.env.CHROME_BIN,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
];

const TIPOS = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css",
  ".svg": "image/svg+xml", ".ico": "image/x-icon", ".woff2": "font/woff2",
};

const esperar = milisegundos => new Promise(resolver => setTimeout(resolver, milisegundos));

function leerCabeceras(carpeta) {
  const lineas = fs.readFileSync(path.join(carpeta, "_headers"), "utf8").split(/\r?\n/);
  return Object.fromEntries(lineas.filter(linea => /^\s+\S+:/.test(linea))
    .map(linea => linea.trim().match(/^([^:]+):\s*(.*)$/).slice(1)));
}

async function servir(carpeta, { cabeceras: conCabeceras = true, retener } = {}) {
  const cabeceras = conCabeceras ? leerCabeceras(carpeta) : {};
  const servidor = http.createServer((peticion, respuesta) => {
    let ruta = new URL(peticion.url, "http://localhost").pathname;
    if (ruta === retener) {
      respuesta.writeHead(204).end();
      return;
    }
    if (ruta.endsWith("/")) ruta += "index.html";
    fs.readFile(path.join(carpeta, ruta), (error, datos) => {
      respuesta.writeHead(error ? 404 : 200, { ...cabeceras, "Content-Type": TIPOS[path.extname(ruta)] ?? "text/plain" });
      respuesta.end(error ? "" : datos);
    });
  });
  await new Promise(resolver => servidor.listen(0, "127.0.0.1", resolver));
  const cerrar = () => { servidor.closeAllConnections(); servidor.close(); };
  return { url: `http://localhost:${servidor.address().port}/`, cerrar };
}

const GUIA_YA_VISTA = 'try { localStorage.setItem("irregularverbs.guiaCompletada", "1") } catch {}';

const CODIGOS_DE_BLOQUEO = new Set(["EPERM", "EBUSY", "ENOTEMPTY", "EACCES"]);

async function conLimite(promesa, milisegundos) {
  let temporizador;
  const vencido = new Promise(resolver => { temporizador = setTimeout(resolver, milisegundos, false); });
  try {
    return await Promise.race([promesa.then(() => true), vencido]);
  } finally {
    clearTimeout(temporizador);
  }
}

function listarProcesos(ejecutable, perfil) {
  const marca = path.basename(perfil);
  const enWindows = process.platform === "win32";
  const [orden, argumentos] = enWindows
    ? ["powershell", ["-NoProfile", "-NonInteractive", "-Command",
        `Get-CimInstance Win32_Process -Filter "Name='${path.basename(ejecutable)}'" | Where-Object { $_.CommandLine -like '*${marca}*' } | ForEach-Object { $_.ProcessId }`]]
    : ["ps", ["-A", "-ww", "-o", "pid=,args="]];
  return new Promise((resolver, rechazar) => {
    execFile(orden, argumentos, { timeout: 60000, maxBuffer: 16 * 1024 * 1024 }, (error, salida) => {
      if (error) return rechazar(error);
      resolver(salida.split(/\r?\n/).map(linea => linea.trim())
        .filter(linea => linea && (enWindows || linea.includes(marca)))
        .map(linea => Number.parseInt(linea, 10)));
    });
  });
}

function forzarCierre(identificador) {
  try {
    process.kill(identificador, "SIGKILL");
  } catch (error) {
    if (error.code !== "ESRCH") throw error;
  }
}

async function terminarProcesos(listar, { esperaMs = 15000, limiteMs = 60000 } = {}) {
  const inicio = Date.now();
  let vivos = await listar();
  while (vivos.length) {
    const transcurrido = Date.now() - inicio;
    if (transcurrido >= limiteMs) throw new Error(`Procesos de prueba sin cerrar: ${vivos.join(", ")}`);
    if (transcurrido >= esperaMs) vivos.forEach(forzarCierre);
    await esperar(200);
    vivos = await listar();
  }
}

async function eliminarPerfil(perfil, {
  intentos = 40,
  pausaMs = 250,
  borrar = ruta => fs.promises.rm(ruta, { recursive: true, force: true }),
  registrar = console.warn,
} = {}) {
  for (let intento = 1; ; intento++) {
    try {
      await borrar(perfil);
      return true;
    } catch (error) {
      if (!CODIGOS_DE_BLOQUEO.has(error.code)) throw error;
      if (intento >= intentos) {
        registrar(`Residuo sin eliminar tras ${intentos} intentos (${error.code}): ${perfil}`);
        return false;
      }
      await esperar(pausaMs);
    }
  }
}

async function cerrarEntorno(navegador, servidor) {
  try {
    await navegador?.cerrar();
  } finally {
    servidor?.cerrar();
  }
}

async function abrirNavegador({ guiaVista = true, limpieza } = {}) {
  const ejecutable = EJECUTABLES.find(ruta => ruta && fs.existsSync(ruta));
  if (!ejecutable) throw new Error("No se encontró Chrome ni Edge; define CHROME_BIN.");
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), "verbos-"));
  const argumentos = ["--headless=new", "--mute-audio", "--no-first-run", "--remote-debugging-port=0", `--user-data-dir=${perfil}`];
  if (process.env.CI) argumentos.push("--no-sandbox");
  const proceso = spawn(ejecutable, [...argumentos, "about:blank"], { stdio: "ignore" });

  let socket;
  const procesos = () => listarProcesos(ejecutable, perfil);

  async function cerrar() {
    const terminado = proceso.exitCode === null && proceso.signalCode === null
      ? new Promise(resolver => proceso.once("exit", resolver))
      : Promise.resolve();
    try {
      enviar("Browser.close").catch(() => {});
      if (!await conLimite(terminado, 10000)) proceso.kill("SIGKILL");
      socket?.close();
      await terminarProcesos(procesos);
    } finally {
      await eliminarPerfil(perfil, limpieza);
    }
  }

  const archivoPuerto = path.join(perfil, "DevToolsActivePort");
  let contador = 0;
  const pendientes = new Map();
  const eventos = [];
  const enviar = (method, params = {}, sessionId) => new Promise((resolver, rechazar) => {
    const id = ++contador;
    pendientes.set(id, datos => datos.error ? rechazar(new Error(`${method}: ${datos.error.message}`)) : resolver(datos.result));
    socket.send(JSON.stringify({ id, method, params, sessionId }));
  });

  let sessionId;
  const pagina = (metodo, parametros) => enviar(metodo, parametros, sessionId);

  async function conectar() {
    for (let intento = 0; intento < 150 && !fs.existsSync(archivoPuerto); intento++) await esperar(100);
    await esperar(100);
    const [puerto, ruta] = fs.readFileSync(archivoPuerto, "utf8").split("\n");
    socket = new WebSocket(`ws://127.0.0.1:${puerto}${ruta}`);
    await new Promise((resolver, rechazar) => { socket.onopen = resolver; socket.onerror = rechazar; });
    socket.onmessage = mensaje => {
      const datos = JSON.parse(mensaje.data);
      if (datos.id) pendientes.get(datos.id)(datos);
      else eventos.push(datos);
    };
    const { targetId } = await enviar("Target.createTarget", { url: "about:blank" });
    ({ sessionId } = await enviar("Target.attachToTarget", { targetId, flatten: true }));
    for (const dominio of ["Page", "Runtime", "Network", "Log"]) await pagina(`${dominio}.enable`);
    if (guiaVista) await pagina("Page.addScriptToEvaluateOnNewDocument", { source: GUIA_YA_VISTA });
  }

  try {
    await conectar();
  } catch (error) {
    await cerrar();
    throw error;
  }

  async function evaluar(expresion) {
    const { result, exceptionDetails } = await pagina("Runtime.evaluate",
      { expression: expresion, awaitPromise: true, returnByValue: true, userGesture: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  }

  async function esperarCondicion(expresion, limiteMs = 15000) {
    for (let transcurrido = 0; transcurrido < limiteMs; transcurrido += 50) {
      if (await evaluar(expresion)) return;
      await esperar(50);
    }
    throw new Error(`No se cumplió: ${expresion}`);
  }

  async function ir(url) {
    await pagina("Page.navigate", { url });
    await esperarCondicion(`location.href === ${JSON.stringify(url)} && document.readyState === "complete"`);
    await evaluar("document.fonts.ready.then(() => true)");
  }

  async function vista(ancho, alto) {
    await pagina("Emulation.setDeviceMetricsOverride", { width: ancho, height: alto, deviceScaleFactor: 1, mobile: ancho < 700 });
  }

  return { pagina, enviar, evaluar, esperarCondicion, ir, vista, cerrar, eventos, perfil, procesos };
}

const carpetaTemporal = () => fs.mkdtempSync(path.join(os.tmpdir(), "verbos-dist-"));

module.exports = {
  abrirNavegador, servir, leerCabeceras, carpetaTemporal,
  cerrarEntorno, eliminarPerfil, terminarProcesos,
};
