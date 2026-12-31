import { FiltroTecnico } from "@/components/orden/filtro-tecnico";
import { filtroTecnico, listarTecnicos } from "@/lib/tecnicos";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUsuario } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { TALLER } from "@/config/taller";
import { estadosOrden, etiquetaEstado, varianteEstado } from "@/config/estados";
import { fechaHora, formatearPesos } from "@/lib/formato";
import {
  paginaValida,
  registrarErrorLectura,
  TAMANO_PAGINA,
} from "@/lib/lecturas";
import { Paginacion } from "@/components/orden/paginacion";
import { ErrorLectura } from "@/components/orden/error-lectura";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";

export const metadata = { title: "Panel de actividad" };
const iniciales: Record<string, number> = {
  recibida: 24,
  en_diagnostico: 48,
  esperando_aprobacion: 72,
  en_reparacion: 72,
  esperando_repuesto: 168,
  lista_para_retirar: 168,
};
const abiertas = estadosOrden.filter((e) => Object.hasOwn(iniciales, e.valor));
const flujo = {
  ingresos: "Ingresos",
  entregada: "Entregas",
  devuelta_sin_reparar: "Devoluciones sin reparar",
};
const dinero = {
  periodo: "Neto del período",
  senas: "Señas netas del período",
  dia: "Neto del último día",
  mes: "Acumulado del mes",
  deuda: "Saldo pendiente actual",
};
const respuestas = {
  pendiente: "Esperan respuesta del cliente",
  rechazado: "Presupuesto rechazado",
};
const titulos = new Map(
  [
    ...Object.entries({ ...flujo, ...dinero, ...respuestas }),
    ...abiertas.flatMap((e) => [
      [e.valor, e.etiqueta],
      ["demora_" + e.valor, e.etiqueta + " fuera de plazo"],
    ]),
  ].map(([k, v]) => [k, v] as const),
);

function duracion(horas: number | null | undefined) {
  if (horas == null) return "—";
  const minutos = Math.max(0, Math.floor(horas * 60));
  if (minutos < 60) return minutos + " min";
  const h = Math.floor(minutos / 60);
  return h < 24
    ? h + " h " + (minutos % 60) + " min"
    : Math.floor(h / 24) + " d " + (h % 24) + " h";
}
function fechaValida(s: string) {
  return (
    /^[1-9]\d{3}-\d{2}-\d{2}$/.test(s) &&
    Number.isFinite(Date.parse(s)) &&
    new Date(s).toISOString().startsWith(s)
  );
}

export default async function Panel({ searchParams }: PageProps<"/panel">) {
  const usuario = await requireUsuario();
  if (usuario.rol !== "admin") redirect("/");
  const params = await searchParams;
  const hoy = new Intl.DateTimeFormat("sv-SE", {
    timeZone: TALLER.zonaHoraria,
  }).format(new Date());
  const hasta = String(params.hasta ?? hoy);
  const desde = String(params.desde ?? hasta.slice(0, 8) + "01");
  const filtros: Record<string, string> = { desde, hasta };
  const tecnico = filtroTecnico(params.tecnico);
  if (tecnico) filtros.tecnico = tecnico;
  const opciones = await listarTecnicos(tecnico);
  const plazos: Record<string, number> = {};
  let invalido = false;
  for (const { valor } of abiertas) {
    const plazo = String(params[valor] ?? iniciales[valor]);
    if (plazo !== String(iniciales[valor])) filtros[valor] = plazo;
    if (plazo === "") continue;
    if (!/^[1-9]\d{0,4}$/.test(plazo)) invalido = true;
    else plazos[valor] = Number(plazo);
  }
  const grupo = String(params.grupo ?? "");
  const titulo = titulos.get(grupo);
  const args = {
    p_desde: desde,
    p_hasta: hasta,
    p_filtro: tecnico,
    p_plazos: plazos,
  };
  const url = (clave?: string) =>
    "/panel?" +
    new URLSearchParams(clave ? { ...filtros, grupo: clave } : filtros);
  const volver = (
    <Link href="/" className="text-sm underline underline-offset-4">
      Volver a órdenes
    </Link>
  );
  const filtro = (
    <form
      key={url()}
      className="flex flex-wrap items-end gap-3 border-y py-4 text-sm"
    >
      <label className="grid min-w-0 gap-1">
        Desde
        <Input
          className="dark:[color-scheme:dark]"
          type="date"
          name="desde"
          defaultValue={desde}
          required
        />
      </label>
      <label className="grid min-w-0 gap-1">
        Hasta
        <Input
          className="dark:[color-scheme:dark]"
          type="date"
          name="hasta"
          defaultValue={hasta}
          required
        />
      </label>
      {opciones ? (
        <FiltroTecnico valor={tecnico} opciones={opciones} propias />
      ) : (
        <ErrorLectura recurso="los responsables" />
      )}
      <Button>Aplicar filtros</Button>
      <Link href="/panel" className="py-1 underline underline-offset-4">
        Restablecer
      </Link>
      <details className="w-full">
        <summary className="w-fit cursor-pointer py-1 font-medium">
          Plazos de referencia por estado
        </summary>
        <p className="my-2 text-muted-foreground">
          Horas corridas. Dejá un campo vacío para omitir ese plazo. Los cambios
          se aplican solo a esta consulta.
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          {abiertas.map((e) => (
            <label key={e.valor} className="grid gap-1">
              {e.etiqueta}
              <Input
                name={e.valor}
                type="number"
                min="1"
                max="99999"
                defaultValue={plazos[e.valor] ?? ""}
              />
            </label>
          ))}
        </div>
      </details>
    </form>
  );
  const encabezado = (
    <>
      {volver}
      <h1 className="text-2xl font-semibold tracking-tight">
        Panel de actividad
      </h1>
      {filtro}
    </>
  );
  if (invalido || !fechaValida(desde) || !fechaValida(hasta) || desde > hasta)
    return (
      <div className="space-y-5">
        {encabezado}
        <p role="alert">
          Revisá las fechas y los plazos. La fecha inicial debe ser anterior o
          igual a la final.
        </p>
      </div>
    );
  const supabase = await createClient();
  if (titulo) {
    const pagina = paginaValida(params.pagina);
    const inicio = (pagina - 1) * TAMANO_PAGINA;
    const { data, error } = await supabase
      .rpc("detalle_panel_tecnico", args)
      .eq("grupo", grupo)
      .order("fecha", { ascending: !Object.hasOwn(dinero, grupo) })
      .order("numero", { ascending: false })
      .range(inicio, inicio + TAMANO_PAGINA);
    const fallo = error && error.code !== "PGRST103";
    if (fallo) registrarErrorLectura("órdenes del panel", error);
    const actual =
      grupo === "deuda" ||
      (!Object.hasOwn(dinero, grupo) && !Object.hasOwn(flujo, grupo));
    return (
      <div className="space-y-5">
        <Link href={url()} className="text-sm underline underline-offset-4">
          Volver al panel
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">{titulo}</h1>
        <p className="text-sm text-muted-foreground">
          {actual
            ? "Estado actual"
            : grupo === "dia"
              ? hasta
              : grupo === "mes"
                ? "Desde el inicio del mes hasta " + hasta
                : desde + " al " + hasta}
        </p>
        {fallo ? (
          <ErrorLectura recurso="las órdenes del panel" />
        ) : (
          <>
            {!data?.length && <p>No hay órdenes en esta página.</p>}
            <ul className="divide-y">
              {data?.slice(0, TAMANO_PAGINA).map((o) => (
                <li key={o.orden_id}>
                  <Link
                    className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm wrap-anywhere hover:bg-muted"
                    href={
                      "/ordenes/" +
                      o.orden_id +
                      (Object.hasOwn(dinero, grupo) ? "#cobros" : "")
                    }
                  >
                    <span className="grid gap-1">
                      <strong className="font-mono underline underline-offset-4">
                        OT {String(o.numero).padStart(6, "0")}
                      </strong>
                      {o.cliente}
                    </span>
                    <Badge variant={varianteEstado(o.estado)}>
                      {etiquetaEstado(o.estado)}
                    </Badge>
                    <span className="grid gap-1 font-mono sm:text-right">
                      {o.importe != null
                        ? formatearPesos(o.importe)
                        : o.horas != null
                          ? duracion(o.horas)
                          : null}
                      {o.fecha && (
                        <span className="text-xs text-muted-foreground">
                          {fechaHora(o.fecha)}
                        </span>
                      )}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <Paginacion
              pagina={pagina}
              siguiente={(data?.length ?? 0) > TAMANO_PAGINA}
              filtros={{ ...filtros, grupo }}
            />
          </>
        )}
      </div>
    );
  }
  const [{ data, error }, carga] = await Promise.all([
    supabase.rpc("resumen_panel_tecnico", args),
    supabase.rpc("carga_tecnicos"),
  ]);
  if (carga.error) registrarErrorLectura("carga por técnico", carga.error);
  if (error) {
    registrarErrorLectura("panel de actividad", error);
    return (
      <div className="space-y-5">
        {encabezado}
        <ErrorLectura recurso="el panel de actividad" />
      </div>
    );
  }
  const filas = new Map(data.map((f) => [f.grupo, f]));
  const cantidad = (k: string) => filas.get(k)?.cantidad ?? 0;
  const total = abiertas.reduce((n, e) => n + cantidad(e.valor), 0);
  const enlace =
    "underline decoration-current/40 underline-offset-4 hover:text-primary";
  return (
    <div className="space-y-6 text-sm">
      {encabezado}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">
          Órdenes abiertas ahora <span className="font-mono">{total}</span>
        </h2>
        <p className="text-muted-foreground">
          La espera se mide desde el último cambio de estado. Las fechas del
          filtro no afectan esta lista.
        </p>
        <div className="divide-y">
          {abiertas.map(({ valor, etiqueta, variante }) => {
            const n = cantidad(valor);
            const demora = "demora_" + valor;
            return (
              <div
                key={valor}
                className="grid grid-cols-2 items-center gap-2 py-3 sm:grid-cols-[1fr_9rem_10rem]"
              >
                <Link
                  href={url(valor)}
                  className="col-span-2 grid grid-cols-[10rem_1fr_3rem] items-center gap-2 hover:bg-muted sm:col-span-1"
                >
                  <Badge variant={variante}>{etiqueta}</Badge>
                  <span
                    aria-hidden
                    className="h-1.5 overflow-hidden rounded-full bg-muted"
                  >
                    <span
                      className="block h-full bg-primary"
                      style={{ width: (total ? (100 * n) / total : 0) + "%" }}
                    />
                  </span>
                  <strong className={"text-right font-mono " + enlace}>
                    {n}
                  </strong>
                </Link>
                <span className="text-muted-foreground sm:text-right">
                  Máx.{" "}
                  <span className="font-mono">
                    {duracion(filas.get(valor)?.mayor_espera)}
                  </span>
                </span>
                {plazos[valor] ? (
                  <Link
                    href={url(demora)}
                    aria-label={
                      titulos.get(demora) +
                      ", " +
                      cantidad(demora) +
                      " con más de " +
                      plazos[valor] +
                      " h"
                    }
                    className={enlace + " text-right"}
                  >
                    {cantidad(demora)} con más de {plazos[valor]} h
                  </Link>
                ) : (
                  <span className="text-right">Sin plazo</span>
                )}
              </div>
            );
          })}
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-3 bg-muted p-3">
          {Object.entries(respuestas).map(([k, v]) => (
            <Link key={k} className={enlace} href={url(k)}>
              {v} <strong className="font-mono">{cantidad(k)}</strong>
            </Link>
          ))}
        </div>
      </section>
      <section className="space-y-3 border-t pt-5">
        <h2 className="text-lg font-semibold">
          Carga del taller por responsable
        </h2>
        <p className="text-muted-foreground">
          Todas las órdenes abiertas del taller, sin filtros. El tiempo indica
          la mediana desde el ingreso hasta la primera asignación.
        </p>
        {carga.error ? (
          <ErrorLectura recurso="la carga de trabajo" />
        ) : (
          <ul className="divide-y">
            {[
              ...(carga.data ?? []),
              ...(carga.data?.some((r) => !r.tecnico)
                ? []
                : [
                    {
                      tecnico: null,
                      nombre: null,
                      reasignar: false,
                      cantidad: 0,
                      mediana_horas: null,
                    },
                  ]),
            ].map((r) => (
              <li key={r.tecnico ?? "sin"}>
                <Link
                  className="flex flex-wrap items-center justify-between gap-2 py-3 hover:bg-muted"
                  href={"/?abiertas=1&tecnico=" + (r.tecnico ?? "sin")}
                >
                  <span className={enlace + " wrap-anywhere"}>
                    {r.nombre ?? "Sin asignar"}
                    {r.reasignar ? " (por reasignar)" : ""}
                  </span>
                  <span className="flex flex-wrap items-center gap-4">
                    <span className="font-mono text-muted-foreground">
                      {duracion(r.mediana_horas)}
                    </span>
                    <strong className="font-mono">{r.cantidad}</strong>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <div className="grid gap-8 border-t pt-5 md:grid-cols-2">
        <section>
          <h2 className="mb-3 text-lg font-semibold">
            Movimientos del período
          </h2>
          {Object.entries(flujo).map(([k, v]) => (
            <Link
              key={k}
              className="flex justify-between gap-3 border-b py-3 hover:bg-muted"
              href={url(k)}
            >
              <span className={enlace}>{v}</span>
              <strong className="font-mono">{cantidad(k)}</strong>
            </Link>
          ))}
          <p className="flex flex-wrap justify-between gap-2 py-3">
            Mediana de ingreso a entrega{" "}
            <strong className="font-mono">
              {duracion(filas.get("entregada")?.mediana_horas)}
            </strong>
          </p>
        </section>
        <section>
          <h2 className="mb-3 text-lg font-semibold">Cobros en ARS</h2>
          {Object.entries(dinero).map(([k, v]) => (
            <Link
              key={k}
              className="flex flex-wrap justify-between gap-2 border-b py-3 hover:bg-muted"
              href={url(k)}
            >
              <span className={enlace}>{v}</span>
              <strong className="font-mono wrap-anywhere">
                {formatearPesos(filas.get(k)?.importe ?? 0)}
              </strong>
            </Link>
          ))}
          <p className="my-3 text-muted-foreground">
            El neto incluye las señas y descuenta las reversiones. El día y el
            acumulado mensual toman como referencia la fecha final, en horario
            de Buenos Aires. La deuda actual excluye créditos a favor.
          </p>
          <Link className={enlace} href={"/caja?dia=" + hasta}>
            Consultar cierre diario del taller
          </Link>
        </section>
      </div>
    </div>
  );
}
