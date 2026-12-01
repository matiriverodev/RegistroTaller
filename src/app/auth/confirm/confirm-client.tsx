"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";

// El enlace del email de Supabase redirige acá con los tokens en el fragmento
// (#access_token=...&refresh_token=...&type=invite). El fragmento no llega al
// servidor, así que la sesión se crea del lado del cliente.
export function ConfirmClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();

    async function confirmar() {
      const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      const accessToken = hash.get("access_token");
      const refreshToken = hash.get("refresh_token");
      const tipo = hash.get("type");

      if (accessToken && refreshToken) {
        const { error: errorSesion } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
        if (!errorSesion) {
          router.replace(
            tipo === "invite" || tipo === "recovery"
              ? "/restablecer-contrasena"
              : "/",
          );
          return;
        }
      }

      // Flujo PKCE: la URL trae ?code=... en vez de tokens en el fragmento.
      const code = searchParams.get("code");
      if (code) {
        const { error: errorCodigo } =
          await supabase.auth.exchangeCodeForSession(code);
        if (!errorCodigo) {
          router.replace("/");
          return;
        }
      }

      setError(
        "El enlace no es válido o ya fue usado. Pedile al administrador que te reenvíe la invitación.",
      );
    }

    confirmar();
  }, [router, searchParams]);

  if (error) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
        <Button variant="outline" size="sm" asChild>
          <Link href="/login">Ir a iniciar sesión</Link>
        </Button>
      </div>
    );
  }

  return <p className="text-sm text-muted-foreground">Un momento…</p>;
}
