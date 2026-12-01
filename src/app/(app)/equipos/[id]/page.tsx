import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftIcon } from "lucide-react";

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

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <Button variant="ghost" size="sm" className="w-fit" asChild>
          <Link href="/">
            <ArrowLeftIcon />
            Órdenes
          </Link>
        </Button>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {equipo.codigo_interno}
          </h1>
          <p className="text-sm text-muted-foreground">
            {equipo.tipo}
            {[equipo.marca, equipo.modelo].filter(Boolean).length > 0
              ? ` · ${[equipo.marca, equipo.modelo].filter(Boolean).join(" ")}`
              : ""}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Datos del equipo</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-1 text-sm">
            <p className="font-medium">{equipo.tipo}</p>
            <p className="text-muted-foreground">
              {[equipo.marca, equipo.modelo].filter(Boolean).join(" ") || "—"}
            </p>
            {equipo.numero_serie ? (
              <p className="text-muted-foreground">
                Serie: {equipo.numero_serie}
              </p>
            ) : null}
            <p className="text-muted-foreground">
              Código interno: {equipo.codigo_interno}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Cliente</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-1 text-sm">
            <p className="font-medium">{equipo.clientes?.nombre ?? "—"}</p>
            <p className="text-muted-foreground">
              {equipo.clientes?.telefono ?? ""}
            </p>
            {equipo.clientes?.email ? (
              <p className="text-muted-foreground">{equipo.clientes.email}</p>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Historial de órdenes</CardTitle>
          <CardDescription>
            Todas las órdenes registradas para este equipo.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {lista.length === 0 ? (
            <p className="px-6 pb-6 text-sm text-muted-foreground">
              Este equipo todavía no tiene órdenes.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="px-6 py-3 font-medium">N°</th>
                    <th className="px-4 py-3 font-medium">Falla reportada</th>
                    <th className="px-4 py-3 font-medium">Estado</th>
                    <th className="px-4 py-3 font-medium">Ingreso</th>
                  </tr>
                </thead>
                <tbody>
                  {lista.map((orden) => (
                    <tr key={orden.id} className="border-b last:border-0">
                      <td className="px-6 py-3 font-mono">
                        <Link
                          href={`/ordenes/${orden.id}`}
                          className="underline-offset-4 hover:underline"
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
                        {new Date(orden.creado_en).toLocaleDateString("es-AR")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
