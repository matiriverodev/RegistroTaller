"use server";

import { revalidatePath } from "next/cache";
import { requireUsuario } from "@/lib/auth";
import { texto, type EstadoAccion } from "@/lib/formularios";
import { esIdValido } from "@/lib/lecturas";
import { createClient } from "@/lib/supabase/server";

export async function asignarTecnico(
  _: EstadoAccion,
  form: FormData,
): Promise<EstadoAccion> {
  const usuario = await requireUsuario();
  const orden = texto(form, "orden");
  const version = texto(form, "version");
  const tecnico =
    usuario.rol === "tecnico" ? usuario.id : texto(form, "tecnico");
  if (
    !esIdValido(orden) ||
    !esIdValido(tecnico) ||
    !/^\d+$/.test(version) ||
    !Number.isSafeInteger(Number(version))
  )
    return { error: "Revisá la orden y el responsable." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("asignar_tecnico", {
    p_orden: orden,
    p_version: Number(version),
    p_tecnico: tecnico,
  });
  if (error)
    return {
      error:
        error.code === "P0001"
          ? error.message
          : "No se pudo asignar la orden. Revisá los permisos y actualizá la ficha.",
    };
  revalidatePath("/ordenes/" + orden);
  revalidatePath("/");
  revalidatePath("/panel");
  revalidatePath("/personal");
  return {};
}
