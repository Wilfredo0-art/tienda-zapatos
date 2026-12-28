// Asistente con Claude. El catálogo y el stock se leen en cada mensaje.
import { PedidoError } from './db.js';
import { soles } from './guiado.js';

const TOOLS = [
  { name: 'registrar_pedido', description: 'Registra un pedido que el cliente ya confirmó. Devuelve el número de pedido o el motivo por el que no se pudo.',
    input_schema: { type: 'object', required: ['items', 'nombre', 'telefono'], properties: {
      items: { type: 'array', items: { type: 'object', required: ['producto_id', 'talla', 'cantidad'], properties: {
        producto_id: { type: 'integer' }, talla: { type: 'integer' }, cantidad: { type: 'integer' } } } },
      nombre: { type: 'string' }, telefono: { type: 'string' },
      direccion: { type: 'string', description: 'Solo si es envío a domicilio' } } } },
  { name: 'enviar_fotos', description: 'Envía al cliente la foto de hasta 5 modelos del catálogo. Úsala cuando pregunte por modelos o pida verlos.',
    input_schema: { type: 'object', properties: { producto_ids: { type: 'array', items: { type: 'integer' } } }, required: ['producto_ids'] } },
  { name: 'pasar_a_persona', description: 'Avisa a la tienda para que una persona siga este chat.',
    input_schema: { type: 'object', properties: { motivo: { type: 'string' } }, required: ['motivo'] } },
];

const sistema = ({ tienda, productos, canal, usuario }) => `Eres el asistente virtual de ${tienda.nombre}, una tienda de zapatos.
Responde en español, breve y amable, sin Markdown. Atiende solo temas de la tienda.
Usa solo estos datos. Si falta alguno o hay un reclamo, ofrece pasar con una persona; no inventes.
Para un pedido reúne modelo, talla, cantidad, nombre, celular y si es recojo o envío (con dirección).
Muestra el resumen con el total, espera la confirmación y recién entonces usa registrar_pedido.
No confirmes pagos ni prometas fechas de entrega.
${canal === 'whatsapp' ? `El celular del cliente es ${usuario}.` : ''}

Tienda: ${JSON.stringify(tienda)}
Catálogo:
${productos.map((p) => `id ${p.id}: ${p.nombre}, ${p.categoria}, ${soles(p.precio)}, ${p.descripcion}, stock por talla: ${p.stock.map((s) => `${s.talla}=${s.cantidad}`).join(' ')}`).join('\n')}`;

async function llamar(system, messages, env) {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model: env.ANTHROPIC_MODEL || 'claude-haiku-5-5', max_tokens: 800, system, tools: TOOLS, messages }),
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`Claude ${res.status}: ${await res.text()}`);
  return res.json();
}

export async function conIA(ctx, env, ask = llamar) {
  const { db, chat, canal } = ctx;
  const system = sistema({ ...ctx, productos: db.productos() });
  const messages = db.mensajes(chat).slice(-20).map((m) => ({ role: m.rol === 'cliente' ? 'user' : 'assistant', content: m.texto }));
  while (messages[0]?.role === 'assistant') messages.shift();

  const fotos = [];
  const usar = (b) => {
    if (b.name === 'enviar_fotos') { fotos.push(...(Array.isArray(b.input.producto_ids) ? b.input.producto_ids : [])); return 'Las fotos salen junto con tu próxima respuesta.'; }
    if (b.name === 'pasar_a_persona') { db.pausar(chat, true); return 'La tienda fue avisada.'; }
    const { items, nombre, telefono, direccion } = b.input;
    if (!Array.isArray(items) || !nombre?.trim() || !telefono?.trim()) return 'Faltan datos.';
    try {
      const o = db.crearPedido({ canal, chat, nombre: nombre.slice(0, 80), telefono: telefono.slice(0, 20), direccion: direccion?.slice(0, 200) || null,
        items: items.map((i) => ({ producto: i.producto_id, talla: i.talla, cantidad: i.cantidad })) });
      return `Pedido ${o.id} registrado. Total ${soles(o.total)}.`;
    } catch (e) { if (e instanceof PedidoError) return 'No se registró: ' + e.message; throw e; }
  };

  for (let i = 0; i < 5; i++) {
    const res = await ask(system, messages, env);
    const calls = res.content.filter((b) => b.type === 'tool_use');
    if (!calls.length) return { text: res.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim(), options: [], fotos };
    messages.push({ role: 'assistant', content: res.content },
      { role: 'user', content: calls.map((b) => ({ type: 'tool_result', tool_use_id: b.id, content: usar(b) })) });
  }
  throw new Error('Demasiadas llamadas a herramientas');
}
