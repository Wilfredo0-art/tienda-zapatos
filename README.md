# Tienda de zapatos con chat y panel del dueño

Doble clic en `INICIAR.bat` (requiere Node 22.13 o superior).

- Tienda: http://localhost:3200
- Panel del dueño: http://localhost:3200/dueno (la clave está en `clave-dueno.txt`)

- Simulador de WhatsApp, Messenger e Instagram: http://localhost:3200/simulador. Usa el mismo bot y catálogo; sus pedidos llegan al panel y descuentan stock. No envía nada a Meta y se desactiva al publicar la tienda.

## Personalizar
- `tienda.json`: nombre, WhatsApp (con código de país, sin espacios), dirección, horario, pagos, envíos y cambios. El chat responde con eso; si un dato está vacío, ofrece pasar con una persona. Reiniciar después de editar.
- Imágenes: guardarlas en `modelos/` con el nombre del modelo (ver `modelos/PROMPTS.txt`). Una foto subida desde el panel tiene prioridad.
- Modelos, fotos, precios y stock: en el panel, pestaña Productos. El catálogo inicial es de ejemplo.
- `.env` (copiar de `.env.example`): clave de IA y canales de Meta, ambos opcionales.

## Página pública (GitHub Pages)
`npm run publicar` genera `docs/`: catálogo y carrito que envían el pedido por WhatsApp. No tiene panel, stock en vivo ni bot. Repetirlo y subir los cambios cuando cambien precios o modelos.

## Datos
Todo queda en la carpeta `datos/`. Para respaldar, detener la tienda y copiar esa carpeta.

## Antes de publicarla en internet
- Servidor con disco persistente y HTTPS; `HOST=0.0.0.0` y `HTTPS=si`.
- Publicar política de privacidad y contar con Libro de Reclamaciones: la tienda guarda nombre, celular y dirección.

## Límites
- No cobra en línea: el pago se coordina con el cliente.
- El panel avisa mientras está abierto; no manda avisos al celular.
- Un solo dueño, una sola clave.
