const PASOS_GUIA = [
  {
    titulo: "Te damos la bienvenida",
    texto: "Aquí practicas los verbos irregulares del inglés escuchándolos. Este recorrido muestra cada función en pocos pasos.",
    objetivos: [],
  },
  {
    titulo: "Grupos de verbos",
    texto: "Toca un grupo para mostrarlo u ocultarlo. Con Todos / Ninguno los muestras todos o vuelves solo al primero.",
    objetivos: ["#selectorGrupos"],
  },
  {
    titulo: "Comenzar y Detener",
    texto: "Comenzar lee base, pasado y participio de cada verbo visible. Mientras suena, el botón cambia a Detener.",
    objetivos: ["#botonComenzar", "#botonDetener"],
  },
  {
    titulo: "Pausa y Bucle",
    texto: "Ajusta los segundos entre formas para repetir en voz alta. Con Bucle, la lista vuelve a empezar al terminar.",
    objetivos: [".pause-row", ".loop-row"],
  },
  {
    titulo: "Progreso",
    texto: "La barra muestra el avance y debajo aparece el verbo que está sonando.",
    objetivos: [".progress-bar", "#estadoTexto"],
  },
  {
    titulo: "Tarjeta de cada verbo",
    texto: "Muestra las tres formas con su pronunciación aproximada. Algunos verbos incluyen una nota de uso.",
    objetivos: [".verb-card"],
  },
  {
    titulo: "Silenciar y reactivar",
    texto: "El altavoz del grupo lo excluye completo. El de cada verbo lo excluye o lo reactiva por separado.",
    objetivos: [".group-title", ".verb-card .loop-toggle-btn"],
  },
  {
    titulo: "Flechas de la lista",
    texto: "Aparecen solo cuando quedan verbos por recorrer hacia arriba o hacia abajo.",
    objetivos: ["#flechasLista"],
  },
  {
    titulo: "Volver a ver la guía",
    texto: "El botón Guía repite este recorrido cuando quieras.",
    objetivos: ["#botonGuia"],
  },
];

if (typeof module !== "undefined") module.exports = { PASOS_GUIA };
