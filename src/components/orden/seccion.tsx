import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

// Sección informativa del detalle: título + contenido, separada por espacio.
// Para objetos interactivos (presupuestos, fotos) se usa Card en su lugar.
export function Seccion({
  titulo,
  descripcion,
  children,
  className,
}: {
  titulo: string;
  descripcion?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("flex flex-col gap-3", className)}>
      <div className="flex flex-col gap-0.5">
        <h2 className="text-sm font-semibold">{titulo}</h2>
        {descripcion ? (
          <p className="text-sm text-muted-foreground">{descripcion}</p>
        ) : null}
      </div>
      {children}
    </section>
  );
}
