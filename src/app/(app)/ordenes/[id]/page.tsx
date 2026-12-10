import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftIcon } from "lucide-react";

import { AccionesEstado } from "@/app/(app)/ordenes/[id]/acciones-estado";
import { CampoTextoEditor } from "@/app/(app)/ordenes/[id]/campo-texto-editor";
import { DiagnosticoEditor } from "@/app/(app)/ordenes/[id]/diagnostico-editor";
import {
  FotosOrden,
  type FotoOrden,
} from "@/app/(app)/ordenes/[id]/fotos-orden";
import { PresupuestoForm } from "@/app/(app)/ordenes/[id]/presupuesto-form";
import { ResponderPresupuesto } from "@/app/(app)/ordenes/[id]/responder-presupuesto";
import { requireUsuario } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatearPesos } from "@/lib/formato";
import { guardarPruebas } from "@/lib/actions/presupuestos";
import {
  etiquetaEstado,
  varianteEstado,
  type EstadoOrden,
} from "@/config/estados";
import type { Database, Tables } from "@/lib/supabase/database.types";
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
    "id" | "tipo" | "marca" | "modelo" | "numero_serie" | "codigo_interno"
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

type RespuestaPresupuesto =
  Database["public"]["Enums"]["respuesta_presupuesto"];

type PresupuestoConItems = {
  id: string;
  version: number;
  total: number;
  respuesta: RespuestaPresupuesto;
  respondido_en: string | null;
  creado_en: string;
  presupuesto_items: {
    id: string;
    tipo: Database["public"]["Enums"]["tipo_item_presupuesto"];
    descripcion: string;
    cantidad: number;
    precio_unitario: number;
    subtotal: number | null;
  }[];
};

const etiquetaRespuesta: Record<RespuestaPresupuesto, string> = {
  pendiente: "Pendiente",
  aprobado: "Aprobado",
  rechazado: "Rechazado",
};

const varianteRespuesta: Record<
  RespuestaPresupuesto,
  "aprobacion" | "retirada" | "devuelta"
> = {
  pendiente: "aprobacion",
  aprobado: "retirada",
  rechazado: "devuelta",
};

const etiquetaTipoItem: Record<
  Database["public"]["Enums"]["tipo_item_presupuesto"],
  string
> = {
  repuesto: "Repuesto",
  mano_de_obra: "Mano de obra",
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
      "*, equipos(id, tipo, marca, modelo, numero_serie, codigo_interno), clientes(nombre, telefono, email)",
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

  const { data: presupuestos } = await supabase
    .from("presupuestos")
    .select(
      "id, version, total, respuesta, respondido_en, creado_en, presupuesto_items(id, tipo, descripcion, cantidad, precio_unitario, subtotal)",
    )
    .eq("orden_id", orden.id)
    .order("version", { ascending: false });

  const { data: otrasOrdenes } = orden.equipo_id
    ? await supabase
        .from("ordenes")
        .select("id, numero, estado, creado_en")
        .eq("equipo_id", orden.equipo_id)
        .neq("id", orden.id)
        .order("numero", { ascending: false })
    : { data: null };

  const { data: fotos } = await supabase
    .from("orden_fotos")
    .select("id, ruta, creado_en")
    .eq("orden_id", orden.id)
    .order("creado_en", { ascending: true });

  const rutasFotos = (fotos ?? []).map((f) => f.ruta);
  const { data: urlsFirmadas } =
    rutasFotos.length > 0
      ? await supabase.storage
          .from("orden-fotos")
          .createSignedUrls(rutasFotos, 3600)
      : { data: [] };

  const fotosConUrl: FotoOrden[] = (fotos ?? []).map((foto, i) => ({
    id: foto.id,
    ruta: foto.ruta,
    creado_en: foto.creado_en,
    url: urlsFirmadas?.[i]?.signedUrl ?? "",
  }));

  const eventos = (historial ?? []) as unknown as EventoHistorial[];
  const listaPresupuestos = (presupuestos ??
    []) as unknown as PresupuestoConItems[];
  const ultimoPresupuesto = listaPresupuestos[0] ?? null;

  // El administrador puede hacer cualquier transición; el resto solo las de su rol.
  const transicionesVisibles = (transiciones ?? []).filter(
    (t) => usuario.rol === "admin" || t.rol === usuario.rol,
  );

  const cerrada =
    orden.estado === "entregada" || orden.estado === "devuelta_sin_reparar";
  const esTecnico = usuario.rol === "tecnico" || usuario.rol === "admin";
  const esRecepcion = usuario.rol === "recepcion" || usuario.rol === "admin";
  const puedeEditarTecnico = esTecnico && !cerrada;
  const puedePresupuestar =
    esTecnico &&
    (orden.estado === "en_diagnostico" ||
      orden.estado === "esperando_aprobacion");
  const puedeResponder =
    esRecepcion &&
    orden.estado === "esperando_aprobacion" &&
    ultimoPresupuesto?.respuesta === "pendiente";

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
          <div className="ml-auto flex gap-2 print:hidden">
            <Button variant="outline" size="sm" asChild>
              <Link href={`/ordenes/${orden.id}/comprobante?tipo=ingreso`}>
                Comprobante de ingreso
              </Link>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link href={`/ordenes/${orden.id}/comprobante?tipo=entrega`}>
                Comprobante de entrega
              </Link>
            </Button>
          </div>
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
            {orden.equipos ? (
              <p>
                <Link
                  href={`/equipos/${orden.equipos.id}`}
                  className="text-sm text-primary underline-offset-4 hover:underline"
                >
                  Ver historial del equipo
                </Link>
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
            <DiagnosticoEditor
              ordenId={orden.id}
              diagnostico={orden.diagnostico}
              editable={puedeEditarTecnico}
            />
          </div>
          <div>
            <p className="font-medium">Pruebas</p>
            <CampoTextoEditor
              ordenId={orden.id}
              campo="pruebas"
              valor={orden.pruebas}
              editable={puedeEditarTecnico}
              placeholder="Qué se probó y con qué resultado…"
              etiquetaEditar="Editar pruebas"
              etiquetaGuardar="Guardar"
              accion={guardarPruebas}
            />
          </div>
        </CardContent>
      </Card>

      {listaPresupuestos.length > 0 || puedePresupuestar ? (
        <Card>
          <CardHeader>
            <CardTitle>Presupuestos</CardTitle>
            <CardDescription>
              Versiones del presupuesto con los ítems de repuestos y mano de
              obra.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-6">
            {listaPresupuestos.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Todavía no hay presupuestos cargados.
              </p>
            ) : (
              listaPresupuestos.map((presupuesto) => (
                <div
                  key={presupuesto.id}
                  className="flex flex-col gap-3 rounded-lg border p-4"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium">Versión {presupuesto.version}</p>
                    <Badge variant={varianteRespuesta[presupuesto.respuesta]}>
                      {etiquetaRespuesta[presupuesto.respuesta]}
                    </Badge>
                    <span className="ml-auto text-sm font-medium">
                      {formatearPesos(presupuesto.total)}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Creado el {fechaHora(presupuesto.creado_en)}
                    {presupuesto.respondido_en
                      ? ` · Respondido el ${fechaHora(presupuesto.respondido_en)}`
                      : ""}
                  </p>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b text-left text-muted-foreground">
                          <th className="py-2 pr-4 font-medium">Tipo</th>
                          <th className="py-2 pr-4 font-medium">Descripción</th>
                          <th className="py-2 pr-4 text-right font-medium">
                            Cant.
                          </th>
                          <th className="py-2 pr-4 text-right font-medium">
                            Precio
                          </th>
                          <th className="py-2 text-right font-medium">
                            Subtotal
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {presupuesto.presupuesto_items.map((item) => (
                          <tr key={item.id} className="border-b last:border-0">
                            <td className="py-2 pr-4 text-muted-foreground">
                              {etiquetaTipoItem[item.tipo]}
                            </td>
                            <td className="py-2 pr-4">{item.descripcion}</td>
                            <td className="py-2 pr-4 text-right">
                              {item.cantidad}
                            </td>
                            <td className="py-2 pr-4 text-right">
                              {formatearPesos(item.precio_unitario)}
                            </td>
                            <td className="py-2 text-right">
                              {formatearPesos(item.subtotal ?? 0)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {puedeResponder &&
                  presupuesto.id === ultimoPresupuesto?.id ? (
                    <ResponderPresupuesto presupuestoId={presupuesto.id} />
                  ) : null}
                </div>
              ))
            )}
            {puedePresupuestar ? <PresupuestoForm ordenId={orden.id} /> : null}
          </CardContent>
        </Card>
      ) : null}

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

      {fotosConUrl.length > 0 || esRecepcion ? (
        <Card>
          <CardHeader>
            <CardTitle>Fotos</CardTitle>
            <CardDescription>
              Registro visual del estado del equipo al ingreso.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FotosOrden
              ordenId={orden.id}
              fotos={fotosConUrl}
              editable={esRecepcion && !cerrada}
            />
          </CardContent>
        </Card>
      ) : null}

      {otrasOrdenes && otrasOrdenes.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Otras órdenes de este equipo</CardTitle>
            <CardDescription>
              Reparaciones anteriores del mismo equipo.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {otrasOrdenes.map((otra) => (
              <div key={otra.id} className="flex items-center gap-3 text-sm">
                <Link
                  href={`/ordenes/${otra.id}`}
                  className="font-mono underline-offset-4 hover:underline"
                >
                  {String(otra.numero).padStart(6, "0")}
                </Link>
                <Badge variant={varianteEstado(otra.estado)}>
                  {etiquetaEstado(otra.estado)}
                </Badge>
                <span className="text-muted-foreground">
                  {new Date(otra.creado_en).toLocaleDateString("es-AR")}
                </span>
              </div>
            ))}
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
                        <Badge variant={varianteEstado(evento.estado_anterior)}>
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
