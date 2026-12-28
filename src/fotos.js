// Fotos de modelos/: nombre.jpg es la foto con fondo que se envía por chat;
// nombre-1 a nombre-5 son las vistas de la tienda (perfil, tres cuartos, par, detalle, ambiente).
import { existsSync, readdirSync } from 'node:fs';
import { limpiar } from './guiado.js';

export function leerFotos(dir) {
  const r = new Map();
  if (!existsSync(dir)) return r;
  for (const f of readdirSync(dir).sort((a, b) => /webp$/i.test(b) - /webp$/i.test(a))) {
    const m = /^(.+?)(?:-([1-5]))?(?:\.(?:png|jpe?g|webp))+$/i.exec(f);
    if (!m) continue;
    const k = limpiar(m[1]).trim(), x = r.get(k) ?? { vistas: {} };
    if (m[2]) x.vistas[m[2]] = f; else x.plana = f;
    r.set(k, x);
  }
  return r;
}
