import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftIcon } from "lucide-react";

import { Seccion } from "@/components/orden/seccion";
import { requireUsuario } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  etiquetaEstado,
  varianteEstado,
  type EstadoOrden,
} from "@/config/estados";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

type OrdenResumen = {
  id: string;
  numero: number;
  estado: EstadoOrden;
  falla_reportada: string;
  creado_en: string;
  retirada_en: string | null;
};

export async function generateMetadata({
  params,
}: PageProps<"/equipos/[id]">): Promise<Metadata> {
  const { id } = await params;
  return { title: `Equipo ${id.slice(0, 8)}` };
}

export default async function EquipoPage({
  params,
}: PageProps<"/equipos/[id]">) {
  const { id } = await params;
  await requireUsuario();
  const supabase = await createClient();

  const { data: equipo } = await supabase
    .from("equipos")
    .select("*, clientes(id, nombre, telefono, email)")
    .eq("id", id)
    .maybeSingle();

  if (!equipo) {
    notFound();
  }

  const { data: ordenes } = await supabase
    .from("ordenes")
    .select("id, numero, estado, falla_reportada, creado_en, retirada_en")
    .eq("equipo_id", equipo.id)
    .order("numero", { ascending: false });

  const lista = (ordenes ?? []) as OrdenResumen[];
  const detalle = [equipo.marca, equipo.modelo].filter(Boolean).join(" ");

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        <Button variant="ghost" size="sm" className="w-fit" asChild>
          <Link href="/">
            <ArrowLeftIcon />
            Órdenes
          </Link>
        </Button>
        <div>
          <h1 className="font-mono text-4xl font-semibold tracking-tight">
            {equipo.codigo_interno}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {equipo.tipo}
            {detalle ? ` ${detalle}` : ""}
          </p>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-2">
        <Seccion titulo="Datos del equipo">
          <div className="flex flex-col gap-1 text-sm">
            <p className="font-medium">{equipo.tipo}</p>
            <p className="text-muted-foreground">{detalle || "—"}</p>
            {equipo.numero_serie ? (
              <p className="font-mono text-xs text-muted-foreground">
                Serie: {equipo.numero_serie}
              </p>
            ) : null}
            <p className="font-mono text-xs text-muted-foreground">
              Código interno: {equipo.codigo_interno}
            </p>
          </div>
        </Seccion>

        <Seccion titulo="Cliente">
          <div className="flex flex-col gap-1 text-sm">
            <p className="font-medium">{equipo.clientes?.nombre ?? "—"}</p>
            <p className="text-muted-foreground">
              {equipo.clientes?.telefono ?? ""}
            </p>
            {equipo.clientes?.email ? (
              <p className="text-muted-foreground">{equipo.clientes.email}</p>
            ) : null}
          </div>
        </Seccion>
      </div>

      <Seccion titulo="Historial de órdenes">
        {lista.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Este equipo todavía no tiene órdenes registradas.
          </p>
        ) : (
          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs text-muted-foreground">
                      <th className="px-4 py-3 font-medium">N°</th>
                      <th className="px-4 py-3 font-medium">Falla reportada</th>
                      <th className="px-4 py-3 font-medium">Estado</th>
                      <th className="px-4 py-3 font-medium">Ingreso</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lista.map((orden) => (
                      <tr
                        key={orden.id}
                        className="relative border-b transition-colors last:border-0 hover:bg-muted/50"
                      >
                        <td className="px-4 py-3">
                          <Link
                            href={`/ordenes/${orden.id}`}
                            className="font-mono text-base font-semibold underline-offset-4 after:absolute after:inset-0 after:content-[''] hover:underline focus-visible:underline"
                          >
                            {String(orden.numero).padStart(6, "0")}
                          </Link>
                        </td>
                        <td className="max-w-64 truncate px-4 py-3">
                          {orden.falla_reportada}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={varianteEstado(orden.estado)}>
                            {etiquetaEstado(orden.estado)}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {new Date(orden.creado_en).toLocaleDateString(
                            "es-AR",
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}
      </Seccion>
    </div>
  );
}
