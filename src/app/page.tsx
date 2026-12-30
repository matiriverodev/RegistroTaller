import type { Metadata } from "next";
import { Suspense } from "react";

import { ListadoOrdenes } from "@/components/orden/listado-ordenes";
import { Portada } from "@/components/portada/portada";
import { getUsuarioActual } from "@/lib/auth";
import { appUrl } from "@/lib/supabase/env";

export async function generateMetadata(): Promise<Metadata> {
  if (await getUsuarioActual()) {
    return {
      title: { absolute: "Órdenes | RegistroTaller" },
      robots: { index: false, follow: false },
    };
  }

  const url = new URL("/", appUrl());
  const titulo = "Gestión de reparaciones para talleres | RegistroTaller";
  const descripcion =
    "Organizá las órdenes de tu taller de electrónica e informática. Compartí diagnósticos, presupuestos, fotos y pruebas desde el ingreso hasta la entrega.";

  return {
    title: { absolute: titulo },
    description: descripcion,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      locale: "es_AR",
      siteName: "RegistroTaller",
      title: titulo,
      description: descripcion,
      url,
      images: [
        {
          url: new URL("/registro-taller.png", url),
          width: 1200,
          height: 630,
          alt: "RegistroTaller. Orden de ejemplo de una notebook en reparación.",
        },
      ],
    },
  };
}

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
