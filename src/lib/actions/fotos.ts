"use server";

import { revalidatePath } from "next/cache";

import { requireUsuario } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type EstadoFotos = { error?: string; ok?: boolean } | undefined;

const TAMANO_MAXIMO = 5 * 1024 * 1024; // 5 MB
const TIPOS_VALIDOS = ["image/jpeg", "image/png", "image/webp", "image/heic"];

function texto(formData: FormData, campo: string): string {
  return String(formData.get(campo) ?? "").trim();
}

async function ordenEditable(ordenId: string) {
  const supabase = await createClient();
  const { data: orden } = await supabase
    .from("ordenes")
    .select("id, estado")
    .eq("id", ordenId)
    .maybeSingle();
  if (
    !orden ||
    orden.estado === "entregada" ||
    orden.estado === "devuelta_sin_reparar"
  ) {
    return null;
  }
  return supabase;
}

// Sube una foto a Storage y registra la referencia en orden_fotos.
// La ruta es "<orden_id>/<uuid>-<nombre>", igual que espera la policy de Storage.
export async function subirFoto(
  _estado: EstadoFotos,
  formData: FormData,
): Promise<EstadoFotos> {
  const usuario = await requireUsuario();
  if (usuario.rol !== "recepcion" && usuario.rol !== "admin") {
    return { error: "Solo recepción puede subir fotos." };
  }

  const ordenId = texto(formData, "orden_id");
  const archivo = formData.get("foto");
  if (!ordenId || !(archivo instanceof File) || archivo.size === 0) {
    return { error: "Elegí una foto para subir." };
  }
  if (!TIPOS_VALIDOS.includes(archivo.type)) {
    return { error: "El archivo tiene que ser una imagen (JPG, PNG, WebP)." };
  }
  if (archivo.size > TAMANO_MAXIMO) {
    return { error: "La foto no puede superar los 5 MB." };
  }

  const supabase = await ordenEditable(ordenId);
  if (!supabase) {
    return { error: "La orden está cerrada o no existe." };
  }

  const nombreSeguro = archivo.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const ruta = `${ordenId}/${crypto.randomUUID()}-${nombreSeguro}`;

  const { error: errorSubida } = await supabase.storage
    .from("orden-fotos")
    .upload(ruta, archivo, { contentType: archivo.type });
  if (errorSubida) {
    return { error: `No se pudo subir la foto: ${errorSubida.message}` };
  }

  const { error: errorRegistro } = await supabase
    .from("orden_fotos")
    .insert({ orden_id: ordenId, ruta });
  if (errorRegistro) {
    await supabase.storage.from("orden-fotos").remove([ruta]);
    return { error: "No se pudo registrar la foto. Probá de nuevo." };
  }

  revalidatePath(`/ordenes/${ordenId}`);
  return { ok: true };
}

export async function eliminarFoto(
  _estado: EstadoFotos,
  formData: FormData,
): Promise<EstadoFotos> {
  const usuario = await requireUsuario();
  if (usuario.rol !== "recepcion" && usuario.rol !== "admin") {
    return { error: "Solo recepción puede quitar fotos." };
  }

  const ordenId = texto(formData, "orden_id");
  const fotoId = texto(formData, "foto_id");
  const ruta = texto(formData, "ruta");
  if (!ordenId || !fotoId || !ruta || !ruta.startsWith(`${ordenId}/`)) {
    return { error: "Foto inválida." };
  }

  const supabase = await ordenEditable(ordenId);
  if (!supabase) {
    return { error: "La orden está cerrada o no existe." };
  }

  const { error: errorBorrado } = await supabase
    .from("orden_fotos")
    .delete()
    .eq("id", fotoId)
    .eq("orden_id", ordenId);
  if (errorBorrado) {
    return { error: "No se pudo quitar la foto. Probá de nuevo." };
  }

  await supabase.storage.from("orden-fotos").remove([ruta]);

  revalidatePath(`/ordenes/${ordenId}`);
  return { ok: true };
}
