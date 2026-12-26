// Bitácora de viaje: convierte una ubicación en el poblado más cercano.
// La ubicación exacta del celular nunca se guarda: solo el nombre del poblado y sus coordenadas públicas.
import { ESTADOS, CIUDADES } from './ciudades-mx.mjs';

const R = 6371;
const rad = (x) => (x * Math.PI) / 180;
export function km(a, b) {
  const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

// Origen de todas las piezas.
export const TALLER = { nombre: 'Taller GARA', estado: 'Acapulco, Guerrero', lat: 16.85, lon: -99.88 };

// Devuelve { nombre, estado, lat, lon } o, fuera de México, un punto aproximado al grado.
export function lugarCercano(lat, lon) {
  let mejor = null, d2 = Infinity;
  const c = Math.cos(rad(lat));
  for (const f of CIUDADES) {
    const dy = f[2] - lat, dx = (f[3] - lon) * c;
    const d = dy * dy + dx * dx;
    if (d < d2) { d2 = d; mejor = f; }
  }
  const p = mejor && { lat: mejor[2], lon: mejor[3] };
  const dist = p ? km({ lat, lon }, p) : Infinity;
  if (!p || dist > 120) return { nombre: 'Fuera de México', estado: '', lat: Math.round(lat), lon: Math.round(lon), fuera: true };
  return { nombre: (dist > 25 ? 'Cerca de ' : '') + mejor[0], estado: ESTADOS[mejor[1]], lat: p.lat, lon: p.lon };
}
