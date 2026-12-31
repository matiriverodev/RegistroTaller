import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Paginacion } from "@/components/orden/paginacion";
import { medios } from "@/config/cobros";
import { fechaHora, formatearPesos } from "@/lib/formato";
import { TAMANO_PAGINA } from "@/lib/lecturas";
import type { Tables } from "@/lib/supabase/database.types";
import { MovimientoForm } from "./movimiento-form";

export function CobrosOrden({
  resumen,
  movimientos,
  pagina,
}: {
  resumen: Tables<"saldos_ordenes">;
  movimientos: Tables<"historial_cobros">[];
  pagina: number;
}) {
  const { acordado, version, saldo, cobrado, orden_id } = resumen;
  return (
    <Card id="cobros" className="scroll-mt-20">
      <CardHeader>
        <CardTitle>Cobros</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5 text-sm">
        <dl className="grid gap-3 sm:grid-cols-3 [&_dd]:font-mono [&_dd]:text-base [&_dd]:break-words [&_dt]:text-muted-foreground">
          <div>
            <dt>
              {acordado === null ? "Presupuesto" : "Aprobado · v" + version}
            </dt>
            <dd>
              {acordado === null ? "Sin aprobar" : formatearPesos(acordado)}
            </dd>
          </div>
          <div>
            <dt>{saldo === null ? "Anticipo" : "Cobrado neto"}</dt>
            <dd>{formatearPesos(cobrado ?? 0)}</dd>
          </div>
          <div>
            <dt>
              {saldo === null
                ? "Sin importe acordado"
                : saldo < 0
                  ? "Saldo a favor del cliente"
                  : saldo === 0
                    ? "Orden saldada"
                    : "Saldo pendiente"}
            </dt>
            <dd className="font-semibold">
              {saldo === null ? "—" : formatearPesos(Math.abs(saldo))}
            </dd>
          </div>
        </dl>
        {saldo === null && (
          <p>
            Podés registrar una seña. Se descontará al aprobar el presupuesto.
          </p>
        )}
        {saldo !== null && saldo < 0 && (
          <p>
            El crédito queda registrado en esta orden. No se descuenta
            automáticamente de otras órdenes.
          </p>
        )}
        <MovimientoForm orden={orden_id} saldo={saldo} />
        <div className="space-y-2 border-t pt-4">
          <h3 className="font-medium">Historial de cobros</h3>
          {!movimientos.length && (
            <p className="text-muted-foreground">
              {pagina === 1
                ? "Todavía no hay movimientos."
                : "No hay movimientos en esta página."}
            </p>
          )}
          <ul className="divide-y">
            {movimientos.slice(0, TAMANO_PAGINA).map((m) => (
              <li key={m.id} className="space-y-1 py-3 wrap-anywhere">
                <div className="flex flex-wrap justify-between gap-2">
                  <span>
                    {m.revierte
                      ? "Reversión"
                      : m.concepto === "sena"
                        ? "Seña"
                        : "Pago"}{" "}
                    · {medios[m.medio]}
                    {m.revertido ? " · Revertido" : ""}
                  </span>
                  <strong className="font-mono">
                    {formatearPesos(m.importe)}
                  </strong>
                </div>
                <p className="text-muted-foreground">
                  {fechaHora(m.fecha)} · {m.nombre}
                </p>
                <p className="font-mono text-xs text-muted-foreground">
                  Ref. {m.id}
                </p>
                {m.revierte ? (
                  <p>
                    {m.motivo} · Revierte{" "}
                    <span className="font-mono text-xs">{m.revierte}</span>
                  </p>
                ) : (
                  !m.revertido && (
                    <details>
                      <summary className="w-fit cursor-pointer py-2 underline underline-offset-4">
                        Revertir cobro
                      </summary>
                      <MovimientoForm
                        orden={orden_id}
                        saldo={saldo}
                        revierte={m.id}
                      />
                    </details>
                  )
                )}
              </li>
            ))}
          </ul>
          <Paginacion
            pagina={pagina}
            siguiente={movimientos.length > TAMANO_PAGINA}
            ancla="#cobros"
          />
        </div>
      </CardContent>
    </Card>
  );
}
