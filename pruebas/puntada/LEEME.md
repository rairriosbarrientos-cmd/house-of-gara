# Pruebas de La Última Puntada (rama del sitio: claude/ultima-puntada)
```bash
# en una terminal, desde esta carpeta:
GARA_ALMACEN_DIR=/tmp/almacen GARA_PRUEBA=1 GARA_PIMIENTA=pimienta-de-prueba-123456 \
GARA_SESION_SECRETO=sesion-de-prueba-1234567890 GARA_TALLER_CLAVE=clave-taller-prueba \
SITIO=/ruta/al/sitio PUERTO=8120 node servidor.mjs
# en otra:
node faceid.cjs                            # 19 comprobaciones con Face ID simulado (Chrome)
node boton.cjs                             # botón en la verificación (Playwright)
GARA_ALMACEN_DIR=/tmp/almacen node bitacora.cjs   # 14 comprobaciones de la Bitácora de viaje (ubicación simulada)
```
