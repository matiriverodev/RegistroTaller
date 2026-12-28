import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { requireUsuario } from "@/lib/auth";
import { NuevaOrdenForm } from "./nueva-orden-form";

export const metadata: Metadata = {
  title: "Nueva orden",
};

export default async function NuevaOrdenPage() {
  const usuario = await requireUsuario();
  if (usuario.rol !== "recepcion" && usuario.rol !== "admin") {
    redirect("/");
  }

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
      <NuevaOrdenForm />
    </div>
  );
}
