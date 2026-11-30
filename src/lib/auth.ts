import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";

import type { Database } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";

export type RolUsuario = Database["public"]["Enums"]["rol_usuario"];

export type UsuarioActual = {
  id: string;
  nombre: string;
  email: string;
  rol: RolUsuario;
};

// Devuelve el usuario autenticado con su perfil, o null si no hay sesión
// válida o el perfil está inactivo.
export const getUsuarioActual = cache(
  async (): Promise<UsuarioActual | null> => {
    const supabase = await createClient();

    const { data: claimsData, error: claimsError } =
      await supabase.auth.getClaims();
    const userId = claimsData?.claims.sub;
    if (claimsError || !userId) {
      return null;
    }

    const { data: perfil, error: perfilError } = await supabase
      .from("perfiles")
      .select("nombre, rol, activo")
      .eq("id", userId)
      .maybeSingle();

    if (perfilError || !perfil?.activo) {
      return null;
    }

    return {
      id: userId,
      nombre: perfil.nombre,
      email: claimsData.claims.email ?? "",
      rol: perfil.rol,
    };
  },
);

// Para páginas y Server Actions: redirige a /login si no hay sesión válida.
export async function requireUsuario(): Promise<UsuarioActual> {
  const usuario = await getUsuarioActual();
  if (!usuario) {
    redirect("/login");
  }
  return usuario;
}
