import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { listarCuentas } from "@/lib/personal";
import { ErrorLectura } from "@/components/orden/error-lectura";
import { requireUsuario } from "@/lib/auth";
import { nombresRol } from "@/config/roles";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { InvitarForm } from "./invitar-form";
import { FilaPersonal } from "./fila-personal";

export const metadata: Metadata = {
  title: "Personal",
};

export default async function PersonalPage() {
  const usuario = await requireUsuario();
  if (usuario.rol !== "admin") {
    redirect("/");
  }

  const admin = createAdminClient();
  const [{ data: perfiles, error }, cuentas] = await Promise.all([
    admin.from("perfiles").select("id, nombre, rol, activo").order("nombre"),
    listarCuentas(admin),
  ]);

  if (error) {
    throw new Error("No se pudo cargar el personal");
  }

  const emailsPorId = new Map(cuentas?.map((u) => [u.id, u.email]));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Personal</h1>
        <p className="text-sm text-muted-foreground">
          Invitá gente al taller y administrá sus roles y accesos.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Invitar personal</CardTitle>
          <CardDescription>
            Si la invitación ya se envió y falta el perfil, repetí los datos
            para completarlo sin reenviar el correo.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <InvitarForm />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Usuarios</CardTitle>
          <CardDescription>
            Un usuario desactivado no puede iniciar sesión ni operar en la app.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!cuentas && (
            <ErrorLectura recurso="la lista de correos del personal" />
          )}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="py-2 pr-4 font-medium">Nombre</th>
                  <th className="py-2 pr-4 font-medium">Email</th>
                  <th className="py-2 pr-4 font-medium">Rol</th>
                  <th className="py-2 pr-4 font-medium">Estado</th>
                  <th className="py-2 font-medium">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {(perfiles ?? []).map((perfil) => (
                  <FilaPersonal
                    key={perfil.id}
                    id={perfil.id}
                    nombre={perfil.nombre}
                    email={
                      cuentas
                        ? (emailsPorId.get(perfil.id) ?? "—")
                        : "No disponible"
                    }
                    rol={perfil.rol}
                    activo={perfil.activo}
                    esPropio={perfil.id === usuario.id}
                    nombresRol={nombresRol}
                  />
                ))}
              </tbody>
            </table>
            {(perfiles ?? []).length === 0 ? (
              <p className="py-4 text-center text-sm text-muted-foreground">
                Todavía no hay usuarios.
              </p>
            ) : null}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
