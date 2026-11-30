import { Suspense, type ReactNode } from "react";

import { requireUsuario } from "@/lib/auth";

// Verifica la sesión antes de renderizar el contenido protegido.
// Todo lo que cuelgue de este layout exige iniciar sesión.
async function ContenidoProtegido({ children }: { children: ReactNode }) {
  await requireUsuario();
  return children;
}

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={null}>
      <ContenidoProtegido>{children}</ContenidoProtegido>
    </Suspense>
  );
}
