import type { Metadata } from "next";

import { requireUsuario } from "@/lib/auth";
import { nombresRol } from "@/config/roles";
import { RestablecerForm } from "@/components/auth/restablecer-form";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Tu cuenta",
};

export default async function CuentaPage() {
  const usuario = await requireUsuario();

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Tu cuenta</h1>
        <p className="text-sm text-muted-foreground">
          Tus datos de acceso y tu contraseña.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{usuario.nombre}</CardTitle>
          <CardDescription>{usuario.email}</CardDescription>
        </CardHeader>
        <CardContent>
          <Badge variant="secondary">{nombresRol[usuario.rol]}</Badge>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Cambiar contraseña</CardTitle>
          <CardDescription>
            Usá una contraseña de al menos 8 caracteres. La sesión actual sigue
            activa.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <RestablecerForm />
        </CardContent>
      </Card>
    </div>
  );
}
