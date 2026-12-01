import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftIcon } from "lucide-react";

import { AccionesEstado } from "@/app/(app)/ordenes/[id]/acciones-estado";
import { requireUsuario } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  etiquetaEstado,
  varianteEstado,
  type EstadoOrden,
} from "@/config/estados";
import type { Tables } from "@/lib/supabase/database.types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

type OrdenDetalle = Tables<"ordenes"> & {
  equipos: Pick<
    Tables<"equipos">,
    "tipo" | "marca" | "modelo" | "numero_serie" | "codigo_interno"
  > | null;
  clientes: Pick<Tables<"clientes">, "nombre" | "telefono" | "email"> | null;
};

type EventoHistorial = {
  id: number;
  estado_anterior: EstadoOrden | null;
  estado_nuevo: EstadoOrden;
  fecha: string;
  nota: string | null;
  perfiles: { nombre: string } | null;
};

function describirEquipo(equipo: OrdenDetalle["equipos"]): string {
  if (!equipo) return "—";
  const detalle = [equipo.marca, equipo.modelo].filter(Boolean).join(" ");
  return `${equipo.tipo}${detalle ? ` ${detalle}` : ""} · ${equipo.codigo_interno}`;
}

function fechaHora(iso: string): string {
  return new Date(iso).toLocaleString("es-AR", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export async function generateMetadata({
  params,
}: PageProps<"/ordenes/[id]">): Promise<Metadata> {
  const { id } = await params;
  return { title: `Orden ${String(id).slice(0, 8)}` };
}

export default async function OrdenDetallePage({
  params,
}: PageProps<"/ordenes/[id]">) {
  const { id } = await params;
  const usuario = await requireUsuario();
  const supabase = await createClient();

  const { data: orden } = await supabase
    .from("ordenes")
    .select(
      "*, equipos(tipo, marca, modelo, numero_serie, codigo_interno), clientes(nombre, telefono, email)",
    )
    .eq("id", id)
    .maybeSingle();

  if (!orden) {
    notFound();
  }

  const { data: historial } = await supabase
    .from("historial_estados")
    .select("id, estado_anterior, estado_nuevo, fecha, nota, perfiles(nombre)")
    .eq("orden_id", orden.id)
    .order("fecha", { ascending: false });

  const { data: transiciones } = await supabase
    .from("transiciones_estado")
    .select("desde, hacia, rol")
    .eq("desde", orden.estado);

  const eventos = (historial ?? []) as unknown as EventoHistorial[];

  // El administrador puede hacer cualquier transición; el resto solo las de su rol.
  const transicionesVisibles = (transiciones ?? []).filter(
    (t) => usuario.rol === "admin" || t.rol === usuario.rol,
  );

  const cerrada =
    orden.estado === "entregada" || orden.estado === "devuelta_sin_reparar";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <Button variant="ghost" size="sm" className="w-fit" asChild>
          <Link href="/">
            <ArrowLeftIcon />
            Órdenes
          </Link>
        </Button>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">
            Orden {String(orden.numero).padStart(6, "0")}
          </h1>
          <Badge variant={varianteEstado(orden.estado)}>
            {etiquetaEstado(orden.estado)}
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          Ingresada el {fechaHora(orden.creado_en)}
          {orden.retirada_en
            ? ` · Cerrada el ${fechaHora(orden.retirada_en)}`
            : ""}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Cliente</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-1 text-sm">
            <p className="font-medium">{orden.clientes?.nombre ?? "—"}</p>
            <p className="text-muted-foreground">
              {orden.clientes?.telefono ?? ""}
            </p>
            {orden.clientes?.email ? (
              <p className="text-muted-foreground">{orden.clientes.email}</p>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Equipo</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-1 text-sm">
            <p className="font-medium">{describirEquipo(orden.equipos)}</p>
            {orden.equipos?.numero_serie ? (
              <p className="text-muted-foreground">
                Serie: {orden.equipos.numero_serie}
              </p>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Orden de reparación</CardTitle>
          <CardDescription>Datos cargados en la recepción.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 text-sm">
          <div>
            <p className="font-medium">Falla reportada</p>
            <p className="whitespace-pre-wrap text-muted-foreground">
              {orden.falla_reportada}
            </p>
          </div>
          <Separator />
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="font-medium">Accesorios</p>
              <p className="whitespace-pre-wrap text-muted-foreground">
                {orden.accesorios || "—"}
              </p>
            </div>
            <div>
              <p className="font-medium">Estado físico</p>
              <p className="whitespace-pre-wrap text-muted-foreground">
                {orden.estado_fisico || "—"}
              </p>
            </div>
          </div>
          <Separator />
          <div>
            <p className="font-medium">Diagnóstico</p>
            <p className="whitespace-pre-wrap text-muted-foreground">
              {orden.diagnostico || "Todavía no cargado."}
            </p>
          </div>
          <div>
            <p className="font-medium">Pruebas</p>
            <p className="whitespace-pre-wrap text-muted-foreground">
              {orden.pruebas || "Todavía no cargadas."}
            </p>
          </div>
        </CardContent>
      </Card>

      {!cerrada ? (
        <Card>
          <CardHeader>
            <CardTitle>Cambiar estado</CardTitle>
            <CardDescription>
              Solo se muestran las transiciones disponibles para tu rol. La base
              valida los requisitos de cada cambio.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <AccionesEstado
              ordenId={orden.id}
              transiciones={transicionesVisibles.map((t) => ({
                hacia: t.hacia,
                etiqueta: etiquetaEstado(t.hacia),
                variante: varianteEstado(t.hacia),
              }))}
            />
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Historial</CardTitle>
          <CardDescription>
            Todos los cambios de estado de la orden, quién los hizo y cuándo.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {eventos.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Todavía no hay movimientos registrados.
            </p>
          ) : (
            <ol className="flex flex-col gap-4">
              {eventos.map((evento) => (
                <li key={evento.id} className="flex flex-col gap-1 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    {evento.estado_anterior ? (
                      <>
                        <Badge variant="outline">
                          {etiquetaEstado(evento.estado_anterior)}
                        </Badge>
                        <span className="text-muted-foreground">→</span>
                      </>
                    ) : null}
                    <Badge variant={varianteEstado(evento.estado_nuevo)}>
                      {etiquetaEstado(evento.estado_nuevo)}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {fechaHora(evento.fecha)}
                    {evento.perfiles?.nombre
                      ? ` · ${evento.perfiles.nombre}`
                      : ""}
                  </p>
                  {evento.nota ? (
                    <p className="whitespace-pre-wrap text-muted-foreground">
                      {evento.nota}
                    </p>
                  ) : null}
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
