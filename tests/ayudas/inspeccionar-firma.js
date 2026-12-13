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

  const caja = firma.getBoundingClientRect();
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

module.exports = { inspeccionarFirma };
