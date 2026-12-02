#!/usr/bin/env node
/* Mete una foto nueva (o sustituye una) en la ficha de una pieza, en un solo paso.
 *   node tools/foto-nueva.cjs <imagen> <slug> <rol> --sitio /ruta/house-of-gara [--reemplaza azimut-03] [--foco 0.5,0.4]
 * rol: portada | interior | reverso | detalle | en-mano | alterna
 * Deja la foto en productos/<slug>-0N.webp (3:4, 1086x1448), actualiza los roles y regenera nfc/coleccion.json.
 * Si sustituyes una foto, la anterior se guarda en respaldo-fotos-originales/reemplazadas/. */
const fs = require('fs'), path = require('path');
const sharp = require('sharp');
const a = process.argv.slice(2), pos = a.filter((x, i) => !x.startsWith('--') && !(i && a[i - 1].startsWith('--') && ['--sitio', '--reemplaza', '--foco'].includes(a[i - 1])));
const op = (k) => (a.indexOf(k) >= 0 ? a[a.indexOf(k) + 1] : null);
const [img, slug, rol] = pos; const sitio = path.resolve(op('--sitio') || '.');
const ROLES = ['portada', 'interior', 'reverso', 'detalle', 'en-mano', 'alterna'];
const die = (m) => { console.error('✗ ' + m); process.exit(1); };
if (!img || !slug || !ROLES.includes(rol)) die('Uso: node tools/foto-nueva.cjs <imagen> <slug> <' + ROLES.join('|') + '> --sitio <ruta> [--reemplaza <archivo>] [--foco x,y]');
if (!fs.existsSync(img)) die('No existe ' + img);
if (!fs.existsSync(path.join(sitio, 'productos', slug))) die('No existe la pieza ' + slug);
(async () => {
  const m = await sharp(img).rotate().metadata(); const w = m.width, h = m.height;
  if (Math.min(w, h) < 1000) console.log(`  ! Resolución baja (${w}×${h}); mejor ≥ 1086×1448.`);
  if (Math.abs(w / h - 0.75) > 0.1) console.log(`  ! Proporción ${(w / h).toFixed(2)}: se recortará a 3:4. Si la pieza queda cortada, toma la foto vertical.`);
  const rep = op('--reemplaza');
  const dir = path.join(sitio, 'productos');
  let nombre = rep;
  if (!nombre) { let n = 1; while (fs.existsSync(path.join(dir, `${slug}-${String(n).padStart(2, '0')}.webp`))) n++; nombre = `${slug}-${String(n).padStart(2, '0')}`; }
  const destino = path.join(dir, nombre + '.webp');
  if (rep && fs.existsSync(destino)) {
    const resp = path.join(__dirname, '..', 'respaldo-fotos-originales', 'reemplazadas'); fs.mkdirSync(resp, { recursive: true });
    fs.copyFileSync(destino, path.join(resp, nombre + '.antes.webp'));
  }
  const foco = op('--foco'); let pos2 = 'attention';
  if (foco) { const [fx, fy] = foco.split(',').map(Number); pos2 = undefined; const sc = Math.max(1086 / w, 1448 / h); const rw = Math.round(w * sc), rh = Math.round(h * sc);
    const buf = await sharp(img).rotate().resize(rw, rh).extract({ left: Math.max(0, Math.min(rw - 1086, Math.round(fx * rw - 543))), top: Math.max(0, Math.min(rh - 1448, Math.round(fy * rh - 724))), width: 1086, height: 1448 }).webp({ quality: 80, effort: 6 }).toBuffer(); fs.writeFileSync(destino, buf); }
  else await sharp(img).rotate().resize(1086, 1448, { fit: 'cover', position: pos2 }).webp({ quality: 80, effort: 6 }).toFile(destino);
  const rp = path.join(__dirname, 'fotos-roles.json'), R = JSON.parse(fs.readFileSync(rp, 'utf8')); R.roles[nombre] = rol; fs.writeFileSync(rp, JSON.stringify(R, null, 1));
  const ep = path.join(__dirname, 'fotos-extra.json'), E = fs.existsSync(ep) ? JSON.parse(fs.readFileSync(ep, 'utf8')) : {};
  const man = JSON.parse(fs.readFileSync(path.join(sitio, 'nfc', 'coleccion.json'), 'utf8')).piezas.find((p) => p.slug === slug);
  if (!rep && !(man && man.fotos.some((f) => f.src.endsWith(nombre + '.webp')))) { (E[slug] = E[slug] || []).push(nombre); fs.writeFileSync(ep, JSON.stringify(E, null, 1)); }
  require('child_process').execFileSync('node', [path.join(__dirname, 'coleccion-manifest.cjs'), sitio], { stdio: 'inherit' });
  console.log(`✓ ${nombre}.webp (${rol}) en ${slug}${rep ? ' — sustituye a la anterior (respaldada)' : ''}`);
})();
