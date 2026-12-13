const test = require("node:test");
const assert = require("node:assert/strict");
const { PieIdentidad } = require("../web/js/interfaz/pie.js");

/* DOM mínimo para probar el componente sin dependencias. */
function crearDocumento({ copiaRespaldo = true } = {}) {
  function crear(etiqueta) {
    return {
      etiqueta, className: "", textContent: "", innerHTML: "", hijos: [], atributos: {}, eventos: {},
      setAttribute(nombre, valor) { this.atributos[nombre] = valor; },
      append(...hijos) { this.hijos.push(...hijos); },
      appendChild(hijo) { this.hijos.push(hijo); },
      replaceChildren(...hijos) { this.hijos = hijos; },
      addEventListener(tipo, funcion) { this.eventos[tipo] = funcion; },
      select() {},
      remove() {},
    };
  }
  return { createElement: crear, body: crear("body"), execCommand: () => copiaRespaldo };
}

function buscar(nodo, clase) {
  if (nodo.className === clase) return [nodo];
  return nodo.hijos.flatMap(hijo => buscar(hijo, clase));
}

function montar(opciones = {}) {
  const documento = crearDocumento(opciones);
  const contenedor = documento.createElement("footer");
  PieIdentidad.montar(contenedor, { documento, ...opciones });
  return contenedor;
}

test("el año de los derechos sigue a la fecha", () => {
  assert.equal(PieIdentidad.textoDerechos(new Date(2026, 5, 1)), "© 2026 · Verbos Irregulares");
  assert.equal(PieIdentidad.textoDerechos(new Date(2031, 0, 1)), "© 2031 · Verbos Irregulares");
});

test("el correo abre mailto y el portafolio se abre aislado en otra pestaña", () => {
  const [correo, portafolio] = buscar(montar(), "pie-enlace");
  assert.equal(correo.textContent, "contacto@chiguin.com");
  assert.equal(correo.href, "mailto:contacto@chiguin.com");
  assert.equal(portafolio.textContent, "Ver portafolio ↗");
  assert.equal(portafolio.href, "https://chiguin.com");
  assert.equal(portafolio.target, "_blank");
  assert.equal(portafolio.rel, "noopener noreferrer");
});

async function pulsarCopiar(pie) {
  const [boton] = buscar(pie, "pie-copiar");
  await boton.eventos.click();
  return buscar(pie, "pie-aviso")[0].textContent;
}

test("copiar escribe el correo en el portapapeles y lo confirma", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const escritos = [];
  const pie = montar({ portapapeles: { writeText: async texto => escritos.push(texto) } });
  assert.equal(await pulsarCopiar(pie), "Correo copiado");
  assert.deepEqual(escritos, ["contacto@chiguin.com"]);
  t.mock.timers.tick(2000);
  assert.equal(buscar(pie, "pie-aviso")[0].textContent, "");
});

test("sin portapapeles usa el respaldo, y avisa si también falla", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  assert.equal(await pulsarCopiar(montar({ portapapeles: undefined })), "Correo copiado");
  assert.equal(await pulsarCopiar(montar({ portapapeles: undefined, copiaRespaldo: false })), "No se pudo copiar");
});
