import Link from "next/link";
import { Seccion } from "@/components/orden/seccion";
import { ErrorLectura } from "@/components/orden/error-lectura";
import { createClient } from "@/lib/supabase/server";
import { fechaHora } from "@/lib/formato";
import { listarTecnicos } from "@/lib/tecnicos";
import { registrarErrorLectura, TAMANO_PAGINA } from "@/lib/lecturas";
import { AsignarForm } from "./asignar-form";

export async function Responsable({
  orden,
  gestiona,
  cerrada,
  pagina,
  recibida,
}: {
  orden: string;
  gestiona: boolean;
  cerrada: boolean;
  pagina: number;
  recibida: boolean;
}) {
  const supabase = await createClient();
  const inicio = (pagina - 1) * TAMANO_PAGINA;
  const [actual, historial, tecnicos] = await Promise.all([
    supabase
      .from("responsables_ordenes")
      .select("*")
      .eq("orden_id", orden)
      .single(),
    supabase
      .from("asignaciones")
      .select(
        "id,fecha,autor_id:autor,tecnico_id:tecnico,autor:perfiles!asignaciones_autor_fkey(nombre),anterior:perfiles!asignaciones_anterior_fkey(nombre),tecnico:perfiles!asignaciones_tecnico_fkey(nombre)",
      )
      .eq("orden_id", orden)
      .order("id", { ascending: false })
      .range(inicio, inicio + TAMANO_PAGINA),
    gestiona && !cerrada ? listarTecnicos() : undefined,
  ]);
  if (actual.error || historial.error || tecnicos === null) {
    registrarErrorLectura(
      "asignaciones",
      actual.error ?? historial.error ?? {},
    );
    return <ErrorLectura recurso="la asignación de la orden" />;
  }
  const a = actual.data;
  return (
    <div id="responsable" className="scroll-mt-20 text-sm wrap-anywhere">
      <Seccion titulo="Responsable técnico">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div aria-live="polite">
            <p className="font-medium">
              {a.nombre ??
                (cerrada ? "Sin asignación registrada" : "Sin asignar")}
            </p>
            {!cerrada && a.reasignar && (
              <p className="text-destructive">
                Por reasignar. El responsable ya no está habilitado.
              </p>
            )}
            {!cerrada && recibida && !a.tecnico && (
              <p className="text-muted-foreground">
                Si sigue sin asignar, quien inicie el diagnóstico quedará a
                cargo.
              </p>
            )}
          </div>
          {!cerrada && (gestiona || !a.tecnico) && (
            <AsignarForm
              key={a.version ?? 0}
              orden={orden}
              version={a.version ?? 0}
              opciones={tecnicos?.filter((t) => t.id !== a.tecnico)}
            />
          )}
        </div>
        {a.version !== null && (
          <details open={pagina > 1}>
            <summary className="w-fit cursor-pointer py-1 underline underline-offset-4">
              Historial de asignaciones
            </summary>
            <ol className="divide-y">
              {historial.data.slice(0, TAMANO_PAGINA).map((h) => (
                <li key={h.id} className="py-2">
                  <span className="font-mono text-xs text-muted-foreground">
                    {fechaHora(h.fecha)}
                  </span>{" "}
                  {h.autor_id === h.tecnico_id ? (
                    <>
                      <strong>{h.tecnico?.nombre}</strong> tomó la orden
                    </>
                  ) : (
                    <>
                      {h.autor?.nombre} asignó la orden a{" "}
                      <strong>{h.tecnico?.nombre}</strong>
                    </>
                  )}
                  {h.anterior && " en reemplazo de " + h.anterior.nombre}.
                </li>
              ))}
            </ol>
            <nav
              className="flex gap-4 underline"
              aria-label="Páginas de asignaciones"
            >
              {pagina > 1 && (
                <Link href={"?asignaciones=" + (pagina - 1) + "#responsable"}>
                  Anterior
                </Link>
              )}
              {historial.data.length > TAMANO_PAGINA && (
                <Link href={"?asignaciones=" + (pagina + 1) + "#responsable"}>
                  Siguiente
                </Link>
              )}
            </nav>
          </details>
        )}
      </Seccion>
    </div>
  );
}
