# Verbos Irregulares 🎧

App para practicar los verbos irregulares del inglés **escuchándolos**: lee en voz alta la forma base, el pasado y el participio de cada verbo, con una pausa configurable para repetir en voz alta.

**[Abrir la app](https://irregularverbs.chiguin.com)** · **[Portafolio](https://chiguin.com)**

| Escritorio | Móvil | Android |
|---|---|---|
| ![Vista de escritorio](docs/capturas/escritorio.png) | ![Vista móvil](docs/capturas/movil.png) | ![App en Android](docs/capturas/android.png) |

![Pie de página y firma](docs/capturas/pie.png)

Funciona en el navegador y también puede compilarse como **app para Android** (pensada para celulares y radios de auto).

## Funcionalidades

- 49 verbos agrupados por patrón (`-ought`, `-ept`, `i→a→u`, los tres iguales, etc.)
- Lectura en voz alta de base → pasado → participio, con pronunciación aproximada en pantalla
- Pausa ajustable entre formas (1 a 5 segundos)
- Modo bucle
- Silenciar grupos completos o verbos sueltos, y reactivar verbos dentro de un grupo silenciado
- Notas de uso en verbos con dos formas (*was/were*, *got/gotten*)
- Guía interactiva de 9 pasos, que se puede omitir y repetir con el botón **Guía**
- Flechas para recorrer la lista, visibles solo cuando queda contenido en esa dirección

## Guía y navegación

| Escritorio | Móvil | Android horizontal |
|---|---|---|
| ![Guía en escritorio](docs/capturas/v1.3.0/escritorio-guia.png) | ![Guía en móvil](docs/capturas/v1.3.0/movil-guia.png) | ![Guía en Android horizontal](docs/capturas/v1.3.0/android-horizontal-guia.png) |
| ![Flechas en escritorio](docs/capturas/v1.3.0/escritorio-flechas.png) | ![Flechas en móvil](docs/capturas/v1.3.0/movil-flechas.png) | ![Flechas en Android horizontal](docs/capturas/v1.3.0/android-horizontal-flechas.png) |

La guía aparece hasta que se finaliza u omite (`Esc` equivale a omitir). Si se interrumpe, vuelve a aparecer en la siguiente apertura. En Android, Atrás retrocede un paso y en el primero la cierra.

## Tecnologías

| Parte | Tecnología |
|---|---|
| App | HTML, CSS y JavaScript sin frameworks ni dependencias |
| Voz en navegador | Web Speech API |
| APK | Kotlin + WebView + `TextToSpeech` nativo de Android |
| Pruebas | `node:test` y Chrome sin interfaz, sin paquetes externos |
| Alojamiento | Cloudflare Pages (plan gratuito) |
| Integración continua | GitHub Actions |

## Arquitectura

La app se separa en datos, estado, servicios e interfaz. El mismo contenido de `web/` se publica en el navegador y se empaqueta dentro del APK.

```
web/                    App completa
├── index.html
├── css/                Estilos, hoja compartida de la firma y fuentes locales
└── js/
    ├── configuracion.js          Versión de la app, única fuente para web y Android
    ├── datos/verbos.js           Lista de grupos y verbos
    ├── datos/pasosGuia.js        Textos y elementos destacados de la guía
    ├── estado/progresoGuia.js    Recuerdo local de la guía completada
    ├── estado/seleccion.js       Qué grupos y verbos se ven y cuáles suenan
    ├── servicios/voz.js          Voz: Web Speech API o puente nativo de Android
    ├── servicios/pantallaActiva.js
    ├── servicios/registroErrores.js
    ├── interfaz/vista.js         Dibujo de la interfaz
    ├── interfaz/pie.js           Pie de identidad profesional
    ├── interfaz/guia.js          Guía interactiva
    ├── interfaz/flechas.js       Flechas de la lista
    ├── interfaz/firma.js         Firma de autoría con la versión
    ├── reproductor.js            Recorrido y bucle de reproducción
    └── app.js                    Conecta todo y registra eventos
android/                Proyecto Android que empaqueta /web como assets
herramientas/           Construcción de dist/ para Cloudflare Pages
tests/                  Pruebas de lógica, navegador, firma y publicación
_headers                Cabeceras de seguridad de Cloudflare Pages
```

## Desarrollo

Requiere Node.js 22 o posterior y Chrome o Edge para las pruebas de navegador (si están en otra ruta, define `CHROME_BIN`).

```bash
npm test                             # todas las pruebas
npm run construir                    # genera dist/
cd android && gradle assembleDebug   # compila el APK (requiere Android SDK)
```

Para usar la app sin servidor, abre `web/index.html`.

## Síntesis de voz

La app no incluye un motor propio ni elige una voz concreta: pide inglés (`en-US`) y usa la que entregue el navegador o Android.

| Dónde | Motor | ¿Necesita Internet? |
|---|---|---|
| APK | `TextToSpeech` de Android, con el motor predeterminado del equipo | No, si el motor tiene descargada la voz en inglés. Comprobado con *Speech Services by Google* en un emulador Android 13 en modo avión. Con otro motor o sin la voz descargada puede fallar o requerir conexión. |
| Navegador, voz local (por ejemplo *Microsoft Zira* o *David* en Windows) | Voz instalada en el sistema | No |
| Navegador, voz remota (por ejemplo *Google US English* en Chrome) | Servicio del proveedor | Sí, y el texto de cada verbo se envía a ese proveedor |

Qué voz usa el navegador por defecto depende del navegador y del sistema, y la app no puede garantizar que sea local. En las herramientas de desarrollo, `speechSynthesis.getVoices()` muestra cada voz con `localService: true` cuando es local.

La versión web no funciona sin conexión para abrirse; para usarla sin Internet están el APK o el archivo `web/index.html` descargado.

## Pruebas

| Archivo | Qué comprueba |
|---|---|
| `tests/seleccion.test.js`, `tests/voz.test.js` | Selección de grupos y verbos, datos y texto para la voz |
| `tests/guia.test.js`, `tests/guia-navegador.test.js` | Primera apertura, persistencia, reapertura, Atrás, teclado y disposición de cada paso |
| `tests/flechas-navegador.test.js` | Cuándo aparecen las flechas, desplazamiento y que no tapen la firma ni los controles |
| `tests/limpieza-navegador.test.js` | Cierre de Chrome y del servidor local, reintentos al borrar perfiles temporales y registro de residuos |
| `tests/pie.test.js` | Año, enlaces y copia del correo, con sus casos de fallo |
| `tests/app-navegador.test.js` | Reproducción, bucle, silenciado, puente de voz de Android, diseño adaptable, privacidad y política de contenido |
| `tests/firma.test.js`, `tests/firma-navegador.test.js` | Integridad de la firma, incluidos sabotajes que deben detectarse |
| `tests/publicacion.test.js` | Cabeceras, contenido de `dist/` y huellas de las fuentes |

## Metodología de trabajo

- Ramas `feature/*` → `develop` → `main`, integradas mediante pull request.
- Cada cambio a `main` o pull request ejecuta las pruebas y compila el APK.
- Versionado semántico, con la misma versión en web y Android comprobada por las pruebas.
- La firma de autoría tiene pruebas de integridad, incluidas pruebas que la sabotean para demostrar que se detecta.

## Publicación

Sitio oficial: https://irregularverbs.chiguin.com

Cloudflare Pages, conectado a este repositorio, publica cada cambio de `main`:

| Ajuste | Valor |
|---|---|
| Rama de producción | `main` |
| Comando de compilación | `npm run construir` |
| Directorio de salida | `dist` |
| Variable de entorno | `NODE_VERSION` = `22` |

## Seguridad y privacidad

Sitio estático, sin cuentas, cookies, analítica ni peticiones a servidores externos; las fuentes se sirven desde el propio sitio. Lo único que se guarda, en el propio equipo, es una marca de que la guía ya se completó u omitió. `_headers` aplica una política de seguridad de contenido estricta y el resto de cabeceras.

Cloudflare añade las cabeceras `NEL` y `Report-To`, con las que el navegador puede enviarle informes de errores de red.

La voz la genera el navegador o el sistema Android; ver [Síntesis de voz](#síntesis-de-voz).

## Android

El APK firmado es de uso personal y no se distribuye. El proyecto Android está en `android/` y empaqueta el mismo contenido de `web/`; requiere Android 8.0 o posterior.

```bash
cd android && gradle assembleRelease   # APK de release sin firmar (Gradle 8.11.1, JDK 17 y Android SDK)
```

El APK se firma fuera del repositorio con una clave permanente que no se versiona:

```powershell
.\herramientas\firmar-apk.ps1 -Apk app-release-unsigned.apk -Clave C:\ruta\fuera\del\repositorio.jks
```

La contraseña se escribe cuando `apksigner` la pide; no se guarda ni se pasa como argumento.

La app usa el motor de voz del sistema. Si no habla, revisa en **Ajustes → Idiomas → Salida de texto a voz** que haya un motor instalado (por ejemplo *Speech Services by Google*) con el inglés descargado.

## Licencia y autoría

Código bajo [licencia MIT](LICENSE). Las fuentes Inter y Syne se distribuyen bajo SIL Open Font License 1.1 ([procedencia](web/css/fuentes/PROCEDENCIA.md)).

Proyecto personal de **Chiguin** · by Chiguin
