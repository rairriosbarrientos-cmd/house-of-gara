# Genera netlify/functions/puntada-lib/ciudades-mx.mjs a partir de cities.json (GeoNames, poblados de 1000+ hab.)
# Fuente: https://raw.githubusercontent.com/lutangar/cities.json/master/cities.json
# Uso: python3 -I ciudades-mx.py cities.json /ruta/al/sitio
import json, sys
ESTADOS = ['Aguascalientes','Baja California','Baja California Sur','Campeche','Chiapas','Chihuahua','Coahuila','Colima',
 'Ciudad de México','Durango','Guanajuato','Guerrero','Hidalgo','Jalisco','Estado de México','Michoacán','Morelos','Nayarit',
 'Nuevo León','Oaxaca','Puebla','Querétaro','Quintana Roo','San Luis Potosí','Sinaloa','Sonora','Tabasco','Tamaulipas',
 'Tlaxcala','Veracruz','Yucatán','Zacatecas']
d = json.load(open(sys.argv[1], encoding='utf-8'))
filas, vistos = [], set()
for c in d:
    if c['country'] != 'MX': continue
    try: e = int(c['admin1']) - 1
    except ValueError: continue
    if not 0 <= e < 32: continue
    nombre = 'Ciudad de México' if c['name'] == 'Mexico City' else c['name']
    lat, lon = round(float(c['lat']), 3), round(float(c['lng']), 3)
    k = (nombre, e, round(lat, 2), round(lon, 2))
    if k in vistos: continue
    vistos.add(k); filas.append([nombre, e, lat, lon])
out = ('// Generado por tools/bitacora/ciudades-mx.py (rama fuente) con datos de GeoNames (CC BY 4.0), poblados de 1000+ habitantes.\n'
       '// [nombre, índice de estado, lat, lon]\n'
       'export const ESTADOS = ' + json.dumps(ESTADOS, ensure_ascii=False) + ';\n'
       'export const CIUDADES = ' + json.dumps(filas, ensure_ascii=False, separators=(',', ':')) + ';\n')
open(sys.argv[2] + '/netlify/functions/puntada-lib/ciudades-mx.mjs', 'w', encoding='utf-8').write(out)
print(len(filas), 'poblados,', len(out) // 1024, 'KB')
