import express from 'express';
import { createHmac, createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse, send as enviarMeta } from './channels.js';
import { ESTADOS, TIPOS, PedidoError } from './db.js';
import { guiado, limpiar, soles } from './guiado.js';
import { leerFotos } from './fotos.js';
import { conIA } from './ia.js';

const PUBLICO = fileURLToPath(new URL('../public', import.meta.url));
// Clientes ficticios del simulador: nunca se envía nada a Meta por ellos
const FICTICIO = { whatsapp: '51000000000', messenger: 'simulador', instagram: 'simulador' };
const MODELOS = fileURLToPath(new URL('../modelos', import.meta.url));
const igual = (a, b) => timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());
const cookie = (req, n) => req.get('cookie')?.split(/;\s*/).find((c) => c.startsWith(n + '='))?.slice(n.length + 1);
const texto = (v, max) => (typeof v === 'string' && v.trim() && v.trim().length <= max ? v.trim() : null);

function limite(max, ms) {
  const usos = new Map();
  return (clave) => {
    const ahora = Date.now();
    if (usos.size > 5000) for (const [k, v] of usos) if (v.fin < ahora) usos.delete(k);
    const u = usos.get(clave);
    if (!u || u.fin < ahora) { usos.set(clave, { n: 1, fin: ahora + ms }); return true; }
    return ++u.n <= max;
  };
}

export function crearApp({ db, tienda, clave, datos, env = process.env, enviar = enviarMeta, ask, modelos = MODELOS, simulador = false }) {
  const app = express();
  const fotos = join(datos, 'fotos');
  mkdirSync(fotos, { recursive: true });
  mkdirSync(modelos, { recursive: true });
  // Se leen en cada consulta: una foto nueva aparece al recargar
  const ruta = (f) => '/modelos/' + encodeURIComponent(f);
  const conFoto = (lista) => {
    const im = leerFotos(modelos);
    db.activar((n) => im.has(limpiar(n)));
    return lista().map((p) => {
      const x = im.get(limpiar(p.nombre));
      const vistas = Object.fromEntries(Object.entries(x?.vistas ?? {}).map(([n, f]) => [n, ruta(f)]));
      const plana = x?.plana ?? x?.vistas[1];
      return { ...p, foto: p.foto ?? (plana ? ruta(plana) : null), vistas: p.foto ? {} : vistas };
    });
  };
  // Hasta 5 por respuesta: en WhatsApp cada foto cuenta como un mensaje
  const paraChat = (ids = []) => {
    const ps = conFoto(() => db.productos());
    return [...new Set(ids)].map((id) => ps.find((p) => p.id === id)).filter((p) => p?.foto).slice(0, 5).map((p) => ({ foto: p.foto, pie: `${p.nombre}, ${soles(p.precio)}` }));
  };
  // Meta descarga la foto desde internet y WhatsApp solo acepta JPG o PNG
  const paraMeta = (fotos) => (env.URL_PUBLICA ? fotos.filter((f) => /\.(jpe?g|png)$/i.test(f.foto)).map((f) => ({ link: env.URL_PUBLICA.replace(/\/$/, '') + f.foto, pie: f.pie })) : []);
  const seguro = env.HTTPS === 'si';
  if (seguro) app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use((_q, res, next) => {
    res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin',
      'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob:; frame-ancestors 'none'" });
    next();
  });
  app.use(express.json({ limit: '200kb', verify: (req, _r, buf) => { req.raw = buf; } }));
  app.use('/modelos', express.static(modelos));
  app.use('/fotos', express.static(fotos));
  app.use(express.static(PUBLICO, { extensions: ['html'] }));

  // ---------- Motor del chat: igual para la web y los canales de Meta ----------
  const sale = (canal, usuario) => canal !== 'web' && !(simulador && FICTICIO[canal] === usuario);
  const colas = new Map();
  const encolar = (chat, tarea) => {
    const sig = (colas.get(chat) ?? Promise.resolve()).then(tarea)
      .catch((e) => console.error(chat, e.message))
      .finally(() => { if (colas.get(chat) === sig) colas.delete(chat); });
    colas.set(chat, sig);
    return sig;
  };
  async function atender(canal, usuario, mensaje) {
    const chat = `${canal}:${usuario}`;
    db.abrirChat(chat, canal);
    db.mensaje(chat, 'cliente', mensaje ?? '[El cliente envió un archivo, audio o imagen]');
    if (db.chat(chat).pausado) return;
    const ctx = { db, chat, canal, usuario, tienda };
    let r;
    if (env.ANTHROPIC_API_KEY || ask) {
      try { r = await conIA(ctx, env, ask); } catch (e) { console.error('IA no disponible, sigue el asistente guiado:', e.message); }
    }
    r ??= guiado(mensaje ?? '', ctx);
    if (!r.text) return;
    const fotos = paraChat(r.fotos);
    if (sale(canal, usuario)) await enviar(canal, usuario, r.text, env, { opciones: r.options, fotos: paraMeta(fotos) });
    db.mensaje(chat, 'bot', r.text, r.options, fotos);
  }

  // ---------- Tienda ----------
  app.get('/api/tienda', (_q, res) => res.json({ ...tienda, productos: conFoto(() => db.productos()) }));

  const pedidosPorIp = limite(10, 10 * 60e3);
  app.post('/api/pedidos', (req, res) => {
    const b = req.body ?? {};
    const nombre = texto(b.nombre, 80), telefono = String(b.telefono ?? '').replace(/\D/g, '');
    const direccion = b.entrega === 'envio' ? texto(b.direccion, 200) : null;
    if (!nombre) return res.status(400).json({ error: 'Escribe tu nombre.' });
    if (telefono.length < 9 || telefono.length > 13) return res.status(400).json({ error: 'Escribe un celular de al menos 9 dígitos.' });
    if (b.entrega === 'envio' && !direccion) return res.status(400).json({ error: 'Escribe la dirección de envío.' });
    if (!Array.isArray(b.items) || !b.items.length || b.items.length > 30) return res.status(400).json({ error: 'El carrito está vacío.' });
    if (!pedidosPorIp(req.ip)) return res.status(429).json({ error: 'Hiciste varios pedidos seguidos. Espera unos minutos.' });
    try {
      res.json(db.crearPedido({ canal: 'tienda', nombre, telefono, direccion,
        items: b.items.map((i) => ({ producto: Number(i?.producto), talla: Number(i?.talla), cantidad: Number(i?.cantidad) })) }));
    } catch (e) {
      if (!(e instanceof PedidoError)) throw e;
      res.status(409).json({ error: e.message });
    }
  });

  const chatPorIp = limite(40, 60e3);
  const visitante = (req) => { const v = cookie(req, 'visita'); return /^[0-9a-f-]{36}$/.test(v ?? '') ? v : null; };
  app.get('/api/chat', (req, res) => {
    const v = visitante(req);
    res.json(v ? db.mensajes('web:' + v, Number(req.query.desde) || 0) : []);
  });
  app.post('/api/chat', async (req, res) => {
    const t = texto(req.body?.texto, 500);
    if (!t) return res.status(400).json({ error: 'Escribe un mensaje de hasta 500 letras.' });
    if (!chatPorIp(req.ip)) return res.status(429).json({ error: 'Vas muy rápido. Espera un minuto.' });
    let v = visitante(req);
    if (!v) {
      v = randomUUID();
      res.cookie('visita', v, { httpOnly: true, sameSite: 'lax', secure: seguro, maxAge: 90 * 864e5 });
    }
    await encolar('web:' + v, () => atender('web', v, t));
    res.json(db.mensajes('web:' + v, Number(req.body.desde) || 0));
  });

  // ---------- Simulador de canales: solo cuando la tienda corre en este equipo ----------
  if (simulador) {
    app.use('/api/simulador', (req, res, next) => (['localhost', '127.0.0.1'].includes(req.hostname) ? next() : res.status(404).json({ error: 'No disponible.' })));
    const estado = (canal) => { const id = `${canal}:${FICTICIO[canal]}`; return { pausado: !!db.chat(id)?.pausado, mensajes: db.mensajes(id) }; };
    app.param('canal', (_req, res, next, c) => (Object.hasOwn(FICTICIO, c) ? next() : res.status(404).json({ error: 'No existe ese canal.' })));
    app.get('/api/simulador/:canal', (req, res) => res.json(estado(req.params.canal)));
    app.post('/api/simulador/:canal', async (req, res) => {
      const c = req.params.canal, t = texto(req.body?.texto, 500);
      if (!t) return res.status(400).json({ error: 'Escribe un mensaje de hasta 500 letras.' });
      await encolar(`${c}:${FICTICIO[c]}`, () => atender(c, FICTICIO[c], t));
      res.json(estado(c));
    });
  }

  // ---------- WhatsApp, Messenger e Instagram ----------
  app.get('/webhook', (req, res) => {
    const q = req.query;
    if (env.VERIFY_TOKEN && q['hub.mode'] === 'subscribe' && q['hub.verify_token'] === env.VERIFY_TOKEN)
      return res.type('text').send(String(q['hub.challenge']));
    res.sendStatus(403);
  });
  app.post('/webhook', (req, res) => {
    const firma = req.get('x-hub-signature-256') ?? '';
    const ok = (env.APP_SECRETS ?? '').split(',').map((s) => s.trim()).filter(Boolean)
      .some((s) => igual(firma, 'sha256=' + createHmac('sha256', s).update(req.raw ?? '').digest('hex')));
    if (!ok) return res.sendStatus(401);
    res.sendStatus(200);
    for (const m of parse(req.body))
      if (db.primeraVez(m.id)) app.locals.ultimo = encolar(`${m.channel}:${m.user}`, () => atender(m.channel, m.user, m.text));
  });

  // ---------- Panel del dueño ----------
  const sesiones = new Map();
  const intentos = limite(8, 10 * 60e3);
  app.post('/api/dueno/entrar', (req, res) => {
    if (!intentos(req.ip)) return res.status(429).json({ error: 'Demasiados intentos. Espera 10 minutos.' });
    if (!igual(String(req.body?.clave ?? ''), clave)) return res.status(401).json({ error: 'La clave no es correcta.' });
    const s = randomBytes(32).toString('hex');
    sesiones.set(s, Date.now() + 12 * 36e5);
    res.cookie('dueno', s, { httpOnly: true, sameSite: 'strict', secure: seguro, maxAge: 12 * 36e5 }).json({ ok: true });
  });
  const d = express.Router();
  d.use((req, res, next) => {
    const s = cookie(req, 'dueno');
    if ((sesiones.get(s) ?? 0) > Date.now()) return next();
    sesiones.delete(s);
    res.status(401).json({ error: 'Inicia sesión.' });
  });
  d.post('/salir', (req, res) => { sesiones.delete(cookie(req, 'dueno')); res.clearCookie('dueno').json({ ok: true }); });
  d.get('/resumen', (_q, res) => res.json({ pedidos: db.pedidos(), chats: db.chats(), simulador }));
  d.put('/pedidos/:id', (req, res) => {
    if (!ESTADOS.includes(req.body?.estado)) return res.status(400).json({ error: 'Estado no válido.' });
    db.cambiarEstado(Number(req.params.id), req.body.estado) ? res.json({ ok: true })
      : res.status(409).json({ error: 'Un pedido cancelado no se puede reabrir.' });
  });
  d.param('chat', (req, res, next, id) => (db.chat(id) ? next() : res.status(404).json({ error: 'No existe ese chat.' })));
  d.get('/chats/:chat', (req, res) => { db.leido(req.params.chat); res.json({ ...db.chat(req.params.chat), mensajes: db.mensajes(req.params.chat) }); });
  d.post('/chats/:chat/responder', async (req, res) => {
    const id = req.params.chat, t = texto(req.body?.texto, 1000);
    if (!t) return res.status(400).json({ error: 'Escribe un mensaje de hasta 1000 letras.' });
    const { canal } = db.chat(id);
    try {
      if (sale(canal, id.slice(canal.length + 1))) await enviar(canal, id.slice(canal.length + 1), t, env);
    } catch (e) { console.error(e.message); return res.status(502).json({ error: 'No se pudo enviar. Revisa la conexión con Meta.' }); }
    db.pausar(id, true); // si escribe el dueño, el bot deja de responder
    db.mensaje(id, 'dueno', t);
    res.json({ ok: true });
  });
  d.post('/chats/:chat/pausa', (req, res) => { db.pausar(req.params.chat, !!req.body?.pausado); res.json({ ok: true }); });

  const leerProducto = (b) => {
    const nombre = texto(b?.nombre, 60), precio = Number(b?.precio);
    const stock = Object.entries(b?.stock ?? {});
    if (!nombre) return { error: 'Escribe el nombre del modelo.' };
    if (!(precio > 0 && precio < 1e5)) return { error: 'Escribe un precio mayor a cero.' };
    if (stock.length > 40 || !stock.every(([t, c]) => /^\d{2}$/.test(t) && Number.isInteger(c) && c >= 0 && c < 1e4)) return { error: 'Revisa las cantidades por talla.' };
    const descripcion = typeof b.descripcion === 'string' ? b.descripcion.trim().slice(0, 400) : undefined;
    return { nombre, descripcion, precio: Math.round(precio * 100) / 100, stock: Object.fromEntries(stock), visible: !!b.visible };
  };
  d.get('/productos', (_q, res) => res.json(conFoto(() => db.productos(true))));
  d.post('/productos', (req, res) => {
    const p = leerProducto(req.body), categoria = texto(req.body?.categoria, 40);
    if (p.error || !categoria) return res.status(400).json({ error: p.error ?? 'Escribe la categoría.' });
    if (!TIPOS.includes(req.body.tipo) || !/^#[0-9a-f]{6}$/i.test(req.body.color)) return res.status(400).json({ error: 'Elige un dibujo y un color.' });
    if (!Object.keys(p.stock).length) return res.status(400).json({ error: 'Agrega al menos una talla.' });
    res.json({ id: db.crearProducto({ ...p, categoria, tipo: req.body.tipo, color: req.body.color }) });
  });
  d.put('/productos/:id', (req, res) => {
    const p = leerProducto(req.body);
    if (p.error) return res.status(400).json({ error: p.error });
    db.editarProducto(Number(req.params.id), p) ? res.json({ ok: true }) : res.status(404).json({ error: 'No existe ese producto.' });
  });
  d.post('/productos/:id/foto', express.raw({ type: 'image/*', limit: '5mb' }), (req, res) => {
    const b = req.body, id = Number(req.params.id);
    const ext = !Buffer.isBuffer(b) ? null : b.subarray(0, 3).equals(Buffer.from([255, 216, 255])) ? 'jpg'
      : b.subarray(1, 4).toString() === 'PNG' ? 'png' : null;
    if (!ext) return res.status(400).json({ error: 'Usa una foto JPG o PNG.' });
    if (!db.productos(true).some((p) => p.id === id)) return res.status(404).json({ error: 'No existe ese producto.' });
    const archivo = `${id}-${Date.now()}.${ext}`;
    writeFileSync(join(fotos, archivo), b);
    db.ponerFoto(id, '/fotos/' + archivo);
    res.json({ ok: true });
  });
  app.use('/api/dueno', d);

  app.use((err, _q, res, _n) => {
    const s = err.status ?? 500;
    if (s === 500) console.error(err);
    res.status(s).json({ error: s === 413 ? 'La foto pesa más de 5 MB.' : 'No se pudo completar. Inténtalo otra vez.' });
  });
  return app;
}
