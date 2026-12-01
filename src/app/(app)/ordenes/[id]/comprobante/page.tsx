import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftIcon } from "lucide-react";

import { BotonImprimir } from "@/app/(app)/ordenes/[id]/comprobante/boton-imprimir";
import { requireUsuario } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { etiquetaEstado } from "@/config/estados";
import { formatearPesos } from "@/lib/formato";
import type { Database, Tables } from "@/lib/supabase/database.types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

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

function fechaLarga(iso: string): string {
  return new Date(iso).toLocaleDateString("es-AR", { dateStyle: "long" });
}

function describirEquipo(equipo: OrdenComprobante["equipos"]): string {
  if (!equipo) return "—";
  const detalle = [equipo.marca, equipo.modelo].filter(Boolean).join(" ");
  return `${equipo.tipo}${detalle ? ` ${detalle}` : ""} · ${equipo.codigo_interno}`;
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

  await requireUsuario();
  const supabase = await createClient();

  const { data: orden } = await supabase
    .from("ordenes")
    .select(
      "*, equipos(tipo, marca, modelo, numero_serie, codigo_interno), clientes(nombre, telefono, email), presupuestos(id, version, total, respuesta)",
    )
    .eq("id", id)
    .maybeSingle();

  if (!orden) {
    notFound();
  }

  const ultimoPresupuesto = orden.presupuestos?.sort(
    (a, b) => b.version - a.version,
  )[0];

  const titulo =
    tipoComprobante === "ingreso"
      ? "Comprobante de ingreso"
      : "Comprobante de entrega";

  return (
    <div className="flex flex-col gap-6 print:gap-4">
      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <Button variant="ghost" size="sm" className="w-fit" asChild>
          <Link href={`/ordenes/${orden.id}`}>
            <ArrowLeftIcon />
            Volver a la orden
          </Link>
        </Button>
        <div className="ml-auto flex items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link
              href={`/ordenes/${orden.id}/comprobante?tipo=${
                tipoComprobante === "ingreso" ? "entrega" : "ingreso"
              }`}
            >
              {tipoComprobante === "ingreso"
                ? "Ver comprobante de entrega"
                : "Ver comprobante de ingreso"}
            </Link>
          </Button>
          <BotonImprimir />
        </div>
      </div>

      <Card className="mx-auto w-full max-w-2xl print:border-0 print:shadow-none">
        <CardHeader className="text-center">
          <p className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
            RegistroTaller
          </p>
          <CardTitle className="text-2xl">{titulo}</CardTitle>
          <p className="text-lg font-semibold">
            Orden N° {String(orden.numero).padStart(6, "0")}
          </p>
          <Badge variant="secondary" className="mx-auto w-fit">
            {etiquetaEstado(orden.estado)}
          </Badge>
        </CardHeader>
        <CardContent className="flex flex-col gap-6 text-sm">
          <section className="grid gap-1">
            <h2 className="font-semibold">Cliente</h2>
            <p>{orden.clientes?.nombre ?? "—"}</p>
            <p className="text-muted-foreground">
              {orden.clientes?.telefono ?? ""}
              {orden.clientes?.email ? ` · ${orden.clientes.email}` : ""}
            </p>
          </section>

          <section className="grid gap-1">
            <h2 className="font-semibold">Equipo</h2>
            <p>{describirEquipo(orden.equipos)}</p>
            {orden.equipos?.numero_serie ? (
              <p className="text-muted-foreground">
                Número de serie: {orden.equipos.numero_serie}
              </p>
            ) : null}
          </section>

          <section className="grid gap-1">
            <h2 className="font-semibold">Falla reportada</h2>
            <p className="whitespace-pre-wrap">{orden.falla_reportada}</p>
          </section>

          <section className="grid gap-1">
            <h2 className="font-semibold">Accesorios entregados</h2>
            <p className="whitespace-pre-wrap">
              {orden.accesorios || "Sin accesorios informados"}
            </p>
          </section>

          <section className="grid gap-1">
            <h2 className="font-semibold">Estado físico al ingreso</h2>
            <p className="whitespace-pre-wrap">
              {orden.estado_fisico || "Sin observaciones"}
            </p>
          </section>

          {tipoComprobante === "entrega" && orden.diagnostico ? (
            <section className="grid gap-1">
              <h2 className="font-semibold">Trabajo realizado</h2>
              <p className="whitespace-pre-wrap">{orden.diagnostico}</p>
            </section>
          ) : null}

          {tipoComprobante === "entrega" && ultimoPresupuesto ? (
            <section className="grid gap-1">
              <h2 className="font-semibold">Presupuesto</h2>
              <p>
                Versión {ultimoPresupuesto.version} ·{" "}
                {formatearPesos(ultimoPresupuesto.total)}
                {ultimoPresupuesto.respuesta === "aprobado"
                  ? " (aprobado por el cliente)"
                  : ""}
              </p>
            </section>
          ) : null}

          <section className="grid gap-1">
            <h2 className="font-semibold">Fechas</h2>
            <p>Ingreso: {fechaLarga(orden.creado_en)}</p>
            {orden.retirada_en ? (
              <p>Retiro: {fechaLarga(orden.retirada_en)}</p>
            ) : null}
          </section>

          <section className="mt-8 grid grid-cols-2 gap-8">
            <div className="border-t pt-2 text-center text-muted-foreground">
              Firma del cliente
            </div>
            <div className="border-t pt-2 text-center text-muted-foreground">
              Firma del taller
            </div>
          </section>
        </CardContent>
      </Card>
    </div>
  );
}
