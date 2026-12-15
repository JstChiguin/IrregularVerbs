const CLAVE_GUIA_COMPLETADA = "irregularverbs.guiaCompletada";

function crearProgresoGuia(obtenerAlmacen, registro) {
  function completada() {
    try {
      return obtenerAlmacen().getItem(CLAVE_GUIA_COMPLETADA) === "1";
    } catch (error) {
      registro.registrar("ProgresoGuia", "completada", error);
      return false;
    }
  }

  function marcarCompletada() {
    try {
      obtenerAlmacen().setItem(CLAVE_GUIA_COMPLETADA, "1");
    } catch (error) {
      registro.registrar("ProgresoGuia", "marcarCompletada", error);
    }
  }

  return { completada, marcarCompletada };
}

if (typeof module !== "undefined") module.exports = { crearProgresoGuia, CLAVE_GUIA_COMPLETADA };
