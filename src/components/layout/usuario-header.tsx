import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cerrarSesion } from "@/lib/actions/auth";
import { getUsuarioActual, type RolUsuario } from "@/lib/auth";

const nombresRol: Record<RolUsuario, string> = {
  admin: "Administrador",
  recepcion: "Recepción",
  tecnico: "Técnico",
};

// Muestra el usuario logueado (nombre, rol y cierre de sesión) o el enlace
// para iniciar sesión. Se renderiza dentro de un <Suspense> desde el layout.
export async function UsuarioHeader() {
  const usuario = await getUsuarioActual();

  if (!usuario) {
    return (
      <Button variant="outline" size="sm" asChild>
        <Link href="/login">Iniciar sesión</Link>
      </Button>
    );
  }

  return (
    <div className="flex items-center gap-2">
      {usuario.rol === "admin" ? (
        <Button variant="ghost" size="sm" asChild>
          <Link href="/personal">Personal</Link>
        </Button>
      ) : null}
      <div className="hidden flex-col items-end leading-tight sm:flex">
        <span className="text-sm font-medium">{usuario.nombre}</span>
        <Badge variant="secondary" className="w-fit">
          {nombresRol[usuario.rol]}
        </Badge>
      </div>
      <form action={cerrarSesion}>
        <Button type="submit" variant="ghost" size="sm">
          Cerrar sesión
        </Button>
      </form>
    </div>
  );
}
