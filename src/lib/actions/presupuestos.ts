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

  let items: unknown;
  try {
    items = JSON.parse(texto(formData, "items"));
  } catch {
    return { error: "Los ítems del presupuesto no son válidos." };
  }
  if (!Array.isArray(items) || !items.length)
    return { error: "El presupuesto necesita al menos un ítem." };
  const itemsValidos: ItemPresupuesto[] = [];
  for (const [indice, item] of items.entries()) {
    const prefijo = `Ítem ${indice + 1}: `;
    if (
      !item ||
      typeof item !== "object" ||
      Array.isArray(item) ||
      (item.tipo !== "repuesto" && item.tipo !== "mano_de_obra")
    )
      return { error: prefijo + "elegí un tipo válido." };
    const { tipo, descripcion, cantidad, precio_unitario } = item;
    if (typeof descripcion !== "string" || !descripcion.trim())
      return { error: prefijo + "escribí una descripción." };
    if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > 2147483647)
      return { error: prefijo + "ingresá una cantidad entera positiva." };
    if (
      !Number.isFinite(precio_unitario) ||
      !/^[0-9]{1,10}([.][0-9]{1,2})?$/.test(String(precio_unitario))
    )
      return {
        error:
          prefijo + "ingresá un precio desde cero con hasta dos decimales.",
      };
    itemsValidos.push({
      tipo,
      descripcion: descripcion.trim(),
      cantidad,
      precio_unitario,
    });
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("crear_presupuesto", {
    p_orden_id: ordenId,
    p_items: itemsValidos,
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
