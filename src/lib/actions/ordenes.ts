"use server";

import { revalidatePath } from "next/cache";

import type { Database } from "@/lib/supabase/database.types";
import { requireUsuario } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type EstadoOrden = { error?: string } | undefined;

function texto(formData: FormData, campo: string): string {
  const valor = formData.get(campo);
  return typeof valor === "string" ? valor.trim() : "";
}

// Registra el ingreso de un equipo: crea o reutiliza cliente y equipo, y abre
// la orden en estado "recibida". Solo recepción (y admin) puede hacerlo.
export async function crearOrden(
  formData: FormData,
): Promise<{ error: string } | { ordenId: string }> {
  const usuario = await requireUsuario();
  if (usuario.rol !== "recepcion" && usuario.rol !== "admin") {
    return { error: "Solo recepción puede registrar el ingreso de equipos." };
  }

  const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
  const solicitud = texto(formData, "solicitud_id");
  const falla = texto(formData, "falla_reportada");
  const clienteNuevo = formData.get("cliente_nuevo") === "on";
  const equipoNuevo = formData.get("equipo_nuevo") === "on";
  const cliente = texto(formData, "cliente_id");
  const equipo = texto(formData, "equipo_id");
  const nombre = texto(formData, "cliente_nombre");
  const telefono = texto(formData, "cliente_telefono");
  const email = texto(formData, "cliente_email");
  const tipo = texto(formData, "equipo_tipo");
  const marca = texto(formData, "equipo_marca");
  const modelo = texto(formData, "equipo_modelo");
  const serie = texto(formData, "equipo_numero_serie");

  if (!uuid.test(solicitud))
    return { error: "Falta el identificador del ingreso." };
  if (!falla) return { error: "Describí la falla que reportó el cliente." };
  if (clienteNuevo) {
    if (cliente || !equipoNuevo || !nombre || !telefono)
      return {
        error: "El cliente nuevo requiere nombre, teléfono y equipo nuevo.",
      };
    if (email && !/^[^\s@]+@[^\s@]+$/.test(email))
      return { error: "Revisá el correo del cliente." };
  } else if (!uuid.test(cliente) || nombre || telefono || email) {
    return { error: "Elegí un cliente existente o cargá uno nuevo." };
  }
  if (
    equipoNuevo
      ? equipo || !tipo
      : !uuid.test(equipo) || tipo || marca || modelo || serie
  ) {
    return {
      error: "Elegí un equipo del cliente o indicá el tipo de equipo nuevo.",
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("registrar_ingreso", {
    p_solicitud_id: solicitud,
    p_falla: falla,
    p_cliente_id: cliente || undefined,
    p_equipo_id: equipo || undefined,
    p_nombre: nombre || undefined,
    p_telefono: telefono || undefined,
    p_email: email || undefined,
    p_tipo: tipo || undefined,
    p_marca: marca || undefined,
    p_modelo: modelo || undefined,
    p_serie: serie || undefined,
    p_accesorios: texto(formData, "accesorios"),
    p_estado_fisico: texto(formData, "estado_fisico"),
  });
  if (error || !data)
    return {
      error:
        error?.code === "P0001"
          ? error.message
          : "No se pudo confirmar el ingreso. Reintentá con los mismos datos.",
    };
  revalidatePath("/");
  return { ordenId: data };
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
