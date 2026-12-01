import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { requireUsuario } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Tables } from "@/lib/supabase/database.types";
import { NuevaOrdenForm } from "./nueva-orden-form";

export const metadata: Metadata = {
  title: "Nueva orden",
};

type ClienteItem = Pick<
  Tables<"clientes">,
  "id" | "nombre" | "telefono" | "email"
>;

type EquipoItem = Pick<
  Tables<"equipos">,
  | "id"
  | "cliente_id"
  | "tipo"
  | "marca"
  | "modelo"
  | "numero_serie"
  | "codigo_interno"
>;

export default async function NuevaOrdenPage() {
  const usuario = await requireUsuario();
  if (usuario.rol !== "recepcion" && usuario.rol !== "admin") {
    redirect("/");
  }

  const supabase = await createClient();
  const [{ data: clientes }, { data: equipos }] = await Promise.all([
    supabase
      .from("clientes")
      .select("id, nombre, telefono, email")
      .order("nombre"),
    supabase
      .from("equipos")
      .select(
        "id, cliente_id, tipo, marca, modelo, numero_serie, codigo_interno",
      )
      .order("codigo_interno"),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Nueva orden de reparación
        </h1>
        <p className="text-sm text-muted-foreground">
          Registrá el ingreso del equipo y la falla que reportó el cliente.
        </p>
      </div>
      <NuevaOrdenForm
        clientes={(clientes ?? []) as ClienteItem[]}
        equipos={(equipos ?? []) as EquipoItem[]}
      />
    </div>
  );
}
