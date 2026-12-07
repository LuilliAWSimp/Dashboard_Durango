# DGO-3D01 — Diorama experimental de Durango

## Inicio rápido

Abrir `Abrir Diorama Durango.html` en Brave, Chrome o Edge, con la aceleración gráfica habilitada. El archivo es autónomo: no requiere npm, servidor, Internet ni credenciales. Para regenerarlo tras cambios de código ejecutar `python build_portable.py`. Alternativamente, ejecutar `python -m http.server 5188 --bind 127.0.0.1` dentro de esta carpeta y abrir `http://127.0.0.1:5188/index.html`.

## Alcance

- Catalogación derivada de `frontend/src/config/plantCapabilities.ts`: 2 pozos, 4 líneas, 3 lavadoras y Jarabes. Identidades operativas preservadas; las dos lavadoras sin ID numérico conservan null.
- Geometrías procedurales de ejemplo, sin modelos externos; la planta, distribución, edificios, tuberías internas, posición y forma de equipos no están validados físicamente. No se trazan enlaces entre equipos ni se calcula un balance.
- Las lecturas son fijas y sintéticas, deliberadamente incluyen ejemplos de cero y ausencia de datos. Ninguna es operativa. No se accede a SQL Server, FastAPI ni BOS, no se modifica la autenticación, reportes ni programaciones. La simulación solo anima indicadores locales de flujo positivo; no modifica los datos.
- Cámara orbital, zoom, vista superior, selección por etiquetas, lista y clic aproximado sobre equipos, modo claro/oscuro, pausa, tres escalas internas de renderizado y FPS. Al pausar se renderiza únicamente ante cambios; se respeta movimiento reducido. Sin WebGL 2 se utiliza una vista estática bajo demanda del mismo modelo, calculada por CPU, con selección y cámara; se deshabilitan animación y perfiles gráficos. El estado se identifica explícitamente.
- El motor WebGL 2 directo es provisional para no depender de npm: la descarga de Three.js no estuvo disponible en el entorno de desarrollo. Para etapas siguientes evaluar Three.js y su integración React.

## Rama de desarrollo

Desde la raíz del repositorio real, con el árbol de trabajo limpio, crear `experiment/durango-diorama` desde la rama actual (`git switch -c experiment/durango-diorama`). Extraer el incremental en la raíz y ejecutar el HTML en `experiments/durango-diorama/`. No cambiar la rama de producción ni ejecutar git pull en el servidor de planta. El ZIP de entrada no contiene el historial Git, por lo que no se ha creado ni publicado una rama remota.

## Validación

- Comprobación de sintaxis JS mediante `node --check app.js` y `node --check catalog.js`.
- Chromium local del entorno no expone WebGL ni WebGL 2, y las navegaciones a un servidor local estaban bloqueadas por política del entorno. Se verificó el HTML autónomo mediante contenido local en Playwright, con el modo de respaldo, selección, valores cero y ausentes, cámara superior, tema y ancho móvil. La prueba visual corresponde al modo de respaldo.
- Render acelerado, animación, calidad gráfica, FPS, gestos reales en móvil y compatibilidad en equipos de planta quedan por validar. No hay mediciones de GPU real.

## Siguiente paso

Validar visualización y FPS en Brave del usuario y una PC de planta. Conseguir plano o fotografías autorizadas para corregir disposición física antes de trazar conexiones. Preparar integración de solo lectura con las API existentes, siguiendo los estados operativos y reglas de ausencia de datos. Mantener el balance protegido hasta validar topología, no generar relaciones hidráulicas por inferencia.
