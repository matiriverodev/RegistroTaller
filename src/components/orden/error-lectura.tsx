"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";

export function ErrorLectura({ recurso }: { recurso: string }) {
  const router = useRouter();
  const [pendiente, iniciar] = useTransition();
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-3 rounded-lg border p-4 text-sm"
    >
      No se pudo cargar {recurso}.
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={pendiente}
        onClick={() => iniciar(() => router.refresh())}
      >
        {pendiente ? "Cargando…" : "Reintentar"}
      </Button>
    </div>
  );
}
