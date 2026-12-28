"use client";

import { useActionState } from "react";

import { cambiarEstadoOrden } from "@/lib/actions/ordenes";
import type { EstadoOrden } from "@/config/estados";
import type { badgeVariants } from "@/components/ui/badge";
import type { VariantProps } from "class-variance-authority";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

type Transicion = {
  hacia: EstadoOrden;
  etiqueta: string;
  variante: VariantProps<typeof badgeVariants>["variant"];
};

export function AccionesEstado({
  ordenId,
  transiciones,
}: {
  ordenId: string;
  transiciones: Transicion[];
}) {
  const [estado, formAction, pendiente] = useActionState(
    cambiarEstadoOrden,
    undefined,
  );

  if (transiciones.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Tu rol no tiene acciones disponibles en este estado.
      </p>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <input type="hidden" name="orden_id" value={ordenId} />
      <div className="flex flex-col gap-2">
        <label htmlFor="estado_destino" className="text-sm font-medium">
          Nuevo estado
        </label>
        <select
          id="estado_destino"
          name="estado"
          required
          className="h-8 w-full rounded-md border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          defaultValue={transiciones[0]?.hacia}
        >
          {transiciones.map((t) => (
            <option key={t.hacia} value={t.hacia}>
              {t.etiqueta}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="nota_estado" className="text-sm font-medium">
          Nota{" "}
          <span className="font-normal text-muted-foreground">(opcional)</span>
        </label>
        <Textarea
          id="nota_estado"
          name="nota"
          rows={2}
          placeholder="Motivo del cambio, por ejemplo: cliente retiró el equipo…"
        />
      </div>
      {estado?.error ? (
        <p role="alert" className="text-sm text-destructive">
          {estado.error}
        </p>
      ) : null}
      <div>
        <Button type="submit" disabled={pendiente}>
          {pendiente ? "Cambiando…" : "Cambiar estado"}
        </Button>
      </div>
    </form>
  );
}
