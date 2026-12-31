"use server";

import { requireUsuario } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { appUrl } from "@/lib/supabase/env";
import { esIdValido } from "@/lib/lecturas";

export async function gestionarQR(
  orden: string,
  anterior: string | null,
  emitir: boolean,
) {
  const usuario = await requireUsuario();
  if (
    !["recepcion", "admin"].includes(usuario.rol) ||
    !esIdValido(orden) ||
    (anterior !== null && !esIdValido(anterior)) ||
    typeof emitir !== "boolean"
  )
    return null;

  const destino = new URL("/consulta", appUrl());
  if (
    emitir &&
    destino.protocol !== "https:" &&
    !["localhost", "127.0.0.1"].includes(destino.hostname)
  )
    return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("gestionar_qr", {
    p_orden: orden,
    p_anterior: anterior ?? undefined,
    p_emitir: emitir,
  });
  if (error) return null;
  if (!emitir) return { version: null, enlace: null };
  if (!data?.[0]) return null;
  destino.hash = data[0].secreto;
  return { version: data[0].version, enlace: destino.href };
}
