"use client";

import { useActionState } from "react";

import { invitarPersonal } from "@/lib/actions/personal";
import type { RolUsuario } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const opcionesRol: { valor: RolUsuario; etiqueta: string }[] = [
  { valor: "recepcion", etiqueta: "Recepción" },
  { valor: "tecnico", etiqueta: "Técnico" },
  { valor: "admin", etiqueta: "Administrador" },
];

export function InvitarForm() {
  const [estado, formAction, pendiente] = useActionState(
    invitarPersonal,
    undefined,
  );

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="nombre" className="text-sm font-medium">
            Nombre
          </label>
          <Input id="nombre" name="nombre" required />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="email" className="text-sm font-medium">
            Email
          </label>
          <Input id="email" name="email" type="email" required />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="rol" className="text-sm font-medium">
            Rol
          </label>
          <select
            id="rol"
            name="rol"
            defaultValue="tecnico"
            className="h-8 rounded-md border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {opcionesRol.map((opcion) => (
              <option key={opcion.valor} value={opcion.valor}>
                {opcion.etiqueta}
              </option>
            ))}
          </select>
        </div>
      </div>
      {estado?.error ? (
        <p className="text-sm text-destructive" role="alert">
          {estado.error}
        </p>
      ) : null}
      {estado?.exito ? (
        <p className="text-sm text-estado-reparacion" role="status">
          {estado.exito}
        </p>
      ) : null}
      <div>
        <Button type="submit" disabled={pendiente}>
          {pendiente ? "Enviando…" : "Enviar invitación"}
        </Button>
      </div>
    </form>
  );
}
