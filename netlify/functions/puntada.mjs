// GARA · La Última Puntada
// Experiencia privada para el dueño de cada pieza: invitación con código de papel bajo la solapa,
// acceso con Face ID / huella (passkey, sin correo), archivo privado protegido del lado del servidor
// y panel del taller.
//
// Rutas (todas bajo /api/puntada/):
//   GET  estado?folio=               → ¿esta pieza tiene invitación? (botón de la página pública)
//   POST canjear {folio,codigo}       → valida el código y prepara el registro de Face ID (NO gasta el código)
//   POST registrar {token,respuesta}  → verifica el Face ID y, en una sola escritura, gasta el código y vincula el acceso
//   POST acceso-opciones {folio}      → prepara la entrada con Face ID para volver
//   POST acceso {token,respuesta}     → verifica el Face ID y abre sesión
//   GET  archivo?folio=               → contenido privado (solo con la sesión del dueño)
//   GET  foto?folio=&id=              → foto privada (solo con la sesión del dueño)
//   GET  mias                         → piezas del dueño con sesión
//   GET  bitacora?folio=              → bitácora de viaje de la pieza (solo con la sesión del dueño)
//   POST bitacora/agregar {folio,lat,lon} → agrega el poblado más cercano (no se guarda la ubicación exacta)
//   POST bitacora/quitar {folio,id}   → borra un lugar de la bitácora
//   POST salir
//   POST taller/<accion>              → panel del taller (requiere la clave del taller)
//
// Variables de entorno:
//   GARA_PIMIENTA        secreto para guardar los códigos como hash (obligatoria)
//   GARA_SESION_SECRETO  secreto para firmar la cookie de sesión (obligatoria)
//   GARA_TALLER_CLAVE    clave del panel del taller (obligatoria para /taller/)
//   GARA_PRUEBA=1        modo de prueba: agrega la pieza de ejemplo Eclipse (nunca en producción)
//   GARA_ALMACEN_DIR     solo pruebas locales: guarda en disco en vez de Netlify Blobs
import crypto from 'node:crypto';
import {
  generateRegistrationOptions, verifyRegistrationResponse,
  generateAuthenticationOptions, verifyAuthenticationResponse,
} from '@simplewebauthn/server';
import { almacen } from './puntada-lib/almacen.mjs';
import { lugarCercano, km, TALLER } from './puntada-lib/lugar.mjs';
import registro from '../../nfc/folios.json' with { type: 'json' };

export const config = { path: '/api/puntada/*' };

const MIN = 60 * 1000;
const SESION_DIAS = 365;
const ALFABETO = '23456789ABCDEFGHJKMNPQRSTVWXYZ'; // sin 0/O, 1/I/L, U para que no se confundan al teclear

// ---------- utilidades ----------
const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });
const err = (msg, status = 400, extra = {}) => json({ ok: false, error: msg, ...extra }, status);
const ahora = () => Date.now();
const b64u = (buf) => Buffer.from(buf).toString('base64url');
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
function secreto(nombre) {
  const v = process.env[nombre];
  if (!v || v.length < 16) throw Object.assign(new Error('Falta configurar ' + nombre), { status: 503 });
  return v;
}
const hmac = (clave, s) => crypto.createHmac('sha256', clave).update(s).digest('hex');
function igual(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}
const normFolio = (f) => String(f || '').trim().toUpperCase();
export function normCodigo(c) {
  return String(c || '').toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
}
function nuevoCodigo() {
  // 12 caracteres de un alfabeto de 30 → ~59 bits. Se imprime como XXXX-XXXX-XXXX.
  let s = '';
  for (let i = 0; i < 12; i++) s += ALFABETO[crypto.randomInt(ALFABETO.length)];
  return s.slice(0, 4) + '-' + s.slice(4, 8) + '-' + s.slice(8, 12);
}
const hashCodigo = (codigo) => hmac(secreto('GARA_PIMIENTA'), 'codigo:' + normCodigo(codigo));
const esPrueba = (context) =>
  process.env.GARA_PRUEBA === '1' && (context?.deploy?.context || process.env.CONTEXT) !== 'production';
function piezas(context) {
  const f = { ...registro.folios };
  if (esPrueba(context)) f['GA-BD-26-000130'] = { nombre: 'Eclipse', verify: null, prueba: true };
  return f;
}
function ipDe(req, context) {
  return context?.ip || req.headers.get('x-nf-client-connection-ip') || req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
}
// Face ID queda ligado al dominio del sitio (garaleathergoods.mx); en pruebas, a localhost.
function rp(req) {
  const u = new URL(req.url);
  return { id: u.hostname, origen: u.origin };
}

// ---------- límites de intentos ----------
async function limite(clave, max, ventanaMs) {
  const A = await almacen('gara-puntada');
  const k = 'lim/' + sha(clave);
  for (let i = 0; i < 4; i++) {
    const r = await A.leer(k);
    const t = ahora();
    let v = r?.valor;
    if (!v || t - v.desde > ventanaMs) v = { n: 0, desde: t };
    if (v.n >= max) return { ok: false, espera: Math.ceil((v.desde + ventanaMs - t) / MIN) };
    v.n++;
    if (await A.escribir(k, v, r ? { etag: r.etag } : { nuevo: true })) return { ok: true };
  }
  return { ok: false, espera: 1 };
}
async function limpiarLimite(clave) { const A = await almacen('gara-puntada'); await A.borrar('lim/' + sha(clave)); }

// ---------- sesión (cookie firmada, HttpOnly) ----------
function firmarSesion(dueno) {
  const cuerpo = b64u(JSON.stringify({ d: dueno, exp: ahora() + SESION_DIAS * 24 * 60 * MIN }));
  return cuerpo + '.' + hmac(secreto('GARA_SESION_SECRETO'), 'sesion:' + cuerpo);
}
function leerSesion(req) {
  const m = (req.headers.get('cookie') || '').match(/(?:^|;\s*)gara_puntada=([^;]+)/);
  if (!m) return null;
  const [cuerpo, firma] = m[1].split('.');
  if (!cuerpo || !firma || !igual(firma, hmac(secreto('GARA_SESION_SECRETO'), 'sesion:' + cuerpo))) return null;
  try { const s = JSON.parse(Buffer.from(cuerpo, 'base64url').toString('utf8')); return s.exp > ahora() && s.d ? s : null; } catch { return null; }
}
function cookieSesion(req, valor, maxAge) {
  const u = new URL(req.url);
  const seguro = u.protocol === 'https:' || !/^(localhost|127\.0\.0\.1)$/.test(u.hostname);
  return `gara_puntada=${valor}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${seguro ? '; Secure' : ''}`;
}

// ---------- retos de un solo uso (registro / acceso con Face ID) ----------
async function crearReto(datos, minutos) {
  const A = await almacen('gara-puntada');
  const token = b64u(crypto.randomBytes(32));
  await A.escribir('tok/' + sha(token), { ...datos, exp: ahora() + minutos * MIN }, { nuevo: true });
  return token;
}
async function gastarReto(token, tipo) {
  const A = await almacen('gara-puntada');
  if (!token || typeof token !== 'string' || token.length > 100) return null;
  const k = 'tok/' + sha(token);
  const r = await A.leer(k);
  if (!r || r.valor.tipo !== tipo || r.valor.usado) return null;
  if (r.valor.exp < ahora()) { await A.borrar(k); return null; }
  if (!(await A.escribir(k, { ...r.valor, usado: ahora() }, { etag: r.etag }))) return null;
  return r.valor;
}

// ---------- invitaciones ----------
async function leerInv(folio) { const A = await almacen('gara-puntada'); return A.leer('inv/' + folio); }
async function agregarAlDueno(dueno, folio) {
  const A = await almacen('gara-puntada');
  for (let i = 0; i < 5; i++) {
    const r = await A.leer('dueno/' + dueno);
    const folios = new Set(r?.valor?.folios || []); folios.add(folio);
    if (await A.escribir('dueno/' + dueno, { folios: [...folios] }, r ? { etag: r.etag } : { nuevo: true })) return;
  }
}
const publicaInv = (v) => v && {
  estado: v.estado, emitida: v.emitida, activada: v.activada || null, revocada: v.revocada || null,
  dispositivos: (v.credenciales || []).length,
};

// ---------- rutas públicas ----------
async function estado(req, context, url) {
  const folio = normFolio(url.searchParams.get('folio'));
  if (!piezas(context)[folio]) return json({ invitacion: false });
  const v = (await leerInv(folio))?.valor;
  const ses = leerSesion(req);
  return json({
    nombre: piezas(context)[folio].nombre,
    invitacion: !!v && (v.estado === 'pendiente' || v.estado === 'activada'),
    activada: !!v && v.estado === 'activada',
    tuya: !!(v && v.estado === 'activada' && ses && ses.d === v.dueno),
  });
}

async function canjear(req, context) {
  const b = await req.json().catch(() => ({}));
  const folio = normFolio(b.folio), codigo = normCodigo(b.codigo);
  const P = piezas(context);
  if (!P[folio]) return err('No encontramos esta pieza.', 404);
  if (codigo.length !== 12) return err('El código tiene 12 caracteres.');
  const ip = ipDe(req, context);
  const porIp = await limite('canjear-ip:' + ip, 20, 60 * MIN);
  const porPieza = await limite('canjear-pieza:' + folio, 6, 30 * MIN);
  if (!porIp.ok || !porPieza.ok) return err(`Demasiados intentos. Intenta de nuevo en ${Math.max(porIp.espera || 0, porPieza.espera || 0)} minutos.`, 429);
  const v = (await leerInv(folio))?.valor;
  if (!v || !igual(v.codigoHash, hashCodigo(codigo))) return err('El código no coincide con esta pieza.', 403);
  if (v.estado === 'activada') return err('Esta invitación ya fue abierta. Si es tuya, entra con tu Face ID.', 409, { yaActivada: true });
  if (v.estado !== 'pendiente') return err('Esta invitación ya no es válida.', 410);
  await limpiarLimite('canjear-pieza:' + folio);
  const ses = leerSesion(req);
  const dueno = ses?.d || b64u(crypto.randomBytes(16)); // si ya tiene otra pieza en este celular, la misma identidad
  const { id: rpID } = rp(req);
  const A = await almacen('gara-puntada');
  const c = (await A.leer('contenido/' + folio))?.valor || {};
  const opciones = await generateRegistrationOptions({
    rpName: 'GARA', rpID,
    userID: Buffer.from(dueno, 'base64url'),
    userName: `${c.pieza || P[folio].nombre} · ${folio}`,
    userDisplayName: c.para ? `${c.pieza || P[folio].nombre} · ${c.para}` : (c.pieza || P[folio].nombre),
    attestationType: 'none',
    authenticatorSelection: { residentKey: 'preferred', userVerification: 'required' },
    timeout: 120000,
  });
  const token = await crearReto({ tipo: 'registro', folio, inv: v.id, dueno, reto: opciones.challenge }, 10);
  return json({ ok: true, token, opciones });
}

async function registrar(req, context) {
  const b = await req.json().catch(() => ({}));
  const t = await gastarReto(b.token, 'registro');
  if (!t) return err('Se acabó el tiempo. Vuelve a escribir tu código.', 410);
  const { id: rpID, origen } = rp(req);
  let ver;
  try {
    ver = await verifyRegistrationResponse({ response: b.respuesta, expectedChallenge: t.reto, expectedOrigin: origen, expectedRPID: rpID, requireUserVerification: true });
  } catch { ver = null; }
  if (!ver?.verified) return err('No se pudo registrar tu Face ID. Vuelve a intentarlo; tu código sigue sin usarse.', 400);
  const cr = ver.registrationInfo.credential;
  const A = await almacen('gara-puntada');
  const r = await leerInv(t.folio);
  const v = r?.valor;
  if (!v || v.id !== t.inv || v.estado !== 'pendiente') return err('Esta invitación ya fue abierta o ya no es válida.', 409);
  // gastar el código y vincular el acceso en una sola escritura condicional
  const nuevo = {
    ...v, estado: 'activada', dueno: t.dueno, activada: new Date().toISOString(),
    credenciales: [{ id: cr.id, clave: b64u(cr.publicKey), contador: cr.counter, transportes: cr.transports || [], alta: new Date().toISOString() }],
  };
  if (!(await A.escribir('inv/' + t.folio, nuevo, { etag: r.etag }))) return err('Esta invitación ya fue abierta.', 409);
  await agregarAlDueno(t.dueno, t.folio);
  return json({ ok: true, folio: t.folio }, 200, { 'set-cookie': cookieSesion(req, firmarSesion(t.dueno), SESION_DIAS * 86400) });
}

async function accesoOpciones(req, context) {
  const b = await req.json().catch(() => ({}));
  const folio = normFolio(b.folio);
  if (!piezas(context)[folio]) return err('No encontramos esta pieza.', 404);
  const lim = await limite('acceso-ip:' + ipDe(req, context), 30, 15 * MIN);
  if (!lim.ok) return err('Demasiados intentos. Espera unos minutos.', 429);
  const v = (await leerInv(folio))?.valor;
  if (!v || v.estado !== 'activada') return err('Esta pieza todavía no tiene una invitación abierta.', 409);
  const opciones = await generateAuthenticationOptions({
    rpID: rp(req).id, userVerification: 'required', timeout: 120000,
    allowCredentials: (v.credenciales || []).map((c) => ({ id: c.id, transports: c.transportes })),
  });
  const token = await crearReto({ tipo: 'acceso', folio, inv: v.id, reto: opciones.challenge }, 5);
  return json({ ok: true, token, opciones });
}

async function acceso(req, context) {
  const b = await req.json().catch(() => ({}));
  const t = await gastarReto(b.token, 'acceso');
  if (!t) return err('Se acabó el tiempo. Intenta de nuevo.', 410);
  const A = await almacen('gara-puntada');
  for (let intento = 0; intento < 3; intento++) {
    const r = await leerInv(t.folio);
    const v = r?.valor;
    if (!v || v.id !== t.inv || v.estado !== 'activada') return err('Esta pieza ya no está vinculada.', 403);
    const cred = (v.credenciales || []).find((c) => c.id === b.respuesta?.id);
    if (!cred) return err('Este Face ID no corresponde a esta pieza.', 403);
    const { id: rpID, origen } = rp(req);
    let ver;
    try {
      ver = await verifyAuthenticationResponse({
        response: b.respuesta, expectedChallenge: t.reto, expectedOrigin: origen, expectedRPID: rpID, requireUserVerification: true,
        credential: { id: cred.id, publicKey: Buffer.from(cred.clave, 'base64url'), counter: cred.contador, transports: cred.transportes },
      });
    } catch { ver = null; }
    if (!ver?.verified) return err('No pudimos confirmar tu Face ID.', 403);
    const nuevo = { ...v, credenciales: v.credenciales.map((c) => (c.id === cred.id ? { ...c, contador: ver.authenticationInfo.newCounter, uso: new Date().toISOString() } : c)) };
    if (await A.escribir('inv/' + t.folio, nuevo, { etag: r.etag }))
      return json({ ok: true, folio: t.folio }, 200, { 'set-cookie': cookieSesion(req, firmarSesion(v.dueno), SESION_DIAS * 86400) });
  }
  return err('Intenta de nuevo.', 409);
}

async function dueno(req, folio) {
  const ses = leerSesion(req);
  if (!ses) return { error: err('Entra con tu Face ID para ver esta pieza.', 401) };
  const v = (await leerInv(folio))?.valor;
  if (!v || v.estado !== 'activada' || v.dueno !== ses.d) return { error: err('Esta pieza no está vinculada a este acceso.', 403) };
  return { ses, inv: v };
}

async function archivo(req, context, url) {
  const folio = normFolio(url.searchParams.get('folio'));
  const p = piezas(context)[folio];
  if (!p) return err('No encontramos esta pieza.', 404);
  const d = await dueno(req, folio);
  if (d.error) return d.error;
  const A = await almacen('gara-puntada');
  const c = (await A.leer('contenido/' + folio))?.valor || {};
  return json({
    ok: true, folio,
    pieza: c.pieza || p.nombre, para: c.para || '',
    nota: c.nota || '', firma: c.firma || '',
    regalo: c.regalo && c.regalo.texto ? { texto: c.regalo.texto, de: c.regalo.de || '' } : null,
    historia: (c.historia || []).filter((h) => h && h.texto && h.texto.trim()),
    fotos: (c.fotos || []).map((f) => ({ id: f.id, pie: f.pie || '', url: `/api/puntada/foto?folio=${encodeURIComponent(folio)}&id=${encodeURIComponent(f.id)}` })),
    verify: p.verify,
  });
}

async function foto(req, context, url) {
  const folio = normFolio(url.searchParams.get('folio')), id = String(url.searchParams.get('id') || '');
  if (!piezas(context)[folio] || !/^[a-f0-9]{16}$/.test(id)) return err('No encontrada.', 404);
  const d = await dueno(req, folio);
  if (d.error) return d.error;
  const F = await almacen('gara-puntada-fotos');
  const r = await F.leerBinario(folio + '/' + id);
  if (!r) return err('No encontrada.', 404);
  return new Response(r.datos, { headers: { 'content-type': r.meta.tipo || 'image/jpeg', 'cache-control': 'private, no-store' } });
}

async function mias(req, context) {
  const ses = leerSesion(req);
  if (!ses) return json({ ok: true, sesion: false, piezas: [] });
  const A = await almacen('gara-puntada');
  const idx = await A.leer('dueno/' + ses.d);
  const out = [];
  for (const f of idx?.valor?.folios || []) {
    const v = (await leerInv(f))?.valor;
    if (v?.estado === 'activada' && v.dueno === ses.d) {
      const c = (await A.leer('contenido/' + f))?.valor || {};
      out.push({ folio: f, pieza: c.pieza || piezas(context)[f]?.nombre || f, para: c.para || '' });
    }
  }
  return json({ ok: true, sesion: true, piezas: out });
}

// ---------- bitácora de viaje (solo el dueño la ve y la llena) ----------
// Se guarda por invitación: si la pieza cambia de dueño (sustituir/revocar), el nuevo dueño empieza su propia bitácora.
const BITACORA_MAX = 1000;
const claveBitacora = (folio, inv) => 'bitacora/' + folio + '/' + inv.id;
function resumenBitacora(inv, lugares) {
  const ruta = [TALLER, ...lugares];
  let total = 0;
  for (let i = 1; i < ruta.length; i++) total += km(ruta[i - 1], ruta[i]);
  return {
    ok: true, desde: inv.activada || null, origen: TALLER, km: Math.round(total),
    lugares: lugares.map((l) => ({ id: l.id, nombre: l.nombre, estado: l.estado, lat: l.lat, lon: l.lon, fecha: l.fecha, fuera: !!l.fuera })),
  };
}

async function bitacora(req, context, url) {
  const folio = normFolio(url.searchParams.get('folio'));
  if (!piezas(context)[folio]) return err('No encontramos esta pieza.', 404);
  const d = await dueno(req, folio);
  if (d.error) return d.error;
  const A = await almacen('gara-puntada');
  const r = await A.leer(claveBitacora(folio, d.inv));
  return json(resumenBitacora(d.inv, r?.valor?.lugares || []));
}

async function bitacoraCambiar(req, context, accion) {
  const b = await req.json().catch(() => ({}));
  const folio = normFolio(b.folio);
  if (!piezas(context)[folio]) return err('No encontramos esta pieza.', 404);
  const d = await dueno(req, folio);
  if (d.error) return d.error;
  const A = await almacen('gara-puntada');
  const k = claveBitacora(folio, d.inv);
  let nuevo = null, repetido = false;
  if (accion === 'agregar') {
    const lat = Number(b.lat), lon = Number(b.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return err('No pudimos leer la ubicación.');
    const lim = await limite('bitacora:' + folio, 40, 24 * 60 * MIN);
    if (!lim.ok) return err('Ya registraste muchos lugares hoy. Intenta mañana.', 429);
    nuevo = { id: crypto.randomBytes(8).toString('hex'), ...lugarCercano(lat, lon), fecha: new Date().toISOString() };
  } else if (accion !== 'quitar') return err('No encontrada.', 404);
  for (let i = 0; i < 5; i++) {
    const r = await A.leer(k);
    let lugares = r?.valor?.lugares || [];
    if (nuevo) {
      const ult = lugares[lugares.length - 1];
      // el mismo lugar dos veces seguidas en menos de 6 horas no se repite
      if (ult && ult.nombre === nuevo.nombre && ult.estado === nuevo.estado && ahora() - Date.parse(ult.fecha) < 6 * 60 * MIN) { repetido = true; break; }
      if (lugares.length >= BITACORA_MAX) return err('La bitácora está llena.', 409);
      lugares = [...lugares, nuevo];
    } else {
      lugares = lugares.filter((l) => l.id !== String(b.id || ''));
    }
    if (await A.escribir(k, { lugares }, r ? { etag: r.etag } : { nuevo: true })) {
      return json({ ...resumenBitacora(d.inv, lugares), agregado: nuevo ? nuevo.id : null });
    }
  }
  if (repetido) {
    const r = await A.leer(k);
    return json({ ...resumenBitacora(d.inv, r?.valor?.lugares || []), repetido: true });
  }
  return err('Intenta de nuevo.', 409);
}

// ---------- taller ----------
async function taller(req, context, accion) {
  const ip = ipDe(req, context);
  const clave = req.headers.get('x-gara-taller') || '';
  const lim = await limite('taller-ip:' + ip, 120, 15 * MIN);
  if (!lim.ok) return err('Demasiados intentos. Espera unos minutos.', 429);
  if (!clave || !igual(sha(clave), sha(secreto('GARA_TALLER_CLAVE')))) return err('Clave del taller incorrecta.', 401);
  const A = await almacen('gara-puntada');
  const b = await req.json().catch(() => ({}));
  const folio = normFolio(b.folio);
  const P = piezas(context);
  if (accion === 'piezas') {
    const lista = [];
    for (const [f, p] of Object.entries(P)) { const r = await leerInv(f); lista.push({ folio: f, nombre: p.nombre, prueba: !!p.prueba, invitacion: publicaInv(r?.valor) }); }
    return json({ ok: true, piezas: lista });
  }
  if (!P[folio]) return err('Esa pieza no está en el registro.', 404);
  const r = await leerInv(folio);
  const v = r?.valor;
  if (accion === 'emitir' || accion === 'sustituir') {
    if (v && v.estado !== 'revocada' && accion === 'emitir') return err('Esta pieza ya tiene una invitación ' + v.estado + '. Usa "Sustituir" si se perdió.', 409);
    const codigo = nuevoCodigo();
    const historial = [...(v?.historial || [])];
    if (v) historial.push({ id: v.id, estado: v.estado === 'revocada' ? 'revocada' : 'sustituida', emitida: v.emitida, activada: v.activada || null, cerrada: new Date().toISOString() });
    const nueva = { id: crypto.randomBytes(8).toString('hex'), folio, estado: 'pendiente', codigoHash: hashCodigo(codigo), dueno: null, credenciales: [], emitida: new Date().toISOString(), historial };
    if (!(await A.escribir('inv/' + folio, nueva, r ? { etag: r.etag } : { nuevo: true }))) return err('Alguien cambió esta invitación al mismo tiempo. Recarga.', 409);
    return json({ ok: true, codigo, invitacion: publicaInv(nueva) }); // el código solo se muestra esta vez
  }
  if (accion === 'revocar') {
    if (!v || v.estado === 'revocada') return err('No hay invitación activa que revocar.', 409);
    const nueva = { ...v, estado: 'revocada', revocada: new Date().toISOString(), credenciales: [] };
    if (!(await A.escribir('inv/' + folio, nueva, { etag: r.etag }))) return err('Alguien cambió esta invitación al mismo tiempo. Recarga.', 409);
    return json({ ok: true, invitacion: publicaInv(nueva) });
  }
  if (accion === 'contenido') {
    const c = (await A.leer('contenido/' + folio))?.valor || {};
    return json({ ok: true, contenido: { pieza: c.pieza || P[folio].nombre, para: c.para || '', nota: c.nota || '', firma: c.firma || '', regalo: c.regalo || { texto: '', de: '' }, historia: c.historia || [], fotos: c.fotos || [] } });
  }
  if (accion === 'guardar') {
    const actual = await A.leer('contenido/' + folio);
    const c = actual?.valor || {};
    const lim = (s, n) => String(s || '').slice(0, n);
    const nuevo = {
      ...c, pieza: lim(b.pieza, 80), para: lim(b.para, 80), nota: lim(b.nota, 4000), firma: lim(b.firma, 120),
      regalo: { texto: lim(b.regalo?.texto, 2000), de: lim(b.regalo?.de, 80) },
      historia: (Array.isArray(b.historia) ? b.historia : []).slice(0, 20).map((h) => ({ titulo: lim(h.titulo, 120), texto: lim(h.texto, 4000) })),
    };
    await A.escribir('contenido/' + folio, nuevo);
    return json({ ok: true });
  }
  if (accion === 'subir-foto') {
    const tipo = String(b.tipo || '');
    if (!/^image\/(jpeg|png|webp)$/.test(tipo)) return err('Sube una foto JPG, PNG o WEBP.');
    const datos = Buffer.from(String(b.datos || ''), 'base64');
    if (!datos.length || datos.length > 4.5 * 1024 * 1024) return err('La foto debe pesar menos de 4.5 MB.');
    const id = crypto.randomBytes(8).toString('hex');
    const F = await almacen('gara-puntada-fotos');
    await F.escribirBinario(folio + '/' + id, datos, { tipo });
    for (let i = 0; i < 5; i++) {
      const actual = await A.leer('contenido/' + folio);
      const c = actual?.valor || {};
      const nuevo = { ...c, fotos: [...(c.fotos || []), { id, pie: String(b.pie || '').slice(0, 200) }] };
      if (await A.escribir('contenido/' + folio, nuevo, actual ? { etag: actual.etag } : { nuevo: true })) return json({ ok: true, id });
    }
    return err('No se pudo guardar. Intenta de nuevo.', 409);
  }
  if (accion === 'borrar-foto') {
    const id = String(b.id || '');
    const actual = await A.leer('contenido/' + folio);
    const c = actual?.valor || {};
    await A.escribir('contenido/' + folio, { ...c, fotos: (c.fotos || []).filter((f) => f.id !== id) });
    const F = await almacen('gara-puntada-fotos'); await F.borrarBinario(folio + '/' + id);
    return json({ ok: true });
  }
  if (accion === 'foto') {
    const F = await almacen('gara-puntada-fotos');
    const f = await F.leerBinario(folio + '/' + String(b.id || ''));
    if (!f) return err('No encontrada.', 404);
    return json({ ok: true, tipo: f.meta.tipo, datos: f.datos.toString('base64') });
  }
  return err('Acción desconocida.', 404);
}

export default async (req, context) => {
  const url = new URL(req.url);
  const ruta = url.pathname.replace(/^\/api\/puntada\/?/, '').replace(/\/$/, '');
  try {
    if (req.method === 'GET') {
      if (ruta === 'estado') return await estado(req, context, url);
      if (ruta === 'archivo') return await archivo(req, context, url);
      if (ruta === 'foto') return await foto(req, context, url);
      if (ruta === 'mias') return await mias(req, context);
      if (ruta === 'bitacora') return await bitacora(req, context, url);
      return err('No encontrada.', 404);
    }
    if (req.method !== 'POST') return err('Método no permitido.', 405);
    const origen = req.headers.get('origin');
    if (origen && new URL(origen).host !== url.host) return err('Origen no permitido.', 403);
    if (ruta === 'canjear') return await canjear(req, context);
    if (ruta === 'registrar') return await registrar(req, context);
    if (ruta === 'acceso-opciones') return await accesoOpciones(req, context);
    if (ruta === 'acceso') return await acceso(req, context);
    if (ruta === 'salir') return json({ ok: true }, 200, { 'set-cookie': cookieSesion(req, '', 0) });
    if (ruta.startsWith('bitacora/')) return await bitacoraCambiar(req, context, ruta.slice(9));
    if (ruta.startsWith('taller/')) return await taller(req, context, ruta.slice(7));
    return err('No encontrada.', 404);
  } catch (e) {
    if (e.status) return err(e.message, e.status);
    console.error('puntada', e);
    return err('Algo falló. Intenta de nuevo.', 500);
  }
};
