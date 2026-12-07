# DGO-3D03 — Materiales, iluminación y sombras conceptuales

## Aplicación

Sobre DGO-3D02, en la rama `diorama`, extraer el ZIP en la raíz de Dashboard_Durango y aceptar reemplazar los archivos incluidos. No eliminar `catalog.js` ni `build_portable.py` de 3D01. Abrir `experiments/durango-diorama/Abrir Diorama Durango.html` en Brave, Chrome o Edge con aceleración gráfica habilitada. Recargar si estaba abierto. No requiere npm, servidor, Internet, credenciales ni conexión a SQL Server. Para regenerar el HTML tras editar las fuentes: `python build_portable.py`. Alternativamente, dentro de esta carpeta: `python -m http.server 5188 --bind 127.0.0.1` y abrir `http://127.0.0.1:5188/index.html`.

Commit: `DGO-3D03 - Materiales iluminacion y sombras conceptuales del diorama`

## Cambios DGO-3D03

- Se añadieron sombras de contacto simuladas en pads y áreas de apoyo para mejorar la lectura de profundidad sin introducir transparencias costosas.
- Nuevo control de **Iluminación** con tres perfiles conceptuales: Día, Tarde y Noche. Ajusta fondo, tono general y sombreado del modelo.
- Shader WebGL mejorado con luz principal, luz de relleno, brillo especular suave, realce por altura y ribeteado sutil para reforzar materiales metálicos, cubiertas y gabinetes.
- Respaldo 2D enriquecido con un sombreado aproximado equivalente para conservar mejor la separación visual cuando WebGL no está disponible.
- Fondo escénico mejorado con ambiente por perfil de iluminación y mejor jerarquía visual de la maqueta.
- Se conserva el modelado industrial de DGO-3D02, ahora con una presentación más cercana a una maqueta técnica pulida.
- La geometría base se mantiene prácticamente igual; el cambio principal está en materiales, iluminación y percepción de volumen.

## Conservado de DGO-3D02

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

DGO-3D04: incorporar topología hidráulica conceptual, tuberías entre zonas y primeras conexiones visuales entre procesos. Seguir sin inferir plano real ni balance operativo.
