import Link from "next/link";
import { Suspense } from "react";

import { ListadoOrdenes } from "@/components/orden/listado-ordenes";
import { Button } from "@/components/ui/button";
import { getUsuarioActual } from "@/lib/auth";

async function Inicio(props: PageProps<"/">) {
  if (await getUsuarioActual()) {
    return <ListadoOrdenes {...props} />;
  }

  return (
    <section className="max-w-2xl py-12 sm:py-24">
      <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-6xl">
        Cada reparación, bajo control.
      </h1>
      <p className="mt-6 max-w-xl text-lg text-pretty text-muted-foreground">
        Gestioná las reparaciones de tu taller desde el ingreso del equipo hasta
        su entrega. Compartí diagnósticos, presupuestos y avances con tu equipo
        en una sola orden.
      </p>
      <Button asChild size="lg" className="mt-8 h-11 px-6">
        <Link href="/login">Iniciar sesión</Link>
      </Button>
    </section>
  );
}

export default function Home(props: PageProps<"/">) {
  return (
    <Suspense fallback={<p role="status">Cargando…</p>}>
      <Inicio {...props} />
    </Suspense>
  );
}
