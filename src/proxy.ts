import { NextResponse, type NextRequest } from "next/server";

import { updateSession } from "@/lib/supabase/proxy";

const RUTA_LOGIN = "/login";

// Rutas accesibles sin sesión: la portada, el login y el flujo de confirmación de emails
// (invitaciones y recuperación de contraseña), que crea la sesión recién ahí.
function esRutaPublica(pathname: string) {
  return (
    pathname === "/" ||
    pathname === RUTA_LOGIN ||
    pathname.startsWith(`${RUTA_LOGIN}/`) ||
    pathname.startsWith("/auth/")
  );
}

// Redirige conservando las cookies de sesión que updateSession pudo refrescar.
function redirigir(url: URL, response: NextResponse) {
  const redirect = NextResponse.redirect(url);
  for (const setCookie of response.headers.getSetCookie()) {
    redirect.headers.append("set-cookie", setCookie);
  }
  return redirect;
}

export async function proxy(request: NextRequest) {
  const ruta = request.nextUrl.pathname;
  if (ruta === "/consulta" || ruta === "/consulta/estado") {
    // Incluso si el teléfono tiene una sesión interna, la consulta es anónima.
    const headers = new Headers(request.headers);
    headers.delete("cookie");
    headers.delete("authorization");
    const respuesta = NextResponse.next({ request: { headers } });
    respuesta.headers.set("Referrer-Policy", "no-referrer");
    respuesta.headers.set("X-Robots-Tag", "noindex, nofollow");
    respuesta.headers.set("Cache-Control", "private, no-store");
    return respuesta;
  }
  const { response, userId } = await updateSession(request);

  const { pathname } = request.nextUrl;
  const publica = esRutaPublica(pathname);

  // Usuario autenticado que entra a /login: mandarlo a la app.
  if (userId && pathname.startsWith(RUTA_LOGIN)) {
    return redirigir(new URL("/", request.url), response);
  }

  // Sin sesión en cualquier ruta protegida: pedir login.
  if (!userId && !publica) {
    return redirigir(new URL(RUTA_LOGIN, request.url), response);
  }

  return response;
}

export const config = {
  matcher: [
    // Excluye archivos estáticos, optimización de imágenes y assets públicos.
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
