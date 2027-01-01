# Cómo leer estos datos

`catalogo.json` da la ruta fija de cada archivo de las ocho ramas, con su SHA-256. `leer.py` los descarga, comprueba la huella y los entrega en el formato de cada motor. Solo usa la biblioteca estándar de Python.

```
python leer.py lista
python leer.py indice SV-07 NDVI
python leer.py serie SV-07 PRECTOTCORR
python leer.py rio SV-05 2026-06-01 2026-08-29
```

Los motores leen la rama `main` de cada repositorio. Estos datos están en la rama `panama-clima-diario-2020-2026`: un motor los recibe si se le da la ruta del catálogo. Para que una tarea programada los tome sola, la rama debe unirse a `main`.

| Archivo | Quién lo lee |
|---|---|
| `datos/clima_diario.json` | DeltaX-Meteorology timesfm_forecast.py, con leer.py serie |
| `datos/lluvia_gpm.json` | DeltaX-NaturalResources streamflow_qc.py, con leer.py rio |
