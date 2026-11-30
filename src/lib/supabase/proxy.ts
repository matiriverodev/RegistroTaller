import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import type { Database } from "./database.types";
import { supabasePublishableKey, supabaseUrl } from "./env";

export async function updateSession(request: NextRequest): Promise<{
  response: NextResponse;
  userId: string | null;
}> {
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(
    supabaseUrl(),
    supabasePublishableKey(),
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
          Object.entries(headers).forEach(([key, value]) =>
            response.headers.set(key, value),
          );
        },
      },
    },
  );

  // No agregar código entre createServerClient y getClaims: refresca el token si venció.
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims.sub ?? null;

  // La sesión sola no alcanza: el usuario necesita un perfil activo.
  // Sin esto, alguien con sesión pero sin perfil rebotaría entre / y /login.
  if (userId) {
    const { data: perfil } = await supabase
      .from("perfiles")
      .select("activo")
      .eq("id", userId)
      .maybeSingle();

    return { response, userId: perfil?.activo ? userId : null };
  }

  return { response, userId };
}
