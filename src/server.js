import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { randomInt } from 'node:crypto';
import { crearApp } from './app.js';
import { openDb } from './db.js';

const tienda = JSON.parse(readFileSync('tienda.json', 'utf8').replace(/^\uFEFF/, ''));
mkdirSync('datos', { recursive: true });

let clave = process.env.CLAVE_DUENO;
if (!clave) {
  if (!existsSync('clave-dueno.txt'))
    writeFileSync('clave-dueno.txt', Array.from({ length: 12 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[randomInt(31)]).join(''));
  clave = readFileSync('clave-dueno.txt', 'utf8').trim();
}

const port = Number(process.env.PORT || 3200), host = process.env.HOST || '127.0.0.1';
crearApp({ db: openDb('datos/tienda.db'), tienda, clave, datos: 'datos', simulador: host === '127.0.0.1' && process.env.HTTPS !== 'si' }).listen(port, host, (e) => {
  if (e) { console.error(e.code === 'EADDRINUSE' ? `El puerto ${port} ya está en uso. ¿La tienda ya está abierta?` : e.message); process.exit(1); }
  console.log(`
  Tienda:          http://localhost:${port}
  Panel del dueño: http://localhost:${port}/dueno
  Simulador:       http://localhost:${port}/simulador
  Clave del panel: ${process.env.CLAVE_DUENO ? 'la de CLAVE_DUENO en .env' : 'está en el archivo clave-dueno.txt'}
  Chat:            ${process.env.ANTHROPIC_API_KEY ? 'IA (Claude)' : 'asistente guiado, sin IA'}

  Para detener la tienda, cierra esta ventana.
`);
});
