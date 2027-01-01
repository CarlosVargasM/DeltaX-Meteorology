# Tablas científicas

**`umbrales_clima.csv`** Valores de clima que se superan una vez al año (_1) y una vez cada dos años (_2).

- Tipo: estimación. 28 filas.
- Período: 2020 a 2026.
- Fuente: Lluvia: satélite IMERG, 10 km, 2020 a septiembre de 2026. Calor, racha seca y modelo_dia: NASA POWER, 50 km, 2020 a 2026.
- Calidad: Dos registros comparados, no coinciden; propuestas sin aprobar.
- Licencia: NASA, datos abiertos con cita.
- Actualización: Anual.

## Cómo se usan

`consumo/umbrales.mjs` da el umbral de cada territorio para `fetchEnsemble()` de `docs/ensemble.mjs`. Son propuestas: no activan avisos.

## Alcance territorial

Cada fila describe las parcelas candidatas que el maestro asigna al territorio, no la finca ni su límite legal. Los bosques y demás usos del suelo se registran aparte, en los círculos de la Tarea 7.

Cada tabla está una sola vez en GitHub. `metadatos.json` trae las unidades de cada columna. Ninguna es una medición certificada en terreno.

## Historial del aviso

Esta sección es histórica. No describe la situación actual de ninguna cooperativa.

- **Cambio:** el 1 de enero de 2027 se reemplazó el aviso y se retiró la clasificación «en revisión».
- **Motivo:** la distancia, la altitud y las parcelas compartidas ya están declaradas en el maestro y no demuestran un error.
- **Aviso anterior:** «Cada fila describe las parcelas que el maestro asigna al territorio, no un límite confirmado de la cooperativa. En los territorios en revisión hay señales de que esas parcelas no corresponden a su finca: no use sus filas como dato de la cooperativa.»
- **Cooperativas que tenían esa clasificación:** SV-02, SV-04, SV-05, SV-06, SV-07, SV-08, SV-10, SV-17, SV-18, SV-20, SV-21, SV-23, SV-25.
- **Registro completo:** `DeltaX-MRV, panama-dashboard-2027/consumo/alcance_territorial.json`, campo `rectificacion`.
