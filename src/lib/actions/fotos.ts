"use server";

import { revalidatePath } from "next/cache";

import { requireUsuario } from "@/lib/auth";
import { esIdValido } from "@/lib/lecturas";
import { createClient } from "@/lib/supabase/server";

type Cliente = Awaited<ReturnType<typeof createClient>>;
type Resultado = { error: string } | { ok: true };

async function estadoFoto(db: Cliente, ruta: string) {
  const { data, error } = await db
    .rpc("estado_foto", { p_ruta: ruta })
    .single();
  return error ? null : data;
}

// Storage puede devolver éxito con una lista vacía si RLS impide borrar.
// Si se perdió la respuesta, verificar la ausencia antes de tocar la referencia.
async function quitarArchivo(db: Cliente, ruta: string) {
  const { data, error } = await db.storage.from("orden-fotos").remove([ruta]);
  if (!error && data?.some((objeto) => objeto.name === ruta)) return true;
  return (await estadoFoto(db, ruta))?.existe === false;
}

function exito(ordenId: string): Resultado {
  revalidatePath(`/ordenes/${ordenId}`);
  return { ok: true };
}

export async function registrarFoto(
  ordenId: string,
  archivo: string,
): Promise<Resultado> {
  const usuario = await requireUsuario();
  if (usuario.rol !== "recepcion" && usuario.rol !== "admin")
    return { error: "Solo recepción puede registrar fotos." };
  if (
    typeof ordenId !== "string" ||
    !esIdValido(ordenId) ||
    typeof archivo !== "string" ||
    !esIdValido(archivo.slice(0, 36)) ||
    !/^\.(jpg|png|webp|heic)$/.test(archivo.slice(36))
  )
    return { error: "Foto inválida." };

  const db = await createClient();
  const ruta = `${ordenId}/${archivo}`;
  const { error } = await db
    .from("orden_fotos")
    .insert({ orden_id: ordenId, ruta });
  if (!error) return exito(ordenId);

  // Una inserción repetida o una respuesta perdida no justifican borrar la foto.
  const estado = await estadoFoto(db, ruta);
  if (estado?.registrada && estado.existe && estado.propia)
    return exito(ordenId);
  const motivo =
    error.code === "P0001"
      ? error.message + "."
      : "No se pudo registrar la foto.";
  if (!estado)
    return {
      error: "No se pudo confirmar el registro. Reintentá con la misma foto.",
    };
  if (!estado.existe || !estado.propia || estado.registrada)
    return { error: motivo };
  if (await quitarArchivo(db, ruta))
    return {
      error:
        motivo + " Se retiró el archivo sin registrar. Podés volver a subirlo.",
    };
  console.error("Foto sin registrar pendiente de limpieza", {
    ordenId,
    archivo,
  });
  return {
    error:
      motivo +
      " El archivo quedó pendiente de limpieza. Avisá a administración.",
  };
}

export async function eliminarFoto(
  ordenId: string,
  fotoId: string,
): Promise<Resultado> {
  const usuario = await requireUsuario();
  if (usuario.rol !== "recepcion" && usuario.rol !== "admin")
    return { error: "Solo recepción puede quitar fotos." };
  if (
    typeof ordenId !== "string" ||
    !esIdValido(ordenId) ||
    typeof fotoId !== "string" ||
    !esIdValido(fotoId)
  )
    return { error: "Foto inválida." };

  const db = await createClient();
  const { data: foto, error } = await db
    .from("orden_fotos")
    .select("ruta,ordenes(estado)")
    .eq("orden_id", ordenId)
    .eq("id", fotoId)
    .maybeSingle();
  if (error) return { error: "No se pudo consultar la foto. Reintentá." };
  if (
    !foto ||
    !foto.ruta.startsWith(ordenId + "/") ||
    foto.ruta.split("/").length !== 2
  )
    return {
      error: "La foto no corresponde a esta orden. Actualizá la página.",
    };
  if (
    !foto.ordenes ||
    foto.ordenes.estado === "entregada" ||
    foto.ordenes.estado === "devuelta_sin_reparar"
  )
    return { error: "La orden está cerrada." };

  if (!(await quitarArchivo(db, foto.ruta)))
    return {
      error:
        "No se pudo confirmar el borrado del archivo. Reintentá quitar la foto.",
    };
  const { data: eliminada, error: errorFila } = await db
    .from("orden_fotos")
    .delete()
    .eq("orden_id", ordenId)
    .eq("id", fotoId)
    .eq("ruta", foto.ruta)
    .select("id")
    .maybeSingle();
  if (errorFila || !eliminada) {
    console.error("Referencia de foto pendiente de revisión", {
      ordenId,
      fotoId,
    });
    revalidatePath(`/ordenes/${ordenId}`);
    return {
      error:
        "El archivo ya no está. Volvé a quitar la foto para completar el borrado de la referencia.",
    };
  }
  return exito(ordenId);
}
