import { FiltroTecnico } from "@/components/orden/filtro-tecnico";
import { filtroTecnico, listarTecnicos } from "@/lib/tecnicos";
import { fecha } from "@/lib/formato";
import { ErrorLectura } from "@/components/orden/error-lectura";
import { Paginacion } from "@/components/orden/paginacion";
import {
  paginaValida,
  registrarErrorLectura,
  TAMANO_PAGINA,
} from "@/lib/lecturas";
import Link from "next/link";
import { SearchIcon, ClipboardListIcon, PlusIcon } from "lucide-react";

import { requireUsuario } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  estadosOrden,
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

type OrdenConRelaciones = Pick<
  Tables<"ordenes">,
  "id" | "numero" | "estado" | "creado_en"
> & {
  equipos: Pick<
    Tables<"equipos">,
    "tipo" | "marca" | "modelo" | "codigo_interno"
  > | null;
  clientes: Pick<Tables<"clientes">, "nombre" | "telefono"> | null;
};

function describirEquipo(orden: OrdenConRelaciones): string {
  const equipo = orden.equipos;
  if (!equipo) return "—";
  const detalle = [equipo.marca, equipo.modelo].filter(Boolean).join(" ");
  return `${equipo.tipo}${detalle ? ` ${detalle}` : ""}`;
}

export async function ListadoOrdenes({ searchParams }: PageProps<"/">) {
  const usuario = await requireUsuario();
  const params = await searchParams;
  const q = (typeof params.q === "string" ? params.q : "").trim();
  const tecnico = filtroTecnico(params.tecnico);
  const abiertas = params.abiertas === "1";
  const estado =
    typeof params.estado === "string" && esEstadoOrden(params.estado)
      ? params.estado
      : "";

  const puedeIngresar = usuario.rol === "recepcion" || usuario.rol === "admin";

  const supabase = await createClient();
  const pagina = paginaValida(params.pagina);
  const inicio = (pagina - 1) * TAMANO_PAGINA;
  // Una fila extra permite mostrar Siguiente sin contar todas las coincidencias.
  const [{ data, error }, opciones] = await Promise.all([
    supabase
      .rpc("buscar_ordenes_tecnico", {
        p_filtro: tecnico,
        p_abiertas: abiertas,
        p_texto: q,
        p_estado: estado || undefined,
      })
      .select(
        "id, numero, estado, creado_en, equipos(tipo, marca, modelo, codigo_interno), clientes(nombre, telefono)",
      )
      .order("numero", { ascending: false })
      .range(inicio, inicio + TAMANO_PAGINA),
    listarTecnicos(tecnico),
  ]);
  const fallo = error && error.code !== "PGRST103";
  if (fallo) registrarErrorLectura("listado de órdenes", error);
  const visibles = (data ?? []).slice(0, TAMANO_PAGINA);
  const responsables = visibles.length
    ? await supabase
        .from("responsables_ordenes")
        .select("orden_id,nombre,abierta,reasignar")
        .in(
          "orden_id",
          visibles.map((o) => o.id),
        )
    : { data: [], error: null };
  if (responsables.error)
    registrarErrorLectura("responsables del listado", responsables.error);
  const asignaciones = new Map(responsables.data?.map((r) => [r.orden_id, r]));
  const filtros: Record<string, string> = {};
  if (q) filtros.q = q;
  if (estado) filtros.estado = estado;
  if (tecnico) filtros.tecnico = tecnico;
  if (abiertas) filtros.abiertas = "1";
  const hayFiltros = Object.keys(filtros).length > 0;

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
          <div className="flex flex-wrap gap-2">
            {usuario.rol === "admin" && (
              <Button asChild variant="outline">
                <Link href="/panel">Panel de actividad</Link>
              </Button>
            )}
            <Button variant="outline" asChild>
              <Link href="/cobros">Cobros</Link>
            </Button>
            {usuario.rol === "admin" && (
              <Button variant="outline" asChild>
                <Link href="/caja">Cierre diario</Link>
              </Button>
            )}
            <Button asChild>
              <Link href="/ordenes/nueva">
                <PlusIcon />
                Nueva orden
              </Link>
            </Button>
          </div>
        ) : null}
      </div>

      <form
        method="get"
        className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center"
      >
        <div className="relative min-w-48 flex-1">
          <SearchIcon className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            name="q"
            aria-label="Buscar órdenes"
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
          {estadosOrden.map(({ valor, etiqueta }) => (
            <option key={valor} value={valor}>
              {etiqueta}
            </option>
          ))}
        </select>
        {opciones && (
          <FiltroTecnico
            valor={tecnico}
            opciones={opciones}
            propias={usuario.rol !== "recepcion"}
          />
        )}
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="abiertas"
            value="1"
            defaultChecked={abiertas}
          />
          Solo abiertas
        </label>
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

      {(!opciones || responsables.error) && (
        <ErrorLectura recurso="los responsables" />
      )}
      {fallo ? (
        <ErrorLectura recurso="el listado de órdenes" />
      ) : pagina > 1 && !visibles.length ? (
        <p>
          Esta página no tiene órdenes.{" "}
          <Link className="underline" href={{ pathname: "/", query: filtros }}>
            Volver a la primera página
          </Link>
        </p>
      ) : visibles.length === 0 ? (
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
                  {visibles.map((orden) => {
                    const responsable = asignaciones.get(orden.id);
                    return (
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
                          {responsable && (
                            <div className="mt-1 text-xs wrap-anywhere text-muted-foreground">
                              {responsable.nombre ??
                                (responsable.abierta ? "Sin asignar" : "—")}
                              {responsable.abierta && responsable.reasignar && (
                                <span className="block text-destructive">
                                  Por reasignar
                                </span>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {fecha(orden.creado_en)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
      {!fallo && visibles.length > 0 && (
        <Paginacion
          pagina={pagina}
          filtros={filtros}
          siguiente={(data?.length ?? 0) > TAMANO_PAGINA}
        />
      )}
    </div>
  );
}
