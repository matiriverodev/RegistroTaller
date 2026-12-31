"use client";
import Link from "next/link";

import { useState, useTransition } from "react";

import {
  alternarActivoPersonal,
  cambiarRolPersonal,
} from "@/lib/actions/personal";
import type { RolUsuario } from "@/lib/auth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

type Props = {
  id: string;
  nombre: string;
  email: string;
  rol: RolUsuario;
  activo: boolean;
  esPropio: boolean;
  nombresRol: Record<RolUsuario, string>;
};

export function FilaPersonal({
  id,
  nombre,
  email,
  rol,
  activo,
  esPropio,
  nombresRol,
}: Props) {
  const [pendiente, startTransition] = useTransition();
  const [mensaje, setMensaje] = useState<string | null>(null);

  function ejecutar(accion: () => Promise<{ error?: string } | undefined>) {
    setMensaje(null);
    startTransition(async () => {
      const resultado = await accion();
      if (resultado?.error) {
        setMensaje(resultado.error);
      }
    });
  }

  return (
    <tr className="border-b last:border-0">
      <td className="py-2 pr-4">
        {nombre}
        {esPropio ? (
          <span className="ml-2 text-xs text-muted-foreground">(vos)</span>
        ) : null}
      </td>
      <td className="py-2 pr-4 text-muted-foreground">{email}</td>
      <td className="py-2 pr-4">
        <select
          aria-label={`Rol de ${nombre}`}
          defaultValue={rol}
          disabled={pendiente || (esPropio && rol === "admin")}
          onChange={(e) =>
            ejecutar(() => cambiarRolPersonal(id, e.target.value))
          }
          className="h-7 rounded-md border border-input bg-transparent px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
        >
          {(Object.keys(nombresRol) as RolUsuario[]).map((valor) => (
            <option key={valor} value={valor}>
              {nombresRol[valor]}
            </option>
          ))}
        </select>
      </td>
      <td className="py-2 pr-4">
        <Badge variant={activo ? "secondary" : "outline"}>
          {activo ? "Activo" : "Inactivo"}
        </Badge>
        {(!activo || rol === "recepcion") && (
          <Link
            className="mt-1 block text-xs underline"
            href={"/?abiertas=1&tecnico=" + id}
          >
            Ver órdenes abiertas
          </Link>
        )}
      </td>
      <td className="py-2">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={pendiente || (esPropio && activo)}
            onClick={() => ejecutar(() => alternarActivoPersonal(id, !activo))}
          >
            {activo ? "Desactivar" : "Activar"}
          </Button>
          {mensaje ? (
            <span className="text-xs text-destructive">{mensaje}</span>
          ) : null}
        </div>
      </td>
    </tr>
  );
}
