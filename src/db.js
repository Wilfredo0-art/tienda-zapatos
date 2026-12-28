import { DatabaseSync } from 'node:sqlite';

export const ESTADOS = ['nuevo', 'confirmado', 'entregado', 'cancelado'];
export const TIPOS = ['urbana', 'running', 'botin', 'mocasin', 'vestir', 'sandalia'];

// Catálogo de ejemplo: solo se carga la primera vez
const EJEMPLO = [
  ['Ruta', 'Zapatillas', 'urbana', '#2447b8', 149, [36, 42]],
  ['Trote', 'Zapatillas', 'running', '#d9482b', 189, [37, 43]],
  ['Patio', 'Zapatillas', 'urbana', '#f4f4f0', 139, [35, 41]],
  ['Pista', 'Zapatillas', 'running', '#2f7d6b', 199, [38, 43]],
  ['Cumbre', 'Botines', 'botin', '#9a5b2c', 259, [38, 43]],
  ['Lluvia', 'Botines', 'botin', '#2b2f36', 249, [35, 40]],
  ['Nogal', 'Zapatos', 'mocasin', '#7a4526', 179, [38, 43]],
  ['Gala', 'Zapatos', 'vestir', '#24262b', 219, [38, 43]],
  ['Brisa', 'Sandalias', 'sandalia', '#c98a3d', 89, [35, 40]],
  ['Paloma', 'Tacos', 'vestir', '#7d1128', 199, [35, 39]],
  ['Danza', 'Zapatos', 'mocasin', '#d59aa4', 119, [35, 40]],
  ['Recreo', 'Escolar', 'mocasin', '#24262b', 129, [35, 39]],
  ['Sierra', 'Botas', 'botin', '#4a2a1c', 329, [36, 40]],
];

const NUEVOS = [
  ['Brinco', 'Infantil', 'running', '#5fb8e6', 99, [27, 34], 'Zapatilla infantil celeste y amarilla con dos correas ajustables.'],
  ['Marea', 'Sandalias', 'sandalia', '#b08d57', 119, [35, 40], 'Sandalia de plataforma con tiras negras.'],
  ['Siesta', 'Pantuflas', 'mocasin', '#8b8f98', 59, [36, 43], 'Pantufla cerrada gris con forro abrigador.'],
  ['Andina', 'Zapatillas', 'running', '#6b7a34', 239, [38, 43], 'Zapatilla de montaña verde oliva y naranja, suela con tacos profundos.'],
  ['Cancha', 'Zapatillas', 'botin', '#efeef4', 229, [38, 43], 'Zapatilla de básquet de caña alta, blanca con detalles morados.'],
  ['Lienzo', 'Zapatillas', 'botin', '#d9a21b', 139, [35, 42], 'Zapatilla de caña alta color mostaza con cordones blancos.'],
  ['Bruma', 'Zapatillas', 'running', '#c9ccd2', 159, [35, 42], 'Zapatilla tejida gris claro, se calza sin cordones.'],
  ['Trigo', 'Sandalias', 'mocasin', '#d8bf94', 79, [35, 41], 'Alpargata color arena con suela de yute.'],
  ['Roble', 'Botines', 'botin', '#4d2f1f', 269, [38, 43], 'Botín marrón oscuro con elástico lateral, sin cordones.'],
  ['Faena', 'Botas', 'botin', '#cf9535', 249, [38, 43], 'Bota de trabajo ocre con suela gruesa antideslizante.'],
  ['Notable', 'Zapatos', 'vestir', '#a65f2e', 209, [38, 43], 'Zapato derby color coñac con cordones.'],
  ['Hebilla', 'Zapatos', 'vestir', '#6b1f2b', 229, [38, 43], 'Zapato de vestir burdeos con doble hebilla.'],
  ['Perla', 'Tacos', 'vestir', '#ece4d4', 169, [35, 39], 'Zapato de taco bajo color marfil, punta redonda.'],
  ['Fiesta', 'Tacos', 'sandalia', '#c9a24a', 189, [35, 39], 'Sandalia dorada de taco alto con tiras finas.'],
  ['Costa', 'Sandalias', 'sandalia', '#22365f', 129, [38, 43], 'Sandalia deportiva azul marino con tres correas ajustables.'],
  ['Orilla', 'Sandalias', 'sandalia', '#26282d', 49, [36, 43], 'Sandalia de baño negra de una banda ancha.'],
  ['Tempo', 'Zapatillas', 'urbana', '#a8cf2f', 169, [37, 43], 'Zapatilla de fútbol sala verde lima y negro, suela plana.'],
];

// Descripciones de ejemplo: el dueño las corrige en el panel con los datos reales
const DETALLE = {
  Ruta: 'Zapatilla urbana de lona azul con costura a la vista, cordones blancos y suela plana de goma.',
  Trote: 'Zapatilla deportiva de malla ligera con refuerzos granate y suela gruesa de espuma.',
  Patio: 'Zapatilla urbana color hueso con talón gris, fácil de combinar. Suela plana de goma.',
  Pista: 'Zapatilla deportiva de malla verde con suela curva de espuma.',
  Cumbre: 'Botín color miel con cordones crema, caña al tobillo y suela gruesa con relieve.',
  Lluvia: 'Botín negro con cordones, caña al tobillo y suela gruesa con relieve.',
  Nogal: 'Mocasín marrón con antifaz y costura en la puntera. Se calza sin cordones.',
  Gala: 'Zapato de vestir negro lustrado, con puntera marcada y cordones finos.',
  Brisa: 'Sandalia plana color miel con tiras cruzadas y correa al tobillo.',
  Paloma: 'Zapato de taco alto color vino, con punta fina.',
  Danza: 'Ballerina plana color rosa palo con lazo.',
  Recreo: 'Zapato escolar negro con correa ajustable y suela de goma.',
  Sierra: 'Bota de caña alta marrón con cierre lateral y taco bajo.',
};

export class PedidoError extends Error {}

export function openDb(file) {
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS productos (
      id INTEGER PRIMARY KEY, nombre TEXT NOT NULL, categoria TEXT NOT NULL, tipo TEXT NOT NULL,
      color TEXT NOT NULL, precio REAL NOT NULL, foto TEXT, visible INTEGER NOT NULL DEFAULT 1);
    CREATE TABLE IF NOT EXISTS stock (
      producto INTEGER NOT NULL REFERENCES productos(id), talla INTEGER NOT NULL, cantidad INTEGER NOT NULL,
      PRIMARY KEY (producto, talla));
    CREATE TABLE IF NOT EXISTS pedidos (
      id INTEGER PRIMARY KEY, canal TEXT NOT NULL, chat TEXT, nombre TEXT NOT NULL, telefono TEXT NOT NULL,
      direccion TEXT, total REAL NOT NULL, estado TEXT NOT NULL DEFAULT 'nuevo', creado TEXT DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS pedido_items (
      pedido INTEGER NOT NULL REFERENCES pedidos(id), producto INTEGER NOT NULL, nombre TEXT NOT NULL,
      talla INTEGER NOT NULL, cantidad INTEGER NOT NULL, precio REAL NOT NULL);
    CREATE TABLE IF NOT EXISTS chats (
      id TEXT PRIMARY KEY, canal TEXT NOT NULL, nombre TEXT, pausado INTEGER NOT NULL DEFAULT 0,
      sin_leer INTEGER NOT NULL DEFAULT 0, flujo TEXT, actualizado TEXT DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS mensajes (
      id INTEGER PRIMARY KEY, chat TEXT NOT NULL REFERENCES chats(id), rol TEXT NOT NULL, texto TEXT NOT NULL,
      opciones TEXT, creado TEXT DEFAULT CURRENT_TIMESTAMP);
    CREATE INDEX IF NOT EXISTS mensajes_chat ON mensajes (chat, id);
    CREATE TABLE IF NOT EXISTS vistos (id TEXT PRIMARY KEY);
  `);
  const run = (sql, ...p) => db.prepare(sql).run(...p);
  const get = (sql, ...p) => db.prepare(sql).get(...p);
  const all = (sql, ...p) => db.prepare(sql).all(...p);
  const tx = (fn) => {
    db.exec('BEGIN IMMEDIATE');
    try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
  };

  const guardarStock = (id, stock) => {
    for (const [talla, cantidad] of Object.entries(stock))
      run('INSERT INTO stock VALUES (?,?,?) ON CONFLICT DO UPDATE SET cantidad=excluded.cantidad', id, Number(talla), cantidad);
  };
  const crearProducto = (p) => {
    const id = Number(run('INSERT INTO productos (nombre,categoria,tipo,color,precio) VALUES (?,?,?,?,?)',
      p.nombre, p.categoria, p.tipo, p.color, p.precio).lastInsertRowid);
    guardarStock(id, p.stock);
    return id;
  };
  // Versión 1: catálogo de ejemplo completo. Las tiendas ya creadas reciben solo los modelos que faltan.
  if (get('PRAGMA user_version').user_version < 1)
    tx(() => {
      EJEMPLO.forEach(([nombre, categoria, tipo, color, precio, [a, b]], i) => {
        if (get('SELECT 1 FROM productos WHERE nombre=?', nombre) || (i < 9 && get('SELECT 1 FROM productos WHERE id=?', i + 1))) return;
        const stock = {};
        for (let t = a; t <= b; t++) stock[t] = (t * 7 + i * 5) % 6; // algunas tallas quedan agotadas
        crearProducto({ nombre, categoria, tipo, color, precio, stock });
      });
      db.exec('PRAGMA user_version = 1');
    });

  if (get('PRAGMA user_version').user_version < 2) db.exec('ALTER TABLE mensajes ADD COLUMN fotos TEXT; PRAGMA user_version = 2;');

  if (get('PRAGMA user_version').user_version < 3)
    tx(() => {
      db.exec("ALTER TABLE productos ADD COLUMN descripcion TEXT NOT NULL DEFAULT ''; PRAGMA user_version = 3;");
      for (const [n, d] of Object.entries(DETALLE)) run('UPDATE productos SET descripcion=? WHERE nombre=?', d, n);
    });

  // Versión 4: modelos preparados. visible=2 significa que aparecerán cuando llegue su foto.
  if (get('PRAGMA user_version').user_version < 4)
    tx(() => {
      NUEVOS.forEach(([nombre, categoria, tipo, color, precio, [a, b], descripcion], i) => {
        if (get('SELECT 1 FROM productos WHERE nombre=?', nombre)) return;
        const stock = {};
        for (let t = a; t <= b; t++) stock[t] = (t * 5 + i * 3) % 6;
        run('UPDATE productos SET visible=2, descripcion=? WHERE id=?', descripcion, crearProducto({ nombre, categoria, tipo, color, precio, stock }));
      });
      db.exec('PRAGMA user_version = 4');
    });

  const productos = (todos = false) => {
    const tallas = Map.groupBy(all('SELECT * FROM stock ORDER BY talla'), (s) => s.producto);
    return all(`SELECT * FROM productos ${todos ? '' : 'WHERE visible=1'} ORDER BY id`)
      .map((p) => ({ ...p, visible: p.visible === 1, espera: p.visible === 2, stock: (tallas.get(p.id) ?? []).map(({ talla, cantidad }) => ({ talla, cantidad })) }));
  };

  const items = (id) => all('SELECT producto, nombre, talla, cantidad, precio FROM pedido_items WHERE pedido=?', id);

  return {
    productos, crearProducto: (p) => tx(() => {
      const id = crearProducto(p);
      run('UPDATE productos SET descripcion=? WHERE id=?', p.descripcion ?? '', id);
      return id;
    }),
    editarProducto: (id, p) => tx(() => {
      const r = run('UPDATE productos SET nombre=?, precio=?, visible=?, descripcion=COALESCE(?, descripcion) WHERE id=?', p.nombre, p.precio, p.visible ? 1 : 0, p.descripcion ?? null, id);
      if (r.changes) guardarStock(id, p.stock);
      return r.changes > 0;
    }),
    activar: (conFoto) => {
      for (const p of all('SELECT id, nombre FROM productos WHERE visible=2')) if (conFoto(p.nombre)) run('UPDATE productos SET visible=1 WHERE id=?', p.id);
    },
    ponerFoto: (id, foto) => run('UPDATE productos SET foto=? WHERE id=?', foto, id).changes > 0,

    // Precio y stock salen siempre de la base, nunca de lo que diga el chat o el navegador
    crearPedido: ({ canal, chat = null, nombre, telefono, direccion = null, items: pedidos }) => tx(() => {
      let total = 0;
      const lineas = pedidos.map(({ producto, talla, cantidad }) => {
        if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > 50) throw new PedidoError('La cantidad no es válida.');
        const p = get('SELECT * FROM productos WHERE id=? AND visible=1', producto);
        if (!p) throw new PedidoError('Ese modelo ya no está disponible.');
        const ok = run('UPDATE stock SET cantidad=cantidad-? WHERE producto=? AND talla=? AND cantidad>=?', cantidad, producto, talla, cantidad);
        if (!ok.changes) {
          const queda = get('SELECT cantidad FROM stock WHERE producto=? AND talla=?', producto, talla)?.cantidad ?? 0;
          throw new PedidoError(queda ? `De ${p.nombre} talla ${talla} solo quedan ${queda}.` : `${p.nombre} talla ${talla} está agotado.`);
        }
        total += p.precio * cantidad;
        return [producto, p.nombre, talla, cantidad, p.precio];
      });
      if (!lineas.length) throw new PedidoError('El pedido está vacío.');
      const id = Number(run('INSERT INTO pedidos (canal,chat,nombre,telefono,direccion,total) VALUES (?,?,?,?,?,?)',
        canal, chat, nombre, telefono, direccion, total).lastInsertRowid);
      for (const l of lineas) run('INSERT INTO pedido_items VALUES (?,?,?,?,?,?)', id, ...l);
      if (chat) run('UPDATE chats SET nombre=? WHERE id=?', nombre, chat);
      return { id, total };
    }),
    pedidos: () => all('SELECT * FROM pedidos ORDER BY id DESC LIMIT 500').map((p) => ({ ...p, items: items(p.id) })),
    pedidosDeChat: (chat) => all('SELECT id, estado, total FROM pedidos WHERE chat=? ORDER BY id DESC LIMIT 3', chat),
    cambiarEstado: (id, estado) => tx(() => {
      const p = get('SELECT estado FROM pedidos WHERE id=?', id);
      if (!p || p.estado === 'cancelado') return false;
      run('UPDATE pedidos SET estado=? WHERE id=?', estado, id);
      if (estado === 'cancelado') // el calzado vuelve al stock
        for (const i of items(id)) run('UPDATE stock SET cantidad=cantidad+? WHERE producto=? AND talla=?', i.cantidad, i.producto, i.talla);
      return true;
    }),

    primeraVez: (id) => run('INSERT OR IGNORE INTO vistos VALUES (?)', id).changes === 1,
    abrirChat: (id, canal) => run('INSERT OR IGNORE INTO chats (id, canal) VALUES (?,?)', id, canal),
    chat: (id) => get('SELECT * FROM chats WHERE id=?', id),
    chats: () => all(`SELECT c.id, c.canal, c.nombre, c.pausado, c.sin_leer, c.actualizado,
      (SELECT texto FROM mensajes m WHERE m.chat=c.id ORDER BY m.id DESC LIMIT 1) AS ultimo
      FROM chats c WHERE EXISTS (SELECT 1 FROM mensajes m WHERE m.chat=c.id)
      ORDER BY c.pausado DESC, c.actualizado DESC LIMIT 200`),
    mensaje: (chat, rol, texto, opciones, fotos) => {
      run('INSERT INTO mensajes (chat,rol,texto,opciones,fotos) VALUES (?,?,?,?,?)', chat, rol, texto, opciones?.length ? JSON.stringify(opciones) : null, fotos?.length ? JSON.stringify(fotos) : null);
      run(`UPDATE chats SET actualizado=CURRENT_TIMESTAMP, sin_leer=sin_leer+? WHERE id=?`, rol === 'cliente' ? 1 : 0, chat);
    },
    mensajes: (chat, desde = 0) => all('SELECT * FROM (SELECT id, rol, texto, opciones, fotos, creado FROM mensajes WHERE chat=? AND id>? ORDER BY id DESC LIMIT 200) ORDER BY id', chat, desde)
      .map((m) => ({ ...m, opciones: m.opciones ? JSON.parse(m.opciones) : [], fotos: m.fotos ? JSON.parse(m.fotos) : [] })),
    leido: (chat) => run('UPDATE chats SET sin_leer=0 WHERE id=?', chat),
    pausar: (chat, si) => run('UPDATE chats SET pausado=?, flujo=NULL WHERE id=?', si ? 1 : 0, chat),
    flujo: (chat) => JSON.parse(get('SELECT flujo FROM chats WHERE id=?', chat)?.flujo ?? 'null'),
    guardarFlujo: (chat, f) => run('UPDATE chats SET flujo=? WHERE id=?', f ? JSON.stringify(f) : null, chat),
  };
}
