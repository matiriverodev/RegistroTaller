# Plan del proyecto: RegistroTaller

Plan inicial del MVP. El proyecto crece de forma incremental: cada tarea se implementa en un PR chico.

## MVP

Un solo taller y personal interno con tres roles. Cubre el ciclo completo de una orden: ingreso → diagnóstico → presupuesto → aprobación → reparación → pruebas → entrega. Incluye historial por equipo, búsqueda y comprobantes imprimibles.

### Fuera del MVP

- Página pública de consulta para clientes
- Avisos automáticos (WhatsApp o email)
- Multi-taller
- Facturación y pagos
- Stock de repuestos
- Garantías
- Reportes
- Asignación de técnicos

## Stack

- Next.js (App Router) con TypeScript
- Tailwind CSS y shadcn/ui
- Supabase: autenticación del personal, PostgreSQL y almacenamiento de fotos
- Despliegue en Vercel (aplicación) y Supabase (datos, acceso y fotos)
- Interfaz en español, adaptable a celular y computadora

## Roles

| Rol           | Responsabilidades                                                        |
| ------------- | ------------------------------------------------------------------------ |
| Recepción     | Ingresos, registro de la respuesta del cliente al presupuesto y entregas |
| Técnico       | Diagnósticos, presupuestos y pruebas                                     |
| Administrador | Gestión de personal y permisos. Puede realizar cualquier acción          |

El administrador invita al personal por email.

## Estados y transiciones

| Transición                                                                | Quién     |
| ------------------------------------------------------------------------- | --------- |
| Crear orden (Recibida)                                                    | Recepción |
| Recibida → En diagnóstico                                                 | Técnico   |
| En diagnóstico → Esperando aprobación (requiere presupuesto)              | Técnico   |
| Esperando aprobación → En reparación (cliente aprueba)                    | Recepción |
| En reparación ↔ Esperando repuesto                                        | Técnico   |
| En reparación → Lista para retirar (requiere pruebas cargadas)            | Técnico   |
| Lista para retirar → Entregada                                            | Recepción |
| Rechazo del presupuesto o sin arreglo → Devuelta sin reparar (al retirar) | Recepción |

"Devuelta sin reparar" se puede marcar desde En diagnóstico, Esperando aprobación, En reparación o Esperando repuesto.

Cada cambio de estado registra automáticamente quién lo hizo y cuándo. El administrador puede hacer cualquier transición, pero respeta el mismo orden y requisitos. Los estados solo cambian mediante la función `cambiar_estado_orden` de la base, que valida transición, rol y requisitos.

Cuando recepción registra que el cliente aprobó el presupuesto, la orden pasa sola a "En reparación".

## Datos

- **Cliente:** nombre, teléfono, email opcional. No se registran DNI, contraseñas ni patrones de desbloqueo.
- **Equipo:** tipo, marca, modelo, número de serie (si existe), código interno.
- **Orden:** falla reportada, accesorios, estado físico, diagnóstico, pruebas (texto libre: qué se probó y con qué resultado), fotos opcionales del ingreso.
- **Presupuesto:** ítems de repuestos y mano de obra con total. Versionado, con la respuesta del cliente y su fecha.

### Modelo de datos (Supabase/PostgreSQL)

- `perfiles`: usuario, nombre, rol (`admin`/`recepcion`/`tecnico`), activo
- `clientes`: nombre, teléfono, email
- `equipos`: cliente, tipo, marca, modelo, número de serie, código interno único
- `ordenes`: número correlativo, equipo, cliente, falla reportada, accesorios, estado físico, estado, diagnóstico, pruebas, fechas
- `presupuestos` (versionados) y `presupuesto_items` (repuesto o mano de obra, cantidad, precio), con total, respuesta del cliente y fecha
- `historial_estados`: estado anterior y nuevo, usuario, fecha y nota (se carga con un trigger)
- `orden_fotos`: referencias a archivos en un bucket privado de Supabase Storage

Los permisos por rol se aplican con RLS (Row Level Security) en la base de datos, además de en la interfaz.

### Decisiones

- Moneda: pesos argentinos (ARS).
- Número de orden: correlativo simple (por ejemplo, `000123`).
- Código interno: lo genera la base de datos para todos los equipos (por ejemplo, `EQ-000001`), tengan o no número de serie.
- Búsqueda por número de orden, número de serie, código interno, nombre o teléfono del cliente.
- Los clientes consultan por teléfono o WhatsApp y recepción responde manualmente.
- Login con email y contraseña. La invitación lleva a definir la contraseña.
- Borrados: no se borran órdenes, presupuestos ni historial. El administrador puede borrar clientes y equipos sin órdenes.
- Presupuestos: solo se puede responder la última versión. Crear una versión nueva no modifica las anteriores.

## Tareas

Estados: `[ ]` pendiente · `[~]` en progreso · `[x]` completada

### Base

- [x] **1. Base del proyecto:** Next.js + TypeScript + Tailwind + shadcn/ui, lint/format, estructura de carpetas, layout responsive en español. ([PR #1](https://github.com/matiriverodev/RegistroTaller/pull/1))
- [x] **2. Conexión a Supabase:** CLI, migraciones versionadas en el repositorio, tipos generados, clientes con `@supabase/ssr`. ([PR #2](https://github.com/matiriverodev/RegistroTaller/pull/2))
- [x] **3. Acceso:** login con email y contraseña, protección de rutas, perfil con rol, cierre de sesión. ([PR #3](https://github.com/matiriverodev/RegistroTaller/pull/3))
- [x] **4. Personal (admin):** invitar por email, asignar o cambiar rol, desactivar usuarios. ([PR #6](https://github.com/matiriverodev/RegistroTaller/pull/6))
- [x] **5. Esquema y seguridad:** tablas, numeración de órdenes, trigger de historial, políticas RLS por rol. ([PR #4](https://github.com/matiriverodev/RegistroTaller/pull/4))

### Flujo principal

- [x] **6. Ingreso de orden:** buscar o crear cliente y equipo; cargar falla, accesorios y estado físico. ([PR #7](https://github.com/matiriverodev/RegistroTaller/pull/7))
- [x] **7. Fotos de ingreso:** subida opcional a Supabase Storage y vista en la orden. ([PR #14](https://github.com/matiriverodev/RegistroTaller/pull/14))
- [x] **8. Listado y búsqueda:** filtro por estado; búsqueda por número de orden, serie o código interno, nombre o teléfono. ([PR #8](https://github.com/matiriverodev/RegistroTaller/pull/8))
- [x] **9. Detalle de orden:** datos, acciones de estado según rol y reglas, línea de tiempo. ([PR #9](https://github.com/matiriverodev/RegistroTaller/pull/9))

### Reparación y entrega

- [x] **10. Diagnóstico y presupuesto:** el técnico carga el diagnóstico y el presupuesto por ítems (cada cambio crea una versión nueva); recepción registra la respuesta del cliente. ([PR #10](https://github.com/matiriverodev/RegistroTaller/pull/10))
- [x] **11. Pruebas y entrega:** texto de pruebas obligatorio para pasar a "Lista para retirar"; registro de entrega. ([PR #11](https://github.com/matiriverodev/RegistroTaller/pull/11))
- [x] **12. Historial del equipo:** todas las órdenes anteriores de un equipo, desde su ficha y desde la orden. ([PR #12](https://github.com/matiriverodev/RegistroTaller/pull/12))
- [x] **13. Comprobantes:** ingreso y entrega imprimibles desde el navegador, con número de orden, equipo y accesorios. ([PR #13](https://github.com/matiriverodev/RegistroTaller/pull/13))

### Despliegue

- [x] **14. Deploy:** Vercel + proyecto Supabase, variables de entorno, datos de prueba, README actualizado. ([PR #27](https://github.com/matiriverodev/RegistroTaller/pull/27))

### Escalado

- [x] Fase 1. Incorporar seis preguntas frecuentes a la portada pública y verificar el acceso por teclado, clic y toque, y la separación del tablero privado. ([PR #38](https://github.com/matiriverodev/RegistroTaller/pull/38))
- [x] Fase 1. Cerrar la respuesta anterior al abrir otra pregunta y permitir cerrar la última. ([PR #39](https://github.com/matiriverodev/RegistroTaller/pull/39))
- [x] Fase 1. Suavizar la apertura, el cierre y el desplazamiento de las preguntas, respetando la preferencia de movimiento reducido. ([PR #40](https://github.com/matiriverodev/RegistroTaller/pull/40))
- [x] Fase 2. Descargar e imprimir cada versión del presupuesto en A4 desde la orden con un perfil activo. ([PR #41](https://github.com/matiriverodev/RegistroTaller/pull/41))
- [x] Fase 2. Corregir la carga del generador del PDF en el servidor y comprobar vista y descarga con la carga de ESM mediante `require()` desactivada. ([PR #42](https://github.com/matiriverodev/RegistroTaller/pull/42))
- [x] Fase 3. Registrar señas y pagos en ARS, conservar excedentes a favor del cliente por orden, permitir entrega con deuda, revertir movimientos y consultar el cierre diario. ([PR #43](https://github.com/matiriverodev/RegistroTaller/pull/43))
- [x] Fase 4. Incorporar el panel de administración con carga por estado, demoras, movimientos del período, mediana de entrega y cobros conciliables por orden. ([PR #44](https://github.com/matiriverodev/RegistroTaller/pull/44))
- [x] Fase 5. Asignar responsables, registrar relevos, detectar conflictos y filtrar la carga de trabajo y las órdenes pendientes de reasignación. ([PR #45](https://github.com/matiriverodev/RegistroTaller/pull/45))
- [x] Fase 6. Consultar el estado con el QR del comprobante de ingreso, gestionar su emisión y revocación y limitar el acceso hasta 30 días después del retiro. ([PR #46](https://github.com/matiriverodev/RegistroTaller/pull/46))

## Notas para continuar (entorno y flujo)

**Dónde está el estado:** esta lista de tareas (`[ ]`/`[~]`/`[x]` + link al PR) es la fuente de verdad. Cada tarea se hace en rama `devin/<nombre>`, PR chico a `main`, y el usuario mergea.

**Tarea actual:** MVP completo — las 13 tareas de funcionalidad, el rediseño por fases (DISENO.md §6) y el deploy a Vercel (tarea 14) están mergeados. Producción: https://registrotaller.vercel.app

**Estado del rediseño (DISENO.md §6):** completo — fases 0 a 6 mergeadas ([PR #19](https://github.com/matiriverodev/RegistroTaller/pull/19)–[#26](https://github.com/matiriverodev/RegistroTaller/pull/26)).

**Producción (Supabase cloud):** proyecto `registro-taller` ref `mdlbweujqxghpicpolue` (región sa-east-1, org "matirivero test"). Esquema migrado, datos de prueba cargados. Admin: `admin@registrotaller.com` (la contraseña no se guarda en el repo). Perfiles de entorno: `.env.local` → local (`pnpm dev`), `.env.production.local` → nube (`pnpm dev:prod`, `pnpm build:prod`); ambos gitignored. Las 4 variables de Vercel (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `NEXT_PUBLIC_APP_URL`) ya están cargadas en el proyecto `registrotaller`. MCP de Supabase configurado (`.devin/mcp_config.local.json`, OAuth).

**Deploy Vercel (completado):** proyecto `registrotaller` (`prj_ZiqZdRHOImuOjjTz9QpTtLWvkP5P`) en el team `matirivero-projects`, vinculado a `matiriverodev/RegistroTaller` con rama de producción `main` — cada push a main despliega solo. Dominio: https://registrotaller.vercel.app (verificado: login OK contra Supabase cloud). Las 4 variables de entorno están cargadas (targets production + preview). Auth de Supabase configurado en producción: Site URL `https://registrotaller.vercel.app` y redirect `https://registrotaller.vercel.app/auth/confirm` (verificado: `/auth/v1/verify` redirige al dominio de Vercel). El MCP de Supabase está autenticado pero su token no tiene scopes de `auth_config`; para futuros cambios de Auth usar el Dashboard → Authentication → URL Configuration.

**Usuarios de prueba** (seed local, password `registro123`): `admin@registrotaller.local`, `recepcion@registrotaller.local`, `tecnico@registrotaller.local`. Extra: `tecnico3@registrotaller.local` / `clave12345`. Mailpit en `http://127.0.0.1:54324`, Studio en `54323`.

**Entorno local (WSL):**

- **Nunca guardar contraseñas ni credenciales de producción en archivos del repo** (PLAN.md, README, código, seeds): usar `.env*.local` (gitignored) o un gestor de contraseñas. Si una credencial llegó a commitearse, hay que rotarla — borrarla del archivo no alcanza porque queda en el historial de git.

- Node 22 en `~/.nvm/versions/node/v22.22.3`; `pnpm` no está en PATH → usar `corepack pnpm` o el binario en `~/.cache/node/corepack/...` con PATH de Node 22.
- Docker requiere `sg docker -c '...'`; Supabase local corre con `pnpm supabase:start` / `db:reset`; `db:types` regenera tipos.
- Push a GitHub por HTTPS (SSH falla); `gh` CLI autenticado para PRs.
- Dev server: `pnpm dev` en `localhost:3000`. `cacheComponents` activo: lecturas de sesión van dentro de `<Suspense>`; el warning de `Date.now()` en dev es benigno.
- Si el dev server no refleja cambios de `globals.css` u otros archivos globales, borrar `.next/dev` y reiniciar (caché de Turbopack puede quedar vieja tras cambiar de rama).
- `.env.local` tiene claves locales + `SUPABASE_SECRET_KEY` + `NEXT_PUBLIC_APP_URL` (no commiteado).
- Migraciones en `supabase/migrations/`; tipos en `src/types/database.types.ts` (regenerar con `pnpm db:types` tras migrar).

**Correcciones:**

- **Editor de campos de texto (diagnóstico y pruebas):** `CampoTextoEditor` (`src/app/(app)/ordenes/[id]/campo-texto-editor.tsx`) quedaba en modo edición después de guardar — el área seguía editable y el botón mostraba "Guardar" otra vez. Causa: el estado local `editando` nunca se reseteaba al resolver la acción. Fix: ajuste de estado durante el render que detecta el nuevo `estado` de `useActionState` sin `error` y cierra la edición (patrón "adjusting state during render"; el lint prohíbe `setState` dentro de `useEffect`).
