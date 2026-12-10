import type { ReactNode } from "react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

// Marco común de las pantallas de acceso (login, alta de contraseña,
// confirmación de email): tarjeta angosta centrada sobre el motivo de
// orden, el número técnico en mono muy atenuado detrás de la card.
export function AuthShell({
  titulo,
  descripcion,
  children,
}: {
  titulo: string;
  descripcion: string;
  children: ReactNode;
}) {
  return (
    <div className="relative flex flex-1 items-center justify-center overflow-hidden py-10">
      <span
        aria-hidden
        className="pointer-events-none absolute font-mono text-[7rem] font-semibold tracking-tight text-primary/10 select-none sm:text-[10rem]"
      >
        OT—000000
      </span>
      <Card className="relative w-full max-w-sm">
        <CardHeader>
          <CardTitle>{titulo}</CardTitle>
          <CardDescription>{descripcion}</CardDescription>
        </CardHeader>
        <CardContent>{children}</CardContent>
      </Card>
    </div>
  );
}
