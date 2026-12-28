"use server";

import { requireUsuario } from "@/lib/auth";
import {
  esIdValido,
  registrarErrorLectura,
  TAMANO_PAGINA,
} from "@/lib/lecturas";
import { createClient } from "@/lib/supabase/server";

export type Consulta =
  { tipo: "cliente"; texto: string } | { tipo: "equipo"; clienteId: string };
type Opcion = { id: string; etiqueta: string };

export async function opcionesIngreso(
  consulta: Consulta,
  pagina: number,
): Promise<Opcion[] | null> {
  const usuario = await requireUsuario();
  if (
    (usuario.rol !== "recepcion" && usuario.rol !== "admin") ||
    !Number.isInteger(pagina) ||
    pagina < 1 ||
    pagina > 99999999
  )
    return null;
  const inicio = (pagina - 1) * TAMANO_PAGINA;
  const supabase = await createClient();
  if (
    consulta?.tipo === "cliente" &&
    typeof consulta.texto === "string" &&
    consulta.texto.trim()
  ) {
    const { data, error } = await supabase
      .rpc("buscar_clientes", { p_texto: consulta.texto.trim() })
      .select("id,nombre,telefono")
      .order("nombre")
      .order("id")
      .range(inicio, inicio + TAMANO_PAGINA);
    if (error) {
      registrarErrorLectura("clientes de ingreso", error);
      return null;
    }
    return data.map((c) => ({
      id: c.id,
      etiqueta: `${c.nombre} — ${c.telefono}`,
    }));
  }
  if (
    consulta?.tipo !== "equipo" ||
    typeof consulta.clienteId !== "string" ||
    !esIdValido(consulta.clienteId)
  )
    return null;
  const { data, error } = await supabase
    .from("equipos")
    .select("id,tipo,marca,modelo,numero_serie,codigo_interno")
    .eq("cliente_id", consulta.clienteId)
    .order("codigo_interno")
    .range(inicio, inicio + TAMANO_PAGINA);
  if (error) {
    registrarErrorLectura("equipos de ingreso", error);
    return null;
  }
  return data.map((e) => {
    const detalle = [e.tipo, e.marca, e.modelo].filter(Boolean).join(" ");
    const serie = e.numero_serie ? ` · serie ${e.numero_serie}` : "";
    return { id: e.id, etiqueta: `${e.codigo_interno} — ${detalle}${serie}` };
  });
}
