import { NextResponse, type NextRequest } from "next/server";

import { updateSession } from "@/lib/supabase/proxy";

const RUTA_LOGIN = "/login";

// Redirige conservando las cookies de sesión que updateSession pudo refrescar.
function redirigir(url: URL, response: NextResponse) {
  const redirect = NextResponse.redirect(url);
  for (const setCookie of response.headers.getSetCookie()) {
    redirect.headers.append("set-cookie", setCookie);
  }
  return redirect;
}

export async function proxy(request: NextRequest) {
  const { response, userId } = await updateSession(request);

  const { pathname } = request.nextUrl;
  const esLogin =
    pathname === RUTA_LOGIN || pathname.startsWith(`${RUTA_LOGIN}/`);

  // Usuario autenticado que entra a /login: mandarlo a la app.
  if (userId && esLogin) {
    return redirigir(new URL("/", request.url), response);
  }

  // Sin sesión en cualquier otra ruta: pedir login.
  if (!userId && !esLogin) {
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
