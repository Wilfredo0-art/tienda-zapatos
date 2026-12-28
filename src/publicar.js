// Genera docs/: versión fija de la tienda para GitHub Pages. El pedido se envía por WhatsApp.
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { openDb } from './db.js';
import { leerFotos } from './fotos.js';
import { limpiar } from './guiado.js';

const tienda = JSON.parse(readFileSync('tienda.json', 'utf8').replace(/^\uFEFF/, ''));
if (!/^\d{10,15}$/.test(tienda.whatsapp ?? '')) throw new Error('Falta el número de WhatsApp en tienda.json');
const db = openDb(existsSync('datos/tienda.db') ? 'datos/tienda.db' : ':memory:');
rmSync('docs', { recursive: true, force: true });
mkdirSync('docs/modelos', { recursive: true });
cpSync('public/fonts', 'docs/fonts', { recursive: true });
for (const f of ['base.css', 'tienda.css', 'tienda.js', 'zapatos.js']) copyFileSync('public/' + f, 'docs/' + f);

const im = leerFotos('modelos');
db.activar((n) => im.has(limpiar(n)));
const copiar = (origen, f) => { copyFileSync(origen + f, 'docs/modelos/' + f); return 'modelos/' + encodeURIComponent(f); };
const productos = db.productos().map(({ descripcion, visible, espera, ...p }) => {
  const x = im.get(limpiar(p.nombre)), vistas = p.foto ? {} : Object.fromEntries(Object.entries(x?.vistas ?? {}).map(([n, f]) => [n, copiar('modelos/', f)]));
  // Solo se publica si hay o no hay, no cuántos pares quedan
  return { ...p, vistas, stock: p.stock.map((s) => ({ talla: s.talla, cantidad: s.cantidad ? 10 : 0 })),
    foto: p.foto ? copiar('datos/fotos/', p.foto.split('/').at(-1)) : vistas[1] ? null : x?.plana ? copiar('modelos/', x.plana) : null };
});
writeFileSync('docs/tienda.json', JSON.stringify({ ...tienda, productos }));
writeFileSync('docs/.nojekyll', '');
writeFileSync('docs/index.html', readFileSync('public/index.html', 'utf8')
  .replace('<html lang="es">', '<html lang="es" data-fija>').replace('<a href="/" id="marca">', '<a href="./" id="marca">')
  .replace('<title>Tienda de zapatos</title>', `<title>${tienda.nombre.replace(/[<&]/g, '')}</title>`));
console.log(`docs/ lista con ${productos.length} modelos`);
