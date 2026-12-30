import { Suspense } from "react";

import { ListadoOrdenes } from "@/components/orden/listado-ordenes";
import { Portada } from "@/components/portada/portada";
import { getUsuarioActual } from "@/lib/auth";

async function Inicio(props: PageProps<"/">) {
  if (await getUsuarioActual()) {
    return <ListadoOrdenes {...props} />;
  }

  return <Portada />;
}

export default function Home(props: PageProps<"/">) {
  return (
    <Suspense fallback={<p role="status">Cargando…</p>}>
      <Inicio {...props} />
    </Suspense>
  );
}
