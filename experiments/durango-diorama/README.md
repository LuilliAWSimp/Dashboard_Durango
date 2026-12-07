# DGO-3D04 — Red hidráulica conceptual y tuberías 3D

## Aplicación

Aplicar sobre DGO-3D03, exclusivamente en la rama `diorama`, extrayendo el ZIP en la raíz de `Dashboard_Durango` y aceptando el reemplazo de los cinco archivos incluidos. Conservar `catalog.js` y `build_portable.py` de los incrementales anteriores. Abrir `experiments/durango-diorama/Abrir Diorama Durango.html` en Brave, Chrome o Edge con aceleración gráfica habilitada. No requiere instalar dependencias, iniciar el dashboard ni acceder a Internet, SQL Server o BOS.

Commit: `DGO-3D04 - Red hidraulica conceptual y tuberias 3D`

Para regenerar el HTML autónomo tras editar los archivos fuente: `python build_portable.py` dentro de `experiments/durango-diorama`. Alternativamente, se puede ejecutar `python -m http.server 5188 --bind 127.0.0.1` desde esa carpeta y abrir `http://127.0.0.1:5188/index.html`.

## Cambios

- Capa independiente de tuberías 3D: dos colectores ilustrativos, diez derivaciones hacia las maquetas de medidores, un paso elevado sobre la vía de servicio, codos redondeados, manguitos y soportes metálicos con bases.
- Botón **Red conceptual**, visible por defecto en esta demostración local. Permite mostrar u ocultar exclusivamente la capa nueva, también con el teclado. La leyenda de tuberías cambia con la visibilidad de la red. Se conserva el trazado local de cada equipo incluso si se oculta la red.
- Tuberías en gris azulado, sin flechas, caudales asignados ni animaciones entre equipos. Los marcadores cian preexistentes siguen siendo únicamente indicadores locales de flujo simulado positivo. Ningún dato, selección, estado de sensor o cálculo depende de la red conceptual.
- `conceptualRoutes()` y `networkLayout` separan los recorridos ilustrativos del catálogo. Los recorridos utilizan las coordenadas de las maquetas, no coordenadas físicas. No deben emplearse como modelo hidráulico operativo.
- Se conservan cámara orbital, zoom, vista superior, enfoque, temas, iluminación Día/Tarde/Noche, etiquetas, pausa y perfiles de calidad gráfica. Se habilita el control de red también en el respaldo sin WebGL y se deshabilita el selector de calidad en ese modo porque no afecta su rasterización.
- Geometría de tuberías agrupada en un buffer estático independiente: 7,128 triángulos, 769,824 bytes de atributos. Base 3D03: 29,012 triángulos; total con red visible: 36,140 (sin contar marcadores instanciados). En WebGL se añade una sola llamada de dibujo al mostrar la red; con los marcadores activos son tres llamadas según el código, dos si se oculta. No son mediciones reales de rendimiento GPU.

## Criterio físico protegido

El proyecto original (`frontend/src/config/plantCapabilities.ts`, `docs/incrementales/CAMBIOS_HOMOLOGACION_DURANGO_19_BALANCE_CONTRATO_PROTEGIDO.md` y `CAMBIOS_HOMOLOGACION_DURANGO_41_BALANCE_CONCESION.md`) conserva `balance = pending_physical_validation`. No están confirmados la fuente base, el alcance compartido de los pozos, medidores en serie, reúso, entradas paralelas ni consumos finales aditivos. La unión gráfica de las zonas de esta versión es un ejemplo hipotético expresamente identificado como tal en pantalla; no confirma ninguna de esas relaciones. No se calcula balance, diferencia, pérdidas ni eficiencia.

Los 10 equipos y sus identificadores y valores sintéticos permanecen iguales: 2 pozos, 4 líneas, 3 lavadoras y Jarabes. Las dos lavadoras sin identificador numérico conservan `null`. Cero y ausencia de datos siguen siendo diferentes. No se modifica ningún archivo del dashboard, backend, base de datos, SCADA, fórmulas, autenticación ni producción. No fusionar ni desplegar la rama experimental.

## Validación realizada

- `node --check app.js` correcto; HTML portátil regenerado desde fuentes; catálogo y generador de HTML sin cambios respecto a DGO-3D02.
- Geometría: atributos finitos, conteo de triángulos, 10 derivaciones únicas con origen en los extremos de los medidores ilustrativos y final sobre su colector; dos colectores y paso elevado.
- Playwright/Chromium con el contenido exacto del HTML portátil: visibilidad de la capa y su leyenda, cambio verificable del lienzo al ocultar la red y restauración al mostrarla con teclado; selección de Línea 4 (0.00 / Sin flujo), Lavadora Vidrio (— / Sin datos) y Jarabes; enfoque, vista superior, restablecer, etiquetas, tema oscuro, iluminación nocturna y ausencia de desbordamiento horizontal a 390 × 844 y 844 × 390. Sin errores JavaScript de página en estas pruebas. Capturas inspeccionadas.
- Limitación: este Chromium no expone WebGL 2 incluso con SwiftShader solicitado y bloquea la navegación file://. Se verificó el contenido autónomo cargándolo en el navegador de pruebas, no el renderizado acelerado. La prueba de apertura local, sombreado GPU, animación y FPS reales queda para Brave/Chrome/Edge del usuario.

## Siguiente paso

DGO-3D05: animaciones locales de equipos y medidores, con comportamientos diferenciados entre flujo positivo, cero y ausencia de datos. No animar tuberías interequipos ni inferir estados de maquinaria a partir de un caudal hasta contar con señales y topología verificadas.
