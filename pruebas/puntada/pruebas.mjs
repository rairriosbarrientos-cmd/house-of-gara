// Pruebas de La Última Puntada contra el servidor local (función real + almacén en disco).
import assert from 'node:assert/strict';
const B = 'http://localhost:8120', CLAVE = 'clave-taller-prueba';
let n = 0; const ok = (m) => console.log(`  ✓ ${++n}. ${m}`);
function cliente(ip) {
  let cookie = '';
  return async (ruta, datos, extra = {}) => {
    const r = await fetch(B + ruta, { method: datos ? 'POST' : 'GET', headers: { 'content-type': 'application/json', cookie, 'x-ip-prueba': ip || '10.0.0.1', ...extra }, body: datos ? JSON.stringify(datos) : undefined });
    const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0].endsWith('=') ? '' : sc.split(';')[0];
    const ct = r.headers.get('content-type') || '';
    return { status: r.status, d: ct.includes('json') ? await r.json() : null, r };
  };
}
const taller = (accion, datos) => fetch(B + '/api/puntada/taller/' + accion, { method: 'POST', headers: { 'content-type': 'application/json', 'x-gara-taller': CLAVE }, body: JSON.stringify(datos || {}) }).then((r) => r.json());
const buzon = async () => (await (await fetch(B + '/api/puntada/prueba/buzon')).json()).correos;
const ultimoEnlace = async (para) => { const c = (await buzon()).filter((x) => x.para === para).pop(); return c && c.enlace; };
const tok = (enlace, tipo) => new URL(enlace).hash.replace('#' + tipo + '=', '');
const ECL = 'GA-BD-26-000130';

console.log('\nTaller');
let e = await taller('emitir', { folio: ECL });
assert.ok(e.ok && /^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(e.codigo)); const COD = e.codigo; ok('emite código aleatorio XXXX-XXXX-XXXX: ' + COD);
assert.equal((await taller('emitir', { folio: ECL })).ok, false); ok('no deja emitir dos veces sin "sustituir"');
await taller('guardar', { folio: ECL, pieza: 'Eclipse', para: 'Ana', nota: 'Querida Ana:\n\nAntes de llegar a tus manos, esta pieza pasó por las nuestras.\n\nCon el tiempo, la piel guardará las huellas de tus viajes, de tus días y de todo lo que vivas con ella.\n\nLa historia de Eclipse empieza contigo.\n\nCon cariño,', firma: 'Rair Rios', historia: [] });
ok('guarda la nota firmada (sin historia ni fotos todavía)');
const fs = await import('node:fs'); const crudo = fs.readFileSync(process.env.ALMACEN + '/gara-puntada/' + encodeURIComponent('inv/' + ECL), 'utf8');
assert.ok(!crudo.includes(COD) && !crudo.includes(COD.replace(/-/g, ''))); ok('el código se guarda solo como hash (no aparece en el almacén)');

console.log('\n2 · El código solo se canjea una vez');
const ana = cliente('10.0.0.2'), intruso = cliente('10.0.0.3');
let r = await ana('/api/puntada/estado?folio=' + ECL); assert.equal(r.d.invitacion, true); ok('la pieza dice que tiene invitación (sin revelar nada más)');
r = await intruso('/api/puntada/canjear', { folio: ECL, codigo: COD, correo: 'otra@correo.com' }); assert.equal(r.status, 200);
ok('alguien canjea pero NO confirma su correo…');
let inv = (await taller('piezas')).piezas.find((p) => p.folio === ECL).invitacion; assert.equal(inv.estado, 'pendiente'); ok('…y el código sigue pendiente (un correo no confirmado no lo gasta)');
r = await ana('/api/puntada/canjear', { folio: ECL, codigo: COD.toLowerCase().replace(/-/g, ' '), correo: 'Ana@Correo.com' }); assert.equal(r.status, 200); ok('Ana escribe el código (aunque sea en minúsculas/espacios) y recibe correo de confirmación');
const enlaceAna = await ultimoEnlace('ana@correo.com'); assert.ok(enlaceAna && !enlaceAna.includes(COD)); ok('el enlace del correo no lleva el código');
r = await ana('/api/puntada/confirmar', { token: tok(enlaceAna, 'activar') }); assert.equal(r.status, 200); assert.equal(r.d.folio, ECL); ok('Ana confirma → código gastado y acceso vinculado a su correo en la misma operación');
inv = (await taller('piezas')).piezas.find((p) => p.folio === ECL).invitacion; assert.equal(inv.estado, 'activada'); assert.equal(inv.correo, 'ana@correo.com'); ok('el taller la ve "Activada" por ana@correo.com');
r = await ana('/api/puntada/confirmar', { token: tok(enlaceAna, 'activar') }); assert.equal(r.status, 410); ok('el mismo enlace de confirmación no sirve dos veces');
const enlaceOtra = await ultimoEnlace('otra@correo.com');
r = await intruso('/api/puntada/confirmar', { token: tok(enlaceOtra, 'activar') }); assert.equal(r.status, 409); ok('la persona que no confirmó a tiempo ya no puede quedarse con la pieza');
r = await intruso('/api/puntada/canjear', { folio: ECL, codigo: COD, correo: 'tercera@correo.com' }); assert.equal(r.status, 409); ok('el código ya usado se rechaza');
r = await ana('/api/puntada/archivo?folio=' + ECL); assert.equal(r.status, 200); assert.equal(r.d.pieza, 'Eclipse'); assert.equal(r.d.para, 'Ana'); assert.equal(r.d.firma, 'Rair Rios');
assert.deepEqual(r.d.historia, []); assert.deepEqual(r.d.fotos, []); ok('Ana ve "Eclipse · Hecha para Ana" con la nota firmada, sin secciones inventadas');

console.log('\nLímite de intentos');
await taller('emitir', { folio: 'GA-NC-26-000134' });
const adivino = cliente('10.0.0.9'); let ult;
for (let i = 0; i < 7; i++) ult = await adivino('/api/puntada/canjear', { folio: 'GA-NC-26-000134', codigo: 'AAAA-BBBB-CCCC', correo: 'x@y.com' });
assert.equal(ult.status, 429); ok('tras 6 intentos fallidos en una pieza, se bloquea por 30 min (429)');

console.log('\n3 · El dueño vuelve a entrar por correo');
const anaCel2 = cliente('10.0.0.4');
r = await anaCel2('/api/puntada/archivo?folio=' + ECL); assert.equal(r.status, 401); ok('en otro teléfono, sin sesión, no ve nada');
r = await anaCel2('/api/puntada/enlace', { correo: 'ana@correo.com' }); assert.equal(r.status, 200);
const enlaceEntrar = await ultimoEnlace('ana@correo.com'); assert.ok(enlaceEntrar.includes('#entrar=')); ok('pide enlace con su correo (no le pedimos el código de papel)');
r = await anaCel2('/api/puntada/entrar', { token: tok(enlaceEntrar, 'entrar') }); assert.equal(r.status, 200);
r = await anaCel2('/api/puntada/archivo?folio=' + ECL); assert.equal(r.status, 200); ok('con el enlace entra y ve su archivo');
r = await anaCel2('/api/puntada/entrar', { token: tok(enlaceEntrar, 'entrar') }); assert.equal(r.status, 410); ok('el enlace para entrar es de un solo uso');
const antes = (await buzon()).length;
r = await intruso('/api/puntada/enlace', { correo: 'nadie@correo.com' }); assert.equal(r.status, 200); assert.equal((await buzon()).length, antes); ok('a un correo sin pieza no se le manda nada (y la respuesta es la misma: no revela quién es dueño)');

console.log('\n4 · Otra persona con el enlace no ve el archivo');
const extraño = cliente('10.0.0.5');
r = await extraño('/api/puntada/archivo?folio=' + ECL); assert.equal(r.status, 401); ok('sin sesión: 401');
r = await fetch(B + '/puntada/?p=' + ECL).then((x) => x.text()); assert.ok(!r.includes('Querida Ana') && !r.includes('Rair Rios')); ok('el HTML de /puntada/ no trae nada privado (todo llega del servidor)');
// dueño de otra pieza
const e2 = await taller('emitir', { folio: 'GA-CB-26-000149' });
const beto = cliente('10.0.0.6');
await beto('/api/puntada/canjear', { folio: 'GA-CB-26-000149', codigo: e2.codigo, correo: 'beto@correo.com' });
await beto('/api/puntada/confirmar', { token: tok(await ultimoEnlace('beto@correo.com'), 'activar') });
r = await beto('/api/puntada/archivo?folio=GA-CB-26-000149'); assert.equal(r.status, 200);
r = await beto('/api/puntada/archivo?folio=' + ECL); assert.equal(r.status, 403); ok('dueño de OTRA pieza con sesión válida: 403 en Eclipse');
r = await extraño('/api/puntada/archivo?folio=' + ECL, null, { cookie: 'gara_puntada=eyJjIjoiYW5hQGNvcnJlby5jb20iLCJleHAiOjk5OTk5OTk5OTk5OTl9.falsa' }); assert.equal(r.status, 401); ok('una cookie falsificada con el correo de Ana: 401');
r = await extraño('/api/puntada/foto?folio=' + ECL + '&id=0123456789abcdef'); assert.equal(r.status, 401); ok('las fotos privadas también piden sesión');

console.log('\nCorreo asignado, revocación y fotos');
const asig = await taller('emitir', { folio: 'GA-TJ-26-000152', correo: 'randy@correo.com' });
r = await cliente('10.0.0.7')('/api/puntada/canjear', { folio: 'GA-TJ-26-000152', codigo: asig.codigo, correo: 'otro@correo.com' }); assert.equal(r.status, 403); ok('con correo asignado, otro correo no puede canjear');
r = await cliente('10.0.0.8')('/api/puntada/canjear', { folio: 'GA-TJ-26-000152', codigo: asig.codigo, correo: 'randy@correo.com' }); assert.equal(r.status, 200); ok('el correo asignado sí puede');
const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const sub = await taller('subir-foto', { folio: ECL, tipo: 'image/png', datos: png, pie: 'Corte de la piel' }); assert.ok(sub.ok);
r = await ana('/api/puntada/archivo?folio=' + ECL); assert.equal(r.d.fotos.length, 1);
r = await ana(r.d.fotos[0].url); assert.equal(r.status, 200); assert.equal(r.r.headers.get('content-type'), 'image/png'); ok('foto subida desde el taller: Ana la ve, servida solo con su sesión');
r = await extraño(`/api/puntada/foto?folio=${ECL}&id=${sub.id}`); assert.equal(r.status, 401); ok('la misma foto sin sesión: 401');
await taller('revocar', { folio: 'GA-CB-26-000149' });
r = await beto('/api/puntada/archivo?folio=GA-CB-26-000149'); assert.equal(r.status, 403); ok('al revocar, el dueño pierde el acceso de inmediato');
await taller('revocar', { folio: 'GA-TJ-26-000152' });
console.log(`\n${n} comprobaciones pasaron.`);
