import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftIcon } from "lucide-react";

import { ConsultaQR } from "./consulta-qr";
import { ErrorLectura } from "@/components/orden/error-lectura";
import { esIdValido, registrarErrorLectura } from "@/lib/lecturas";
import { BotonImprimir } from "@/app/(app)/ordenes/[id]/comprobante/boton-imprimir";
import { TALLER } from "@/config/taller";
import { requireUsuario } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { tituloSalida, etiquetaEstado } from "@/config/estados";
import { fechaHora, formatearPesos } from "@/lib/formato";
import type { Database, Tables } from "@/lib/supabase/database.types";
import { Button } from "@/components/ui/button";

type TipoComprobante = "ingreso" | "entrega";

type OrdenComprobante = Tables<"ordenes"> & {
  equipos: Pick<
    Tables<"equipos">,
    "tipo" | "marca" | "modelo" | "numero_serie" | "codigo_interno"
  > | null;
  clientes: Pick<Tables<"clientes">, "nombre" | "telefono" | "email"> | null;
  presupuestos: {
    id: string;
    version: number;
    total: number;
    respuesta: Database["public"]["Enums"]["respuesta_presupuesto"];
  }[];
};

function describirEquipo(equipo: OrdenComprobante["equipos"]): string {
  if (!equipo) return "—";
  const detalle = [equipo.marca, equipo.modelo].filter(Boolean).join(" ");
  return `${equipo.tipo}${detalle ? ` ${detalle}` : ""} · ${equipo.codigo_interno}`;
}

// Documento "papel": fondo blanco y texto neutro siempre, incluso con el
// tema oscuro activo, porque se imprime.
function Dato({
  etiqueta,
  children,
}: {
  etiqueta: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-0.5">
      <h2 className="text-xs font-medium text-neutral-500">{etiqueta}</h2>
      <div className="text-sm wrap-anywhere whitespace-pre-wrap">
        {children}
      </div>
    </div>
  );
}

export async function generateMetadata({
  params,
}: PageProps<"/ordenes/[id]/comprobante">): Promise<Metadata> {
  const { id } = await params;
  return { title: `Comprobante ${id.slice(0, 8)}` };
}

export default async function ComprobantePage({
  params,
  searchParams,
}: PageProps<"/ordenes/[id]/comprobante">) {
  const { id } = await params;
  const { tipo } = await searchParams;
  const tipoComprobante: TipoComprobante =
    tipo === "entrega" ? "entrega" : "ingreso";

  const { rol } = await requireUsuario();
  if (!esIdValido(id)) notFound();
  const supabase = await createClient();

  const { data: orden, error } = await supabase
    .from("ordenes")
    .select(
      "*, equipos(tipo, marca, modelo, numero_serie, codigo_interno), clientes(nombre, telefono, email), presupuestos(id, version, total, respuesta)",
    )
    .eq("id", id)
    .maybeSingle();

  if (error) {
    registrarErrorLectura("comprobante", error);
    return <ErrorLectura recurso="el comprobante" />;
  }
  if (!orden) {
    notFound();
  }

  const gestionaQR =
    tipoComprobante === "ingreso" && (rol === "admin" || rol === "recepcion");
  const qr = gestionaQR
    ? await supabase
        .from("enlaces_qr")
        .select("id")
        .eq("orden_id", id)
        .is("revocado_en", null)
        .maybeSingle()
    : null;
  const cerrada =
    orden.estado === "entregada" || orden.estado === "devuelta_sin_reparar";

  const ultimoPresupuesto = orden.presupuestos?.sort(
    (a, b) => b.version - a.version,
  )[0];

  const borrador =
    tipoComprobante === "entrega" &&
    orden.estado !== "entregada" &&
    orden.estado !== "devuelta_sin_reparar";
  const titulo =
    tipoComprobante === "ingreso"
      ? "Comprobante de ingreso"
      : tituloSalida(orden.estado);

  return (
    <div className="flex flex-col gap-6 print:gap-4">
      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <Button variant="ghost" size="sm" className="w-fit" asChild>
          <Link href={`/ordenes/${orden.id}`}>
            <ArrowLeftIcon />
            Volver a la orden
          </Link>
        </Button>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link
              href={`/ordenes/${orden.id}/comprobante?tipo=${
                tipoComprobante === "ingreso" ? "entrega" : "ingreso"
              }`}
            >
              {tipoComprobante === "ingreso"
                ? tituloSalida(orden.estado)
                : "Ver comprobante de ingreso"}
            </Link>
          </Button>
          <BotonImprimir />
        </div>
      </div>

      <article className="mx-auto w-full max-w-2xl rounded-xl border border-neutral-200 bg-white p-6 text-neutral-900 sm:p-8 print:rounded-none print:border-0 print:p-0">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-neutral-200 pb-5 sm:flex-nowrap print:flex-nowrap">
          <div className="flex flex-col gap-1">
            <h1 className="font-mono text-4xl font-semibold tracking-tight">
              OT {String(orden.numero).padStart(6, "0")}
            </h1>
            <p className="text-sm font-semibold">{titulo}</p>
            <p className="text-xs text-neutral-500">
              Estado: {etiquetaEstado(orden.estado)}
            </p>
          </div>
          <div className="text-sm sm:text-right print:text-right">
            <p className="font-semibold">{TALLER.nombre}</p>
            <p className="text-neutral-500">{TALLER.subtitulo}</p>
            {TALLER.direccion ? (
              <p className="text-neutral-500">{TALLER.direccion}</p>
            ) : null}
            {TALLER.telefono ? (
              <p className="text-neutral-500">{TALLER.telefono}</p>
            ) : null}
          </div>
        </header>

        <div className="flex flex-col gap-5 pt-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <Dato etiqueta="Cliente">
              <p className="font-medium">{orden.clientes?.nombre ?? "—"}</p>
              <p className="text-neutral-500">
                {orden.clientes?.telefono ?? ""}
                {orden.clientes?.email ? ` · ${orden.clientes.email}` : ""}
              </p>
            </Dato>
            <Dato etiqueta="Equipo">
              <p>{describirEquipo(orden.equipos)}</p>
              {orden.equipos?.numero_serie ? (
                <p className="font-mono text-xs text-neutral-500">
                  Serie: {orden.equipos.numero_serie}
                </p>
              ) : null}
            </Dato>
          </div>

          <Dato etiqueta="Falla reportada">{orden.falla_reportada}</Dato>

          <div className="grid gap-5 sm:grid-cols-2">
            <Dato etiqueta="Accesorios entregados">
              {orden.accesorios || "Sin accesorios informados"}
            </Dato>
            <Dato etiqueta="Estado físico al ingreso">
              {orden.estado_fisico || "Sin observaciones"}
            </Dato>
          </div>

          {tipoComprobante === "entrega" && orden.diagnostico ? (
            <Dato etiqueta="Diagnóstico">{orden.diagnostico}</Dato>
          ) : null}

          {tipoComprobante === "entrega" && orden.pruebas ? (
            <Dato etiqueta="Pruebas realizadas">{orden.pruebas}</Dato>
          ) : null}

          {tipoComprobante === "entrega" && ultimoPresupuesto ? (
            <Dato etiqueta="Presupuesto">
              <p>
                <span className="font-mono">v{ultimoPresupuesto.version}</span>{" "}
                · {ultimoPresupuesto.respuesta}
              </p>
              {ultimoPresupuesto.respuesta === "aprobado" && (
                <p>
                  Importe acordado{" "}
                  <span className="font-mono">
                    {formatearPesos(ultimoPresupuesto.total)}
                  </span>
                </p>
              )}
            </Dato>
          ) : null}

          <div className="grid gap-5 sm:grid-cols-2">
            <Dato etiqueta="Ingreso">
              <span className="font-mono">{fechaHora(orden.creado_en)}</span>
            </Dato>
            {tipoComprobante === "entrega" && orden.retirada_en ? (
              <Dato etiqueta="Retiro">
                <span className="font-mono">
                  {fechaHora(orden.retirada_en)}
                </span>
              </Dato>
            ) : null}
          </div>

          {qr &&
            (qr.error ? (
              <p className="text-sm print:hidden">
                No pudimos verificar el acceso. Podés imprimir sin QR.
              </p>
            ) : (
              <ConsultaQR
                key={orden.id + (qr.data?.id ?? "")}
                orden={orden.id}
                inicial={qr.data?.id ?? null}
                cerrada={cerrada}
              />
            ))}

          {borrador ? (
            <p className="font-semibold">
              Borrador sin validez como constancia de retiro.
            </p>
          ) : (
            <div className="mt-6 grid grid-cols-2 gap-8">
              <div className="border-t border-neutral-300 pt-2 text-center text-xs text-neutral-500">
                Firma del cliente
              </div>
              <div className="border-t border-neutral-300 pt-2 text-center text-xs text-neutral-500">
                Firma del taller
              </div>
            </div>
          )}
        </div>
      </article>
    </div>
  );
}
