import { Responsable } from "./responsable";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftIcon, DownloadIcon, PrinterIcon } from "lucide-react";

import { AccionesEstado } from "@/app/(app)/ordenes/[id]/acciones-estado";
import { CampoTextoEditor } from "@/app/(app)/ordenes/[id]/campo-texto-editor";
import { DiagnosticoEditor } from "@/app/(app)/ordenes/[id]/diagnostico-editor";
import {
  FotosOrden,
  type FotoOrden,
} from "@/app/(app)/ordenes/[id]/fotos-orden";
import { PresupuestoForm } from "@/app/(app)/ordenes/[id]/presupuesto-form";
import { ResponderPresupuesto } from "@/app/(app)/ordenes/[id]/responder-presupuesto";
import { ErrorLectura } from "@/components/orden/error-lectura";
import { CobrosOrden } from "./cobros-orden";
import {
  paginaValida,
  TAMANO_PAGINA,
  esIdValido,
  registrarErrorLectura,
} from "@/lib/lecturas";
import { Seccion } from "@/components/orden/seccion";
import { StepperEstados } from "@/components/orden/stepper-estados";
import { requireUsuario } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fecha, fechaHora, formatearPesos } from "@/lib/formato";
import { guardarPruebas } from "@/lib/actions/presupuestos";
import {
  tituloSalida,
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

type OrdenDetalle = Tables<"ordenes"> & {
  equipos: Pick<
    Tables<"equipos">,
    "id" | "tipo" | "marca" | "modelo" | "numero_serie" | "codigo_interno"
  > | null;
  clientes: Pick<Tables<"clientes">, "nombre" | "telefono" | "email"> | null;
  perfiles: { nombre: string } | null;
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
  nota_respuesta: string | null;
  responsable: { nombre: string } | null;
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
  return `${equipo.tipo}${detalle ? ` ${detalle}` : ""}`;
}

const claseBadgeHistorial = "h-4 px-1.5 text-[10px]";

export async function generateMetadata({
  params,
}: PageProps<"/ordenes/[id]">): Promise<Metadata> {
  const { id } = await params;
  return { title: `Orden ${String(id).slice(0, 8)}` };
}

export default async function OrdenDetallePage({
  searchParams,
  params,
}: PageProps<"/ordenes/[id]">) {
  const { id } = await params;
  const usuario = await requireUsuario();
  if (!esIdValido(id)) notFound();
  const supabase = await createClient();

  const { data: orden, error: errorOrden } = await supabase
    .from("ordenes")
    .select(
      "*, equipos(id, tipo, marca, modelo, numero_serie, codigo_interno), clientes(nombre, telefono, email), perfiles(nombre)",
    )
    .eq("id", id)
    .maybeSingle();

  if (errorOrden) {
    registrarErrorLectura("detalle de orden", errorOrden);
    return <ErrorLectura recurso="la orden" />;
  }
  if (!orden) {
    notFound();
  }

  const esRecepcion = usuario.rol === "recepcion" || usuario.rol === "admin";
  const filtros = await searchParams;
  const pagina = paginaValida(filtros.pagina);
  const inicio = (pagina - 1) * TAMANO_PAGINA;
  const [
    resumen,
    movimientos,
    { data: historial, error: errorHistorial },
    { data: transiciones, error: errorTransiciones },
    { data: presupuestos, error: errorPresupuestos },
    { data: otrasOrdenes, error: errorOtras },
    { data: fotos, error: errorFotos },
  ] = await Promise.all([
    esRecepcion
      ? supabase.from("saldos_ordenes").select("*").eq("orden_id", id).single()
      : null,
    esRecepcion
      ? supabase
          .from("historial_cobros")
          .select("*")
          .eq("orden_id", id)
          .order("fecha", { ascending: false })
          .order("id", { ascending: false })
          .range(inicio, inicio + TAMANO_PAGINA)
      : null,
    supabase
      .from("historial_estados")
      .select(
        "id, estado_anterior, estado_nuevo, fecha, nota, perfiles(nombre)",
      )
      .eq("orden_id", orden.id)
      .order("fecha", { ascending: false }),

    supabase
      .from("transiciones_estado")
      .select("desde, hacia, rol")
      .eq("desde", orden.estado),

    supabase
      .from("presupuestos")
      .select(
        "id, version, total, respuesta, respondido_en, nota_respuesta, responsable:perfiles!presupuestos_respondido_por_fkey(nombre), creado_en, presupuesto_items(id, tipo, descripcion, cantidad, precio_unitario, subtotal)",
      )
      .eq("orden_id", orden.id)
      .order("version", { ascending: false }),

    supabase
      .from("ordenes")
      .select("id, numero, estado, creado_en")
      .eq("equipo_id", orden.equipo_id)
      .neq("id", orden.id)
      .order("numero", { ascending: false })
      .limit(6),

    supabase
      .from("orden_fotos")
      .select("id, ruta")
      .eq("orden_id", orden.id)
      .order("creado_en", { ascending: true }),
  ]);

  for (const [consulta, error] of Object.entries({
    saldo: resumen?.error,
    cobros: movimientos?.error,
    historial: errorHistorial,
    transiciones: errorTransiciones,
    presupuestos: errorPresupuestos,
    otrasOrdenes: errorOtras,
    fotos: errorFotos,
  })) {
    if (error) registrarErrorLectura(consulta, error);
  }

  const rutasFotos = (fotos ?? []).map((f) => f.ruta);
  const { data: urlsFirmadas, error: errorFirmas } =
    rutasFotos.length > 0
      ? await supabase.storage
          .from("orden-fotos")
          .createSignedUrls(rutasFotos, 3600)
      : { data: [], error: null };

  const firmaIncompleta = urlsFirmadas?.some((f) => !f.signedUrl);
  if (errorFirmas || firmaIncompleta)
    registrarErrorLectura("firmas de fotos", {});
  const fotosConUrl: FotoOrden[] = (fotos ?? []).map((foto, i) => ({
    id: foto.id,
    ruta: foto.ruta,
    url: urlsFirmadas?.[i]?.signedUrl ?? "",
  }));

  const eventos = (historial ?? []) as unknown as EventoHistorial[];
  const listaPresupuestos = (presupuestos ??
    []) as unknown as PresupuestoConItems[];
  const ultimoPresupuesto = listaPresupuestos[0] ?? null;

  // El administrador puede hacer cualquier transición; el resto solo las de su rol.
  const transicionesVisibles = (transiciones ?? []).filter(
    (t) =>
      (usuario.rol === "admin" || t.rol === usuario.rol) &&
      !(t.desde === "esperando_aprobacion" && t.hacia === "en_reparacion"),
  );

  const cerrada =
    orden.estado === "entregada" || orden.estado === "devuelta_sin_reparar";
  const esTecnico = usuario.rol === "tecnico" || usuario.rol === "admin";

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
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4">
        <Button variant="ghost" size="sm" className="w-fit" asChild>
          <Link href="/">
            <ArrowLeftIcon />
            Órdenes
          </Link>
        </Button>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <h1 className="font-mono text-4xl font-semibold tracking-tight">
            OT {String(orden.numero).padStart(6, "0")}
          </h1>
          <Badge
            variant={varianteEstado(orden.estado)}
            className="h-6 px-2.5 text-sm"
          >
            {etiquetaEstado(orden.estado)}
          </Badge>
          <div className="ml-auto flex flex-wrap gap-2 print:hidden">
            <Button variant="outline" size="sm" asChild>
              <Link href={`/ordenes/${orden.id}/comprobante?tipo=ingreso`}>
                Comprobante de ingreso
              </Link>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link href={`/ordenes/${orden.id}/comprobante?tipo=entrega`}>
                {tituloSalida(orden.estado)}
              </Link>
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-1 text-sm">
          <p>
            {describirEquipo(orden.equipos)}
            {orden.equipos ? (
              <>
                {" · "}
                <Link
                  href={`/equipos/${orden.equipos.id}`}
                  className="font-mono underline-offset-4 hover:underline"
                >
                  {orden.equipos.codigo_interno}
                </Link>
              </>
            ) : null}
            {orden.equipos?.numero_serie ? (
              <span className="text-muted-foreground">
                {" "}
                · Serie: {orden.equipos.numero_serie}
              </span>
            ) : null}
          </p>
          <p>{orden.clientes?.nombre ?? "—"}</p>
          <p className="font-mono text-xs text-muted-foreground">
            Ingreso: {fecha(orden.creado_en)}
            {orden.perfiles?.nombre
              ? ` · Recepción: ${orden.perfiles.nombre}`
              : ""}
            {orden.retirada_en ? ` · Retiro: ${fecha(orden.retirada_en)}` : ""}
          </p>
        </div>

        <StepperEstados estadoActual={orden.estado} />
      </div>

      <Responsable
        orden={orden.id}
        gestiona={esRecepcion}
        cerrada={cerrada}
        pagina={paginaValida(filtros.asignaciones)}
        recibida={orden.estado === "recibida"}
      />
      <Seccion titulo="Datos de la orden">
        <div>
          <h3 className="text-xs font-medium text-muted-foreground">
            Falla reportada
          </h3>
          <p className="whitespace-pre-wrap">{orden.falla_reportada}</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <h3 className="text-xs font-medium text-muted-foreground">
              Accesorios
            </h3>
            <p className="whitespace-pre-wrap">{orden.accesorios || "—"}</p>
          </div>
          <div>
            <h3 className="text-xs font-medium text-muted-foreground">
              Estado físico
            </h3>
            <p className="whitespace-pre-wrap">{orden.estado_fisico || "—"}</p>
          </div>
        </div>
      </Seccion>

      <Seccion titulo="Diagnóstico">
        <DiagnosticoEditor
          ordenId={orden.id}
          diagnostico={orden.diagnostico}
          editable={puedeEditarTecnico}
        />
      </Seccion>

      {errorPresupuestos ? (
        <ErrorLectura recurso="el presupuesto" />
      ) : listaPresupuestos.length > 0 || puedePresupuestar ? (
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
                    <p className="font-mono font-medium">
                      v{presupuesto.version}
                    </p>
                    <Badge variant={varianteRespuesta[presupuesto.respuesta]}>
                      {etiquetaRespuesta[presupuesto.respuesta]}
                    </Badge>
                    <span className="ml-auto font-mono text-sm font-medium">
                      {formatearPesos(presupuesto.total)}
                    </span>
                  </div>
                  <p className="font-mono text-xs text-muted-foreground">
                    Creado el {fechaHora(presupuesto.creado_en)}
                    {presupuesto.respondido_en
                      ? ` · Respondido el ${fechaHora(presupuesto.respondido_en)}`
                      : ""}
                    {presupuesto.responsable
                      ? ` por ${presupuesto.responsable.nombre}`
                      : ""}
                  </p>
                  {presupuesto.nota_respuesta && (
                    <p className="text-sm wrap-anywhere whitespace-pre-wrap">
                      {presupuesto.nota_respuesta}
                    </p>
                  )}
                  {presupuesto.id === ultimoPresupuesto?.id &&
                    presupuesto.respuesta === "rechazado" &&
                    orden.estado === "esperando_aprobacion" && (
                      <p className="text-sm text-muted-foreground">
                        El cliente rechazó el presupuesto. El técnico puede
                        preparar otra versión o recepción puede registrar la
                        devolución sin reparar cuando el cliente retire el
                        equipo.
                      </p>
                    )}
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b text-left text-xs text-muted-foreground">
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
                            <td className="py-2 pr-4 text-right font-mono">
                              {item.cantidad}
                            </td>
                            <td className="py-2 pr-4 text-right font-mono">
                              {formatearPesos(item.precio_unitario)}
                            </td>
                            <td className="py-2 text-right font-mono">
                              {formatearPesos(item.subtotal ?? 0)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" asChild>
                      <a
                        href={`/ordenes/${orden.id}/presupuestos/${presupuesto.id}/pdf?descargar=1`}
                        aria-label={`Descargar PDF del presupuesto v${presupuesto.version}`}
                      >
                        <DownloadIcon /> Descargar PDF
                      </a>
                    </Button>
                    <Button variant="ghost" asChild>
                      <a
                        href={`/ordenes/${orden.id}/presupuestos/${presupuesto.id}/pdf`}
                        target="_blank"
                        rel="noopener"
                        aria-label={`Ver e imprimir presupuesto v${presupuesto.version} en otra pestaña`}
                      >
                        <PrinterIcon /> Ver e imprimir
                      </a>
                    </Button>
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

      {esRecepcion &&
        (resumen?.data && movimientos?.data ? (
          <CobrosOrden
            resumen={resumen.data}
            movimientos={movimientos.data}
            pagina={pagina}
          />
        ) : (
          <ErrorLectura recurso="los cobros de la orden" />
        ))}
      <Seccion titulo="Pruebas realizadas">
        <CampoTextoEditor
          ordenId={orden.id}
          campo="pruebas"
          valor={orden.pruebas}
          editable={puedeEditarTecnico}
          placeholder="Qué se probó y con qué resultado…"
          etiquetaEditar="Editar pruebas"
          etiquetaCargar="Cargar pruebas"
          etiquetaGuardar="Guardar"
          accion={guardarPruebas}
        />
      </Seccion>

      {errorFotos ? (
        <ErrorLectura recurso="la galería de fotos" />
      ) : fotosConUrl.length > 0 || esRecepcion ? (
        <Card>
          <CardHeader>
            <CardTitle>Fotos</CardTitle>
            <CardDescription>
              Registro visual del estado del equipo al ingreso.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {errorFirmas || firmaIncompleta ? (
              <ErrorLectura recurso="alguna de las vistas previas" />
            ) : null}
            <FotosOrden
              numero={orden.numero}
              ordenId={orden.id}
              fotos={fotosConUrl}
              editable={esRecepcion && !cerrada}
            />
          </CardContent>
        </Card>
      ) : null}

      {!cerrada ? (
        <Seccion
          titulo="Cambiar estado"
          descripcion="Solo se muestran las transiciones disponibles para tu rol. La base valida los requisitos de cada cambio."
        >
          {esRecepcion &&
            orden.estado === "lista_para_retirar" &&
            (resumen?.data?.saldo == null ? (
              <p role="status">
                Verificá el importe antes de entregar. No hay saldo calculado.
              </p>
            ) : (
              resumen.data.saldo > 0 && (
                <p
                  role="status"
                  className="rounded-md border bg-muted p-3 text-sm"
                >
                  Podés entregar el equipo. Quedarán pendientes{" "}
                  {formatearPesos(resumen.data.saldo)}.
                </p>
              )
            ))}
          {errorTransiciones ? (
            <ErrorLectura recurso="la lista de estados" />
          ) : (
            <AccionesEstado
              ordenId={orden.id}
              transiciones={transicionesVisibles.map((t) => ({
                hacia: t.hacia,
                etiqueta: etiquetaEstado(t.hacia),
                variante: varianteEstado(t.hacia),
              }))}
            />
          )}
        </Seccion>
      ) : null}

      {errorOtras ? (
        <ErrorLectura recurso="el historial del equipo" />
      ) : otrasOrdenes && otrasOrdenes.length > 0 ? (
        <Seccion titulo="Otras órdenes de este equipo">
          <ul className="flex flex-col gap-2">
            {otrasOrdenes.slice(0, 5).map((otra) => (
              <li key={otra.id} className="flex items-center gap-3 text-sm">
                <Link
                  href={`/ordenes/${otra.id}`}
                  className="font-mono font-semibold underline-offset-4 hover:underline"
                >
                  {String(otra.numero).padStart(6, "0")}
                </Link>
                <Badge variant={varianteEstado(otra.estado)}>
                  {etiquetaEstado(otra.estado)}
                </Badge>
                <span className="font-mono text-xs text-muted-foreground">
                  {fecha(otra.creado_en)}
                </span>
              </li>
            ))}
          </ul>
          {otrasOrdenes.length > 5 && (
            <Link
              className="text-sm underline"
              href={`/equipos/${orden.equipo_id}`}
            >
              Ver todo el historial del equipo
            </Link>
          )}
        </Seccion>
      ) : null}

      <Seccion titulo="Historial">
        {errorHistorial ? (
          <ErrorLectura recurso="el historial de estados" />
        ) : eventos.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Todavía no hay movimientos registrados.
          </p>
        ) : (
          <ol className="flex flex-col">
            {eventos.map((evento, indice) => {
              const ultimo = indice === eventos.length - 1;
              const variante = varianteEstado(evento.estado_nuevo);
              return (
                <li
                  key={evento.id}
                  className="relative flex gap-3 pb-5 last:pb-0"
                >
                  {ultimo ? null : (
                    <span className="absolute top-5 bottom-0 left-[3px] w-px bg-border" />
                  )}
                  <span
                    className="mt-1.5 size-2 shrink-0 rounded-full"
                    style={{
                      backgroundColor: `var(--estado-${variante})`,
                    }}
                  />
                  <div className="flex flex-1 flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {evento.estado_anterior ? (
                        <>
                          <Badge
                            variant={varianteEstado(evento.estado_anterior)}
                            className={claseBadgeHistorial}
                          >
                            {etiquetaEstado(evento.estado_anterior)}
                          </Badge>
                          <span className="text-muted-foreground">→</span>
                        </>
                      ) : null}
                      <Badge
                        variant={varianteEstado(evento.estado_nuevo)}
                        className={claseBadgeHistorial}
                      >
                        {etiquetaEstado(evento.estado_nuevo)}
                      </Badge>
                    </div>
                    <p className="font-mono text-xs text-muted-foreground">
                      {fechaHora(evento.fecha)}
                      {evento.perfiles?.nombre
                        ? ` · ${evento.perfiles.nombre}`
                        : ""}
                    </p>
                    {evento.nota ? (
                      <p className="text-sm whitespace-pre-wrap text-muted-foreground">
                        {evento.nota}
                      </p>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </Seccion>
    </div>
  );
}
