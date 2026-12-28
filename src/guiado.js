// Asistente sin IA: entiende frases comunes y toma el pedido paso a paso.
import { PedidoError } from './db.js';

export const limpiar = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export const soles = (n) => 'S/ ' + n.toFixed(2);
const NUM = { un: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6 };
const INICIO = ['Ver modelos', 'Quiero comprar', 'Hablar con una persona'];
const hay = (p) => p.stock.filter((s) => s.cantidad > 0);
const tallasDe = (p) => hay(p).map((s) => String(s.talla));

function leer(t, productos) {
  const palabras = t.split(/[^a-z0-9]+/).filter(Boolean);
  const singular = (s) => limpiar(s).replace(/s$/, '');
  const producto = productos.find((p) => ` ${palabras.join(' ')} `.includes(` ${limpiar(p.nombre)} `));
  const categoria = productos.find((p) => palabras.some((w) => w.replace(/s$/, '') === singular(p.categoria)))?.categoria;
  const numeros = palabras.filter((w) => /^\d{1,2}$/.test(w)).map(Number);
  const talla = numeros.find((n) => n >= 18 && n <= 50);
  const cantidad = numeros.find((n) => n > 0 && n < 18) ?? NUM[palabras.find((w) => Object.hasOwn(NUM, w))];
  return { producto, categoria, talla, cantidad };
}

const listar = (ps) => ps.map((p) => `${p.nombre} (${p.categoria.toLowerCase()}): ${soles(p.precio)}`).join('\n');

export function consulta(t, { productos, tienda }) {
  const { producto, categoria, talla } = leer(t, productos);
  const dato = (valor, tema) => ({ text: valor || `Ese dato (${tema}) te lo confirma una persona de la tienda. ¿Te paso con alguien?`, options: valor ? [] : ['Hablar con una persona'] });
  if (/horario|atienden|abren|cierran|que hora/.test(t)) return dato(tienda.horario, 'horario');
  if (/donde|ubica|direccion/.test(t)) return dato(tienda.direccion, 'dirección');
  if (/envio|envian|delivery|despach/.test(t)) return dato(tienda.envios, 'envíos');
  if (/cambio|devol|garantia/.test(t)) return dato(tienda.cambios, 'cambios');
  if (/pago|pagar|yape|plin|tarjeta|efectivo|transferencia/.test(t)) return dato(tienda.pagos, 'formas de pago');
  if (producto) {
    const ts = tallasDe(producto);
    if (!ts.length) return { text: `${producto.nombre} está agotado por ahora.`, options: ['Ver modelos'] };
    if (talla && !ts.includes(String(talla)))
      return { text: `${producto.nombre} no está en talla ${talla}. Hay en ${ts.join(', ')}.`, options: [`Modelos en talla ${talla}`] };
    return { text: [`${producto.nombre}, ${soles(producto.precio)}`, producto.descripcion, talla ? `Sí hay en talla ${talla}.` : `Tallas disponibles: ${ts.join(', ')}.`].filter(Boolean).join('\n'), options: [`Quiero ${producto.nombre}${talla ? ' talla ' + talla : ''}`, 'Ver modelos'], fotos: [producto.id] };
  }
  if (talla || categoria || /modelo|catalogo|precio|cuesta|cuanto|foto|imagen|muestra|zapat|calzado|venden|tienen/.test(t)) {
    const ps = productos.filter((p) => (!categoria || p.categoria === categoria) && (talla ? tallasDe(p).includes(String(talla)) : hay(p).length));
    if (!ps.length) return { text: `No tengo ${categoria?.toLowerCase() ?? 'modelos'}${talla ? ' en talla ' + talla : ''} ahora mismo.`, options: ['Ver modelos'] };
    return { text: `${talla ? `En talla ${talla} hay` : 'Esto es lo que hay'}:\n${listar(ps)}`, options: ps.slice(0, 10).map((p) => `Quiero ${p.nombre}${talla ? ' talla ' + talla : ''}`), fotos: ps.map((p) => p.id) };
  }
  return null;
}

export function guiado(texto, ctx) {
  const { db, chat, canal, usuario } = ctx;
  const productos = db.productos();
  const t = limpiar(texto).trim().replace('quiero ver zapatos', 'ver modelos');
  const c = { productos, tienda: ctx.tienda };
  let f = db.flujo(chat);
  const di = (text, options = [], fotos = []) => ({ text, options, fotos });

  if (/persona|asesor|humano|vendedor|dueno|reclamo|queja/.test(t) && f?.paso !== 'nombre' && f?.paso !== 'direccion') {
    db.pausar(chat, true);
    return di('Listo, ya avisé a la tienda. Te responderán por este mismo chat.');
  }
  if (f && /^(cancelar|cancela|salir|ya no|dejalo)\b/.test(t)) {
    db.guardarFlujo(chat, null);
    return di('Dejé el pedido sin registrar. ¿Te ayudo con otra cosa?', INICIO);
  }

  if (!f) {
    if (/mi pedido|estado del pedido/.test(t)) {
      const ps = db.pedidosDeChat(chat);
      return ps.length ? di(ps.map((p) => `Pedido ${p.id}: ${p.estado}, ${soles(p.total)}`).join('\n')) : di('No veo pedidos hechos desde este chat.', INICIO);
    }
    if (/\bver\b|fotos?|muestra/.test(t) || !/quiero|comprar|pedir|pedido|llevo|necesito|separa|reserva/.test(t))
      return consulta(t, c) ?? di(`Hola, soy el asistente virtual de ${ctx.tienda.nombre}. Puedo buscar por modelo o talla y tomar tu pedido.`, INICIO);
    f = { paso: 'producto' };
  }

  const d = leer(t, productos);
  const p = () => productos.find((x) => x.id === f.producto);
  let aviso = '', nuevo = false;

  // Guarda lo que se entienda en este mensaje
  if (['producto', 'talla', 'cantidad'].includes(f.paso)) {
    const antes = JSON.stringify(f);
    if (d.producto && d.producto.id !== f.producto) { f.producto = d.producto.id; delete f.talla; delete f.cantidad; nuevo = true; }
    if (d.talla) f.talla = d.talla;
    if (d.cantidad && (f.paso === 'cantidad' || d.producto || d.talla)) f.cantidad = d.cantidad;
    if (antes === JSON.stringify(f)) aviso = consulta(t, c)?.text ?? '';
  } else if (f.paso === 'nombre') {
    if (/\?/.test(texto)) aviso = consulta(t, c)?.text ?? '';
    else if (/[a-z]{2}/.test(t)) f.nombre = texto.trim().replace(/^(soy|me llamo|mi nombre es)\s+/i, '').slice(0, 80);
  } else if (f.paso === 'telefono') {
    const n = texto.replace(/\D/g, '');
    if (n.length >= 9 && n.length <= 13) f.telefono = n; else aviso = 'Necesito un número de al menos 9 dígitos.';
  } else if (f.paso === 'entrega') {
    if (/recojo|recoger|tienda/.test(t)) f.entrega = 'recojo';
    else if (/envi|domicilio|delivery|casa/.test(t)) f.entrega = 'envio';
  } else if (f.paso === 'direccion') {
    if (t.length >= 6) f.direccion = texto.trim().slice(0, 200); else aviso = 'Escribe la dirección completa, con una referencia.';
  } else if (f.paso === 'confirmar') {
    if (/^(si|confirmo|confirmar|ok|dale|correcto)\b/.test(t)) {
      try {
        const o = db.crearPedido({ canal, chat, nombre: f.nombre, telefono: f.telefono, direccion: f.entrega === 'envio' ? f.direccion : null,
          items: [{ producto: f.producto, talla: f.talla, cantidad: f.cantidad }] });
        db.guardarFlujo(chat, null);
        return di(`Pedido ${o.id} registrado por ${soles(o.total)}. La tienda te contactará para coordinar el pago y la entrega.`, ['Ver modelos', 'Estado del pedido']);
      } catch (e) {
        if (!(e instanceof PedidoError)) throw e;
        aviso = e.message; delete f.talla; delete f.cantidad;
      }
    } else if (/^no\b/.test(t)) {
      db.guardarFlujo(chat, null);
      return di('No registré nada. ¿Quieres ver otro modelo?', INICIO);
    }
  }

  // Valida contra el stock y pregunta lo que falte
  if (f.producto && !p()) delete f.producto;
  if (f.producto && f.talla && !tallasDe(p()).includes(String(f.talla))) { aviso = `${p().nombre} no está en talla ${f.talla}.`; delete f.talla; }
  if (f.producto && f.talla && f.cantidad) {
    const q = p().stock.find((s) => s.talla === f.talla).cantidad;
    if (f.cantidad > q) { aviso = `En talla ${f.talla} solo quedan ${q}.`; delete f.cantidad; }
  }
  if (canal === 'whatsapp') f.telefono ??= usuario;

  const pregunta = (paso, text, options, fotos) => { f.paso = paso; db.guardarFlujo(chat, f); return di([aviso, text].filter(Boolean).join('\n'), options, fotos); };
  if (!f.producto) {
    const ps = productos.filter((x) => hay(x).length && (!d.categoria || x.categoria === d.categoria) && (!f.talla || tallasDe(x).includes(String(f.talla))));
    if (!ps.length) { db.guardarFlujo(chat, null); return di(`No hay modelos disponibles${f.talla ? ' en talla ' + f.talla : ''} ahora mismo.`, ['Ver modelos']); }
    return pregunta('producto', `¿Qué modelo quieres?${aviso ? '' : '\n' + listar(ps)}`, ps.slice(0, 10).map((x) => x.nombre), aviso ? [] : ps.map((x) => x.id));
  }
  if (!tallasDe(p()).length) { const n = p().nombre; db.guardarFlujo(chat, null); return di(`${n} está agotado por ahora.`, ['Ver modelos']); }
  if (!f.talla) return pregunta('talla', `¿Qué talla de ${p().nombre}?`, tallasDe(p()), nuevo ? [f.producto] : []);
  if (!f.cantidad) return pregunta('cantidad', '¿Cuántos pares?', ['1', '2', '3']);
  if (!f.nombre) return pregunta('nombre', '¿A nombre de quién va el pedido?');
  if (!f.telefono) return pregunta('telefono', '¿A qué número de celular te contactamos?');
  if (!f.entrega) return pregunta('entrega', '¿Cómo lo quieres recibir?', ['Recojo en tienda', 'Envío a domicilio']);
  if (f.entrega === 'envio' && !f.direccion) return pregunta('direccion', '¿A qué dirección lo enviamos?');
  return pregunta('confirmar', `${f.cantidad} ${f.cantidad === 1 ? 'par' : 'pares'} de ${p().nombre}, talla ${f.talla}\nTotal: ${soles(p().precio * f.cantidad)}${f.entrega === 'envio' ? ' más envío' : ''}\n${f.nombre}, ${f.telefono}\n${f.entrega === 'envio' ? 'Envío a ' + f.direccion : 'Recojo en tienda'}\n¿Lo registro?`, ['Sí, confirmo', 'No']);
}
