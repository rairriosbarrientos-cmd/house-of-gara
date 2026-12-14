// GARA · La Última Puntada
// Experiencia privada para el dueño de cada pieza: invitación con código de papel,
// confirmación por correo, archivo privado protegido del lado del servidor y panel del taller.
//
// Rutas (todas bajo /api/puntada/):
//   GET  estado?folio=            → ¿esta pieza tiene invitación? (para el botón de la página pública)
//   POST canjear {folio,codigo,correo}   → valida el código y manda el correo de confirmación (NO gasta el código)
//   POST confirmar {token}               → vincula el correo y gasta el código en la misma operación
//   POST enlace {correo}                 → manda un enlace para volver a entrar (solo a dueños activados)
//   POST entrar {token}                  → canjea ese enlace por una sesión
//   GET  archivo?folio=                  → contenido privado (requiere sesión del dueño)
//   GET  foto?folio=&id=                 → foto privada (requiere sesión del dueño)
//   GET  mias                            → piezas del dueño con sesión
//   POST salir
//   POST taller/<accion>                 → panel del taller (requiere la clave del taller)
//
// Variables de entorno:
//   GARA_PIMIENTA          secreto para guardar los códigos como hash (obligatoria)
//   GARA_SESION_SECRETO    secreto para firmar la cookie de sesión (obligatoria)
//   GARA_TALLER_CLAVE      clave del panel del taller (obligatoria para /taller/)
//   RESEND_API_KEY, GARA_CORREO_DE   envío de correos (Resend). Sin ellas solo funciona el modo de prueba.
//   GARA_PRUEBA=1          modo de prueba: los correos se guardan en un buzón de prueba en vez de enviarse
//                          (nunca se activa en el contexto de producción de Netlify)
//   GARA_ALMACEN_DIR       solo pruebas locales: guarda en disco en vez de Netlify Blobs
import crypto from 'node:crypto';
import { almacen } from './puntada-lib/almacen.mjs';
import registro from '../../nfc/folios.json' with { type: 'json' };

export const config = { path: '/api/puntada/*' };

const ESTADOS = ['pendiente', 'activada', 'revocada'];
const MIN = 60 * 1000;
const SESION_DIAS = 120;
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
const normCorreo = (c) => String(c || '').trim().toLowerCase();
const correoValido = (c) => /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/.test(c);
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
function firmarSesion(correo) {
  const cuerpo = b64u(JSON.stringify({ c: correo, exp: ahora() + SESION_DIAS * 24 * 60 * MIN }));
  return cuerpo + '.' + hmac(secreto('GARA_SESION_SECRETO'), 'sesion:' + cuerpo);
}
function leerSesion(req) {
  const m = (req.headers.get('cookie') || '').match(/(?:^|;\s*)gara_puntada=([^;]+)/);
  if (!m) return null;
  const [cuerpo, firma] = m[1].split('.');
  if (!cuerpo || !firma || !igual(firma, hmac(secreto('GARA_SESION_SECRETO'), 'sesion:' + cuerpo))) return null;
  try { const s = JSON.parse(Buffer.from(cuerpo, 'base64url').toString('utf8')); return s.exp > ahora() ? s : null; } catch { return null; }
}
function cookieSesion(req, valor, maxAge) {
  const seguro = new URL(req.url).protocol === 'https:' || !/^(localhost|127\.0\.0\.1)$/.test(new URL(req.url).hostname);
  return `gara_puntada=${valor}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${seguro ? '; Secure' : ''}`;
}

// ---------- tokens de un solo uso (confirmar correo / volver a entrar) ----------
async function crearToken(datos, minutos) {
  const A = await almacen('gara-puntada');
  const token = b64u(crypto.randomBytes(32));
  await A.escribir('tok/' + sha(token), { ...datos, exp: ahora() + minutos * MIN }, { nuevo: true });
  return token;
}
async function gastarToken(token, tipo) {
  const A = await almacen('gara-puntada');
  if (!token || typeof token !== 'string' || token.length > 100) return null;
  const k = 'tok/' + sha(token);
  const r = await A.leer(k);
  if (!r || r.valor.tipo !== tipo || r.valor.usado) return null;
  if (r.valor.exp < ahora()) { await A.borrar(k); return null; }
  if (!(await A.escribir(k, { ...r.valor, usado: ahora() }, { etag: r.etag }))) return null; // alguien lo usó al mismo tiempo
  return r.valor;
}

// ---------- correo ----------
async function enviarCorreo(context, para, asunto, texto, enlace) {
  if (esPrueba(context)) {
    const A = await almacen('gara-puntada');
    await A.escribir('buzon/' + ahora() + '-' + crypto.randomBytes(3).toString('hex'), { para, asunto, texto, enlace, fecha: new Date().toISOString() });
    return;
  }
  const key = process.env.RESEND_API_KEY, de = process.env.GARA_CORREO_DE;
  if (!key || !de) throw Object.assign(new Error('El correo todavía no está configurado'), { status: 503 });
  const html = `<div style="background:#f4ecdc;padding:32px 16px;font-family:Georgia,serif;color:#3a2418">
    <div style="max-width:460px;margin:auto;background:#fbf6ec;border:1px solid #d9c49a;padding:32px 28px;text-align:center">
      <div style="letter-spacing:.42em;font-size:20px;color:#4b2c1c">GARA</div>
      <p style="font-size:16px;line-height:1.6;margin:24px 0">${texto}</p>
      <a href="${enlace}" style="display:inline-block;background:#3a2418;color:#f4ecdc;padding:13px 22px;text-decoration:none;letter-spacing:.14em;font-size:12px;text-transform:uppercase">Abrir</a>
      <p style="font-size:12px;color:#7a6250;margin-top:24px">Si tú no lo pediste, ignora este correo.</p></div></div>`;
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' },
    body: JSON.stringify({ from: de, to: [para], subject: asunto, html, text: texto + '\n\n' + enlace }),
  });
  if (!r.ok) throw Object.assign(new Error('No se pudo enviar el correo'), { status: 502 });
}

// ---------- invitaciones ----------
async function leerInv(folio) { const A = await almacen('gara-puntada'); return A.leer('inv/' + folio); }
async function indiceCorreo(correo) { const A = await almacen('gara-puntada'); return A.leer('dueno/' + sha(correo)); }
async function agregarAlIndice(correo, folio) {
  const A = await almacen('gara-puntada');
  for (let i = 0; i < 5; i++) {
    const r = await indiceCorreo(correo);
    const folios = new Set(r?.valor?.folios || []); folios.add(folio);
    if (await A.escribir('dueno/' + sha(correo), { folios: [...folios] }, r ? { etag: r.etag } : { nuevo: true })) return;
  }
}
const publicaInv = (v) => v && {
  estado: v.estado, emitida: v.emitida, activada: v.activada || null, revocada: v.revocada || null,
  correoAsignado: v.correoAsignado || null, correo: v.correo || null,
};

// ---------- rutas públicas ----------
async function estado(req, context, url) {
  const folio = normFolio(url.searchParams.get('folio'));
  if (!piezas(context)[folio]) return json({ invitacion: false });
  const r = await leerInv(folio);
  const ses = leerSesion(req);
  const v = r?.valor;
  return json({
    nombre: piezas(context)[folio].nombre,
    invitacion: !!v && (v.estado === 'pendiente' || v.estado === 'activada'),
    tuya: !!(v && v.estado === 'activada' && ses && ses.c === v.correo),
  });
}

async function canjear(req, context) {
  const b = await req.json().catch(() => ({}));
  const folio = normFolio(b.folio), correo = normCorreo(b.correo), codigo = normCodigo(b.codigo);
  if (!piezas(context)[folio]) return err('No encontramos esta pieza.', 404);
  if (!correoValido(correo)) return err('Escribe un correo válido.');
  if (codigo.length !== 12) return err('El código tiene 12 caracteres.');
  const ip = ipDe(req, context);
  const porIp = await limite('canjear-ip:' + ip, 20, 60 * MIN);
  const porPieza = await limite('canjear-pieza:' + folio, 6, 30 * MIN);
  if (!porIp.ok || !porPieza.ok) return err(`Demasiados intentos. Intenta de nuevo en ${Math.max(porIp.espera || 0, porPieza.espera || 0)} minutos.`, 429);
  const r = await leerInv(folio);
  const v = r?.valor;
  if (!v || v.estado !== 'pendiente' || !igual(v.codigoHash, hashCodigo(codigo))) {
    if (v && v.estado === 'activada' && igual(v.codigoHash, hashCodigo(codigo)))
      return err('Esta invitación ya fue abierta. Si eres su dueño, pide un enlace con tu correo.', 409, { yaActivada: true });
    return err('El código no coincide con esta pieza.', 403);
  }
  if (v.correoAsignado && v.correoAsignado !== correo) return err('Esta invitación está reservada para otro correo.', 403);
  await limpiarLimite('canjear-pieza:' + folio);
  const token = await crearToken({ tipo: 'activar', folio, correo, inv: v.id }, 60);
  const enlace = new URL('/puntada/#activar=' + token, req.url).toString();
  const nombre = piezas(context)[folio].nombre;
  await enviarCorreo(context, correo, `Confirma tu correo para abrir ${nombre}`, `Confirma tu correo para abrir la invitación de ${nombre}. El enlace vale una hora.`, enlace);
  return json({ ok: true, mensaje: 'Te enviamos un correo. Ábrelo para confirmar y entrar.' });
}

async function confirmar(req, context) {
  const b = await req.json().catch(() => ({}));
  const t = await gastarToken(b.token, 'activar');
  if (!t) return err('Este enlace ya se usó o venció. Vuelve a escribir tu código.', 410);
  const A = await almacen('gara-puntada');
  const r = await leerInv(t.folio);
  const v = r?.valor;
  if (!v || v.id !== t.inv || v.estado !== 'pendiente') return err('Esta invitación ya fue abierta o ya no es válida.', 409);
  if (v.correoAsignado && v.correoAsignado !== t.correo) return err('Esta invitación está reservada para otro correo.', 403);
  // vincular el correo y gastar el código en una sola escritura condicional
  const nuevo = { ...v, estado: 'activada', correo: t.correo, activada: new Date().toISOString(), codigoHash: v.codigoHash };
  if (!(await A.escribir('inv/' + t.folio, nuevo, { etag: r.etag }))) return err('Esta invitación ya fue abierta.', 409);
  await agregarAlIndice(t.correo, t.folio);
  return json({ ok: true, folio: t.folio }, 200, { 'set-cookie': cookieSesion(req, firmarSesion(t.correo), SESION_DIAS * 86400) });
}

async function enlace(req, context) {
  const b = await req.json().catch(() => ({}));
  const correo = normCorreo(b.correo);
  const respuesta = json({ ok: true, mensaje: 'Si ese correo tiene una pieza GARA activada, te llegará un enlace para entrar.' });
  if (!correoValido(correo)) return err('Escribe un correo válido.');
  const porIp = await limite('enlace-ip:' + ipDe(req, context), 10, 60 * MIN);
  const porCorreo = await limite('enlace-correo:' + correo, 4, 60 * MIN);
  if (!porIp.ok || !porCorreo.ok) return respuesta; // misma respuesta: no revelamos nada
  const idx = await indiceCorreo(correo);
  const activas = [];
  for (const f of idx?.valor?.folios || []) { const r = await leerInv(f); if (r?.valor?.estado === 'activada' && r.valor.correo === correo) activas.push(f); }
  if (!activas.length) return respuesta;
  const token = await crearToken({ tipo: 'entrar', correo }, 30);
  await enviarCorreo(context, correo, 'Tu enlace para entrar a GARA', 'Toca el botón para volver a tu pieza. El enlace vale 30 minutos y solo funciona una vez.', new URL('/puntada/#entrar=' + token, req.url).toString());
  return respuesta;
}

async function entrar(req) {
  const b = await req.json().catch(() => ({}));
  const t = await gastarToken(b.token, 'entrar');
  if (!t) return err('Este enlace ya se usó o venció. Pide uno nuevo.', 410);
  return json({ ok: true }, 200, { 'set-cookie': cookieSesion(req, firmarSesion(t.correo), SESION_DIAS * 86400) });
}

async function dueno(req, folio) {
  const ses = leerSesion(req);
  if (!ses) return { error: err('Inicia sesión para ver esta pieza.', 401) };
  const r = await leerInv(folio);
  const v = r?.valor;
  if (!v || v.estado !== 'activada' || v.correo !== ses.c) return { error: err('Esta pieza no está vinculada a tu correo.', 403) };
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
  const idx = await indiceCorreo(ses.c);
  const out = [];
  for (const f of idx?.valor?.folios || []) {
    const r = await leerInv(f);
    if (r?.valor?.estado === 'activada' && r.valor.correo === ses.c) {
      const A = await almacen('gara-puntada'); const c = (await A.leer('contenido/' + f))?.valor || {};
      out.push({ folio: f, pieza: c.pieza || piezas(context)[f]?.nombre || f, para: c.para || '' });
    }
  }
  return json({ ok: true, sesion: true, correo: ses.c, piezas: out });
}

// ---------- taller ----------
async function taller(req, context, accion) {
  const ip = ipDe(req, context);
  const clave = req.headers.get('x-gara-taller') || '';
  const lim = await limite('taller-ip:' + ip, 60, 15 * MIN);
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
    const correoAsignado = b.correo ? normCorreo(b.correo) : null;
    if (correoAsignado && !correoValido(correoAsignado)) return err('El correo asignado no es válido.');
    const codigo = nuevoCodigo();
    const historial = [...(v?.historial || [])];
    if (v) historial.push({ id: v.id, estado: v.estado === 'revocada' ? 'revocada' : 'sustituida', emitida: v.emitida, activada: v.activada || null, correo: v.correo || null, cerrada: new Date().toISOString() });
    const nueva = { id: crypto.randomBytes(8).toString('hex'), folio, estado: 'pendiente', codigoHash: hashCodigo(codigo), correoAsignado, correo: null, emitida: new Date().toISOString(), historial };
    if (!(await A.escribir('inv/' + folio, nueva, r ? { etag: r.etag } : { nuevo: true }))) return err('Alguien cambió esta invitación al mismo tiempo. Recarga.', 409);
    return json({ ok: true, codigo, invitacion: publicaInv(nueva) }); // el código solo se muestra esta vez
  }
  if (accion === 'revocar') {
    if (!v || v.estado === 'revocada') return err('No hay invitación activa que revocar.', 409);
    const nueva = { ...v, estado: 'revocada', revocada: new Date().toISOString() };
    if (!(await A.escribir('inv/' + folio, nueva, { etag: r.etag }))) return err('Alguien cambió esta invitación al mismo tiempo. Recarga.', 409);
    return json({ ok: true, invitacion: publicaInv(nueva) });
  }
  if (accion === 'contenido') {
    const c = (await A.leer('contenido/' + folio))?.valor || {};
    return json({ ok: true, contenido: { pieza: c.pieza || P[folio].nombre, para: c.para || '', nota: c.nota || '', firma: c.firma || '', historia: c.historia || [], fotos: c.fotos || [] } });
  }
  if (accion === 'guardar') {
    const actual = await A.leer('contenido/' + folio);
    const c = actual?.valor || {};
    const lim = (s, n) => String(s || '').slice(0, n);
    const nuevo = {
      ...c, pieza: lim(b.pieza, 80), para: lim(b.para, 80), nota: lim(b.nota, 4000), firma: lim(b.firma, 120),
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

// ---------- solo modo de prueba: leer el buzón de prueba ----------
async function buzon(context) {
  if (!esPrueba(context)) return err('No encontrada.', 404);
  const fs = await import('node:fs/promises');
  const dir = process.env.GARA_ALMACEN_DIR;
  if (!dir) return json({ ok: true, correos: [] });
  const path = await import('node:path');
  const d = path.join(dir, 'gara-puntada');
  const archivos = (await fs.readdir(d).catch(() => [])).filter((n) => decodeURIComponent(n).startsWith('buzon/')).sort();
  const correos = [];
  for (const n of archivos) correos.push(JSON.parse(await fs.readFile(path.join(d, n), 'utf8')));
  return json({ ok: true, correos });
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
      if (ruta === 'prueba/buzon') return await buzon(context);
      return err('No encontrada.', 404);
    }
    if (req.method !== 'POST') return err('Método no permitido.', 405);
    // protección básica contra envíos desde otros sitios
    const origen = req.headers.get('origin');
    if (origen && new URL(origen).host !== url.host) return err('Origen no permitido.', 403);
    if (ruta === 'canjear') return await canjear(req, context);
    if (ruta === 'confirmar') return await confirmar(req, context);
    if (ruta === 'enlace') return await enlace(req, context);
    if (ruta === 'entrar') return await entrar(req, context);
    if (ruta === 'salir') return json({ ok: true }, 200, { 'set-cookie': cookieSesion(req, '', 0) });
    if (ruta.startsWith('taller/')) return await taller(req, context, ruta.slice(7));
    return err('No encontrada.', 404);
  } catch (e) {
    if (e.status) return err(e.message, e.status);
    console.error('puntada', e);
    return err('Algo falló. Intenta de nuevo.', 500);
  }
};
