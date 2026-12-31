"use client";

import { useRef, useState, useTransition, type FormEvent } from "react";
import { leerImporte, medios } from "@/config/cobros";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { registrarCobro } from "@/lib/actions/cobros";
import { formatearPesos } from "@/lib/formato";

export function MovimientoForm({
  orden,
  saldo,
  revierte,
}: {
  orden: string;
  saldo: number | null;
  revierte?: string;
}) {
  const referencia = useRef<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  const [error, mostrarError] = useState<string | null>(null);
  const [importe, cambiarImporte] = useState("");
  const valor = leerImporte(importe);
  const credito =
    valor && saldo !== null
      ? Math.round(valor * 100) - Math.round(saldo * 100)
      : 0;
  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (pendiente) return;
    const form = evento.currentTarget;
    const datos = new FormData(form);
    const id = (referencia.current ??= crypto.randomUUID());
    mostrarError(null);
    iniciar(async () => {
      // Si se pierde la respuesta, el reintento debe conservar la referencia.
      const mensaje = await registrarCobro(id, orden, datos).catch(
        () =>
          "Se perdió la conexión. Reintentá con los mismos datos para confirmar el movimiento.",
      );
      if (mensaje) {
        mostrarError(mensaje);
        return;
      }
      referencia.current = null;
      form.reset();
      cambiarImporte("");
    });
  }
  return (
    <form method="post" onSubmit={enviar} className="space-y-2 text-sm">
      <fieldset
        disabled={pendiente}
        className="flex min-w-0 flex-wrap items-end gap-3 disabled:opacity-70"
      >
        {revierte ? (
          <>
            <input type="hidden" name="concepto" value="reversion" />
            <input type="hidden" name="revierte" value={revierte} />
            <label className="grid flex-auto gap-1">
              Motivo de la reversión
              <Input name="motivo" required maxLength={300} />
            </label>
          </>
        ) : (
          <>
            <label className="grid flex-auto gap-1">
              Concepto
              <select
                key={String(saldo === null)}
                className="h-9 rounded-md border border-input bg-background px-2"
                name="concepto"
                defaultValue={saldo === null ? "sena" : "pago"}
              >
                {saldo !== null && <option value="pago">Pago</option>}
                <option value="sena">Seña</option>
              </select>
            </label>
            <label className="grid flex-auto gap-1">
              Medio de pago
              <select
                className="h-9 rounded-md border border-input bg-background px-2"
                name="medio"
                required
                defaultValue=""
              >
                <option value="" disabled>
                  Elegí un medio
                </option>
                {Object.entries(medios).map(([id, nombre]) => (
                  <option key={id} value={id}>
                    {nombre}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid min-w-0 flex-auto gap-1">
              Importe (ARS)
              <Input
                className="font-mono"
                name="importe"
                inputMode="decimal"
                placeholder="0,00"
                required
                value={importe}
                onChange={(e) => cambiarImporte(e.target.value)}
              />
            </label>
          </>
        )}
        <Button type="submit" variant={revierte ? "destructive" : "default"}>
          {pendiente
            ? "Registrando…"
            : revierte
              ? "Confirmar reversión"
              : "Registrar cobro"}
        </Button>
      </fieldset>
      {credito > 0 && (
        <p role="status">
          Quedarán {formatearPesos(credito / 100)} a favor del cliente en esta
          orden.
        </p>
      )}
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}
