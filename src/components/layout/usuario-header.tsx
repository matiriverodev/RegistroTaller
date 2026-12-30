import Link from "next/link";
import { KeyRoundIcon, LogOutIcon, UsersIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cerrarSesion } from "@/lib/actions/auth";
import type { UsuarioActual } from "@/lib/auth";
import { nombresRol } from "@/config/roles";

export function UsuarioHeader({ usuario }: { usuario: UsuarioActual | null }) {
  if (!usuario) {
    return (
      <Button variant="outline" size="sm" asChild>
        <Link href="/login" prefetch={false}>
          Iniciar sesión
        </Link>
      </Button>
    );
  }

  return (
    <div className="flex items-center sm:gap-2">
      {usuario.rol === "admin" ? (
        <Button variant="ghost" size="sm" asChild>
          <Link href="/personal" aria-label="Personal" title="Personal">
            <UsersIcon className="sm:hidden" />
            <span className="hidden sm:inline">Personal</span>
          </Link>
        </Button>
      ) : null}
      <div className="hidden max-w-40 flex-col items-end leading-tight md:flex">
        <span className="max-w-full truncate text-sm font-medium">
          {usuario.nombre}
        </span>
        <Badge variant="secondary" className="w-fit">
          {nombresRol[usuario.rol]}
        </Badge>
      </div>
      <Button variant="ghost" size="sm" asChild>
        <Link
          href="/cuenta"
          aria-label="Cambiar contraseña"
          title="Cambiar contraseña"
        >
          <KeyRoundIcon className="lg:hidden" />
          <span className="hidden lg:inline">Cambiar contraseña</span>
        </Link>
      </Button>
      <form action={cerrarSesion}>
        <Button
          type="submit"
          variant="ghost"
          size="sm"
          aria-label="Cerrar sesión"
          title="Cerrar sesión"
        >
          <LogOutIcon className="sm:hidden" />
          <span className="hidden sm:inline">Cerrar sesión</span>
        </Button>
      </form>
    </div>
  );
}
