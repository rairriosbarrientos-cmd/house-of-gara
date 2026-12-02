# Marketing GARA (Facebook vía Metricool)
- Marca en Metricool: blogId 7077870 (zona America/Mexico_City), red: facebook.
- Cada semana: escribir `marketing/semana-AAAA-MM-DD.json` (id, dia, foto, ey, t, txt), correr
  `node marketing/render.cjs marketing/semana-….json AAAA-MM` (con el sitio servido en http://localhost:8099 para la imagen del mapa),
  copiar las imágenes a `marketing/AAAA-MM/` del sitio (main), hacer push y programar con createScheduledPost
  (media = https://garaleathergoods.mx/marketing/AAAA-MM/<id>.jpg, 13:00 y 19:00).
- Reglas: solo piezas y datos reales; de clientes solo ciudad/estado y oficio (nunca nombre completo); sin precios ni disponibilidad inventados.
