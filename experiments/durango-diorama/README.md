# DGO-3D05 — Animaciones locales de maquinaria y flujo

## Aplicación

Aplicar sobre DGO-3D04 en la rama `diorama`. Extraer el ZIP en la raíz de `Dashboard_Durango`, reemplazar los cinco archivos incluidos y abrir `experiments/durango-diorama/Abrir Diorama Durango.html` en Brave, Chrome o Edge con aceleración gráfica. No instalar dependencias ni iniciar el backend. Se conservan `catalog.js` y `build_portable.py` de las versiones anteriores.

Commit: `DGO-3D05 - Animaciones locales de maquinaria y flujo simulado`

Para regenerar el HTML portátil tras editar fuentes: `python build_portable.py` en la carpeta del diorama. El proyecto también funciona desde un servidor HTTP local estático (por ejemplo `python -m http.server 5188 --bind 127.0.0.1`).

## Cambios

- Movimiento de botellas sobre los transportadores de Línea 1, Línea 5 y Lavadora Línea 2, con separación regular y velocidades ilustrativas. Las demás bandas conservan sus botellas estáticas.
- Indicadores de rotación conceptuales en los dos pozos y las dos tapas de los tanques de Jarabes. No representan señales de marcha, RPM ni niveles reales.
- Pulsos cian animados en los tramos de medición locales de los siete equipos con caudal sintético positivo. Cuatro pulsos por equipo, velocidad visual acotada y creciente con el caudal; no es una simulación física de velocidad o dirección hidráulica. No se animan los colectores ni las derivaciones conceptuales.
- Nuevo control **Maquinaria demo**: congela/reanuda exclusivamente las animaciones mecánicas sin modificar la animación de flujo. El botón **Pausar** detiene ambos relojes. Se respeta la preferencia inicial de movimiento reducido. Al ocultar la pestaña no se acumula un salto de tiempo.
- La ficha del equipo muestra por separado el estado de caudal y el estado de la demostración mecánica. No se infiere marcha de maquinaria a partir del agua: el escenario `demoMotion` es explícito y separado. Línea 3 ilustra caudal positivo con transportador en reposo. Línea 4 conserva cero y las lavadoras Vidrio y Ref Pet conservan ausencia de datos y movimiento no simulado.
- Se mantienen las opciones de cámara, enfoque, etiquetas, red conceptual, iluminación, calidad y tema. La vista de respaldo rasteriza una sola instantánea de los mismos elementos móviles y deshabilita los controles de movimiento; no ofrece FPS ni animación continua.

## Rendimiento

La geometría estática sin red contiene 26,548 triángulos (se retiran las botellas duplicadas de las bandas animadas), más 7,128 de red. Los tres grupos de geometrías reutilizadas mediante instancias son: 28 pulsos de 32 triángulos, 27 botellas de 96 triángulos y 4 rotores de 128 triángulos. Total geométrico con instancias y red: 37,676 triángulos. Cinco llamadas de dibujo con la red visible, cuatro sin ella. Son recuentos derivados del código y comprobados con una interfaz WebGL simulada; no son mediciones de GPU o FPS. No se añaden dependencias, texturas externas ni llamadas a red.

## Criterio operativo protegido

El proyecto original mantiene el balance pendiente de validación física. La topología, la disposición y las señales de esta maqueta son ilustrativas. No se modifica el catálogo (2 pozos, 4 líneas, 3 lavadoras y Jarabes), identificadores, lecturas demo, cálculo de consumo, SQL Server, BOS, autenticación ni archivos del dashboard. No fusionar ni desplegar a producción la rama experimental. Cero y ausencia de datos se mantienen distintos. La siguiente integración deberá conservar esta separación y utilizar solo señales verificadas; un caudal no acredita el estado de marcha de una máquina.

## Validación

- Sintaxis de JavaScript mediante Node y regeneración del HTML autónomo desde las fuentes.
- Playwright/Chromium con el HTML portátil: diez equipos, caudal positivo, cero, ausencia de datos, reposo independiente de caudal, selección, enfoque, restablecer, red visible/oculta, tema oscuro, ambiente nocturno y ausencia de desbordamiento horizontal a 390 × 844 y 844 × 390. Capturas de respaldo inspeccionadas. Sin errores JavaScript de página.
- Prueba lógica con interfaz WebGL simulada: las tres series de instancias cambian con el tiempo; los pulsos se excluyen de los equipos con cero o sin datos; pausar maquinaria congela únicamente botellas y rotores; la pausa global congela las tres series; reanudar conserva continuidad; ocultar red reduce las llamadas de dibujo de cinco a cuatro. Movimiento reducido inicia en pausa.
- Limitación: Chromium del entorno no ofrece un contexto WebGL 2 incluso con SwiftShader solicitado. La prueba simulada no compila ni ejecuta realmente los shaders. Las capturas corresponden a la vista de respaldo estática. Falta verificar el renderizado WebGL y los FPS reales en el equipo del usuario.

## Siguiente paso

DGO-3D06: estudiar y conectar las API de consulta existentes de Durango en modo de solo lectura, con control de autenticación, vigencia, errores y ausencia de datos. Mantener separada la simulación, no inferir estados de marcha ni animar la red conceptual como red operativa.
