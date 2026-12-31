"use client";

import { useActionState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { asignarTecnico } from "@/lib/actions/asignaciones";
import type { Tecnico } from "@/lib/tecnicos";
import { nombresRol } from "@/config/roles";

export function AsignarForm({
  orden,
  version,
  opciones,
}: {
  orden: string;
  version: number;
  opciones?: Tecnico[];
}) {
  const [resultado, accion, pendiente] = useActionState(
    asignarTecnico,
    undefined,
  );
  const router = useRouter();
  if (opciones?.length === 0)
    return <p>No hay otros responsables activos disponibles.</p>;
  return (
    <form action={accion} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="orden" value={orden} />
      <input type="hidden" name="version" value={version} />
      {opciones && (
        <label className="grid min-w-0 gap-1">
          Nuevo responsable
          <select
            name="tecnico"
            required
            defaultValue=""
            className="h-8 max-w-full min-w-0 rounded-md border border-input bg-background px-2 sm:max-w-80"
          >
            <option value="" disabled>
              Elegí un responsable
            </option>
            {opciones.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nombre} ({nombresRol[t.rol]})
              </option>
            ))}
          </select>
        </label>
      )}
      <Button type="submit" disabled={pendiente}>
        {pendiente
          ? "Asignando…"
          : !opciones
            ? "Tomar orden"
            : version
              ? "Reasignar"
              : "Asignar"}
      </Button>
      {resultado?.error && (
        <div role="alert" className="w-full">
          <p className="text-destructive">{resultado.error}</p>
          <Button type="button" variant="link" onClick={() => router.refresh()}>
            Actualizar orden
          </Button>
        </div>
      )}
    </form>
  );
}
