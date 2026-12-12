import type { Database } from "@/lib/supabase/database.types";

export type RolUsuario = Database["public"]["Enums"]["rol_usuario"];

export const nombresRol: Record<RolUsuario, string> = {
  admin: "Administrador",
  recepcion: "Recepción",
  tecnico: "Técnico",
};
