# RegistroTaller

Aplicación web para que los talleres de electrónica e informática sigan cada reparación desde el ingreso del equipo hasta su entrega.

## Descripción

RegistroTaller centraliza el trabajo de recepción y de los técnicos en una **orden de reparación compartida**. En cada orden se registra:

- **Falla reportada** por el cliente al ingresar el equipo.
- **Diagnóstico** realizado por el técnico.
- **Presupuesto** y su aprobación por parte del cliente.
- **Pruebas realizadas** antes de la entrega.

Así, cuando un cliente consulta, el taller puede informarle en qué estado está su equipo y qué falta para que pueda retirarlo.

## Objetivos

- Seguir cada reparación de punta a punta: ingreso, diagnóstico, presupuesto, reparación, pruebas y entrega.
- Dar a recepción y técnicos una única fuente de información sobre cada orden.
- Responder rápido y con precisión a las consultas de los clientes sobre el estado de su equipo.
- Conservar el **historial de cada equipo**, para consultarlo si vuelve al taller.

## Usuarios

- **Recepción**: registra el ingreso del equipo y los datos del cliente, informa el estado y gestiona la entrega.
- **Técnicos**: cargan el diagnóstico, el presupuesto, el avance de la reparación y las pruebas realizadas.

## Estado del proyecto

En desarrollo. Se implementa de forma incremental a partir de un MVP.

## Stack

- [Next.js](https://nextjs.org) (App Router) con TypeScript
- [Tailwind CSS](https://tailwindcss.com) y [shadcn/ui](https://ui.shadcn.com)
- [Supabase](https://supabase.com): autenticación del personal, PostgreSQL y almacenamiento de fotos
- Despliegue en [Vercel](https://vercel.com)

## Desarrollo

Requisitos: Node.js 22 y pnpm (`corepack enable`).

```bash
pnpm install
pnpm dev
```

La aplicación queda disponible en http://localhost:3000.

| Script                              | Descripción                          |
| ----------------------------------- | ------------------------------------ |
| `pnpm dev`                          | Servidor de desarrollo               |
| `pnpm build`                        | Build de producción                  |
| `pnpm lint`                         | ESLint                               |
| `pnpm typecheck`                    | Verificación de tipos con TypeScript |
| `pnpm format` / `pnpm format:check` | Formateo con Prettier                |

### Estructura

```
src/
  app/          Rutas y layouts (App Router)
  components/
    layout/     Componentes de estructura (encabezado, navegación)
    ui/         Componentes de shadcn/ui
  config/       Configuración de la aplicación (navegación)
  lib/          Utilidades
```
