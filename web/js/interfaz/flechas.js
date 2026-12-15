function crearFlechasLista({ pagina, lista }) {
  const FRACCION_DE_PASO = 0.8;
  const TOLERANCIA = 1;

  const icono = trazo => `<svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
    <path d="${trazo}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;

  function crearBoton(clases, etiqueta, trazo, alPulsar) {
    const boton = document.createElement("button");
    boton.type = "button";
    boton.className = clases;
    boton.title = etiqueta;
    boton.setAttribute("aria-label", etiqueta);
    boton.innerHTML = icono(trazo);
    boton.hidden = true;
    boton.addEventListener("click", alPulsar);
    return boton;
  }

  const comportamiento = () => (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth");

  function subir() {
    const distancia = pagina.clientHeight * FRACCION_DE_PASO;
    const llegaAlInicio = lista.getBoundingClientRect().top + distancia >= pagina.getBoundingClientRect().top;
    pagina.scrollTo({ top: llegaAlInicio ? 0 : pagina.scrollTop - distancia, behavior: comportamiento() });
  }

  function bajar() {
    pagina.scrollBy({ top: pagina.clientHeight * FRACCION_DE_PASO, behavior: comportamiento() });
  }

  const contenedor = document.createElement("div");
  contenedor.className = "flechas-lista";
  contenedor.id = "flechasLista";
  const botonSubir = crearBoton("flecha-lista flecha-subir", "Subir en la lista de verbos", "M3 9l4-4 4 4", subir);
  const botonBajar = crearBoton("flecha-lista flecha-bajar", "Bajar en la lista de verbos", "M3 5l4 4 4-4", bajar);
  contenedor.append(botonSubir, botonBajar);
  document.body.appendChild(contenedor);

  function actualizar() {
    const marco = pagina.getBoundingClientRect();
    const caja = lista.getBoundingClientRect();
    const conFoco = document.activeElement;
    botonSubir.hidden = caja.top >= marco.top - TOLERANCIA;
    botonBajar.hidden = caja.bottom <= marco.bottom + TOLERANCIA;
    if (contenedor.contains(conFoco) && conFoco.hidden) {
      const alternativa = [botonSubir, botonBajar].find(boton => !boton.hidden);
      (alternativa ?? pagina).focus({ preventScroll: true });
    }
  }

  pagina.addEventListener("scroll", actualizar, { passive: true });
  window.addEventListener("resize", actualizar);
  const observador = new ResizeObserver(actualizar);
  observador.observe(pagina);
  observador.observe(lista);
  actualizar();

  return { elemento: contenedor, actualizar };
}
