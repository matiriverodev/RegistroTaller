# RegistroTaller

Aplicación web para que los talleres de electrónica e informática sigan cada reparación desde el ingreso del equipo hasta su entrega.

## Descripción

RegistroTaller centraliza el trabajo de recepción y de los técnicos en una **orden de reparación compartida**. En cada orden se registra:

- **Falla reportada** por el cliente al ingresar el equipo.
- **Diagnóstico** realizado por el técnico.
- **Presupuesto** versionado y su aprobación por parte del cliente.
- **Pruebas realizadas** antes de la entrega.
- **Fotos** del estado del equipo al ingreso.
- **Comprobantes** de ingreso y entrega para imprimir.

La interfaz está en español, es adaptable a celular y computadora, e incluye **modo claro y oscuro** (se alterna desde el botón del encabezado y se guarda la preferencia en el navegador).

Así, cuando un cliente consulta, el taller puede informarle en qué estado está su equipo y qué falta para que pueda retirarlo.

## Consulta de estado por QR

En el comprobante de ingreso de una orden abierta, recepción y administración pueden elegir **Generar QR** y después **Imprimir**. También funciona para ingresos anteriores. El comprobante de entrega queda separado.

- Al escanear el código, cualquier persona que lo tenga verá el número de orden, el estado público, la fecha del último cambio visible y el contacto del taller. El botón de WhatsApp abre una conversación sin enviar mensajes ni adjuntar el enlace. La respuesta al presupuesto se registra en recepción.
- Si cancelás la impresión, podés volver a imprimir el mismo código mientras lo tengas en pantalla. Al abrir el comprobante de nuevo, **Imprimir** conserva el acceso anterior e imprime sin QR. **Generar un nuevo QR** reemplaza el anterior tras tu confirmación. Si el comprobante se perdió, elegí **Revocar acceso**.
- El enlace vence 30 días después de la entrega o devolución. Una orden cerrada admite revocación y queda fuera de nuevas emisiones.

Antes del piloto, verificá que `NEXT_PUBLIC_APP_URL` apunte al dominio HTTPS definitivo y revisá el contacto en [taller.ts](src/config/taller.ts). Usá un comprobante ficticio para comprobar la lectura desde un teléfono. Evitá registrar fragmentos de URL, cuerpos de solicitudes, capturas o respuestas con enlaces de clientes. La consulta limita a 30 intentos por minuto y origen en Vercel. Fuera de Vercel se comparte el límite.

## Asignación de técnicos

Una orden puede ingresar sin responsable. En **Responsable técnico**, recepción y administración pueden asignar o reasignar una orden abierta a un técnico o administrador activo. Los administradores también pueden hacerse cargo del trabajo técnico. Un técnico puede elegir **Tomar orden** si todavía no hay responsable.

Si la orden sigue libre al comenzar el diagnóstico, quien inicia ese cambio queda a cargo en la misma operación. Si ya hay un responsable habilitado, se conserva. Todas las personas con perfil activo mantienen sus permisos anteriores sobre el trabajo y pueden consultar las órdenes.

- **Mis órdenes** filtra por tu usuario. **Solo abiertas** excluye entregas y devoluciones. Los filtros se combinan con el estado y la búsqueda.
- **Sin asignar** reúne las abiertas sin asignación previa, incluidas las anteriores a esta función. **Por reasignar** reúne las abiertas a cargo de quien perdió su rol técnico o fue desactivado. Desde Personal se pueden abrir sus órdenes. La reactivación recupera las asignaciones que todavía sigan a su nombre.
- **Historial de asignaciones** muestra fecha, autor, responsable nuevo y anterior. Al cerrar una orden se conserva el historial. Si dos personas intentan cambiar la misma asignación, la segunda debe actualizar la ficha antes de decidir de nuevo.

En el panel, el filtro por responsable se aplica a la última asignación de cada orden, incluso para movimientos históricos. La distribución global se mantiene visible para comparar el trabajo abierto de todo el taller. Cada fila enlaza sus órdenes y muestra la mediana desde el ingreso hasta la primera asignación de las que siguen abiertas. Una reasignación conserva ese primer tiempo.

## Panel de actividad

Con un perfil de administración, abrí **Panel de actividad** desde Órdenes. Elegí un período inclusivo en horario de Buenos Aires. Por defecto se consulta desde el primer día del mes hasta hoy. Cada indicador enlaza las órdenes que lo componen y permite volver con los filtros elegidos.

- **Órdenes abiertas ahora** muestra la carga actual y la espera máxima desde el último cambio de estado. Si una orden vuelve a esperar un repuesto, el tiempo comienza en esa nueva espera. En aprobación se distingue la última versión pendiente de la rechazada.
- **Plazos de referencia por estado** permite ajustar las horas corridas para esa consulta o dejar un campo vacío para no medirlo. Las referencias iniciales son 24 h para recepción, 48 h para diagnóstico, 72 h para aprobación y reparación y 168 h para repuesto y retiro. Guardá la URL para reutilizar tus filtros.
- **Movimientos del período** cuenta ingresos, entregas y devoluciones por sus respectivas fechas. La mediana mide el tiempo transcurrido desde el ingreso de las órdenes entregadas en el período, aunque hayan ingresado antes.
- **Cobros en ARS** incluye las señas en el neto y las desglosa por separado. Las reversiones se descuentan en su fecha efectiva. El día corresponde a la fecha final y el mes acumula desde el primero hasta esa fecha. El detalle agrupa por orden y muestra su último movimiento del intervalo. El saldo pendiente actual incluye deudas de órdenes entregadas y excluye anticipos sin precio acordado y saldos a favor.

Si cambia la zona del taller, mantener alineadas las funciones SQL `ordenes_panel` y `cierre_diario` con la configuración de la aplicación.

## Cobros y saldos en pesos argentinos

Recepción y administración pueden abrir **Cobros** desde el listado de órdenes y consultar las pendientes, saldadas, con crédito del cliente o sin importe acordado. Cada fila lleva al historial de esa orden.

1. En la orden, elegí seña o pago, indicá el medio e ingresá el importe sin separador de miles, por ejemplo `75000,50`. Podés usar efectivo, transferencia, débito, crédito o Mercado Pago. El registro es interno y no procesa pagos ni emite facturas.
2. Antes de la aprobación solo se admiten señas. El anticipo se descuenta al aprobar el presupuesto. Un presupuesto aprobado por cero acredita toda la seña al cliente.
3. Podés entregar con deuda y cobrar después. Si el pago supera el saldo, verás el crédito previsto antes de confirmar. Por ejemplo, con $70.000 pendientes y un pago de $75.000 quedan $5.000 a favor del cliente en esa orden. No se compensan otras órdenes automáticamente.
4. Si hubo un error, abrí **Revertir cobro**, escribí el motivo y confirmá. La reversión completa conserva la referencia original y usa el mismo medio. Si corresponde, registrá luego el importe correcto.

Administración puede abrir **Cierre diario** y consultar ingresos, reversiones y neto por medio y en total. Cada movimiento cuenta en su propia fecha de Buenos Aires. El informe se actualiza con nuevos movimientos. Si cambia la zona del taller, actualizá también la función SQL `cierre_diario` mediante una migración.

## Presupuestos en PDF

Desde el detalle de la orden, buscá la versión que querés compartir. **Descargar PDF** guarda un archivo como `OT-000128-presupuesto-v2.pdf`. **Ver e imprimir** lo abre en otra pestaña para imprimir en A4 desde el visor del navegador. Si tu dispositivo descarga los PDF automáticamente, abrí el archivo e imprimilo desde allí.

Recepción, técnicos y administración pueden consultar las versiones de las órdenes a las que tienen acceso con un perfil activo. El documento muestra la fecha de creación en la zona del taller, el estado de esa versión, los materiales, la mano de obra y el total en pesos argentinos. Usa los importes guardados y los datos actuales del cliente, del equipo y de [la configuración del taller](src/config/taller.ts). No incluye fotos, diagnóstico ni notas internas. Los comprobantes de ingreso y entrega siguen separados.

## Objetivos

- Seguir cada reparación de punta a punta: ingreso, diagnóstico, presupuesto, reparación, pruebas y entrega.
- Dar a recepción y técnicos una única fuente de información sobre cada orden.
- Responder rápido y con precisión a las consultas de los clientes sobre el estado de su equipo.
- Conservar el **historial de cada equipo**, para consultarlo si vuelve al taller.

## Usuarios

- **Recepción**: registra el ingreso del equipo y los datos del cliente, informa el estado y gestiona la entrega.
- **Técnicos**: cargan el diagnóstico, el presupuesto, el avance de la reparación y las pruebas realizadas.

## Estado del proyecto

MVP funcional completo (ver `PLAN.md`): acceso por roles, órdenes de punta a punta, presupuestos, fotos, comprobantes e historial por equipo.

**Producción:** https://registrotaller.vercel.app — proyecto Vercel `registrotaller` vinculado al repo de GitHub; cada push a `main` despliega automáticamente. La base de datos es el proyecto Supabase `registro-taller` en la nube.

## Stack

- [Next.js](https://nextjs.org) (App Router) con TypeScript
- [Tailwind CSS](https://tailwindcss.com) y [shadcn/ui](https://ui.shadcn.com)
- [Supabase](https://supabase.com): autenticación del personal, PostgreSQL y almacenamiento de fotos
- PDF A4 generados en el servidor con `pdfmake` y verificados con `unpdf` en Playwright.
- Despliegue en [Vercel](https://vercel.com)

## Desarrollo

Requisitos: Node.js 22, pnpm (`corepack enable`) y [Docker](https://docs.docker.com/get-docker/) para la base de datos local.

```bash
pnpm install
pnpm supabase:start      # levanta Supabase local (la primera vez descarga las imágenes)
cp .env.example .env.local
pnpm dev
```

Completá `.env.local` con los valores de `pnpm supabase:status`: `API_URL` en `NEXT_PUBLIC_SUPABASE_URL` y `PUBLISHABLE_KEY` en `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.

La aplicación queda disponible en http://localhost:3000 y Supabase Studio en http://127.0.0.1:54323.

### Perfiles de entorno

La app convive con dos perfiles de Supabase sin pisarse:

- **`pnpm dev`** usa `.env.local` → Supabase local (Docker).
- **`pnpm build && pnpm start`** usa `.env.production.local` → proyecto Supabase en la nube. Next.js le da prioridad sobre `.env.local` solo en builds de producción.
- **Vercel** usa las variables configuradas en el dashboard del proyecto (nunca van al repo): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` y `NEXT_PUBLIC_APP_URL` (`https://registrotaller.vercel.app`).

Ver `.env.example` para el detalle.

| Script                              | Descripción                          |
| ----------------------------------- | ------------------------------------ |
| `pnpm dev`                          | Servidor de desarrollo               |
| `pnpm build`                        | Build de producción                  |
| `pnpm lint`                         | ESLint                               |
| `pnpm typecheck`                    | Verificación de tipos con TypeScript |
| `pnpm format` / `pnpm format:check` | Formateo con Prettier                |
| `pnpm supabase:start`               | Levanta Supabase local               |
| `pnpm supabase:stop`                | Detiene Supabase local               |
| `pnpm supabase:status`              | URLs y claves de Supabase local      |
| `pnpm db:reset`                     | Recrea la base local con migraciones |
| `pnpm db:test`                      | Tests de la base (pgTAP)             |
| `pnpm db:types`                     | Regenera los tipos de la base        |

### Supabase

El CLI de Supabase se instala como dependencia de desarrollo, así que no hace falta instalarlo aparte: se usa con `pnpm exec supabase <comando>` o con los scripts de arriba.

- **Configuración:** `supabase/config.jsonc`.
- **Migraciones:** `supabase/migrations/`. Para crear una nueva: `pnpm exec supabase migration new <nombre>`. Para aplicarlas desde cero en la base local: `pnpm db:reset`.
- **Datos de prueba:** `supabase/seed.sql`, se cargan con `pnpm db:reset`. Incluye tres usuarios, todos con la contraseña `registro123`: `admin@registrotaller.local`, `recepcion@registrotaller.local` y `tecnico@registrotaller.local`, más clientes, equipos y órdenes de ejemplo.
- **Tests:** `supabase/tests/database/`, con [pgTAP](https://pgtap.org). Verifican los permisos por rol y las reglas de estados. Se corren con `pnpm db:test` (Supabase local tiene que estar levantado).
- **Tipos:** `src/lib/supabase/database.types.ts` se genera desde la base local. Después de cambiar el esquema, ejecutá `pnpm db:reset` y `pnpm db:types` y commiteá el archivo.
- **Clientes** en `src/lib/supabase/`:
  - `client.ts`: para componentes de cliente.
  - `server.ts`: para Server Components, Server Functions y Route Handlers.
  - `proxy.ts`: refresca la sesión en cada request desde `src/proxy.ts`.

### Fotos de ingreso

Recepción y administración pueden subir y quitar fotos mientras la orden esté abierta. El navegador carga cada imagen directamente en el bucket privado `orden-fotos` con la sesión del usuario. El máximo es 5 MiB (5.242.880 bytes) por archivo. Se admiten JPG, PNG, WebP y HEIC. Las vistas previas usan enlaces firmados durante una hora.

El personal activo puede abrir las fotos de órdenes abiertas y cerradas. Tocá una miniatura para ampliar la imagen. Usá las flechas o deslizá para cambiar de foto, y los controles de zoom o dos dedos para ampliar y desplazar la vista. El visor ocupa toda la ventana y ofrece pantalla completa cuando el navegador lo permite. Para salir, usá el botón de cierre o Escape.

**Descargar original** guarda la foto sin convertirla, con el número de orden y la posición en la galería, por ejemplo `OT-000125-foto-01.jpg`. Funciona también con HEIC aunque el navegador no lo muestre. Si venció el enlace, **Reintentar** solicita uno nuevo con la sesión actual.

Si se pierde la conexión, reintentá sin cambiar el archivo ni recargar la página. Si el archivo se borró pero quedó la referencia, volvé a pulsar «Quitar foto» en la orden abierta. Las demás fotos siguen disponibles aunque falte una vista previa.

Para investigar incidencias, ejecutá [fotos_pendientes.sql](supabase/diagnostico/fotos_pendientes.sql) con acceso de lectura a Storage y a las órdenes. La consulta identifica referencias sin archivo, rutas que corresponden a otra orden y archivos sin referencia de más de 15 minutos. Si la orden se cerró durante la carga, revisá el caso con el taller. Confirmá la ruta y la ausencia de una referencia antes de eliminar un archivo mediante la API o el panel de Storage. No borres filas directamente de `storage.objects`.

### Pruebas de base de datos en CI

En cada PR y en cada push a `main`, el trabajo `base-de-datos` inicia PostgreSQL con Supabase en Docker, aplica las migraciones y ejecuta `pnpm db:test` con datos de ejemplo. Después reconstruye la base temporal sin esos datos y repite las pruebas. Al finalizar elimina los contenedores y volúmenes del proyecto de CI, incluso si falla una prueba.

Cuando cambies una regla de negocio, agregá su caso en `supabase/tests/database/` y actualizá el conteo de `plan(...)` del archivo. Creá los datos necesarios dentro de la transacción de prueba para que el caso funcione sin `seed.sql`.

### Pruebas de navegador

Con Node 22, Bash, Docker y las dependencias del proyecto instaladas, ejecutá desde la raíz del repositorio

```bash
pnpm exec playwright install chromium --only-shell
pnpm test:e2e
```

En Linux, si faltan bibliotecas del navegador, agregá `--with-deps` a la instalación de Chromium. El proceso necesita acceso a Docker y los puertos locales 3199, 8183 y 56320–56329 libres.

[El script](scripts/e2e.sh) crea un proyecto Supabase temporal, ejecuta pgTAP con y sin datos de ejemplo y compila Next.js con la URL y las claves de esa instancia. Usa correo local y elimina los contenedores y volúmenes temporales al finalizar. La compilación de prueba ocupa `.next`. Antes de usar `pnpm start` con otro entorno, volvé a compilar para ese destino.

[Los casos de Chromium](e2e/taller.spec.ts) cubren la entrega con presupuesto revisado, la devolución sin reparar, la recuperación de una invitación y el visor de fotos en escritorio y con emulación móvil. El servidor corre en UTC. La zona del taller se configura en [taller.ts](src/config/taller.ts) y se aplica también al imprimir.

El servidor de Playwright arranca con `--no-experimental-require-module` para detectar dependencias CommonJS que intenten cargar ESM con `require()`. Next.js debe empaquetar `pdfmake` con la ruta privada. Para comprobar la descarga y la vista A4 con datos ficticios, ejecutá `pnpm test:e2e --grep "Presupuestos A4"`. Un error de PDF identifica la etapa fallida sin exponer información del cliente.

Para probar la seña, la aprobación, el pago completo, la reversión, la entrega con deuda y el excedente, ejecutá `pnpm test:e2e --grep "Seña, entrega"`. La prueba incluye el cierre administrativo y los permisos de cada rol.

El escenario `pnpm test:e2e --grep "Panel de actividad"` prueba los filtros, el detalle, la navegación por teclado, los temas, cinco anchos de pantalla y el acceso exclusivo de administración.

Para comprobar toma de una orden, conflicto entre sesiones, desactivación y reasignación, ejecutá `pnpm test:e2e --grep "Asignación, conflicto"`.

### Estructura

```
src/
  app/          Rutas y layouts (App Router)
  components/
    layout/     Componentes de estructura (encabezado, navegación)
    ui/         Componentes de shadcn/ui
  config/       Configuración de la aplicación (navegación)
  lib/          Utilidades
    supabase/   Clientes de Supabase y tipos generados
  proxy.ts      Proxy de Next.js (refresco de sesión)
supabase/       Configuración, migraciones y seed de Supabase
```
