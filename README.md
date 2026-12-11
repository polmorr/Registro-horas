# Mis horas: PWA

App para registrar horas por eventos y partidos (días de montaje, día del evento, desmontaje), saber lo pendiente de cobrar y ver totales, gráficos y medias.

Es una web estática: no hay que compilar nada ni instalar dependencias. Se sube tal cual a GitHub Pages y se instala en iPhone y Android desde el navegador.

## Archivos

```
index.html            Página de la app (estilos incluidos)
manifest.json         Datos para instalarla (nombre, iconos, colores)
sw.js                 Service worker: guarda la app para usarla sin conexión
.nojekyll             Hace que GitHub Pages sirva los archivos tal cual
js/app.js             Lógica de la app
js/seed.js            Tu historial (oct. 2025 – dic. 2026), importable con un botón
fonts/                Tipografía Hanken Grotesk (licencia OFL, en OFL.txt)
icons/                Iconos de la app (normales, "maskable" para Android y Apple)
```

Todas las rutas son relativas (`./`), así que la app funciona igual en `https://usuario.github.io/` que en `https://usuario.github.io/mis-horas/`.

## Publicar en GitHub Pages

1. Crea un repositorio en GitHub, por ejemplo `mis-horas`. Puede ser público; tus datos no se suben nunca, se quedan en tu móvil.
2. Pulsa **Add file → Upload files** y arrastra **el contenido** de esta carpeta (no la carpeta en sí). `index.html` tiene que quedar en la raíz del repositorio.
   - El archivo `.nojekyll` está oculto en algunos sistemas. Si no lo ves, créalo en GitHub con **Add file → Create new file**, llamado `.nojekyll` y vacío.
3. Ve a **Settings → Pages**. En *Build and deployment* elige **Deploy from a branch**, rama `main` y carpeta `/ (root)`, y guarda.
4. En uno o dos minutos la app estará en `https://TU-USUARIO.github.io/mis-horas/`.

## Instalar en el móvil

- **iPhone (Safari):** abre la dirección, pulsa **Compartir** (el cuadrado con la flecha) y luego **Añadir a pantalla de inicio**. Tiene que ser desde Safari.
- **Android (Chrome):** abre la dirección y pulsa **Instalar app** en el aviso o en el menú ⋮. También aparece un botón en la pestaña **Totales**.

Después de abrirla una vez con conexión, funciona entera sin conexión: crear y editar eventos y días, marcar pagos, totales, gráficos, copias de seguridad y CSV.

## Pasar tus datos desde la versión de Claude

1. En la versión de Claude, ve a **Totales** y pulsa **Copiar copia para la app**.
2. En la app instalada, ve a **Totales → Copias de seguridad → Importar copia**, pega el texto y pulsa **Importar**.

Si prefieres empezar desde el historial que te preparé, pulsa **Importar historial** en la app. Los días que hayas añadido en Claude después de esa importación no estarán ahí; para tenerlos, usa la copia.

## Dónde se guardan los datos

- Se guardan **solo en el dispositivo**: en IndexedDB, con una copia en `localStorage`. La app pide al navegador almacenamiento persistente para que no los borre.
- **No se sincronizan** entre móviles ni con el ordenador. Para pasarlos de un sitio a otro, usa **Exportar copia** e **Importar copia**.
- En iPhone, instala la app en la pantalla de inicio. Safari puede borrar los datos de webs **no instaladas** que no se usan en unas semanas.
- Haz una **copia de seguridad** de vez en cuando con *Totales → Exportar copia*. En el móvil se abre el menú de compartir para guardarla en Archivos, Drive o enviártela.

## Actualizar la app

Si cambias cualquier archivo, abre `sw.js` y sube el número de versión:

```js
const VERSION = 'mis-horas-v1.0.1';
```

Si no lo cambias, los móviles seguirán usando la versión guardada. Al abrir la app aparecerá el aviso **«Hay una versión nueva · Actualizar»**. Tus datos no se pierden al actualizar.

## Qué se ha cambiado respecto a la versión de Claude

| En Claude | En la PWA |
|---|---|
| Base de datos de tu cuenta de Claude (`claude.use('db')`, `claude.use('user')`) | IndexedDB + `localStorage` en el dispositivo, con almacenamiento persistente |
| Tipografía cargada desde Google Fonts | Archivos de fuente incluidos en `fonts/` (funcionan sin conexión) |
| Tema claro/oscuro del visor de Claude (`data-theme`, `light-dark()`) | Sigue el modo claro/oscuro del móvil (`prefers-color-scheme`), compatible con iOS 15.4 o posterior |
| Solo «Copiar CSV» (el visor no permite descargas) | «Descargar CSV» y «Copiar CSV» |
| Sin copias de seguridad | Exportar e importar copia (.json) |
| — | Instalación, iconos, funcionamiento sin conexión y aviso de versión nueva |

Ya no queda ninguna dependencia de servicios de Claude ni de otros servidores: la app no hace ninguna petición fuera de su propia dirección.
