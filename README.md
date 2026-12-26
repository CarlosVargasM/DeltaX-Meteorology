# DeltaX – Meteorology

Proyecto independiente inspirado en la experiencia de Meteorología Argentina (https://meteoar.com.ar/), no afiliado a sus autores ni al SMN. No sustituye Earth Dynamics ni CFD.

## Alcance
Precipitación georreferenciada animada en mm/h, representación visual 3D, descargas eléctricas, distancia a fenómenos, realidad aumentada mediante cámara, relieve real y aplicación web/móvil. Panamá primero: Cerro Ancón, Parque Natural Metropolitano y Biomuseo/Parque. Extensible a El Salvador, Perú y República Dominicana.

## Fuentes
- IMHPA: https://www.imhpa.gob.pa/es/
- Radar: https://www.imhpa.gob.pa/es/radar-meteorologico-funcionamiento
- Observaciones superficiales WIS2: https://sensored.imhpa.gob.pa/
- Datos satelitales exclusivamente del archivo central DeltaX-EarthEngine/MRV.
- NOAA Enterprise Rain Rate: https://www.star.nesdis.noaa.gov/smcd/emb/ff/SCaMPR.php — disponibilidad de archivos actuales verificada (metadatos, HTTP 200). Fuente numérica de precipitación estimada, actualización de 10 minutos. No requiere radar volumétrico. Los barridos de radar serán complementarios únicamente si se dispone de ellos; no confundir estimación satelital con observación terrestre ni pronóstico.

## Componentes
- index.html y docs/index.html: terminal web bilingüe de inicio.
- meteorology.mjs y docs/meteorology.mjs: validación de datos y distancia geodésica.
- precipitation.mjs y docs/precipitation.mjs: visualización animada de tasas originales, datos faltantes diferenciados de cero, distancia y rumbo a lluvia, pronóstico separado de estimación observada.
- data/README.md: contrato de datos reales.
- scripts/publish_observations.py: publica en data/meteorology.json y docs/data/meteorology.json las observaciones reales de estaciones (METAR e IMHPA).
- Forecast anterior se conserva en legacy-forecast-20261216; sus funciones se integraron en ClimateIntelligence.

Estado: interfaz de precipitación continua implementada para consumo de campos publicados en el archivo central; aún no hay campos numéricos publicados. No se requiere radar volumétrico para avanzar. No se presentan simulaciones ficticias. El único trabajo programado de este repositorio renueva cada 6 horas las observaciones de estaciones (autorizado por el propietario el 26-12-2026); no se activan descargas satelitales. La app nativa, RA geoespacial y 3D operacional completo requieren implementación y validación adicionales.

- terrain-rain.mjs: malla WebGL interactiva a partir de muestras nativas GLO30 del archivo central para los tres parques de Panamá; altura a escala real y color de lluvia en sus celdas NOAA originales. No se infiere estructura vertical de tormenta ni se confunde el DEM de 30 m con resolución pluviométrica de ~2,2 km. No se crean triángulos cruzando huecos de datos.

Modo de reproducción histórica separado del estado en vivo: evento de Panamá del 27-09-2026 registrado en el archivo EarthEngine. Navegación cronológica con carga por hora; destellos GLM superpuestos en mapa y rumbo/distancia cuando disponibles. Los destellos son centroides ópticos, no impactos a tierra. No se presentan observaciones que no estén publicadas.
