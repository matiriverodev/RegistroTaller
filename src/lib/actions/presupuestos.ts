"use server";

import { revalidatePath } from "next/cache";

import type { Database } from "@/lib/supabase/database.types";
import { requireUsuario } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type EstadoAccion = { error?: string } | undefined;

function texto(formData: FormData, campo: string): string {
  return String(formData.get(campo) ?? "").trim();
}

type ItemPresupuesto = {
  tipo: Database["public"]["Enums"]["tipo_item_presupuesto"];
  descripcion: string;
  cantidad: number;
  precio_unitario: number;
};

// El técnico (o admin) carga el diagnóstico de la orden.
export async function guardarDiagnostico(
  _estado: EstadoAccion,
  formData: FormData,
): Promise<EstadoAccion> {
  const usuario = await requireUsuario();
  if (usuario.rol !== "tecnico" && usuario.rol !== "admin") {
    return { error: "Solo un técnico puede cargar el diagnóstico." };
  }

  const ordenId = texto(formData, "orden_id");
  if (!ordenId) {
    return { error: "Falta la orden." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("ordenes")
    .update({ diagnostico: texto(formData, "diagnostico") || null })
    .eq("id", ordenId);

  if (error) {
    return { error: error.message };
  }

  revalidatePath(`/ordenes/${ordenId}`);
  return {};
}

// El técnico (o admin) carga las pruebas realizadas en la orden.
export async function guardarPruebas(
  _estado: EstadoAccion,
  formData: FormData,
): Promise<EstadoAccion> {
  const usuario = await requireUsuario();
  if (usuario.rol !== "tecnico" && usuario.rol !== "admin") {
    return { error: "Solo un técnico puede cargar las pruebas." };
  }

  const ordenId = texto(formData, "orden_id");
  if (!ordenId) {
    return { error: "Falta la orden." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("ordenes")
    .update({ pruebas: texto(formData, "pruebas") || null })
    .eq("id", ordenId);

  if (error) {
    return { error: error.message };
  }

  revalidatePath(`/ordenes/${ordenId}`);
  return {};
}

// El técnico (o admin) crea una nueva versión del presupuesto con sus ítems.
export async function crearPresupuesto(
  _estado: EstadoAccion,
  formData: FormData,
): Promise<EstadoAccion> {
  const usuario = await requireUsuario();
  if (usuario.rol !== "tecnico" && usuario.rol !== "admin") {
    return { error: "Solo un técnico puede cargar presupuestos." };
  }

  const ordenId = texto(formData, "orden_id");
  if (!ordenId) {
    return { error: "Falta la orden." };
  }

  let items: ItemPresupuesto[];
  try {
    items = JSON.parse(texto(formData, "items") || "[]") as ItemPresupuesto[];
  } catch {
    return { error: "Los ítems del presupuesto no son válidos." };
  }

  const itemsValidos = items.filter(
    (i) =>
      (i.tipo === "repuesto" || i.tipo === "mano_de_obra") &&
      i.descripcion.trim() !== "" &&
      Number.isInteger(i.cantidad) &&
      i.cantidad > 0 &&
      Number.isFinite(i.precio_unitario) &&
      i.precio_unitario >= 0,
  );
  if (itemsValidos.length === 0) {
    return { error: "El presupuesto necesita al menos un ítem válido." };
  }
  if (itemsValidos.length !== items.length) {
    return { error: "Revisá los ítems: hay datos incompletos o inválidos." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("crear_presupuesto", {
    p_orden_id: ordenId,
    p_items: itemsValidos.map((i) => ({
      tipo: i.tipo,
      descripcion: i.descripcion.trim(),
      cantidad: i.cantidad,
      precio_unitario: i.precio_unitario,
    })),
  });

  if (error) {
    return { error: error.message };
  }

  revalidatePath(`/ordenes/${ordenId}`);
  return {};
}

// Recepción (o admin) registra la respuesta del cliente al último presupuesto.
export async function responderPresupuesto(
  _estado: EstadoAccion,
  formData: FormData,
): Promise<EstadoAccion> {
  const usuario = await requireUsuario();
  if (usuario.rol !== "recepcion" && usuario.rol !== "admin") {
    return {
      error: "Solo recepción puede registrar la respuesta del cliente.",
    };
  }

  const presupuestoId = texto(formData, "presupuesto_id");
  const respuesta = texto(formData, "respuesta");
  if (
    !presupuestoId ||
    (respuesta !== "aprobado" && respuesta !== "rechazado")
  ) {
    return { error: "Elegí si el cliente aprobó o rechazó el presupuesto." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("responder_presupuesto", {
    p_presupuesto_id: presupuestoId,
    p_respuesta: respuesta,
    p_nota: texto(formData, "nota") || undefined,
  });

  if (error) {
    return { error: error.message };
  }

  const { data: presupuesto } = await supabase
    .from("presupuestos")
    .select("orden_id")
    .eq("id", presupuestoId)
    .maybeSingle();
  if (presupuesto) {
    revalidatePath(`/ordenes/${presupuesto.orden_id}`);
    revalidatePath("/");
  }
  return {};
}
