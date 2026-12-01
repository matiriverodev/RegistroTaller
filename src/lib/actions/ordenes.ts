"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import type { Database } from "@/lib/supabase/database.types";
import { requireUsuario } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type EstadoOrden = { error?: string } | undefined;

function texto(formData: FormData, campo: string): string {
  return String(formData.get(campo) ?? "").trim();
}

// Registra el ingreso de un equipo: crea o reutiliza cliente y equipo, y abre
// la orden en estado "recibida". Solo recepción (y admin) puede hacerlo.
export async function crearOrden(
  _estado: EstadoOrden,
  formData: FormData,
): Promise<EstadoOrden> {
  const usuario = await requireUsuario();
  if (usuario.rol !== "recepcion" && usuario.rol !== "admin") {
    return { error: "Solo recepción puede registrar el ingreso de equipos." };
  }

  const fallaReportada = texto(formData, "falla_reportada");
  if (!fallaReportada) {
    return { error: "Describí la falla que reportó el cliente." };
  }

  const accesorios = texto(formData, "accesorios");
  const estadoFisico = texto(formData, "estado_fisico");
  const supabase = await createClient();

  // --- Cliente: existente o nuevo ---
  let clienteId = texto(formData, "cliente_id");
  if (formData.get("cliente_nuevo") === "on") {
    const nombre = texto(formData, "cliente_nombre");
    const telefono = texto(formData, "cliente_telefono");
    if (!nombre || !telefono) {
      return { error: "Para el cliente nuevo hacen falta nombre y teléfono." };
    }
    const email = texto(formData, "cliente_email");
    const { data, error } = await supabase
      .from("clientes")
      .insert({
        nombre,
        telefono,
        ...(email ? { email } : {}),
      })
      .select("id")
      .single();
    if (error || !data) {
      return { error: "No se pudo crear el cliente. Probá de nuevo." };
    }
    clienteId = data.id;
  }
  if (!clienteId) {
    return { error: "Elegí un cliente existente o cargá uno nuevo." };
  }

  // --- Equipo: existente o nuevo ---
  let equipoId = texto(formData, "equipo_id");
  if (formData.get("equipo_nuevo") === "on") {
    const tipo = texto(formData, "equipo_tipo");
    if (!tipo) {
      return { error: "Indicá el tipo de equipo (celular, notebook, etc.)." };
    }
    const { data, error } = await supabase
      .from("equipos")
      .insert({
        cliente_id: clienteId,
        tipo,
        marca: texto(formData, "equipo_marca") || null,
        modelo: texto(formData, "equipo_modelo") || null,
        numero_serie: texto(formData, "equipo_numero_serie") || null,
      })
      .select("id")
      .single();
    if (error || !data) {
      return { error: "No se pudo crear el equipo. Probá de nuevo." };
    }
    equipoId = data.id;
  }
  if (!equipoId) {
    return { error: "Elegí un equipo del cliente o cargá uno nuevo." };
  }

  const { error: ordenError } = await supabase.from("ordenes").insert({
    equipo_id: equipoId,
    cliente_id: clienteId,
    falla_reportada: fallaReportada,
    accesorios,
    estado_fisico: estadoFisico,
  });

  if (ordenError) {
    return {
      error: "No se pudo crear la orden. Revisá los datos e intentá de nuevo.",
    };
  }

  redirect("/");
}

// Cambia el estado de una orden a través de la función cambiar_estado_orden,
// que valida la transición, el rol y los requisitos (presupuesto, pruebas).
export async function cambiarEstadoOrden(
  _estado: EstadoOrden,
  formData: FormData,
): Promise<EstadoOrden> {
  await requireUsuario();

  const ordenId = texto(formData, "orden_id");
  const estado = texto(formData, "estado");
  const nota = texto(formData, "nota");
  if (!ordenId || !estado) {
    return { error: "Falta el estado de destino." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("cambiar_estado_orden", {
    p_orden_id: ordenId,
    p_estado: estado as Database["public"]["Enums"]["estado_orden"],
    p_nota: nota || undefined,
  });

  if (error) {
    return { error: error.message };
  }

  revalidatePath(`/ordenes/${ordenId}`);
  revalidatePath("/");
  return {};
}
