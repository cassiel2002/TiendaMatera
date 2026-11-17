# Tienda matera — Rincón del Mate

Catálogo con carrito que arma el pedido y lo manda por WhatsApp, más un panel de administración. Vive en `rinconmate.com.ar/productos`.

- **Frontend:** Next.js 16 (App Router) con export estático, Tailwind 4, Motion (animaciones) y Lenis (scroll suave). Usa el logo, los colores y las tipografías (Fredoka + Nunito) de rinconmate.com.ar.
- **Backend:** Supabase (Postgres + Auth + Storage). No hace falta otro servidor.
- **Hosting:** cualquier hosting estático. En Hostinger Premium se sube la carpeta `out/` a `public_html/productos/`.

## Cómo funciona

```
Visitante ── catálogo (lee productos activos) ──► Supabase (RLS: sólo lectura pública)
         └─ "Enviar pedido" ─► función create_order ─► guarda pedido "pendiente" con código RDM-00012
                                                    └─► abre WhatsApp con el detalle y el código
Admin ─── login ─► panel ─► confirma pedidos / registra ventas manuales ─► descuenta stock
```

- **Pedido web:** nace *pendiente* y **no** descuenta stock. Desde el panel lo confirmás (reserva stock), lo marcás entregado o lo cancelás (devuelve stock).
- **Venta manual** (local, Instagram, WhatsApp): se registra desde *Registrar venta* y descuenta stock en el momento. Permite precio especial y descuento.
- **Precios:** el total del pedido lo calcula la base con los precios guardados. Lo que mande el navegador no cuenta.
- **Pasarela de pago:** los pedidos ya tienen `payment_status`, `payment_method`, `payment_provider` y `payment_reference`. Ver [Agregar Mercado Pago más adelante](#agregar-mercado-pago-más-adelante).

## Puesta en marcha

### 1. Supabase

1. Creá un proyecto en [supabase.com](https://supabase.com) (región São Paulo, la más cercana).
2. En **SQL Editor**, ejecutá en orden el contenido de:
   - `supabase/migrations/0001_schema.sql` (tablas, seguridad y funciones)
   - `supabase/migrations/0002_storage.sql` (bucket de fotos)
   - `supabase/migrations/0003_seed.sql` (opcional: categorías y los productos de la compra #1, **ocultos** hasta que les cargues foto y precio)
3. **Authentication → Sign In / Providers → Email:** desactivá **Allow new users to sign up**. Los usuarios del panel se crean a mano.
4. **Authentication → Users → Add user:** creá tu usuario (y los de quien vaya a cargar productos) con una contraseña fuerte.
5. Dale permisos de administrador, en el SQL Editor:

   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'tu-email@ejemplo.com';
   ```

6. **Project Settings → API Keys:** copiá la URL del proyecto y la **publishable key** (o la `anon` key si tu proyecto es anterior). Esas dos van al frontend y no son secretas: lo que se puede hacer con ellas lo limitan las políticas RLS. La **service_role / secret key no se usa en este proyecto y nunca tiene que estar en el código**.

### 2. Variables de entorno

```bash
cp .env.example .env.local
```

Completá `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` y `NEXT_PUBLIC_WHATSAPP_NUMBER` (formato `549380XXXXXXX`, sin `+` ni espacios).

### 3. Correr en tu compu

```bash
npm install
npm run dev
```

Abrí http://localhost:3000/productos (tienda) y http://localhost:3000/productos/admin (panel).

### 4. Publicar en Hostinger

```bash
npm run build
```

Eso genera `out/`. En Hostinger → **Administrador de archivos**:

1. Creá la carpeta `public_html/productos/` si no existe.
2. Subí **el contenido** de `out/` adentro de `public_html/productos/` (incluido el `.htaccess`, que es un archivo oculto).
3. Probá `https://rinconmate.com.ar/productos/`.

> **Cuidado al actualizar el sitio principal:** si al subir la web de la carta borrás todo `public_html`, se borra también la tienda. Borrá sólo los archivos del sitio principal o volvé a subir `productos/` después.

Las fotos, productos, precios y stock **no necesitan un build nuevo**: se leen de Supabase al abrir la página. Sólo tenés que volver a hacer `npm run build` y subir si cambiás el código, el número de WhatsApp u otra variable de entorno.

### 5. Instagram

En la bio poné `rinconmate.com.ar/productos`. Para un producto puntual, el link es `rinconmate.com.ar/productos/producto/?p=<slug>` (el slug se ve en el panel). Para una categoría: `rinconmate.com.ar/productos/?categoria=mates`.

## Panel de administración

`/productos/admin`:

| Sección | Para qué |
|---|---|
| Resumen | Vendido, cantidad de ventas, unidades, ganancia estimada (precio − costo), ventas por día y por canal, más vendidos y poco stock |
| Pedidos y ventas | Pedidos web pendientes y ventas registradas. Confirmar, entregar, cancelar, marcar pagado, escribirle al cliente por WhatsApp |
| Registrar venta | Venta hecha fuera de la web. Descuenta stock |
| Productos | Alta, edición, stock, costo (privado), visible u oculto, destacado, fotos |
| Categorías | Crear, ordenar y ocultar |

Las fotos se achican en el navegador antes de subirlas (WebP de hasta 1600 px, en general 150–350 KB), así que el plan gratis de Supabase (1 GB) alcanza para miles de fotos.

## Seguridad

- Toda regla importante vive en la base: **RLS** en todas las tablas, permisos por columna en `orders` y funciones `security definer` con `search_path` fijo.
- El visitante sólo puede **leer** productos y categorías activos y **ejecutar `create_order`**. No puede leer pedidos, costos ni datos de otros clientes.
- Ser usuario logueado no alcanza: hay que estar en la tabla `admins`.
- Ni siquiera el admin puede cambiar a mano `status` o `total` de un pedido. El estado cambia sólo con `set_order_status`, que mantiene el stock coherente y bloquea filas para evitar sobreventa.
- `create_order` valida formato, cantidades (1 a 50 por producto, hasta 30 productos), stock y productos activos, y tiene límites anti-spam: 3 pedidos cada 15 minutos por teléfono y 20 por minuto en total.
- El bucket de fotos es de lectura pública y sólo los admins pueden subir o borrar (máx. 5 MB, sólo imágenes).
- El `.htaccess` agrega cabeceras de seguridad y no deja indexar el panel.

### Límites conocidos

- **Anti-spam básico:** sin servidor propio no hay captcha. Si aparecen pedidos basura, se puede sumar Cloudflare Turnstile verificado desde una Edge Function de Supabase.
- **Vista previa al compartir:** como el sitio es estático, cuando se comparte el link de un producto en WhatsApp o Instagram se muestra la vista previa general de la tienda, no la foto del producto. Para tener una vista previa por producto hace falta el plan de Node de Hostinger (ver abajo).
- **Pedidos pendientes viejos:** quedan guardados. Para limpiarlos automáticamente, activá la extensión `pg_cron` en Supabase y programá:

  ```sql
  select cron.schedule('cancelar-pedidos-viejos', '0 4 * * *', $$
    update public.orders set status = 'cancelled', cancelled_at = now()
    where status = 'pending' and created_at < now() - interval '30 days'
  $$);
  ```

## Demo sin Supabase

Para mostrar la tienda sin conectar nada, hay un modo demo con productos y ventas de prueba en memoria (se reinicia al recargar). El panel entra con `demo@rinconmate.com.ar` / `demo1234`, que sólo funcionan en la demo.

- `npm run build:demo-page`: genera `demo-page/index.html`, **un solo archivo** con todo adentro (navegación por `#`). Es el que se puede abrir o compartir en cualquier lado.
- `npm run build:demo`: genera `out-demo/`, la demo con la misma estructura de carpetas que el sitio real.

El código de la demo (`src/lib/demo`, `src/demo-page`) no entra en `npm run build`.

## Pruebas

**Base de datos** (44 verificaciones de permisos, stock, validaciones y anti-spam). Necesita un Postgres 15+ local; crea y borra una base temporal:

```bash
PGHOST=localhost PGUSER=postgres npm run test:db
```

**Frontend:** `npm run lint`, `npm run typecheck` y `npm run build`.

## Estructura

```
supabase/
  migrations/      SQL para correr en Supabase (esquema, storage, datos iniciales)
  tests/           tests de la base con stubs de auth/storage
src/
  app/(shop)/      tienda: catálogo, /producto, /carrito
  app/admin/       panel
  components/shop  header, carrito lateral, tarjetas, checkout, hero
  components/admin dashboard, pedidos, ventas, productos, categorías
  lib/             config, cliente Supabase, consultas, WhatsApp, imágenes
  store/cart.ts    carrito (se guarda en el navegador)
```

Para cambiar textos de entrega, dirección u horario: `src/lib/config.ts`. Colores (copiados de la web principal) y tipografías: `src/app/globals.css`. Logo: `src/assets/logo.webp` (y el recorte circular `logo-icon.webp`).

## Agregar Mercado Pago más adelante

Cobrar online necesita un servidor que reciba la confirmación de pago (webhook). Hay dos caminos, sin cambiar el esquema:

1. **Supabase Edge Function** (recomendado si el sitio sigue estático): una función `crear-preferencia` que arma la preferencia de pago a partir del pedido, y otra `webhook-mercadopago` que valida la firma, marca `payment_status = 'paid'`, guarda `payment_reference` y llama a `set_order_status`.
2. **Hostinger con Node.js** (plan Business o Cloud): quitar `output: "export"` de `next.config.ts` y hacer lo mismo con Route Handlers de Next.

En los dos casos, el access token de Mercado Pago va como secreto del servidor y nunca en una variable `NEXT_PUBLIC_*`.
