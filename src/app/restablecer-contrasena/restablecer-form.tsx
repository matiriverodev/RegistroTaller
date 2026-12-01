"use client";

import { useActionState } from "react";

import { actualizarContrasena } from "@/lib/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function RestablecerForm() {
  const [estado, formAction, pendiente] = useActionState(
    actualizarContrasena,
    undefined,
  );

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="password" className="text-sm font-medium">
          Contraseña
        </label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="confirmacion" className="text-sm font-medium">
          Repetí la contraseña
        </label>
        <Input
          id="confirmacion"
          name="confirmacion"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
        />
      </div>
      {estado?.error ? (
        <p className="text-sm text-destructive" role="alert">
          {estado.error}
        </p>
      ) : null}
      <Button type="submit" disabled={pendiente}>
        {pendiente ? "Guardando…" : "Guardar contraseña"}
      </Button>
    </form>
  );
}
