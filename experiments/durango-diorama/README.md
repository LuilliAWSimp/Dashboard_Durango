# DGO-3D02 — Diorama experimental de Durango

## Aplicación

Sobre DGO-3D01, en la rama `diorama`, extraer el ZIP en la raíz de Dashboard_Durango y aceptar reemplazar los cinco archivos incluidos. No eliminar `catalog.js` ni `build_portable.py` de 3D01. Abrir `experiments/durango-diorama/Abrir Diorama Durango.html` en Brave, Chrome o Edge con aceleración gráfica habilitada. Recargar si estaba abierto. No requiere npm, servidor, Internet, credenciales ni conexión a SQL Server. Para regenerar el HTML tras editar las fuentes: `python build_portable.py`. Alternativamente, dentro de esta carpeta: `python -m http.server 5188 --bind 127.0.0.1` y abrir `http://127.0.0.1:5188/index.html`.

Commit: `DGO-3D02 - Modelado industrial y mejora de composicion del diorama`

## Cambios DGO-3D02

- Base biselada, pavimento, vía de servicio, pasos peatonales, bordillos, perímetro, luminarias y áreas técnicas conceptuales.
- Pozos con cabezal, motor vertical, gabinete eléctrico, cubierta y elementos de protección.
- Líneas de producción con estructura industrial, paneles de inspección, transportador, botellas y ventilación superior.
- Lavadoras con carrocería de túnel industrial, ventanas de servicio, motor, gabinete y transportador. Diferenciación cromática conceptual entre equipos.
- Jarabes con tanques, tapas, soportes, refuerzos, gabinete y escalera.
- Bridas, válvulas y accesorios de tubería representados localmente, no conexiones entre equipos. Normales suaves en cilindros y conos truncados en WebGL. El respaldo aproxima la iluminación con normales medias por triángulo.
- Botón Enfocar equipo y control Mostrar/Ocultar etiquetas; Restablecer o Superior devuelve el centro de cámara al conjunto completo. Mayor alcance de zoom.
- Geometría estática agrupada: 28,772 triángulos / 86,316 vértices / 3,107,376 bytes de atributos Float32 (3D01: 12,020 triángulos). Indicadores de flujo instanciados en una sola llamada adicional: dos draw calls por fotograma según el código (1 escena, 1 indicadores), en lugar de 22 con los siete equipos activos del catálogo demo. Las etiquetas solo recalculan sus posiciones cuando cambia cámara o dimensiones. Calidad Alta usa escala interna 1.25x, Media 1x y Baja 0.65x. No se han medido FPS acelerados en este entorno; la mayor geometría puede afectar rendimiento.

## Conservado de DGO-3D01

- Catálogo de 2 pozos, 4 líneas, 3 lavadoras y Jarabes derivado de `frontend/src/config/plantCapabilities.ts`, sin cambiar identificadores ni valores simulados. Las dos lavadoras sin ID numérico conservan null. Cero real simulado y ausencia de datos permanecen distintos.
- Los valores mostrados son sintéticos, no operativos. Solo se animan marcadores locales donde hay flujo simulado positivo. Sin conexiones hidráulicas inferidas ni cálculo de balance. Los detalles, cantidades de tanques, recorridos, posiciones y tipos de maquinaria son ilustrativos, no un levantamiento de la planta real.
- Motor WebGL 2 sin dependencias, cámara orbital, vista superior, selección, pausa, temas claro/oscuro, perfiles de resolución y respaldo estático bajo demanda si WebGL 2 no está disponible.
- Dashboard, backend, autenticación, base de datos, SCADA y archivos de producción intactos. No fusionar ni desplegar la rama experimental todavía.

## Validación

- Sintaxis de los módulos y regeneración del HTML autónomo.
- Verificación de cantidad de geometría y valores finitos mediante Node.js.
- Playwright/Chromium: 10 equipos y etiquetas, selección de Línea 4 (0.00 / Sin flujo), Lavadora Vidrio (— / Sin datos), cambio de tema, enfoque de Jarabes y Pozo 1, mostrar/ocultar etiquetas, restablecer, vista superior y viewport móvil de 390 px sin desbordamiento horizontal. Sin errores JavaScript de página en las pruebas realizadas. Inspección de capturas en claro, oscuro, general, acercamientos y móvil.
- Limitación: Chromium del entorno sigue sin exponer WebGL 2, incluso solicitando SwiftShader. Las capturas son del respaldo rasterizado por CPU, no del render acelerado. Pendiente comprobar instancing, shaders, animación y FPS reales en Brave del usuario. DGO-3D01 fue observado a 28 FPS en calidad alta en la captura del usuario; no es un benchmark reproducido aquí.

## Siguiente paso

DGO-3D03: mejorar materiales industriales, iluminación y sombras de contacto, manteniendo perfiles gráficos. Solicitar plano o fotografías autorizadas antes de establecer la topología física de Durango. No conectar datos reales ni modificar los balances hasta las etapas correspondientes.
