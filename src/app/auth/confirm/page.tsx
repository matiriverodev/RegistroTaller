import type { Metadata } from "next";
import { Suspense } from "react";

import { AuthShell } from "@/components/auth/auth-shell";
import { ConfirmClient } from "./confirm-client";

export const metadata: Metadata = {
  title: "Confirmar email",
};

export default function ConfirmPage() {
  return (
    <AuthShell
      titulo="Confirmando tu email…"
      descripcion="Estamos verificando el enlace del correo."
    >
      <Suspense fallback={null}>
        <ConfirmClient />
      </Suspense>
    </AuthShell>
  );
}
