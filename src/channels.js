// Traduce los webhooks de Meta a un formato común y envía las respuestas.

export function parse(body) {
  const out = [];
  for (const entry of body.entry ?? []) {
    if (body.object === 'whatsapp_business_account') {
      for (const change of entry.changes ?? [])
        for (const m of change.value?.messages ?? [])
          out.push({ channel: 'whatsapp', user: m.from, id: m.id,
            text: m.text?.body ?? m.interactive?.button_reply?.id ?? m.interactive?.list_reply?.id ?? null });
    } else if (body.object === 'page' || body.object === 'instagram') {
      const channel = body.object === 'page' ? 'messenger' : 'instagram';
      for (const e of entry.messaging ?? []) {
        // Ignora lecturas, entregas y el eco de nuestros propios mensajes
        if (!e.message || e.message.is_echo) continue;
        out.push({ channel, user: e.sender.id, id: e.message.mid, text: e.message.quick_reply?.payload ?? e.message.text ?? null });
      }
    }
  }
  return out;
}

const LIMIT = { whatsapp: 4096, messenger: 2000, instagram: 1000 };

export function split(text, max) {
  const parts = [];
  let rest = text.trim();
  while (rest.length > max) {
    let cut = rest.lastIndexOf(' ', max);
    if (cut <= 0) cut = max;
    parts.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) parts.push(rest);
  return parts;
}

const corto = (t, n) => (t.length > n ? t.slice(0, n - 1) + '…' : t);

// Opciones como botones o lista de WhatsApp, y respuestas rápidas en Messenger e Instagram
function conOpciones(channel, text, opciones) {
  if (channel !== 'whatsapp')
    return opciones.length ? { text, quick_replies: opciones.slice(0, 13).map((o) => ({ content_type: 'text', title: corto(o, 20), payload: o })) } : { text };
  if (!opciones.length || text.length > 1000) return { type: 'text', text: { body: text } };
  const botones = opciones.length <= 3 && opciones.every((o) => o.length <= 20);
  return { type: 'interactive', interactive: { type: botones ? 'button' : 'list', body: { text }, action: botones
    ? { buttons: opciones.map((o) => ({ type: 'reply', reply: { id: o, title: o } })) }
    : { button: 'Ver opciones', sections: [{ title: 'Opciones', rows: opciones.slice(0, 10).map((o) => ({ id: o, title: corto(o, 24) })) }] } } };
}
const conFoto = (channel, f) => (channel === 'whatsapp'
  ? { type: 'image', image: { link: f.link, caption: f.pie } }
  : { attachment: { type: 'image', payload: { url: f.link } } });

export function cuerpos(channel, text, { opciones = [], fotos = [] } = {}) {
  const partes = split(text, LIMIT[channel]);
  return [...fotos.map((f) => ({ foto: true, mensaje: conFoto(channel, f) })),
    ...partes.map((p, i) => ({ mensaje: conOpciones(channel, p, i === partes.length - 1 ? opciones : []) }))];
}

async function publicar(channel, user, mensaje, env) {
  const v = env.GRAPH_VERSION || 'v27.0', wa = channel === 'whatsapp', ig = channel === 'instagram';
  const res = await fetch(wa ? `https://graph.facebook.com/${v}/${env.WHATSAPP_PHONE_ID}/messages` : `https://graph.${ig ? 'instagram' : 'facebook'}.com/${v}/me/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${wa ? env.WHATSAPP_TOKEN : ig ? env.INSTAGRAM_TOKEN : env.MESSENGER_PAGE_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(wa ? { messaging_product: 'whatsapp', to: user, ...mensaje } : { recipient: { id: user }, message: mensaje }),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`${channel} ${res.status}: ${await res.text()}`);
}

export async function send(channel, user, text, env = process.env, extra) {
  for (const { foto, mensaje } of cuerpos(channel, text, extra)) {
    try { await publicar(channel, user, mensaje, env); }
    catch (e) { if (!foto) throw e; console.error('Foto no enviada:', e.message); } // el texto sale igual
  }
}
