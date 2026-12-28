import { imagen, fotosDe, soles, el, api } from './zapatos.js';
const $ = (s) => document.querySelector(s);
const leer = (k, v) => { try { return JSON.parse(localStorage.getItem(k)) ?? v; } catch { return v; } };
const guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin almacenamiento */ } };
const FIJA = 'fija' in document.documentElement.dataset; // GitHub Pages: sin servidor
let T, talla = null, categoria = null, elegidas = {}, carrito = leer('carrito', []);
// Color de escena por modelo; los que no estén aquí lo sacan de su propio color
const CAMPO = { ruta: '#9fc2ff', trote: '#ffb199', patio: '#b9d6c4', pista: '#8fd6c2', cumbre: '#ffc58a', lluvia: '#b8c2d6', nogal: '#e6b998', gala: '#cdb8f0', brisa: '#ffd29a', paloma: '#f6a5b6', danza: '#fbc9d3', recreo: '#b9dc8c', sierra: '#dcb99e',
  brinco: '#ffe07a', marea: '#a9d8dc', siesta: '#d7cde8', andina: '#ffbe85', cancha: '#c3b0f2', lienzo: '#a8c8f5', bruma: '#ffc2b0', trigo: '#a6d5cb', roble: '#c4d79b', faena: '#a9c6ea', notable: '#bcd8c0', hebilla: '#f0b3c4', perla: '#c9b8ee', fiesta: '#f3a9c4', costa: '#ffc9a3', orilla: '#8fdcd8', tempo: '#d5c2f7' };
const campo = (p) => CAMPO[p.nombre.toLowerCase()] ?? `color-mix(in oklab, ${p.color} 35%, white)`;
const foto = (p, n = 1) => (p.vistas?.[n] ? el('img', { src: p.vistas[n], alt: '', className: 'corte' }) : imagen(p));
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
  // Mosaico: bloques grandes y anchos, completando siempre la última fila de 4 (o de 2 en celular)
  const forma = ps.map((_, i) => (ps.length > 4 && i % 7 === 0 ? 'grande' : ps.length > 4 && i % 7 === 4 ? 'ancho' : ''));
  const celdas = forma.reduce((s, f) => s + (f === 'grande' ? 4 : f ? 2 : 1), 0);
  for (let i = ps.length - 1, falta = (4 - (celdas % 4)) % 4; falta && i >= 0; i--) if (!forma[i]) { forma[i] = 'ancho'; falta--; }
  const solos = forma.filter((f) => f !== 'grande').length;
  $('#productos').replaceChildren(...ps.map((p, i) => {
    const b = el('button', { className: `modelo ${forma[i]}${solos % 2 && i === forma.findLastIndex((f) => f !== 'grande') ? ' cierra' : ''}`, type: 'button', onclick: () => abrirFicha(p.id) },
      el('span', { className: 'dato' }, el('b', { textContent: p.nombre }), el('span', { textContent: soles(p.precio) })),
      el('span', { className: 'pieza' }, foto(p), p.vistas?.[2] ? foto(p, 2) : null), el('small', { textContent: talla ? `Hay en talla ${talla}` : rango(p) }));
    b.style.setProperty('--campo', campo(p)); return b;
  }));
  if (!ps.length) $('#productos').append(el('p', { className: 'nada', textContent: 'No hay modelos con esos filtros. Prueba otra talla o categoría.' }));
}
$('#limpiar').onclick = () => { talla = categoria = null; pintar(); };

const VISTA = { 1: 'Perfil', 2: 'De frente', 3: 'El par', 4: 'Detalle', 5: 'Ambiente' };
function galeria(p) {
  const ns = Object.keys(p.vistas ?? {}), caja = el('div', { className: 'escenario' }), tiras = el('div', { className: 'tiras', role: 'group', 'aria-label': 'Fotos' });
  const ver = (n) => {
    const im = foto(p, n); if (n >= 4) im.className = 'llena'; caja.replaceChildren(im);
    [...tiras.children].forEach((b, i) => b.setAttribute('aria-pressed', String(ns[i] === n)));
  };
  if (ns.length > 1) tiras.append(...ns.map((n) => el('button', { type: 'button', title: VISTA[n], 'aria-label': VISTA[n], onclick: () => ver(n) }, foto(p, n))));
  ver(ns[0] ?? '1');
  return el('div', { className: 'galeria' }, caja, tiras);
}

// Portada: cada modelo cambia el color de toda la escena
let puesto = -1;
function vitrina() {
  const pedidos = (T.vitrina ?? []).map((n) => T.productos.find((p) => p.nombre === n)).filter(Boolean);
  const ps = (pedidos.length ? pedidos : T.productos).filter((p) => hay(p).length).slice(0, 6);
  if (!ps.length) { $('#vitrina').hidden = true; return; }
  const poner = (i, dir = 1) => {
    if (i === puesto) return;
    const p = ps[puesto = (i + ps.length) % ps.length], v = $('#vitrina');
    document.body.style.setProperty('--campo', campo(p));
    v.style.setProperty('--n', p.nombre.length); v.style.setProperty('--dir', dir);
    $('#gigante').replaceChildren(...[...p.nombre].map((l, k) => { const e = el('span', { textContent: l }); e.style.setProperty('--k', k); return e; }));
    $('#escena').replaceChildren(foto(p)); $('#escena').className = /^bota|botas|tacos/i.test(p.categoria) ? 'alto' : '';
    $('#datos').replaceChildren(el('p', {}, el('b', { textContent: p.nombre }), ` ${soles(p.precio)}`, el('br'), rango(p)), el('button', { className: 'boton', type: 'button', textContent: 'Elegir talla', onclick: () => abrirFicha(p.id) }));
    [...$('#miniaturas').children].forEach((b, k) => b.setAttribute('aria-pressed', String(k === puesto)));
  };
  $('#miniaturas').replaceChildren(...ps.map((p, i) => { const b = el('button', { type: 'button', 'aria-label': p.nombre, onclick: () => poner(i, i > puesto ? 1 : -1) }, foto(p)); b.style.setProperty('--suyo', campo(p)); return b; }));
  poner(0);
  const v = $('#vitrina'); let x0 = null;
  $('#miniaturas').onkeydown = (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); poner(puesto + d, d); $('#miniaturas').children[puesto].focus(); } };
  v.ontouchstart = (e) => { x0 = e.touches[0].clientX; };
  v.ontouchend = (e) => { const d = e.changedTouches[0].clientX - x0; if (Math.abs(d) > 50) poner(puesto - Math.sign(d), -Math.sign(d)); };
}
function ambientes() {
  const ps = T.productos.filter((p) => p.vistas?.[5]); if (ps.length < 3) return;
  $('#ambientes').replaceChildren(...ps.map((p) => el('button', { type: 'button', onclick: () => abrirFicha(p.id) }, el('img', { src: p.vistas[5], alt: '', loading: 'lazy' }), el('b', { textContent: p.nombre }))));
  $('#ambientes').hidden = false;
}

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
  d.replaceChildren(galeria(p), el('div', { className: 'detalle' },
    el('button', { className: 'enlace cerrar', type: 'button', textContent: 'Cerrar', onclick: () => d.close() }),
    el('p', { className: 'suave', textContent: p.categoria }), el('h2', { id: 't-ficha', textContent: p.nombre }), el('p', { className: 'precio', textContent: soles(p.precio) }), num, nota, boton,
    conWhatsapp() ? el('a', { className: 'enlace', href: enlaceWa(`Hola, quiero ver el modelo ${p.nombre}`), target: '_blank', rel: 'noopener', textContent: 'Pedir detalles por WhatsApp' })
      : el('button', { className: 'enlace', type: 'button', textContent: 'Preguntar por este modelo', onclick: () => { d.close(); abrirChat(); decir(`¿Qué tallas hay de ${p.nombre}?`); } })));
  d.style.setProperty('--campo', campo(p));
  d.showModal();
}
for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', (e) => { if (e.target === d) d.close(); });

function pintarCarrito() {
  carrito = carrito.filter((l) => cant(T.productos.find((p) => p.id === l.producto) ?? { stock: [] }, l.talla));
  let total = 0;
  $('#lineas').replaceChildren(...carrito.map((l) => {
    const p = T.productos.find((x) => x.id === l.producto), max = cant(p, l.talla);
    l.cantidad = Math.min(l.cantidad, max); total += p.precio * l.cantidad;
    return el('div', { className: 'linea' }, (() => { const f = el('div', { className: 'foto' }, foto(p)); f.style.background = campo(p); return f; })(),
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
  vitrina(); ambientes();
  const cab = document.querySelector('header'); new IntersectionObserver(([e]) => cab.classList.toggle('fuera', !e.isIntersecting), { rootMargin: '-70px 0px 0px' }).observe($('#vitrina'));
  if (conWhatsapp()) {
    for (const e of [$('#wa'), $('#ir-wa')]) Object.assign(e, { href: enlaceWa('Hola, quiero ver los modelos'), hidden: false });
    $('#abrir-chat').hidden = true;
    $('#pie').append(el('a', { href: enlaceWa('Hola, quiero ver los modelos'), target: '_blank', rel: 'noopener', textContent: 'WhatsApp ' + T.whatsapp.replace(/^51(\d{3})(\d{3})(\d{3})$/, '$1 $2 $3') }));
  }
  $('#pie').append(...[T.nombre, T.direccion, T.horario, T.pagos].filter(Boolean).map((t) => el('p', { textContent: t })));
} catch (x) { $('#productos').textContent = x.message; }
