import Link from "next/link";
import { SearchIcon, ClipboardListIcon, PlusIcon } from "lucide-react";

import { requireUsuario } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  esEstadoOrden,
  etiquetaEstado,
  varianteEstado,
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
import { Input } from "@/components/ui/input";

type OrdenConRelaciones = Tables<"ordenes"> & {
  equipos: Pick<
    Tables<"equipos">,
    "tipo" | "marca" | "modelo" | "numero_serie" | "codigo_interno"
  > | null;
  clientes: Pick<Tables<"clientes">, "nombre" | "telefono"> | null;
};

function describirEquipo(orden: OrdenConRelaciones): string {
  const equipo = orden.equipos;
  if (!equipo) return "—";
  const detalle = [equipo.marca, equipo.modelo].filter(Boolean).join(" ");
  return `${equipo.tipo}${detalle ? ` ${detalle}` : ""}`;
}

function coincide(orden: OrdenConRelaciones, termino: string): boolean {
  if (!termino) return true;
  const eq = orden.equipos;
  const cl = orden.clientes;
  return (
    String(orden.numero) === termino ||
    (eq?.codigo_interno.toLowerCase().includes(termino) ?? false) ||
    (eq?.numero_serie?.toLowerCase().includes(termino) ?? false) ||
    (cl?.nombre.toLowerCase().includes(termino) ?? false) ||
    (cl?.telefono.toLowerCase().includes(termino) ?? false)
  );
}

export default async function OrdenesPage({ searchParams }: PageProps<"/">) {
  const usuario = await requireUsuario();
  const params = await searchParams;
  const q = (typeof params.q === "string" ? params.q : "").trim();
  const estado =
    typeof params.estado === "string" && esEstadoOrden(params.estado)
      ? params.estado
      : "";

  const puedeIngresar = usuario.rol === "recepcion" || usuario.rol === "admin";

  const supabase = await createClient();
  let consulta = supabase
    .from("ordenes")
    .select(
      "*, equipos(tipo, marca, modelo, numero_serie, codigo_interno), clientes(nombre, telefono)",
    )
    .order("numero", { ascending: false });
  if (estado) {
    consulta = consulta.eq("estado", estado);
  }
  const { data: ordenes } = await consulta;

  const termino = q.toLowerCase();
  const visibles = ((ordenes ?? []) as OrdenConRelaciones[]).filter((o) =>
    coincide(o, termino),
  );
  const hayFiltros = q !== "" || estado !== "";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Órdenes</h1>
          <p className="text-sm text-muted-foreground">
            Seguimiento de reparaciones desde el ingreso hasta la entrega.
          </p>
        </div>
        {puedeIngresar ? (
          <Button asChild>
            <Link href="/ordenes/nueva">
              <PlusIcon />
              Nueva orden
            </Link>
          </Button>
        ) : null}
      </div>

      <form method="get" className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <SearchIcon className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            name="q"
            defaultValue={q}
            placeholder="Número de orden, serie, código interno, nombre o teléfono…"
            className="pl-8"
          />
        </div>
        <select
          name="estado"
          defaultValue={estado}
          aria-label="Filtrar por estado"
          className="h-8 rounded-md border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <option value="">Todos los estados</option>
          {(
            [
              "recibida",
              "en_diagnostico",
              "esperando_aprobacion",
              "en_reparacion",
              "esperando_repuesto",
              "lista_para_retirar",
              "entregada",
              "devuelta_sin_reparar",
            ] as const
          ).map((valor) => (
            <option key={valor} value={valor}>
              {etiquetaEstado(valor)}
            </option>
          ))}
        </select>
        <div className="flex gap-2">
          <Button type="submit" variant="secondary">
            Buscar
          </Button>
          {hayFiltros ? (
            <Button variant="ghost" asChild>
              <Link href="/">Limpiar</Link>
            </Button>
          ) : null}
        </div>
      </form>

      {visibles.length === 0 ? (
        <Card>
          <CardHeader className="items-center text-center">
            <ClipboardListIcon className="mx-auto size-10 text-muted-foreground" />
            <CardTitle>
              {hayFiltros
                ? "Ninguna orden coincide con la búsqueda"
                : "Todavía no hay órdenes"}
            </CardTitle>
            <CardDescription>
              {hayFiltros
                ? "Probá con otros datos o quitá los filtros."
                : "Las órdenes que registre recepción aparecen acá."}
            </CardDescription>
          </CardHeader>
          <CardContent />
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="px-4 py-3 font-medium">N°</th>
                    <th className="px-4 py-3 font-medium">Equipo</th>
                    <th className="px-4 py-3 font-medium">Cliente</th>
                    <th className="px-4 py-3 font-medium">Estado</th>
                    <th className="px-4 py-3 font-medium">Ingreso</th>
                  </tr>
                </thead>
                <tbody>
                  {visibles.map((orden) => (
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
                      <td className="px-4 py-3">
                        {describirEquipo(orden)}
                        {orden.equipos ? (
                          <span className="font-mono text-muted-foreground">
                            {" "}
                            · {orden.equipos.codigo_interno}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        <div>{orden.clientes?.nombre ?? "—"}</div>
                        <div className="text-xs text-muted-foreground">
                          {orden.clientes?.telefono ?? ""}
                        </div>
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
          </CardContent>
        </Card>
      )}
    </div>
  );
}
