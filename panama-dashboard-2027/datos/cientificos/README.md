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

Cada tabla está una sola vez en GitHub. `metadatos.json` trae las unidades de cada columna. Ninguna es una medición certificada en terreno.
