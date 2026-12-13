function inspeccionarFirma(version) {
  const firmas = document.querySelectorAll(".hero-brand");
  if (firmas.length !== 1) return [`debe haber una firma y hay ${firmas.length}`];
  const firma = firmas[0];
  const problemas = [];
  if (firma.textContent !== `by Chiguinv${version}`) problemas.push(`contenido distinto: ${firma.textContent}`);
  const texto = firma.innerText.replace(/\s*\n\s*/g, "|");
  if (texto !== `by Chiguin|v${version}`) problemas.push(`texto distinto: ${texto}`);

  for (let nodo = firma; nodo; nodo = nodo.parentElement) {
    const estilo = getComputedStyle(nodo);
    if (estilo.display === "none" || estilo.visibility !== "visible" || Number(estilo.opacity) < 0.5) problemas.push("oculta");
    if (estilo.clipPath !== "none") problemas.push("recortada");
  }
  for (const nodo of [firma, ...firma.querySelectorAll("*")]) {
    const estilo = getComputedStyle(nodo);
    if (parseFloat(estilo.fontSize) < 9 || /rgba\(.*,\s*0\)|transparent/.test(estilo.color)) problemas.push("texto ilegible");
    if (estilo.display === "none" || estilo.visibility !== "visible" || Number(estilo.opacity) < 0.5) problemas.push("parte oculta");
  }

  for (const nodo of [firma, ...firma.querySelectorAll("*")]) {
    const estilo = getComputedStyle(nodo);
    for (const pseudo of ["::before", "::after"]) {
      if (!["none", "normal"].includes(getComputedStyle(nodo, pseudo).content)) problemas.push("contenido agregado por CSS");
    }
    if (estilo.fontVariantCaps !== "normal" || estilo.textTransform !== "none") problemas.push("mayúsculas alteradas");
    if (estilo.filter !== "none" || /rgba\(.*,\s*0\)/.test(estilo.webkitTextFillColor)) problemas.push("texto invisible");
  }
  if (getComputedStyle(firma).pointerEvents !== "none") problemas.push("intercepta toques");

  const caja = firma.getBoundingClientRect();
  if (caja.width < 60 || caja.height < 30) problemas.push("demasiado pequeña");
  const autor = firma.querySelector("span");
  const etiqueta = firma.querySelector("small");
  if (autor && etiqueta) {
    const rango = document.createRange();
    rango.setStart(firma, 0);
    rango.setEndAfter(autor);
    const texto = rango.getBoundingClientRect();
    const numero = document.createRange();
    numero.selectNodeContents(etiqueta);
    const version = numero.getBoundingClientRect();
    if (version.top < texto.bottom - 3) problemas.push("la versión no está debajo");
    if (Math.abs((texto.left + texto.right) / 2 - (version.left + version.right) / 2) > 2) problemas.push("la versión no está centrada");
    if (parseFloat(getComputedStyle(etiqueta).fontSize) >= parseFloat(getComputedStyle(firma).fontSize)) problemas.push("la versión no es más pequeña");
  }
  if (getComputedStyle(firma).position !== "fixed") problemas.push("no es flotante");
  if (Math.abs(innerHeight - caja.bottom - 16) > 2) problemas.push("no está abajo");
  const margenDerecho = document.documentElement.clientWidth - caja.right;
  if (Math.abs(margenDerecho - 16) > 2) problemas.push("no está a la derecha");
  const eventos = firma.style.pointerEvents;
  firma.style.pointerEvents = "auto";
  const encima = document.elementFromPoint(caja.left + caja.width / 2, caja.top + caja.height / 2);
  firma.style.pointerEvents = eventos;
  if (!encima || !firma.contains(encima)) problemas.push("tapada");
  return [...new Set(problemas)];
}

function controlesBajoLaFirma() {
  const firma = document.querySelector(".hero-brand").getBoundingClientRect();
  return [...document.querySelectorAll("button, input, a[href], label")].filter(control => {
    let { left, right, top, bottom } = control.getBoundingClientRect();
    for (let nodo = control.parentElement; nodo && nodo !== document.documentElement; nodo = nodo.parentElement) {
      if (getComputedStyle(nodo).overflowY === "visible") continue;
      const marco = nodo.getBoundingClientRect();
      const relleno = nodo === document.body ? parseFloat(getComputedStyle(nodo).paddingBottom) : 0;
      top = Math.max(top, marco.top);
      bottom = Math.min(bottom, marco.bottom - relleno);
    }
    return right > left && bottom > top && left < firma.right && right > firma.left && top < firma.bottom && bottom > firma.top;
  }).map(control => control.id || control.className || control.tagName);
}

module.exports = { inspeccionarFirma, controlesBajoLaFirma };
