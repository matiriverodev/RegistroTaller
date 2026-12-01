import Link from "next/link";
import { ClipboardListIcon, PlusIcon } from "lucide-react";

import { requireUsuario } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default async function OrdenesPage() {
  const usuario = await requireUsuario();
  const puedeIngresar = usuario.rol === "recepcion" || usuario.rol === "admin";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Órdenes</h1>
          <p className="text-sm text-muted-foreground">
            Seguimiento de reparaciones desde el ingreso hasta la entrega.
          </p>
        </div>
        {puedeIngresar ? (
          <Button asChild>
            <Link href="/ordenes/nueva">
              <PlusIcon />
              Nueva orden
            </Link>
          </Button>
        ) : null}
      </div>

      <Card>
        <CardHeader className="items-center text-center">
          <ClipboardListIcon className="mx-auto size-10 text-muted-foreground" />
          <CardTitle>Todavía no hay órdenes</CardTitle>
          <CardDescription>
            Cuando recepción registre el ingreso de un equipo, la orden
            aparecerá acá.
          </CardDescription>
        </CardHeader>
        <CardContent />
      </Card>
    </div>
  );
}
