import type { Metadata } from "next";

import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Iniciar sesión",
};

export default function LoginPage() {
  return (
    <AuthShell
      titulo="Iniciar sesión"
      descripcion="Ingresá con el email y la contraseña que te asignó el taller."
    >
      <LoginForm />
    </AuthShell>
  );
}
