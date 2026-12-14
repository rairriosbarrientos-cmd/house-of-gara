// Almacén de La Última Puntada.
// Producción: Netlify Blobs (privado, solo accesible desde las funciones).
// Pruebas locales: carpeta en disco (GARA_ALMACEN_DIR), con la misma interfaz y escrituras condicionales.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const etagDe = (buf) => crypto.createHash('sha256').update(buf).digest('hex').slice(0, 32);

function almacenDisco(base, nombre) {
  const dir = path.join(base, nombre);
  const ruta = (k) => path.join(dir, encodeURIComponent(k));
  let cola = Promise.resolve();
  const enCola = (fn) => (cola = cola.then(fn, fn));
  return {
    async leer(k) {
      try { const b = await fs.readFile(ruta(k)); return { valor: JSON.parse(b.toString('utf8')), etag: etagDe(b) }; }
      catch (e) { if (e.code === 'ENOENT') return null; throw e; }
    },
    // escribe; con {etag} solo si no cambió, con {nuevo:true} solo si no existe. Devuelve true si escribió.
    escribir(k, valor, cond = {}) {
      return enCola(async () => {
        await fs.mkdir(dir, { recursive: true });
        const actual = await this.leer(k);
        if (cond.nuevo && actual) return false;
        if (cond.etag && (!actual || actual.etag !== cond.etag)) return false;
        await fs.writeFile(ruta(k), JSON.stringify(valor));
        return true;
      });
    },
    async borrar(k) { try { await fs.unlink(ruta(k)); } catch (e) { if (e.code !== 'ENOENT') throw e; } },
    async leerBinario(k) {
      try { const b = await fs.readFile(ruta(k)); const m = JSON.parse(await fs.readFile(ruta(k) + '.meta', 'utf8')); return { datos: b, meta: m }; }
      catch (e) { if (e.code === 'ENOENT') return null; throw e; }
    },
    async escribirBinario(k, datos, meta) {
      await fs.mkdir(path.dirname(ruta(k)), { recursive: true });
      await fs.writeFile(ruta(k), datos); await fs.writeFile(ruta(k) + '.meta', JSON.stringify(meta || {}));
    },
    async borrarBinario(k) { await this.borrar(k); await this.borrar(k + '.meta'); },
  };
}

async function almacenBlobs(nombre) {
  const { getStore } = await import('@netlify/blobs');
  const s = getStore({ name: nombre, consistency: 'strong' });
  return {
    async leer(k) {
      const r = await s.getWithMetadata(k, { type: 'json' });
      return r ? { valor: r.data, etag: r.etag } : null;
    },
    async escribir(k, valor, cond = {}) {
      const op = cond.etag ? { onlyIfMatch: cond.etag } : cond.nuevo ? { onlyIfNew: true } : {};
      const r = await s.setJSON(k, valor, op);
      return !r || r.modified !== false;
    },
    async borrar(k) { await s.delete(k); },
    async leerBinario(k) {
      const r = await s.getWithMetadata(k, { type: 'arrayBuffer' });
      return r ? { datos: Buffer.from(r.data), meta: r.metadata || {} } : null;
    },
    async escribirBinario(k, datos, meta) { await s.set(k, datos, { metadata: meta || {} }); },
    async borrarBinario(k) { await s.delete(k); },
  };
}

const cache = {};
export async function almacen(nombre) {
  if (!cache[nombre]) {
    const base = process.env.GARA_ALMACEN_DIR;
    cache[nombre] = base ? almacenDisco(base, nombre) : await almacenBlobs(nombre);
  }
  return cache[nombre];
}
