/* Genera dist/ con solo los archivos públicos, para Cloudflare Pages. Sin dependencias. */
const fs = require("node:fs");
const path = require("node:path");

const raiz = path.resolve(__dirname, "..");

function construir(destino = path.join(raiz, "dist")) {
  fs.rmSync(destino, { recursive: true, force: true });
  fs.cpSync(path.join(raiz, "web"), destino, { recursive: true });
  fs.copyFileSync(path.join(raiz, "_headers"), path.join(destino, "_headers"));
  return destino;
}

if (require.main === module) {
  construir();
  console.log("Distribución lista en dist/");
}

module.exports = { construir };
