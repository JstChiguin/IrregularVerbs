const FirmaAutoria = (() => {
  function montar(contenedor, { documento = document, version = VERSION_APP } = {}) {
    const firma = documento.createElement("div");
    firma.className = "hero-brand";
    const autor = documento.createElement("span");
    autor.textContent = "Chiguin";
    const etiquetaVersion = documento.createElement("small");
    etiquetaVersion.textContent = `v${version}`;
    firma.append("by ", autor, etiquetaVersion);
    contenedor.append(firma);
  }

  return { montar };
})();

FirmaAutoria.montar(document.body);
