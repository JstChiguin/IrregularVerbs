function crearGuia({ pasos, pagina, capasInertes, alAbrir, alCompletar }) {
  const MARGEN = 8;
  const SEPARACION = 10;
  const HOLGURA_FOCO = 4;
  const ALTO_MINIMO_FOCO = 40;

  function crear(etiqueta, clases, texto) {
    const elemento = document.createElement(etiqueta);
    elemento.className = clases;
    if (texto !== undefined) elemento.textContent = texto;
    return elemento;
  }

  function crearBoton(clases, texto, alPulsar) {
    const boton = crear("button", clases, texto);
    boton.type = "button";
    boton.addEventListener("click", alPulsar);
    return boton;
  }

  const capa = crear("div", "guia");
  capa.hidden = true;
  const foco = crear("div", "guia-foco");
  foco.setAttribute("aria-hidden", "true");

  const panel = crear("div", "guia-panel");
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "true");
  panel.setAttribute("aria-labelledby", "guiaTitulo");
  panel.setAttribute("aria-describedby", "guiaTexto");

  const contador = crear("div", "guia-contador");
  const titulo = crear("h2", "guia-titulo");
  titulo.id = "guiaTitulo";
  const texto = crear("p", "guia-texto");
  texto.id = "guiaTexto";
  const contenido = crear("div", "guia-contenido");
  contenido.setAttribute("aria-live", "polite");
  contenido.append(contador, titulo, texto);

  const botonOmitir = crearBoton("guia-boton guia-omitir", "Omitir", () => finalizar());
  const botonAnterior = crearBoton("guia-boton guia-anterior", "Anterior", () => mostrar(indice - 1));
  const botonSiguiente = crearBoton("guia-boton guia-siguiente", "Siguiente", () => {
    if (indice === pasos.length - 1) finalizar();
    else mostrar(indice + 1);
  });
  const acciones = crear("div", "guia-acciones");
  acciones.append(botonOmitir, botonAnterior, botonSiguiente);

  panel.append(contenido, acciones);
  capa.append(foco, panel);
  document.body.appendChild(capa);

  let indice = 0;
  let abierta = false;
  let focoPrevio = null;

  function elementosObjetivo() {
    return pasos[indice].objetivos
      .map(selector => document.querySelector(selector))
      .filter(elemento => elemento && elemento.getClientRects().length > 0);
  }

  function unirCajas(elementos) {
    const cajas = elementos.map(elemento => elemento.getBoundingClientRect()).filter(caja => caja.width > 0);
    if (cajas.length === 0) return null;
    return {
      left: Math.min(...cajas.map(caja => caja.left)),
      top: Math.min(...cajas.map(caja => caja.top)),
      right: Math.max(...cajas.map(caja => caja.right)),
      bottom: Math.max(...cajas.map(caja => caja.bottom)),
    };
  }

  function limites() {
    const firma = document.querySelector(".hero-brand");
    return {
      superior: MARGEN,
      inferior: (firma ? firma.getBoundingClientRect().top : window.innerHeight) - MARGEN,
      ancho: document.documentElement.clientWidth,
    };
  }

  const acotar = (valor, minimo, maximo) => Math.max(minimo, Math.min(valor, maximo));

  function ubicacion(objetivo, alto, ancho, area, borde) {
    const visible = objetivo.top >= 0 && objetivo.bottom <= borde;
    const debajo = objetivo.bottom + SEPARACION;
    if (visible && debajo + alto <= area.inferior) return { arriba: debajo };
    const encima = Math.min(objetivo.top - SEPARACION, area.inferior) - alto;
    if (visible && encima >= area.superior) return { arriba: encima };
    const alturaLateral = acotar(objetivo.top, area.superior, area.inferior - alto);
    if (visible && area.ancho - objetivo.right - SEPARACION >= ancho + MARGEN) {
      return { arriba: alturaLateral, izquierda: objetivo.right + SEPARACION };
    }
    if (visible && objetivo.left - SEPARACION >= ancho + MARGEN) {
      return { arriba: alturaLateral, izquierda: objetivo.left - SEPARACION - ancho };
    }
    return null;
  }

  function dibujarFoco(caja) {
    foco.classList.toggle("sin-objetivo", !caja);
    const marco = caja
      ? {
        left: caja.left - HOLGURA_FOCO,
        top: caja.top - HOLGURA_FOCO,
        width: caja.right - caja.left + HOLGURA_FOCO * 2,
        height: caja.bottom - caja.top + HOLGURA_FOCO * 2,
      }
      : { left: 0, top: 0, width: 0, height: 0 };
    Object.entries(marco).forEach(([propiedad, valor]) => { foco.style[propiedad] = `${valor}px`; });
  }

  function posicionar() {
    if (!abierta) return;
    const area = limites();
    panel.style.maxHeight = `${area.inferior - area.superior}px`;
    const alto = panel.offsetHeight;
    const ancho = panel.offsetWidth;
    const centradoHorizontal = (area.ancho - ancho) / 2;
    const elementos = elementosObjetivo();
    let objetivo = unirCajas(elementos);

    if (!objetivo) {
      panel.style.top = `${acotar((window.innerHeight - alto) / 2, area.superior, area.inferior - alto)}px`;
      panel.style.left = `${centradoHorizontal}px`;
      dibujarFoco(null);
      return;
    }

    const enPagina = elementos.every(elemento => pagina.contains(elemento));
    const borde = enPagina ? pagina.getBoundingClientRect().bottom : window.innerHeight;
    let lugar = ubicacion(objetivo, alto, ancho, area, borde);
    if (!lugar && enPagina) {
      pagina.scrollTop += objetivo.top - area.superior - HOLGURA_FOCO;
      objetivo = unirCajas(elementos);
      lugar = ubicacion(objetivo, alto, ancho, area, borde);
    }

    let resaltado = objetivo;
    if (!lugar) {
      const panelAbajo = area.inferior - alto;
      if (objetivo.top <= panelAbajo - SEPARACION - ALTO_MINIMO_FOCO) {
        lugar = { arriba: panelAbajo };
        resaltado = { ...objetivo, bottom: Math.min(objetivo.bottom, panelAbajo - SEPARACION) };
      } else {
        lugar = { arriba: area.superior };
        resaltado = { ...objetivo, top: Math.max(objetivo.top, area.superior + alto + SEPARACION) };
      }
    }

    const izquierda = lugar.izquierda ?? acotar((objetivo.left + objetivo.right - ancho) / 2, MARGEN, area.ancho - ancho - MARGEN);
    panel.style.top = `${lugar.arriba}px`;
    panel.style.left = `${izquierda}px`;
    dibujarFoco({ ...resaltado, bottom: Math.min(resaltado.bottom, borde - HOLGURA_FOCO) });
  }

  function mostrar(nuevoIndice) {
    indice = acotar(nuevoIndice, 0, pasos.length - 1);
    const paso = pasos[indice];
    contador.textContent = `Paso ${indice + 1} de ${pasos.length}`;
    titulo.textContent = paso.titulo;
    texto.textContent = paso.texto;
    contenido.scrollTop = 0;
    botonAnterior.hidden = indice === 0;
    botonSiguiente.textContent = indice === pasos.length - 1 ? "Finalizar" : "Siguiente";
    posicionar();
    if (!panel.contains(document.activeElement)) botonSiguiente.focus({ preventScroll: true });
  }

  function abrir() {
    if (abierta) return;
    abierta = true;
    focoPrevio = document.activeElement;
    alAbrir();
    capasInertes.forEach(elemento => { elemento.inert = true; });
    capa.hidden = false;
    mostrar(0);
    botonSiguiente.focus({ preventScroll: true });
  }

  function cerrar() {
    if (!abierta) return;
    abierta = false;
    capa.hidden = true;
    capasInertes.forEach(elemento => { elemento.inert = false; });
    const destino = focoPrevio && focoPrevio !== document.body && focoPrevio.isConnected ? focoPrevio : pagina;
    destino.focus({ preventScroll: true });
  }

  function finalizar() {
    alCompletar();
    cerrar();
  }

  function retroceder() {
    if (!abierta) return false;
    if (indice === 0) cerrar();
    else mostrar(indice - 1);
    return true;
  }

  function atraparTabulador(evento) {
    const botones = [botonOmitir, botonAnterior, botonSiguiente].filter(boton => !boton.hidden);
    const actual = botones.indexOf(document.activeElement);
    const avance = evento.shiftKey ? -1 : 1;
    const siguiente = actual < 0 ? 0 : (actual + avance + botones.length) % botones.length;
    evento.preventDefault();
    botones[siguiente].focus();
  }

  document.addEventListener("keydown", evento => {
    if (!abierta) return;
    if (evento.key === "Escape") {
      evento.preventDefault();
      finalizar();
    } else if (evento.key === "Tab") atraparTabulador(evento);
  });
  window.addEventListener("resize", posicionar);
  document.fonts?.ready.then(posicionar);

  return { abrir, retroceder };
}
