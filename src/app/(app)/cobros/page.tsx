import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUsuario } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatearPesos } from "@/lib/formato";
import { etiquetaEstado } from "@/config/estados";
import { ErrorLectura } from "@/components/orden/error-lectura";
import { Paginacion } from "@/components/orden/paginacion";
import { Button } from "@/components/ui/button";
import {
  paginaValida,
  registrarErrorLectura,
  TAMANO_PAGINA,
} from "@/lib/lecturas";

export const metadata = { title: "Cobros" };
const grupos = {
  pendientes: "Pendientes",
  favor: "A favor del cliente",
  sin_acuerdo: "Sin importe acordado",
  saldadas: "Saldadas",
};

export default async function Cobros({ searchParams }: PageProps<"/cobros">) {
  const usuario = await requireUsuario();
  if (usuario.rol === "tecnico") redirect("/");
  const params = await searchParams;
  const grupo =
    typeof params.grupo === "string" && Object.hasOwn(grupos, params.grupo)
      ? params.grupo
      : "pendientes";
  const pagina = paginaValida(params.pagina);
  const inicio = (pagina - 1) * TAMANO_PAGINA;
  const supabase = await createClient();
  const consulta = supabase.from("saldos_ordenes").select("*");
  switch (grupo) {
    case "pendientes":
      consulta.gt("saldo", 0);
      break;
    case "favor":
      consulta.lt("saldo", 0);
      break;
    case "sin_acuerdo":
      consulta.is("saldo", null);
      break;
    case "saldadas":
      consulta.eq("saldo", 0);
      break;
  }
  const { data, error } = await consulta
    .order("numero", { ascending: false })
    .range(inicio, inicio + TAMANO_PAGINA);
  const fallo = error && error.code !== "PGRST103";
  if (fallo) registrarErrorLectura("saldos", error);
  return (
    <div className="space-y-6">
      <Link className="text-sm underline underline-offset-4" href="/">
        Volver a órdenes
      </Link>
      <h1 className="text-2xl font-semibold tracking-tight">Cobros</h1>
      <nav aria-label="Saldos por orden" className="flex flex-wrap gap-2">
        {Object.entries(grupos).map(([clave, nombre]) => (
          <Button
            key={clave}
            variant={grupo === clave ? "default" : "outline"}
            asChild
          >
            <Link
              aria-current={grupo === clave ? "page" : undefined}
              href={"/cobros?grupo=" + clave}
            >
              {nombre}
            </Link>
          </Button>
        ))}
      </nav>
      {fallo ? (
        <ErrorLectura recurso="los saldos" />
      ) : (
        <>
          {!data?.length && <p>No hay órdenes en esta página.</p>}
          <ul className="divide-y">
            {data?.slice(0, TAMANO_PAGINA).map((o) => (
              <li key={o.orden_id}>
                <Link
                  href={"/ordenes/" + o.orden_id + "#cobros"}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-md p-3 text-sm wrap-anywhere hover:bg-muted"
                >
                  <span>
                    <span className="font-mono font-medium underline underline-offset-4">
                      OT {String(o.numero).padStart(6, "0")}
                    </span>{" "}
                    · {o.cliente}
                    <span className="block text-muted-foreground">
                      {etiquetaEstado(o.estado)}
                    </span>
                  </span>
                  <span>
                    {o.saldo === null
                      ? "Anticipo"
                      : o.saldo < 0
                        ? "A favor"
                        : o.saldo === 0
                          ? "Saldada"
                          : "Pendiente"}{" "}
                    <strong className="font-mono">
                      {formatearPesos(Math.abs(o.saldo ?? o.cobrado ?? 0))}
                    </strong>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <Paginacion
            pagina={pagina}
            siguiente={(data?.length ?? 0) > TAMANO_PAGINA}
            filtros={{ grupo }}
          />
        </>
      )}
    </div>
  );
}
