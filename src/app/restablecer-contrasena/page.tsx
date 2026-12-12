import type { Metadata } from "next";

import { AuthShell } from "@/components/auth/auth-shell";
import { RestablecerForm } from "@/components/auth/restablecer-form";

export const metadata: Metadata = {
  title: "Crear contraseña",
};

export default function RestablecerContrasenaPage() {
  return (
    <AuthShell
      titulo="Creá tu contraseña"
      descripcion="Es la que vas a usar para iniciar sesión en la app."
    >
      <RestablecerForm />
    </AuthShell>
  );
}
