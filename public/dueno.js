import { imagen, fotosDe, soles, el, api } from './zapatos.js';
const $ = (s) => document.querySelector(s);
const D = '/api/dueno/';
const CANAL = { web: 'Chat de la tienda', tienda: 'Carrito', whatsapp: 'WhatsApp', messenger: 'Messenger', instagram: 'Instagram' };
const ESTADO = { nuevo: 'Nuevo', confirmado: 'Confirmado', entregado: 'Entregado', cancelado: 'Cancelado' };
const DIBUJO = { urbana: 'Zapatilla urbana', running: 'Zapatilla deportiva', botin: 'Botín', mocasin: 'Mocasín', vestir: 'Zapato de vestir', sandalia: 'Sandalia' };
const fecha = (s) => new Date(s.replace(' ', 'T') + 'Z').toLocaleString('es-PE', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
let vista = 'pedidos', R, abierto = null, huella = '', reloj;

const probar = async (f) => {
  $('#aviso').textContent = '';
  try { return await f(); } catch (x) { if (x.status === 401) entrada(); else $('#aviso').textContent = x.message; }
};
function entrada() { clearInterval(reloj); $('#panel').hidden = true; $('#entrar').hidden = false; document.title = 'Panel del dueño'; }
$('#entrar').onsubmit = async (e) => {
  e.preventDefault(); const f = e.target, err = f.querySelector('.error'); err.textContent = '';
  try { await api(D + 'entrar', { clave: f.clave.value.trim() }); f.reset(); iniciar(); } catch (x) { err.textContent = x.message; }
};
$('#salir').onclick = async () => { await probar(() => api(D + 'salir', {})); entrada(); };

function menu() {
  $('#sim').hidden = !R.simulador;
  const nuevos = R.pedidos.filter((p) => p.estado === 'nuevo').length, espera = R.chats.filter((c) => c.pausado && c.sin_leer).length;
  document.title = (nuevos + espera ? `(${nuevos + espera}) ` : '') + 'Panel del dueño';
  $('nav').replaceChildren(...[['pedidos', `Pedidos${nuevos ? ` (${nuevos} ${nuevos === 1 ? 'nuevo' : 'nuevos'})` : ''}`], ['chats', `Conversaciones${espera ? ` (${espera} en espera)` : ''}`], ['productos', 'Productos']]
    .map(([v, t]) => { const b = el('button', { textContent: t, onclick: () => ir(v) }); if (v === vista) b.setAttribute('aria-current', 'page'); return b; }));
}
const ir = (v) => { vista = v; huella = ''; menu(); return pintar(); };
const verChat = (id) => { abierto = id; ir('chats'); };

async function pintar() {
  if (vista === 'productos') return productos();
  if (vista === 'chats') return chats();
  const h = JSON.stringify(R.pedidos); if (h === huella) return; huella = h;
  $('main').replaceChildren(...R.pedidos.map((p) => {
    const s = el('select', { 'aria-label': `Estado del pedido ${p.id}`, disabled: p.estado === 'cancelado' }, ...Object.entries(ESTADO).map(([v, t]) => el('option', { value: v, textContent: t, selected: v === p.estado })));
    s.onchange = async () => {
      if (s.value === 'cancelado' && !confirm(`¿Cancelar el pedido ${p.id}? Los pares vuelven al stock y no se puede reabrir.`)) { s.value = p.estado; return; }
      await probar(() => api(D + 'pedidos/' + p.id, { estado: s.value }, 'PUT')); huella = ''; refrescar();
    };
    const tel = p.telefono.length === 9 ? '51' + p.telefono : p.telefono;
    return el('div', { className: 'pedido ' + p.estado }, el('span', { className: 'num', textContent: p.id }),
      el('div', {}, el('b', { textContent: p.nombre }), el('a', { href: 'https://wa.me/' + tel, target: '_blank', rel: 'noopener', textContent: p.telefono }), el('br'), p.direccion ? 'Envío: ' + p.direccion : 'Recojo en tienda'),
      el('div', {}, ...p.items.map((i) => el('div', { textContent: `${i.cantidad} × ${i.nombre}, talla ${i.talla}` })), el('small', { textContent: `${CANAL[p.canal]}, ${fecha(p.creado)}` })),
      el('span', { className: 'precio', textContent: soles(p.total) }),
      el('div', {}, s, p.chat ? el('button', { className: 'enlace', textContent: 'Ver conversación', onclick: () => verChat(p.chat) }) : null));
  }));
  if (!R.pedidos.length) $('main').append(el('p', { className: 'vacio', textContent: 'Aquí aparecerán los pedidos del chat y del carrito.' }));
}

async function chats() {
  if (!$('#lista')) $('main').replaceChildren(el('div', { className: 'charlas' }, el('div', { id: 'lista' }), el('div', { id: 'hilo' }, el('p', { className: 'vacio', textContent: R.chats.length ? 'Elige una conversación.' : 'Aquí aparecerá lo que escriban tus clientes.' }))));
  $('#lista').replaceChildren(...R.chats.map((c) => {
    const b = el('button', { className: 'chat', onclick: () => { abierto = c.id; chats(); } },
      el('b', {}, c.nombre ?? 'Cliente ' + c.id.split(':')[1].slice(-4), c.pausado ? el('span', { className: 'espera', textContent: c.sin_leer ? 'En espera' : 'Atiendes tú' }) : null),
      el('span', { textContent: c.ultimo }), el('small', { textContent: `${CANAL[c.canal]}, ${fecha(c.actualizado)}` }));
    b.setAttribute('aria-current', String(c.id === abierto)); return b;
  }));
  if (!abierto) return;
  const id = abierto, url = D + 'chats/' + encodeURIComponent(id);
  const c = await probar(() => api(url)); if (!c || id !== abierto || !$('#hilo')) return;
  if ($('#hilo').dataset.id !== id) {
    const i = el('input', { 'aria-label': 'Tu respuesta', placeholder: 'Responder al cliente', maxLength: 1000, autocomplete: 'off' });
    const f = el('form', {}, i, el('button', { className: 'boton', textContent: 'Enviar' }));
    f.onsubmit = async (e) => { e.preventDefault(); const t = i.value.trim(); if (t && await probar(() => api(url + '/responder', { texto: t }))) { i.value = ''; refrescar(); } };
    $('#hilo').replaceChildren(el('div', { className: 'cab' }), el('div', { id: 'msgs' }), f); $('#hilo').dataset.id = id; $('#hilo').dataset.n = '';
  }
  $('#hilo .cab').replaceChildren(el('b', { textContent: c.pausado ? 'Atiendes tú. El bot está en pausa.' : 'Atiende el bot' }),
    el('button', { className: 'enlace', textContent: c.pausado ? 'Devolver al bot' : 'Atender yo', onclick: async () => { await probar(() => api(url + '/pausa', { pausado: !c.pausado })); refrescar(); } }));
  const n = String(c.mensajes.at(-1)?.id); if ($('#hilo').dataset.n === n) return; $('#hilo').dataset.n = n;
  $('#msgs').replaceChildren(...c.mensajes.map((m) => el('div', { className: 'm ' + m.rol }, el('small', { textContent: `${{ cliente: 'Cliente', bot: 'Bot', dueno: 'Tú' }[m.rol]}, ${fecha(m.creado)}` }), fotosDe(m), m.texto)));
  $('#msgs').scrollTop = 1e6;
}

async function productos() {
  const ps = await probar(() => api(D + 'productos')); if (!ps || vista !== 'productos') return;
  const casillas = (stock) => el('div', { className: 'tallas' }, ...stock.map((s) => el('label', {}, 'T ' + s.talla, el('input', { type: 'number', min: 0, value: s.cantidad, 'data-t': s.talla }))));
  const leer = (caja) => Object.fromEntries([...caja.querySelectorAll('[data-t]')].map((i) => [i.dataset.t, Number(i.value)]));
  const tallas = casillas([35, 36, 37, 38, 39, 40, 41, 42, 43].map((talla) => ({ talla, cantidad: 0 })));
  const alta = el('form', {}, el('div', { className: 'campos' },
    el('label', {}, 'Modelo', el('input', { name: 'nombre', required: true, maxLength: 60 })), el('label', {}, 'Categoría', el('input', { name: 'categoria', required: true, maxLength: 40 })),
    el('label', {}, 'Precio (S/)', el('input', { name: 'precio', type: 'number', min: 0.1, step: 0.1, required: true, className: 'precio-i' })),
    el('label', {}, 'Dibujo', el('select', { name: 'tipo' }, ...Object.entries(DIBUJO).map(([value, textContent]) => el('option', { value, textContent })))), el('label', {}, 'Color', el('input', { name: 'color', type: 'color', value: '#2447b8' }))), el('label', { className: 'desc' }, 'Descripción que envía el chat', el('textarea', { name: 'descripcion', maxLength: 400, rows: 2 })), tallas, el('button', { className: 'boton', textContent: 'Agregar modelo' }));
  alta.onsubmit = async (e) => { e.preventDefault(); const v = Object.fromEntries(new FormData(alta)); if (await probar(() => api(D + 'productos', { ...v, stock: Object.fromEntries(Object.entries(leer(tallas)).filter(([, c]) => c > 0)) }))) productos(); };
  $('main').replaceChildren(el('details', {}, el('summary', { textContent: 'Agregar un modelo' }), alta), ...ps.map((p) => {
    const nombre = el('input', { value: p.nombre, maxLength: 60 }), detalle = el('textarea', { value: p.descripcion, maxLength: 400, rows: 2 }), precio = el('input', { type: 'number', min: 0.1, step: 0.1, value: p.precio, className: 'precio-i' }), visible = el('input', { type: 'checkbox', checked: p.visible });
    const t = casillas(p.stock), g = el('button', { className: 'boton', textContent: 'Guardar cambios' }), foto = el('input', { type: 'file', accept: 'image/jpeg,image/png' });
    g.onclick = async () => { if (await probar(() => api(D + 'productos/' + p.id, { nombre: nombre.value, descripcion: detalle.value, precio: precio.value, visible: visible.checked, stock: leer(t) }, 'PUT'))) { g.textContent = 'Cambios guardados'; setTimeout(() => { g.textContent = 'Guardar cambios'; }, 1800); } };
    foto.onchange = () => probar(async () => {
      const r = await fetch(D + `productos/${p.id}/foto`, { method: 'POST', headers: { 'content-type': foto.files[0].type }, body: foto.files[0] });
      if (!r.ok) throw Object.assign(new Error((await r.json()).error), { status: r.status }); productos();
    });
    return el('div', { className: 'prod' }, el('div', { className: 'foto' }, imagen(p)), el('div', {}, el('div', { className: 'campos' }, el('label', {}, 'Modelo', nombre), el('label', {}, 'Precio (S/)', precio), el('label', {}, 'Foto', foto), el('label', { className: 'marca' }, visible, p.espera ? 'Aparecerá cuando tenga foto' : 'Visible en la tienda')), el('label', { className: 'desc' }, 'Descripción que envía el chat', detalle), t, g));
  }));
}

async function refrescar() { const r = await probar(() => api(D + 'resumen')); if (!r) return; R = r; menu(); if (vista !== 'productos') await pintar(); }
async function iniciar() {
  try { R = await api(D + 'resumen'); } catch { return entrada(); }
  $('#entrar').hidden = true; $('#panel').hidden = false; huella = ''; menu(); pintar();
  clearInterval(reloj); reloj = setInterval(refrescar, 5000);
}
iniciar();
