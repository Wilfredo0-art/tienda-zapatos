import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { crearApp } from '../src/app.js';
import { cuerpos } from '../src/channels.js';
import { openDb } from '../src/db.js';

async function abrir(extra = {}) {
  const db = openDb(':memory:'), enviados = [];
  for (const p of db.productos()) db.editarProducto(p.id, { ...p, stock: Object.fromEntries(p.stock.map((s) => [s.talla, 3])) });
  const app = crearApp({ db, tienda: { nombre: 'Prueba' }, clave: 'clave-prueba', datos: mkdtempSync(join(tmpdir(), 't-')), env: { APP_SECRETS: 's' }, enviar: async (...a) => enviados.push(a), ...extra });
  const s = app.listen(0, '127.0.0.1'); await new Promise((r) => s.once('listening', r));
  const u = `http://127.0.0.1:${s.address().port}`;
  const cliente = () => {
    let c = '';
    return async (ruta, body, method = body ? 'POST' : 'GET') => {
      const r = await fetch(u + ruta, { method, headers: { 'content-type': 'application/json', cookie: c }, body: body && JSON.stringify(body) });
      c = r.headers.get('set-cookie')?.split(';')[0] ?? c;
      return { s: r.status, j: await r.json() };
    };
  };
  return { db, app, u, cliente, enviados, cerrar: () => s.close() };
}
const stock = (db, id, t) => db.productos().find((p) => p.id === id).stock.find((s) => s.talla === t).cantidad;

test('pedido por chat llega al panel, descuenta stock y vuelve al cancelar', async () => {
  const x = await abrir(), c = x.cliente(), d = x.cliente();
  let r;
  for (const texto of ['Quiero 2 pares de Ruta talla 40', 'Soy Ana Ríos', '¿?', '962 111 222', 'Envío a domicilio', 'Jr. Prueba 123', 'Sí, confirmo']) r = await c('/api/chat', { texto });
  assert.match(r.j.at(-1).texto, /Pedido 1 registrado por S\/ 298/);
  assert.equal(stock(x.db, 1, 40), 1);
  assert.equal((await d('/api/dueno/resumen')).s, 401);
  assert.equal((await d('/api/dueno/entrar', { clave: 'mala' })).s, 401);
  await d('/api/dueno/entrar', { clave: 'clave-prueba' });
  const p = (await d('/api/dueno/resumen')).j.pedidos[0];
  assert.deepEqual([p.nombre, p.telefono, p.direccion, p.canal, p.items[0].cantidad], ['Ana Ríos', '962111222', 'Jr. Prueba 123', 'web', 2]);
  await d('/api/dueno/pedidos/1', { estado: 'cancelado' }, 'PUT');
  assert.equal(stock(x.db, 1, 40), 3);
  assert.equal((await d('/api/dueno/pedidos/1', { estado: 'nuevo' }, 'PUT')).s, 409);
  x.cerrar();
});

test('persona: el bot calla, el dueño responde y cada cliente ve solo su chat', async () => {
  const x = await abrir(), c = x.cliente(), d = x.cliente(), otro = x.cliente();
  await c('/api/chat', { texto: 'Quiero hablar con una persona' });
  const n = (await c('/api/chat', { texto: 'hola?' })).j.length;
  assert.equal(n, 3);
  await d('/api/dueno/entrar', { clave: 'clave-prueba' });
  const id = (await d('/api/dueno/resumen')).j.chats[0].id;
  await d(`/api/dueno/chats/${id}/responder`, { texto: 'Hola, soy Luis' });
  assert.equal((await c('/api/chat')).j.at(-1).texto, 'Hola, soy Luis');
  assert.equal((await otro('/api/chat')).j.length, 0);
  x.cerrar();
});

test('carrito: usa el precio de la base y no vende sin stock', async () => {
  const x = await abrir(), c = x.cliente();
  const b = { nombre: 'Leo', telefono: '999888777', entrega: 'recojo' };
  assert.equal((await c('/api/pedidos', { ...b, items: [{ producto: 1, talla: 40, cantidad: 1, precio: 1 }] })).j.total, 149);
  assert.equal((await c('/api/pedidos', { ...b, items: [{ producto: 2, talla: 40, cantidad: 1 }, { producto: 1, talla: 40, cantidad: 3 }] })).s, 409);
  assert.equal(stock(x.db, 2, 40), 3);
  assert.equal((await c('/api/pedidos', { ...b, items: [{ producto: 1, talla: 40, cantidad: -5 }] })).s, 409);
  x.cerrar();
});

test('chat: stock, tallas y datos que faltan', async () => {
  const x = await abrir(), c = x.cliente();
  const di = async (texto) => (await c('/api/chat', { texto })).j.at(-1).texto;
  assert.match(await di('¿tienen botines en talla 39?'), /Cumbre[\s\S]*Lluvia/);
  assert.match(await di('¿cuál es el horario?'), /te lo confirma una persona/);
  assert.match(await di('quiero 9 Ruta talla 40'), /solo quedan 3/);
  assert.match(await di('cancelar'), /sin registrar/);
  x.cerrar();
});

test('IA registra pedido; si falla sigue el asistente guiado', async () => {
  let n = 0;
  const x = await abrir({ ask: async () => {
    if (++n === 1) return { content: [{ type: 'tool_use', id: 'a', name: 'registrar_pedido', input: { items: [{ producto_id: 1, talla: 40, cantidad: 1 }], nombre: 'Eva', telefono: '911222333' } }] };
    if (n === 2) return { content: [{ type: 'text', text: 'Listo' }] };
    throw new Error('caída');
  } }), c = x.cliente();
  assert.equal((await c('/api/chat', { texto: 'sí' })).j.at(-1).texto, 'Listo');
  assert.equal(x.db.pedidos()[0].nombre, 'Eva');
  assert.match((await c('/api/chat', { texto: 'hola' })).j.at(-1).texto, /asistente virtual/);
  x.cerrar();
});

test('WhatsApp usa el mismo panel y no pide el celular', async () => {
  const x = await abrir();
  const di = async (id, body) => {
    const raw = JSON.stringify({ object: 'whatsapp_business_account', entry: [{ changes: [{ value: { messages: [{ from: '51900111222', id, text: { body } }] } }] }] });
    const r = await fetch(x.u + '/webhook', { method: 'POST', body: raw, headers: { 'content-type': 'application/json', 'x-hub-signature-256': 'sha256=' + createHmac('sha256', 's').update(raw).digest('hex') } });
    assert.equal(r.status, 200); await x.app.locals.ultimo;
  };
  let i = 0;
  for (const t of ['Quiero un Gala talla 41', 'Rosa', 'Recojo en tienda', 'Sí']) await di('w' + i++, t);
  assert.equal(x.db.pedidos()[0].telefono, '51900111222');
  assert.equal(x.enviados.length, 4);
  x.cerrar();
});

test('las imágenes de modelos/ se asignan por nombre', async () => {
  const modelos = mkdtempSync(join(tmpdir(), 'm-'));
  for (const f of ['Ruta.png', 'gala.JPG.jpg', 'trote-1.png', 'trote-4.png', 'marea-1.png', 'PROMPTS.txt']) writeFileSync(join(modelos, f), 'x');
  const x = await abrir({ modelos });
  const { j } = await x.cliente()('/api/tienda');
  const foto = (n) => j.productos.find((p) => p.nombre === n).foto;
  assert.deepEqual([foto('Ruta'), foto('Gala'), foto('Nogal'), foto('Trote')], ['/modelos/Ruta.png', '/modelos/gala.JPG.jpg', null, '/modelos/trote-1.png']);
  assert.deepEqual(j.productos.find((p) => p.nombre === 'Trote').vistas, { 1: '/modelos/trote-1.png', 4: '/modelos/trote-4.png' });
  assert.ok(foto('Marea')); // un modelo en espera aparece al llegar su foto
  assert.equal(j.productos.some((p) => p.nombre === 'Siesta'), false);
  assert.equal((await fetch(x.u + foto('Ruta'))).status, 200);
  x.cerrar();
});

test('una tienda ya creada recibe los modelos nuevos sin perder cambios', () => {
  const f = join(mkdtempSync(join(tmpdir(), 'd-')), 't.db');
  const a = openDb(f), crudo = new DatabaseSync(f), ruta = a.productos()[0];
  a.editarProducto(1, { ...ruta, nombre: 'Ruta 2', precio: 99, stock: {} });
  crudo.exec('DELETE FROM stock WHERE producto>9; DELETE FROM productos WHERE id>9; ALTER TABLE mensajes DROP COLUMN fotos; ALTER TABLE productos DROP COLUMN descripcion; PRAGMA user_version=0;');
  const b = openDb(f).productos();
  assert.equal(b.length, 13);
  assert.deepEqual([b[0].nombre, b[0].precio], ['Ruta 2', 99]);
  assert.equal(openDb(f).productos().length, 13);
});

test('simulador: registra pedidos por canal sin enviar nada a Meta y se apaga al publicar', async () => {
  const x = await abrir({ simulador: true }), c = x.cliente(), d = x.cliente();
  for (const texto of ['Quiero un Trote talla 40', 'Ana', 'Recojo en tienda', 'Sí']) await c('/api/simulador/whatsapp', { texto });
  for (const texto of ['Quiero un Ruta talla 40', 'Leo', '962111222', 'Recojo en tienda', 'Sí', 'Hablar con una persona']) await c('/api/simulador/instagram', { texto });
  assert.deepEqual(x.db.pedidos().map((p) => [p.canal, p.items[0].nombre]), [['instagram', 'Ruta'], ['whatsapp', 'Trote']]);
  await d('/api/dueno/entrar', { clave: 'clave-prueba' });
  assert.equal((await d('/api/dueno/chats/instagram:simulador/responder', { texto: 'Hola' })).s, 200);
  assert.equal((await c('/api/simulador/instagram')).j.mensajes.at(-1).rol, 'dueno');
  assert.equal(x.enviados.length, 0);
  x.cerrar();
  const y = await abrir();
  assert.equal((await fetch(y.u + '/api/simulador/whatsapp')).status, 404);
  y.cerrar();
});

test('WhatsApp recibe fotos y opciones, y entiende el botón tocado', async () => {
  const [foto, texto] = cuerpos('whatsapp', 'Hay:', { opciones: ['Ver modelos', 'Hablar con una persona'], fotos: [{ link: 'https://x/a.jpg', pie: 'A' }] });
  assert.equal(foto.mensaje.image.link, 'https://x/a.jpg');
  assert.equal(texto.mensaje.interactive.type, 'list');
  assert.equal(texto.mensaje.interactive.action.sections[0].rows[1].id, 'Hablar con una persona');
  assert.equal(cuerpos('whatsapp', '¿Registro?', { opciones: ['Sí, confirmo', 'No'] })[0].mensaje.interactive.type, 'button');
  assert.ok(cuerpos('messenger', 'a', { opciones: ['Hablar con una persona'] })[0].mensaje.quick_replies[0].title.length <= 20);
  const modelos = mkdtempSync(join(tmpdir(), 'm-'));
  for (const f of ['trote.jpg', 'trote.webp', 'ruta.webp']) writeFileSync(join(modelos, f), 'x');
  const x = await abrir({ modelos, env: { APP_SECRETS: 's', URL_PUBLICA: 'https://tienda.pe/' } });
  const raw = JSON.stringify({ object: 'whatsapp_business_account', entry: [{ changes: [{ value: { messages: [{ from: '51900111222', id: 'b1', interactive: { list_reply: { id: 'Quiero Trote', title: 'Quiero Trote' } } }] } }] }] });
  await fetch(x.u + '/webhook', { method: 'POST', body: raw, headers: { 'content-type': 'application/json', 'x-hub-signature-256': 'sha256=' + createHmac('sha256', 's').update(raw).digest('hex') } });
  await x.app.locals.ultimo;
  assert.match(x.enviados[0][2], /Qué talla de Trote/);
  assert.deepEqual(x.enviados[0][4].fotos, [{ link: 'https://tienda.pe/modelos/trote.jpg', pie: 'Trote, S/ 189.00' }]);
  x.cerrar();
});

test('los mensajes que abre la página responden con fotos, precio y detalle', async () => {
  const modelos = mkdtempSync(join(tmpdir(), 'm-'));
  for (const f of ['trote.jpg', 'ruta.jpg', 'cumbre.jpg']) writeFileSync(join(modelos, f), 'x');
  const x = await abrir({ modelos }), c = x.cliente();
  const di = async (texto) => (await c('/api/chat', { texto })).j.at(-1);
  const uno = await di('Hola, quiero ver el modelo Trote');
  assert.match(uno.texto, /Trote, S\/ 189\.00\nZapatilla deportiva[\s\S]*Tallas disponibles/);
  assert.equal(uno.fotos.length, 1);
  for (const t of ['Hola, quiero ver los modelos', 'Hola, quiero ver zapatos']) { const r = await di(t); assert.match(r.texto, /Ruta[\s\S]*Cumbre/); assert.equal(r.fotos.length, 3); }
  x.cerrar();
});
