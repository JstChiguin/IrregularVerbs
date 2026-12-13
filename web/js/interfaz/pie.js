/* Pie de identidad profesional. Es independiente de la firma flotante "by Chiguin". */
const PieIdentidad = (() => {
  const NOMBRE_APP = "Verbos Irregulares";
  const CORREO = "contacto@chiguin.com";
  const URL_PORTAFOLIO = "https://chiguin.com";
  const DURACION_AVISO_MS = 2000;

  const ICONO_COPIAR = `<svg width="13" height="13" viewBox="0 0 14 14" fill="none" aria-hidden="true">
    <rect x="4.5" y="4.5" width="8" height="8" rx="1.5" stroke="currentColor" stroke-width="1.2"/>
    <path d="M9.5 2.5V2a1 1 0 0 0-1-1H2a1 1 0 0 0-1 1v6.5a1 1 0 0 0 1 1h.5" stroke="currentColor" stroke-width="1.2"/>
  </svg>`;
  const ICONO_COPIADO = `<svg width="13" height="13" viewBox="0 0 14 14" fill="none" aria-hidden="true">
    <path d="M2 7.5l3.5 3.5L12 3.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;

  function textoDerechos(fecha = new Date()) {
    return `© ${fecha.getFullYear()} · ${NOMBRE_APP}`;
  }

  /* El portapapeles moderno puede no existir o negarse (file://, WebView): hay respaldo. */
  async function copiarTexto(texto, documento, portapapeles) {
    try {
      await portapapeles.writeText(texto);
      return true;
    } catch {
      const area = documento.createElement("textarea");
      area.value = texto;
      area.setAttribute("readonly", "");
      area.className = "pie-area-copia";
      documento.body.appendChild(area);
      area.select();
      try {
        return documento.execCommand("copy");
      } catch {
        return false;
      } finally {
        area.remove();
      }
    }
  }

  function montar(contenedor, {
    documento = document,
    portapapeles = globalThis.navigator?.clipboard,
    fecha = new Date(),
  } = {}) {
    function crear(etiqueta, clases, texto) {
      const elemento = documento.createElement(etiqueta);
      elemento.className = clases;
      if (texto !== undefined) elemento.textContent = texto;
      return elemento;
    }

    const correo = crear("a", "pie-enlace", CORREO);
    correo.href = `mailto:${CORREO}`;

    const boton = crear("button", "pie-copiar");
    boton.type = "button";
    boton.title = "Copiar correo";
    boton.setAttribute("aria-label", "Copiar correo electrónico");
    boton.innerHTML = ICONO_COPIAR;

    const aviso = crear("span", "pie-aviso", "");
    aviso.setAttribute("role", "status");

    let temporizador;
    boton.addEventListener("click", async () => {
      const copiado = await copiarTexto(CORREO, documento, portapapeles);
      aviso.textContent = copiado ? "Correo copiado" : "No se pudo copiar";
      boton.innerHTML = copiado ? ICONO_COPIADO : ICONO_COPIAR;
      clearTimeout(temporizador);
      temporizador = setTimeout(() => {
        aviso.textContent = "";
        boton.innerHTML = ICONO_COPIAR;
      }, DURACION_AVISO_MS);
    });

    const grupoCorreo = crear("span", "pie-correo");
    grupoCorreo.append(correo, boton, aviso);

    const separador = crear("span", "pie-separador");
    separador.setAttribute("aria-hidden", "true");

    const portafolio = crear("a", "pie-enlace", "Ver portafolio ↗");
    portafolio.href = URL_PORTAFOLIO;
    portafolio.target = "_blank";
    portafolio.rel = "noopener noreferrer";

    const contacto = crear("div", "pie-contacto");
    contacto.append(crear("span", "pie-pregunta", "¿Necesitas una aplicación?"), grupoCorreo, separador, portafolio);

    const interior = crear("div", "pie-interior");
    interior.append(crear("div", "pie-derechos", textoDerechos(fecha)), contacto);
    contenedor.replaceChildren(interior);
  }

  return { montar, textoDerechos, CORREO, URL_PORTAFOLIO };
})();

if (typeof module !== "undefined") module.exports = { PieIdentidad };
else PieIdentidad.montar(document.getElementById("pieIdentidad"));
