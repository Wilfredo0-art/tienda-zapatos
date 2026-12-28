// Dibujos de calzado propios, teñidos con el color de cada modelo.
const mezcla = (hex, a, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k) + a * k).toString(16).padStart(2, '0')).join('');
const cordones = (pts, c) => pts.map(([x, y, a, b]) => `<path d="M${x} ${y}L${a} ${b}" stroke="${c}" stroke-width="5" stroke-linecap="round"/>`).join('');

const D = {
  urbana: (c, o, l) => `
<path d="M112 62 124 30q14-6 24 4l26 44Z" fill="${o}"/>
<path d="M36 142C28 112 32 80 42 56q14-6 24 6c16 18 40 12 56-14l12-2c14 26 40 46 74 54 46 6 84 14 86 42Z" fill="${c}"/>
<path d="M36 142c-5-20-5-40-2-56 20 6 34 24 36 56Z" fill="${o}"/>
<path d="M226 104c36 5 66 14 68 38h-84c0-16 6-28 16-38Z" fill="${l}"/>
<path d="M96 138c4-24 18-42 44-56" fill="none" stroke="${o}" stroke-width="4" stroke-dasharray="7 5"/>
${cordones([[130, 66, 152, 52], [142, 80, 165, 66], [156, 92, 180, 78], [172, 102, 194, 90]], '#fff')}
<path d="M30 138h266q7 0 7 9 0 17-18 17H44q-18 0-18-16 0-10 4-10Z" fill="#fff"/><path d="M27 152h275" stroke="${o}" stroke-width="3"/>`,
  running: (c, o, l) => `
<path d="M108 60 118 30q14-8 26 2l28 44Z" fill="${o}"/>
<path d="M34 128C24 104 26 74 34 50q16-4 24 12c14 18 40 14 58-14l14-2c16 28 42 44 78 54 44 8 84 14 92 36l-60 6Z" fill="${c}"/>
<path d="M92 128c18-6 32-22 40-46l18 14c-6 16-14 28-26 36Z" fill="${l}"/>
<path d="M136 132c12-6 20-16 26-30l16 8c-4 10-10 18-18 24Z" fill="${l}"/>
<path d="M34 128c-6-18-8-34-6-48 18 4 32 20 36 50Z" fill="${o}"/>
${cordones([[126, 64, 148, 50], [140, 78, 162, 64], [156, 90, 178, 76], [174, 99, 196, 86]], '#fff')}
<path d="M22 122c40 14 90 14 140 10 50-3 100-6 140 2 8 4 2 14-8 18-40 12-200 14-250 12-22-2-30-22-22-42Z" fill="#fff"/>
<path d="M26 148c60 14 200 10 276-6 2 6-2 10-8 12-40 12-200 14-250 12-10-1-16-8-18-18Z" fill="${o}"/>`,
  botin: (c, o, l) => `
<path d="M62 140C54 100 60 56 58 18q36-10 78 0c-2 24 4 44 22 58 24 16 58 18 86 26 34 8 46 22 46 40Z" fill="${c}"/>
<path d="M58 18q36-10 78 0l1 14q-40-9-79 0Z" fill="${o}"/>
<path d="M62 140c-4-20-4-36-2-52 18 8 30 26 32 52Z" fill="${o}"/>
<path d="M236 100c40 6 54 22 54 42h-74c0-18 6-32 20-42Z" fill="${l}"/>
${cordones([[118, 40, 138, 38], [120, 56, 142, 52], [128, 72, 150, 64], [142, 86, 162, 75], [160, 95, 178, 83]], '#f1e3c4')}
<path d="M56 138h238q6 0 6 8v10q0 6-8 6H138l-8 6H62q-8 0-8-8v-14q0-8 2-8Z" fill="#26221f"/>`,
  mocasin: (c, o, l) => `
<path d="M40 144C28 118 32 92 42 74q20-6 34 6c26 22 58 22 84 2 12 14 40 20 74 26 40 6 60 16 60 36Z" fill="${c}"/>
<path d="M42 74q20-6 34 6c26 22 58 22 84 2l-8-10c-26 14-46 12-64-2-14-12-34-10-46 4Z" fill="${o}"/>
<path d="M176 94c30 6 70 10 100 30-34-6-72-8-108-8Z" fill="${l}"/>
<path d="M168 116c36 0 74 2 108 8" fill="none" stroke="${o}" stroke-width="4" stroke-dasharray="6 5"/>
<path d="M128 94c12-2 24-8 34-16l22 14c-8 14-22 26-38 34Z" fill="${o}"/><path d="M144 104l22-12" stroke="${c}" stroke-width="7" stroke-linecap="round"/>
<path d="M36 142h258q6 0 5 7-1 7-10 7H106v8H48q-12 0-14-12-1-10 2-10Z" fill="#2a1d15"/>`,
  vestir: (c, o, l) => `
<path d="M44 142C32 114 36 84 46 62q14-6 26 6c18 16 40 10 54-12l14 2c14 20 34 34 66 42 50 8 88 18 92 42Z" fill="${c}"/>
<path d="M44 142c-5-18-6-34-4-48 22 4 38 20 42 48Z" fill="${o}"/>
<path d="M226 104c-14 10-20 22-20 38h92c-4-22-36-32-72-38Z" fill="${l}"/>
<path d="M226 104c-14 10-20 22-20 38" fill="none" stroke="${o}" stroke-width="4" stroke-dasharray="3 5"/>
<path d="M110 142c0-28 12-48 30-64 10 14 26 24 44 30" fill="none" stroke="${o}" stroke-width="4"/>
${cordones([[132, 74, 148, 64], [144, 86, 160, 75], [158, 96, 174, 84]], o)}
<path d="M38 140h262q5 0 4 7-1 6-10 6H112v13H50q-10 0-12-12-2-14 0-14Z" fill="#17181b"/>`,
  sandalia: (c, o, l) => `
<path d="M46 124c-6-26-2-50 10-66l16 6c-8 18-10 38-4 60Z" fill="${o}"/>
<path d="M52 72c30-14 62-12 84 4l-6 15c-22-12-48-13-76-3Z" fill="${c}"/>
<path d="M120 80c14 12 22 28 24 48h-20c-2-16-8-28-20-38Z" fill="${o}"/>
<path d="M168 130c4-30 26-46 52-46 22 0 40 18 46 46h-24c-6-18-14-26-24-26-14 0-24 10-28 26Z" fill="${c}"/>
<path d="M200 130c6-22 14-32 30-42l14 10c-14 8-20 18-22 32Z" fill="${l}"/>
<path d="M36 122c60 6 100 12 150 6 40-4 80-6 108 2 8 4 4 12-6 14-60 10-190 12-240 6-14-2-20-14-12-28Z" fill="#e6cfa6"/>
<path d="M34 136c70 12 190 8 262 0 2 8-2 14-12 17-60 11-180 13-232 7-12-1-18-12-18-24Z" fill="#6b4a2a"/>`,
};

export function dibujo(tipo, color) {
  const claro = [1, 3, 5].reduce((s, i) => s + parseInt(color.slice(i, i + 2), 16), 0) > 600;
  const svg = `<svg viewBox="0 0 328 184" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><ellipse cx="164" cy="168" rx="140" ry="7" fill="#1b2440" opacity=".12"/>${D[tipo](color, mezcla(color, 0, claro ? 0.22 : 0.35), mezcla(color, 255, claro ? 0.5 : 0.2))}</svg>`;
  return new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement;
}
export function imagen(p) {
  if (!p.foto) return dibujo(p.tipo, p.color);
  const i = new Image(); i.src = p.foto; i.alt = ''; i.loading = 'lazy'; return i;
}
export const fotosDe = (m) => (m.fotos?.length ? el('div', { className: 'fotos' }, ...m.fotos.map((f) => el('figure', {}, el('div', {}, el('img', { src: f.foto, alt: '' })), el('figcaption', { textContent: f.pie })))) : null);
export const soles = (n) => 'S/ ' + n.toFixed(2);
export const el = (tag, props = {}, ...hijos) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) k in e ? (e[k] = v) : e.setAttribute(k, v);
  e.append(...hijos.filter((h) => h != null)); return e;
};
export async function api(url, body, method = body === undefined ? 'GET' : 'POST') {
  let r;
  try { r = await fetch(url, { method, headers: body === undefined ? {} : { 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) }); }
  catch { throw new Error('No hay conexión con la tienda. Inténtalo otra vez.'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error ?? 'No se pudo completar.'), { status: r.status });
  return j;
}
