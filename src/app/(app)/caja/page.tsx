import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUsuario } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatearPesos } from "@/lib/formato";
import { medios } from "@/config/cobros";
import { TALLER } from "@/config/taller";
import { ErrorLectura } from "@/components/orden/error-lectura";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { registrarErrorLectura } from "@/lib/lecturas";

export const metadata = { title: "Cierre diario" };

export default async function Caja({ searchParams }: PageProps<"/caja">) {
  const usuario = await requireUsuario();
  if (usuario.rol !== "admin") redirect("/");
  const { dia } = await searchParams;
  const fecha =
    dia ??
    new Intl.DateTimeFormat("sv-SE", { timeZone: TALLER.zonaHoraria }).format(
      new Date(),
    );
  const valida =
    typeof fecha === "string" &&
    /^[1-9]\d{3}-\d\d-\d\d$/.test(fecha) &&
    Number.isFinite(Date.parse(fecha)) &&
    new Date(fecha).toISOString().startsWith(fecha);
  const supabase = await createClient();
  const { data, error } = valida
    ? await supabase.rpc("cierre_diario", { p_dia: fecha })
    : { data: null, error: null };
  if (error) registrarErrorLectura("cierre diario", error);
  return (
    <div className="space-y-6">
      <Link className="text-sm underline underline-offset-4" href="/">
        Volver a órdenes
      </Link>
      <h1 className="text-2xl font-semibold tracking-tight">Cierre diario</h1>
      <form className="flex flex-wrap items-end gap-3 text-sm">
        <label className="grid gap-1">
          Día del taller (Buenos Aires)
          <Input
            key={String(fecha)}
            type="date"
            name="dia"
            required
            defaultValue={valida ? fecha : ""}
          />
        </label>
        <Button>Consultar</Button>
      </form>
      {!valida ? (
        <p role="alert">Elegí una fecha válida.</p>
      ) : error ? (
        <ErrorLectura recurso="el cierre diario" />
      ) : (
        <div className="grid gap-4">
          {data?.map((fila) => (
            <section
              key={fila.medio ?? "total"}
              className="grid gap-2 rounded-lg border p-4 text-sm last:bg-muted sm:grid-cols-4 sm:items-center"
            >
              <h2 className="font-semibold">
                {fila.medio ? medios[fila.medio] : "Total del día"}
              </h2>
              {Object.entries({
                Ingresos: fila.entradas,
                Reversiones: fila.reversiones,
                Neto: fila.neto,
              }).map(([titulo, valor]) => (
                <p
                  key={titulo}
                  className="flex flex-wrap justify-between gap-1 sm:flex-col sm:text-right"
                >
                  <span className="text-muted-foreground">{titulo}</span>
                  <span className="font-mono font-medium wrap-anywhere">
                    {formatearPesos(valor)}
                  </span>
                </p>
              ))}
            </section>
          ))}
          <p className="text-sm text-muted-foreground">
            Se incluyen los medios con movimientos. Cada reversión se descuenta
            el día en que se registra.
          </p>
        </div>
      )}
    </div>
  );
}
