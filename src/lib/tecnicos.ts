import "server-only";
import { createClient } from "@/lib/supabase/server";
import { esIdValido, registrarErrorLectura } from "@/lib/lecturas";
import type { RolUsuario } from "@/lib/auth";

export type Tecnico = {
  id: string;
  nombre: string;
  rol: RolUsuario;
  activo: boolean;
};

export function filtroTecnico(valor: string | string[] | undefined) {
  return typeof valor === "string" &&
    (["sin", "mis", "reasignar"].includes(valor) || esIdValido(valor))
    ? valor
    : "";
}

export async function listarTecnicos(incluir?: string) {
  const supabase = await createClient();
  const opciones: Tecnico[] = [];
  const lote = 500;
  for (let inicio = 0; ; inicio += lote) {
    const consulta = supabase.from("perfiles").select("id,nombre,rol,activo");
    if (incluir && esIdValido(incluir))
      consulta.or(
        "and(activo.eq.true,rol.in.(admin,tecnico)),id.eq." + incluir,
      );
    else consulta.eq("activo", true).in("rol", ["tecnico", "admin"]);
    const { data, error } = await consulta
      .order("nombre")
      .order("id")
      .range(inicio, inicio + lote - 1);
    if (error) {
      registrarErrorLectura("responsables", error);
      return null;
    }
    opciones.push(...data);
    if (data.length < lote) return opciones;
  }
}
