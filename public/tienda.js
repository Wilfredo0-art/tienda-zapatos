import { dibujo, imagen, fotosDe, soles, el, api } from './zapatos.js';
const $ = (s) => document.querySelector(s);
const leer = (k, v) => { try { return JSON.parse(localStorage.getItem(k)) ?? v; } catch { return v; } };
const guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin almacenamiento */ } };
const FIJA = 'fija' in document.documentElement.dataset; // GitHub Pages: sin servidor
let T, talla = null, categoria = null, elegidas = {}, carrito = leer('carrito', []);
const cant = (p, t) => p.stock.find((s) => s.talla === t)?.cantidad ?? 0;
const opcion = (texto, activa, onclick, extra = {}) => el('button', { type: 'button', textContent: texto, onclick, 'aria-pressed': String(activa), ...extra });

const hay = (p) => p.stock.filter((s) => s.cantidad > 0).map((s) => s.talla);
const rango = (p) => { const t = hay(p); return !t.length ? 'Agotado' : t.length === 1 ? `Talla ${t[0]}` : `Tallas ${t[0]} a ${t.at(-1)}`; };
const alCatalogo = () => $('#catalogo').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });

function pintar() {
  const tallas = [...new Set(T.productos.flatMap(hay))].sort((a, b) => a - b);
  $('#tallas').replaceChildren(...tallas.map((t) => opcion(t, t === talla, () => { talla = t === talla ? null : t; pintar(); if (talla) alCatalogo(); })));
  $('#categorias').replaceChildren(...[...new Set(T.productos.map((p) => p.categoria))].map((c) => opcion(c, c === categoria, () => { categoria = c === categoria ? null : c; pintar(); alCatalogo(); })));
  const ps = T.productos.filter((p) => (!categoria || p.categoria === categoria) && (!talla || cant(p, talla)));
  const filtrado = !!(talla || categoria);
  $('#cuenta').textContent = filtrado ? `${categoria ?? 'Todo'}${talla ? ` en talla ${talla}` : ''}` : 'Todos los modelos';
  $('#limpiar').hidden = !filtrado;
  if (!filtrado) ps.sort((a, b) => (b.nombre === T.destacado) - (a.nombre === T.destacado));
  $('#productos').className = filtrado ? '' : 'completo';
  $('#productos').replaceChildren(...ps.map((p) => el('button', { className: 'modelo', type: 'button', onclick: () => abrirFicha(p.id) },
    el('span', { className: 'foto' }, imagen(p)), el('span', { className: 'dato' }, el('b', { textContent: p.nombre }), el('span', { textContent: soles(p.precio) }), el('small', { textContent: talla ? `Hay en talla ${talla}` : rango(p) })))));
  if (!ps.length) $('#productos').append(el('p', { className: 'nada', textContent: 'No hay modelos con esos filtros. Prueba otra talla o categoría.' }));
}
$('#limpiar').onclick = () => { talla = categoria = null; pintar(); };

function abrirFicha(id) {
  const p = T.productos.find((x) => x.id === id), d = $('#ficha');
  let sel = elegidas[id] ?? talla; if (!cant(p, sel)) sel = null;
  const boton = el('button', { className: 'boton', type: 'button' }), nota = el('p', { className: 'suave nota' }), num = el('div', { className: 'num', role: 'group', 'aria-label': 'Talla' });
  const ver = () => {
    num.replaceChildren(...p.stock.map((s) => opcion(s.talla, s.talla === sel, () => { sel = elegidas[id] = s.talla; ver(); }, { disabled: !s.cantidad, title: s.cantidad ? '' : 'Agotada' })));
    boton.disabled = !sel; boton.textContent = sel ? 'Agregar al carrito' : 'Elige tu talla';
    const q = cant(p, sel); nota.textContent = !sel ? 'Las tallas tachadas están agotadas.' : FIJA ? 'La tienda confirma la disponibilidad al recibir tu pedido.' : q === 1 ? `Queda 1 par en talla ${sel}.` : `Quedan ${q} pares en talla ${sel}.`;
  };
  boton.onclick = () => {
    const l = carrito.find((x) => x.producto === id && x.talla === sel);
    if (l) l.cantidad = Math.min(l.cantidad + 1, cant(p, sel)); else carrito.push({ producto: id, talla: sel, cantidad: 1 });
    guardar('carrito', carrito); d.close(); abrirCarrito();
  };
  ver();
  d.replaceChildren(el('div', { className: 'foto' }, imagen(p)), el('div', { className: 'detalle' },
    el('button', { className: 'enlace cerrar', type: 'button', textContent: 'Cerrar', onclick: () => d.close() }),
    el('p', { className: 'suave', textContent: p.categoria }), el('h2', { id: 't-ficha', textContent: p.nombre }), el('p', { className: 'precio', textContent: soles(p.precio) }), num, nota, boton,
    conWhatsapp() ? el('a', { className: 'enlace', href: enlaceWa(`Hola, quiero ver el modelo ${p.nombre}`), target: '_blank', rel: 'noopener', textContent: 'Pedir detalles por WhatsApp' })
      : el('button', { className: 'enlace', type: 'button', textContent: 'Preguntar por este modelo', onclick: () => { d.close(); abrirChat(); decir(`¿Qué tallas hay de ${p.nombre}?`); } })));
  d.showModal();
}
for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', (e) => { if (e.target === d) d.close(); });

function pintarCarrito() {
  carrito = carrito.filter((l) => cant(T.productos.find((p) => p.id === l.producto) ?? { stock: [] }, l.talla));
  let total = 0;
  $('#lineas').replaceChildren(...carrito.map((l) => {
    const p = T.productos.find((x) => x.id === l.producto), max = cant(p, l.talla);
    l.cantidad = Math.min(l.cantidad, max); total += p.precio * l.cantidad;
    return el('div', { className: 'linea' }, el('div', { className: 'foto' }, imagen(p)),
      el('div', {}, el('b', { textContent: p.nombre }), `Talla ${l.talla}, ${soles(p.precio)}`, el('br'), el('button', { className: 'enlace', textContent: 'Quitar', onclick: () => { carrito.splice(carrito.indexOf(l), 1); cambio(); } })),
      el('input', { type: 'number', min: 1, max, value: l.cantidad, 'aria-label': `Pares de ${p.nombre}`, onchange: (e) => { l.cantidad = Math.max(1, Math.min(max, Math.trunc(+e.target.value) || 1)); cambio(); } }));
  }));
  $('#lineas').append(carrito.length ? el('div', { className: 'total' }, el('span', { textContent: 'Total' }), el('span', { textContent: soles(total) })) : el('p', { textContent: 'Todavía no agregas nada. Elige un modelo y tu talla.' }));
  $('#compra').hidden = !carrito.length;
  const n = carrito.reduce((s, l) => s + l.cantidad, 0);
  $('#ver-carrito').textContent = n ? `Carrito (${n})` : 'Carrito';
}
const cambio = () => { guardar('carrito', carrito); pintarCarrito(); };
function abrirCarrito() { $('#listo').hidden = true; $('#lineas').hidden = false; pintarCarrito(); $('#carrito').showModal(); }
$('#ver-carrito').onclick = abrirCarrito;
$('#cerrar-carrito').onclick = () => $('#carrito').close();
$('#compra').entrega.onchange = (e) => { $('#l-dir').hidden = e.target.value !== 'envio'; $('#compra').direccion.required = e.target.value === 'envio'; };
$('#compra').onsubmit = async (e) => {
  e.preventDefault();
  const f = e.target, err = f.querySelector('.error'), b = f.querySelector('button');
  if (FIJA) {
    const d = Object.fromEntries(new FormData(f)), ps = carrito.map((l) => ({ ...l, p: T.productos.find((x) => x.id === l.producto) }));
    window.open(enlaceWa(['Hola, quiero hacer este pedido:', ...ps.map((l) => `- ${l.cantidad} x ${l.p.nombre}, talla ${l.talla}: ${soles(l.p.precio * l.cantidad)}`),
      `Total: ${soles(ps.reduce((s, l) => s + l.p.precio * l.cantidad, 0))}`, `Nombre: ${d.nombre}`, `Celular: ${d.telefono}`, d.entrega === 'envio' ? `Envío a: ${d.direccion}` : 'Recojo en tienda'].join('\n')), '_blank', 'noopener');
    $('#listo').replaceChildren(el('h2', { textContent: 'Falta enviarlo en WhatsApp' }), el('p', { textContent: 'Se abrió WhatsApp con tu pedido escrito. Presiona enviar ahí para que la tienda lo reciba.' }));
    $('#listo').hidden = false; return;
  }
  err.textContent = ''; b.disabled = true;
  try {
    const o = await api('/api/pedidos', { ...Object.fromEntries(new FormData(f)), items: carrito });
    carrito = []; cambio(); $('#lineas').hidden = true;
    $('#listo').replaceChildren(el('h2', { textContent: `Pedido ${o.id} registrado` }), el('p', { textContent: `Total: ${soles(o.total)}. La tienda te contactará al número que dejaste.` }));
    $('#listo').hidden = false; cargar();
  } catch (x) { err.textContent = x.message; if (x.status === 409) await cargar(); }
  b.disabled = false;
};

// Con número en tienda.json el icono lleva a WhatsApp; sin número se usa el chat de la página
const conWhatsapp = () => /^\d{10,15}$/.test(T.whatsapp ?? '');
const enlaceWa = (texto) => `https://wa.me/${T.whatsapp}?text=${encodeURIComponent(texto)}`;

// Chat
let ultimo = 0, reloj, ocupado = false;
const NOMBRE = { dueno: 'La tienda' };
function agregar(ms) {
  for (const m of ms) if (m.id > ultimo) {
    ultimo = m.id; $('#mensajes .temp')?.remove();
    $('#mensajes').append(el('div', { className: 'm ' + m.rol }, NOMBRE[m.rol] ? el('small', { textContent: NOMBRE[m.rol] }) : null, fotosDe(m), m.texto));
    ofrecer(m.opciones);
  }
  if (ms.length) $('#mensajes').scrollTop = 1e6;
}
const ofrecer = (os) => $('#opciones').replaceChildren(...os.map((o) => el('button', { type: 'button', textContent: o, onclick: () => decir(o) })));
async function decir(texto) {
  if (ocupado) return;
  ocupado = true; ofrecer([]); $('#chat .error').textContent = '';
  $('#mensajes').append(el('div', { className: 'm cliente temp', textContent: texto })); $('#mensajes').scrollTop = 1e6;
  try { agregar(await api('/api/chat', { texto, desde: ultimo })); cargar(); }
  catch (x) { $('#mensajes .temp')?.remove(); $('#chat .error').textContent = x.message; $('#chat input').value = texto; }
  ocupado = false;
}
const revisar = async () => { if (!ocupado) try { agregar(await api('/api/chat?desde=' + ultimo)); } catch { /* se reintenta */ } };
function abrirChat() {
  $('#chat').hidden = false; $('#abrir-chat').hidden = true; $('#ir-wa').hidden = true; $('#chat input').focus();
  clearInterval(reloj); reloj = setInterval(revisar, 4000);
}
$('#abrir-chat').onclick = $('#ayuda button').onclick = async () => {
  abrirChat(); await revisar();
  if (!ultimo && !$('#mensajes').children.length) {
    $('#mensajes').append(el('div', { className: 'm', textContent: `Hola, soy el asistente virtual de ${T.nombre}. ¿Qué buscas hoy?` }));
    ofrecer(['Ver modelos', 'Quiero comprar', 'Hablar con una persona']);
  }
};
$('#cerrar-chat').onclick = () => { const b = $(conWhatsapp() ? '#ir-wa' : '#abrir-chat'); $('#chat').hidden = true; b.hidden = false; clearInterval(reloj); b.focus(); };
$('#chat form').onsubmit = (e) => { e.preventDefault(); const i = $('#chat input'), t = i.value.trim(); if (t && !ocupado) { i.value = ''; decir(t); } };

async function cargar() { T = await api(FIJA ? 'tienda.json' : '/api/tienda'); pintar(); pintarCarrito(); }
try {
  await cargar();
  document.title = $('#marca').textContent = T.nombre;
  if (FIJA) {
    $('#ayuda button').hidden = true;
    $('#compra .boton').textContent = 'Enviar pedido por WhatsApp';
    $('#compra .nota').textContent = 'No se cobra nada aquí. Se abrirá WhatsApp con tu pedido escrito para que lo envíes.';
  }
  $('#portada').append(T.portada ? imagen({ foto: T.portada }) : dibujo('running', '#2447b8'));
  if (conWhatsapp()) {
    for (const e of [$('#wa'), $('#ir-wa')]) Object.assign(e, { href: enlaceWa('Hola, quiero ver los modelos'), hidden: false });
    $('#abrir-chat').hidden = true;
    $('#pie').append(el('a', { href: enlaceWa('Hola, quiero ver los modelos'), target: '_blank', rel: 'noopener', textContent: 'WhatsApp ' + T.whatsapp.replace(/^51(\d{3})(\d{3})(\d{3})$/, '$1 $2 $3') }));
  }
  $('#pie').append(...[T.nombre, T.direccion, T.horario, T.pagos].filter(Boolean).map((t) => el('p', { textContent: t })));
} catch (x) { $('#productos').textContent = x.message; }
