const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const http = require("node:http");
const { spawn } = require("node:child_process");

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

async function abrirNavegador({ guiaVista = true } = {}) {
  const ejecutable = EJECUTABLES.find(ruta => ruta && fs.existsSync(ruta));
  if (!ejecutable) throw new Error("No se encontró Chrome ni Edge; define CHROME_BIN.");
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), "verbos-"));
  const argumentos = ["--headless=new", "--mute-audio", "--no-first-run", "--remote-debugging-port=0", `--user-data-dir=${perfil}`];
  if (process.env.CI) argumentos.push("--no-sandbox");
  const proceso = spawn(ejecutable, [...argumentos, "about:blank"], { stdio: "ignore" });

  const archivoPuerto = path.join(perfil, "DevToolsActivePort");
  for (let intento = 0; intento < 150 && !fs.existsSync(archivoPuerto); intento++) await esperar(100);
  await esperar(100);
  const [puerto, ruta] = fs.readFileSync(archivoPuerto, "utf8").split("\n");
  const socket = new WebSocket(`ws://127.0.0.1:${puerto}${ruta}`);
  await new Promise((resolver, rechazar) => { socket.onopen = resolver; socket.onerror = rechazar; });

  let contador = 0;
  const pendientes = new Map();
  const eventos = [];
  socket.onmessage = mensaje => {
    const datos = JSON.parse(mensaje.data);
    if (datos.id) pendientes.get(datos.id)(datos);
    else eventos.push(datos);
  };
  const enviar = (method, params = {}, sessionId) => new Promise((resolver, rechazar) => {
    const id = ++contador;
    pendientes.set(id, datos => datos.error ? rechazar(new Error(`${method}: ${datos.error.message}`)) : resolver(datos.result));
    socket.send(JSON.stringify({ id, method, params, sessionId }));
  });

  const { targetId } = await enviar("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await enviar("Target.attachToTarget", { targetId, flatten: true });
  const pagina = (metodo, parametros) => enviar(metodo, parametros, sessionId);
  for (const dominio of ["Page", "Runtime", "Network", "Log"]) await pagina(`${dominio}.enable`);

  if (guiaVista) await pagina("Page.addScriptToEvaluateOnNewDocument", { source: GUIA_YA_VISTA });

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

  async function cerrar() {
    const terminado = proceso.exitCode === null ? new Promise(resolver => proceso.once("exit", resolver)) : null;
    enviar("Browser.close").catch(() => {});
    await Promise.race([terminado, esperar(3000)]);
    socket.close();
    proceso.kill();
    fs.rmSync(perfil, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }

  return { pagina, enviar, evaluar, esperarCondicion, ir, vista, cerrar, eventos };
}

const carpetaTemporal = () => fs.mkdtempSync(path.join(os.tmpdir(), "verbos-dist-"));

module.exports = { abrirNavegador, servir, leerCabeceras, carpetaTemporal };
