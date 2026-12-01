"use client";

import { useActionState } from "react";

import { responderPresupuesto } from "@/lib/actions/presupuestos";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function ResponderPresupuesto({
  presupuestoId,
}: {
  presupuestoId: string;
}) {
  const [estado, formAction, pendiente] = useActionState(
    responderPresupuesto,
    undefined,
  );

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <input type="hidden" name="presupuesto_id" value={presupuestoId} />
      <div className="flex flex-col gap-2">
        <label htmlFor="nota_respuesta" className="text-sm font-medium">
          Nota{" "}
          <span className="font-normal text-muted-foreground">(opcional)</span>
        </label>
        <Input
          id="nota_respuesta"
          name="nota"
          placeholder="Ej.: el cliente lo consultó por teléfono"
        />
      </div>
      {estado?.error ? (
        <p className="text-sm text-destructive">{estado.error}</p>
      ) : null}
      <div className="flex gap-2">
        <Button
          type="submit"
          name="respuesta"
          value="aprobado"
          disabled={pendiente}
        >
          {pendiente ? "Registrando…" : "Cliente aprobó"}
        </Button>
        <Button
          type="submit"
          name="respuesta"
          value="rechazado"
          variant="outline"
          disabled={pendiente}
        >
          Cliente rechazó
        </Button>
      </div>
    </form>
  );
}
