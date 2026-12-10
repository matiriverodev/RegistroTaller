---
name: run-server
description: Levanta el servidor de RegistroTaller preguntando siempre si conectar a Supabase local o producción
---

# run-server

Levanta el servidor de RegistroTaller.

**Regla obligatoria: nunca elijas el entorno por tu cuenta.** Aunque el usuario
haya elegido uno antes en esta misma sesión, o aunque el contexto sugiera cuál
quiere, siempre pregunta primero.

## Pasos

1. Pregunta con la herramienta `ask_user_question` (una sola pregunta, header
   `Entorno`) contra qué backend debe correr:

   - **Local** — `pnpm dev`, carga `.env.local`, apunta a
     `http://127.0.0.1:54321`. Requiere `pnpm supabase:start` levantado.
   - **Producción** — `pnpm dev:prod`, inyecta `.env.production.local` con
     `dotenv-cli` (tiene prioridad sobre `.env.local`), apunta al proyecto
     cloud `registro-taller` (`mdlbweujqxghpicpolue`). Los datos que escribas
     son reales.

2. Si eligió local, comprueba que el Supabase local esté arriba antes de
   levantar Next (`pnpm supabase:status` o un `curl` a
   `http://127.0.0.1:54321/rest/v1/`). Si no responde, avísalo y ofrece correr
   `pnpm supabase:start`.

3. Node 22 y pnpm: si `pnpm` no está en el PATH, usar
   `export PATH="$HOME/.nvm/versions/node/v22.22.3/bin:$PATH"` y `corepack pnpm`.
   Los comandos de Supabase/Docker pueden requerir `sg docker -c '...'`.

4. Arranca el comando como proceso en segundo plano (`timeout: 0`):
   - Local: `corepack pnpm dev`
   - Producción: `corepack pnpm dev:prod`

5. Espera a que imprima el "Ready" y reporta la URL real donde quedó
   escuchando. El puerto 3000 suele estar ocupado, así que Next cae a 3001 u
   otro: lee el puerto del output, no lo asumas.

6. Si eligió producción, recuérdale en una línea que `NEXT_PUBLIC_APP_URL` en
   `.env.production.local` es `http://localhost:3000`, así que los enlaces de
   invitación/reset de contraseña apuntan a ese puerto — si el servidor quedó
   en otro puerto, los emails generados llevarán al equivocado.

## Contexto del proyecto

- Los perfiles se seleccionan con `dotenv-cli` desde `package.json`:
  `dev` (local), `dev:prod` (nube, con HMR), `build`/`build:prod` y `start`
  (producción compilada).
- `next dev` autocarga `.env.local` siempre, pero `process.env` (lo que
  inyecta `dotenv -e`) tiene prioridad, así que `dev:prod` sí apunta a
  producción.
- Para builds aplica lo mismo: `pnpm build` (local) y `pnpm build:prod`
  (nube). Las variables `NEXT_PUBLIC_*` se inlinean en tiempo de build.
- `pnpm start` solo corre el último build hecho; combinado con `build:prod`
  sirve para probar producción compilada sin HMR.
