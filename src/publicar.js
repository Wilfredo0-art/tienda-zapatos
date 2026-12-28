// Genera docs/: versión fija de la tienda para GitHub Pages. El pedido se envía por WhatsApp.
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { openDb } from './db.js';
import { limpiar } from './guiado.js';

const tienda = JSON.parse(readFileSync('tienda.json', 'utf8').replace(/^\uFEFF/, ''));
if (!/^\d{10,15}$/.test(tienda.whatsapp ?? '')) throw new Error('Falta el número de WhatsApp en tienda.json');
const db = openDb(existsSync('datos/tienda.db') ? 'datos/tienda.db' : ':memory:');
rmSync('docs', { recursive: true, force: true });
mkdirSync('docs/modelos', { recursive: true });
cpSync('public/fonts', 'docs/fonts', { recursive: true });
for (const f of ['base.css', 'tienda.css', 'tienda.js', 'zapatos.js']) copyFileSync('public/' + f, 'docs/' + f);

const archivos = readdirSync('modelos').sort((a, b) => /webp$/i.test(b) - /webp$/i.test(a)).reverse();
const buscar = (n) => archivos.findLast((f) => /\.(png|jpe?g|webp)$/i.test(f) && limpiar(f.replace(/(\.(png|jpe?g|webp))+$/i, '')).trim() === limpiar(n));
const copiar = (origen, f) => { copyFileSync(origen + f, 'docs/modelos/' + f); return 'modelos/' + encodeURIComponent(f); };
const productos = db.productos().map(({ descripcion, visible, ...p }) => {
  const f = p.foto ? null : buscar(p.nombre);
  // Solo se publica si hay o no hay, no cuántos pares quedan
  return { ...p, stock: p.stock.map((s) => ({ talla: s.talla, cantidad: s.cantidad ? 10 : 0 })),
    foto: p.foto ? copiar('datos/fotos/', p.foto.split('/').at(-1)) : f ? copiar('modelos/', f) : null };
});
const portada = buscar('portada');
writeFileSync('docs/tienda.json', JSON.stringify({ ...tienda, portada: portada ? copiar('modelos/', portada) : null, productos }));
writeFileSync('docs/.nojekyll', '');
writeFileSync('docs/index.html', readFileSync('public/index.html', 'utf8')
  .replace('<html lang="es">', '<html lang="es" data-fija>').replace('<a href="/" id="marca">', '<a href="./" id="marca">')
  .replace('<title>Tienda de zapatos</title>', `<title>${tienda.nombre.replace(/[<&]/g, '')}</title>`));
console.log(`docs/ lista con ${productos.length} modelos`);
