# Clima y lluvia día por día desde 2020

Nueve variables en celdas de unos 50 kilómetros y lluvia en celdas de unos 10, para 28 territorios.

**Licencia y uso.** NASA POWER y GPM IMERG. Uso libre, con cita.

Resultados del tablero DeltaX para Panamá 2027. Son archivos nuevos: no cambian maestros, motores, SQL, workflows ni configuración. Los programas citan rutas del paquete del tablero. `consumo/` dice qué motor lee cada archivo. Condiciones de uso: `LICENCIA-DATOS.md`.

**Clima proyectado a 2060.** Temperatura y lluvia por territorio en cinco modelos climáticos, de FAO GAEZ v5. Es una proyección.

**Viento, lluvia y temperatura medidos en el Parque Natural Metropolitano.** Mediciones de la estación de la grúa del Smithsonian: viento a 60 metros desde 2022 y lluvia desde 1995. No son una simulación.

| Archivo | Bytes | SHA-256 |
|---|---:|---|
| LICENCIA-DATOS.md | 549 | `9c3c5744845b2ccb962db1c503a4fa571b61a53be9cc98dc6d3f5f2d2c782e72` |
| consumo/README.md | 501 | `40af26ccb7793351ef5d10cb607c5dc086cf9476368f580cf2bb6a4ac872131d` |
| datos/clima_diario.json | 1.003.348 | `11c3b7619369c1e469824ebd663b75a01524f5821ae6afaa9fb4c00c2c1ee850` |
| datos/clima_futuro.json | 30.077 | `f900f0a416bc3de26eef7053ea8d46bdda21f70d749e82841edb835b2af4beb6` |
| datos/estacion_pnm.json | 87.746 | `ccf15ec26f4a8ed8631e8794a91dc1e5a01ea84dd5c7b811eb8be6cb064bb8e9` |
| datos/lluvia_gpm.json | 184.569 | `a5788004e623206bb805e0d7b7ca815fade178f9ae19e335f0c95f63042d8b68` |
| programas/clima_diario.py | 1.801 | `3150191ac72d9dfc9b26791b20a06e4971202cb7339151557a5f734017d1e8ca` |
| programas/clima_futuro.py | 2.066 | `f64f97dac000b41ee4364a080578989d763f0d451d4a0965c441756ba10e86ca` |
| programas/lluvia_gpm.py | 1.708 | `e43a2f9c509b18ee32c4d00be6f35348386644a6c16e150dbfcea8e82f38e037` |
| programas/pnm_medido.py | 5.982 | `f14d1fa372c271e112f4be09e82936e1da240adc7ec517e1504bf081224cf4a9` |
