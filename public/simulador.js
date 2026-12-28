import { el, api, fotosDe } from './zapatos.js';
const $ = (s) => document.querySelector(s);
const CANALES = { whatsapp: ['WhatsApp', '#0b7a53'], messenger: ['Messenger', '#1236c9'], instagram: ['Instagram', '#a3246b'] };
const INICIO = ['Hola', '¿Qué zapatillas tienen?', '¿Qué hay en talla 39?', 'Quiero Trote talla 40', 'Hablar con una persona'];
let canal = 'whatsapp', huella = '', ocupado = false;

function pintar(e) {
  document.body.style.setProperty('--c', CANALES[canal][1]);
  $('#canales').replaceChildren(...Object.entries(CANALES).map(([c, [n]]) => el('button', { type: 'button', textContent: n, 'aria-pressed': String(c === canal), onclick: () => { canal = c; huella = ''; cargar(); } })));
  $('#estado').textContent = e.pausado ? `El bot está en pausa en ${CANALES[canal][0]}. Responde el dueño desde Conversaciones, y ahí mismo se lo puede devolver al bot.` : '';
  const h = canal + e.mensajes.length + e.pausado; if (h === huella) return; huella = h;
  $('#mensajes').replaceChildren(...e.mensajes.map((m) => el('div', { className: 'm ' + m.rol }, m.rol === 'dueno' ? el('small', { textContent: 'La tienda' }) : null, fotosDe(m), m.texto)));
  if (!e.mensajes.length) $('#mensajes').append(el('p', { className: 'suave', textContent: 'Escribe un mensaje o toca una de las opciones.' }));
  const os = e.pausado ? [] : e.mensajes.at(-1)?.opciones.length ? e.mensajes.at(-1).opciones : /\?$/.test(e.mensajes.at(-1)?.texto ?? '') ? [] : INICIO;
  $('#opciones').replaceChildren(...os.map((o) => el('button', { type: 'button', textContent: o, onclick: () => decir(o) })));
  $('#mensajes').scrollTop = $('#mensajes').scrollHeight;
}
const fallo = (x) => { $('.error').textContent = x.status === 404 ? 'Cierra la ventana negra de la tienda y abre INICIAR otra vez para activar el simulador.' : x.message; };
async function cargar() { const c = canal; try { const e = await api('/api/simulador/' + c); if (c === canal && !ocupado) { $('.error').textContent = ''; pintar(e); } } catch (x) { fallo(x); } }
async function decir(texto) {
  if (ocupado) return; ocupado = true; const c = canal; $('.error').textContent = '';
  try { const e = await api('/api/simulador/' + c, { texto }); if (c === canal) pintar(e); } catch (x) { fallo(x); $('form input').value = texto; }
  ocupado = false;
}
$('form').onsubmit = (e) => { e.preventDefault(); const i = $('form input'), t = i.value.trim(); if (t && !ocupado) { i.value = ''; decir(t); } };
pintar({ mensajes: [], pausado: false }); huella = ''; cargar(); setInterval(cargar, 3000);
