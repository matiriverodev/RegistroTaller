"use server";

import { revalidatePath } from "next/cache";
import { leerImporte, medios } from "@/config/cobros";
import { requireUsuario } from "@/lib/auth";
import { texto } from "@/lib/formularios";
import { esIdValido } from "@/lib/lecturas";
import { createClient } from "@/lib/supabase/server";

export async function registrarCobro(
  id: string,
  orden: string,
  datos: FormData,
) {
  const usuario = await requireUsuario();
  if (usuario.rol !== "admin" && usuario.rol !== "recepcion")
    return "No tenés permiso para registrar cobros.";
  if (!esIdValido(id) || !esIdValido(orden))
    return "Revisá la orden y la referencia.";
  const concepto = texto(datos, "concepto");
  const base = { p_id: id, p_orden: orden, p_concepto: concepto };
  const supabase = await createClient();
  const movimiento = () => {
    if (concepto === "reversion") {
      const revierte = texto(datos, "revierte");
      const motivo = texto(datos, "motivo");
      if (!esIdValido(revierte) || !motivo || motivo.length > 300) return null;
      return { ...base, p_revierte: revierte, p_motivo: motivo };
    }
    const importe = leerImporte(texto(datos, "importe"));
    const medio = texto(datos, "medio") as keyof typeof medios;
    if (
      !importe ||
      !Object.hasOwn(medios, medio) ||
      (concepto !== "pago" && concepto !== "sena")
    )
      return null;
    return { ...base, p_importe: importe, p_medio: medio };
  };
  const args = movimiento();
  if (!args)
    return concepto === "reversion"
      ? "Revisá el movimiento y el motivo."
      : "Ingresá un importe positivo sin miles, con hasta dos decimales, y elegí el medio.";
  const { error } = await supabase.rpc("registrar_cobro", args);
  if (error)
    return error.code === "P0001"
      ? error.message
      : "No pudimos confirmar el movimiento. Reintentá con los mismos datos.";
  revalidatePath("/ordenes/" + orden);
  revalidatePath("/cobros");
  revalidatePath("/caja");
  return null;
}
