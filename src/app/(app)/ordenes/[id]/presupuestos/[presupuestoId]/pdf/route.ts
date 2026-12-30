import { getUsuarioActual } from "@/lib/auth";
import { esIdValido, registrarErrorLectura } from "@/lib/lecturas";
import { createClient } from "@/lib/supabase/server";
import type { Item } from "./documento";

const privado = { "Cache-Control": "private, no-store" };

function errorPDF(
  etapa: "version" | "items" | "datos" | "carga" | "generacion",
  error: { code?: string } = {},
) {
  registrarErrorLectura(`presupuesto-pdf-${etapa}`, error);
  return new Response(
    `No se pudo generar el presupuesto. Volvé a intentarlo. Referencia: PDF-${etapa}.`,
    {
      status: 500,
      headers: privado,
    },
  );
}

export async function GET(
  request: Request,
  { params }: RouteContext<"/ordenes/[id]/presupuestos/[presupuestoId]/pdf">,
) {
  if (!(await getUsuarioActual())) {
    return new Response("Necesitás un perfil activo.", {
      status: 403,
      headers: privado,
    });
  }
  const { id, presupuestoId } = await params;
  const noEncontrado = () =>
    new Response("Presupuesto no encontrado.", {
      status: 404,
      headers: privado,
    });
  if (!esIdValido(id) || !esIdValido(presupuestoId)) return noEncontrado();

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("presupuestos")
    .select(
      "version, creado_en, respuesta, total, ordenes!inner(numero, clientes!inner(nombre), equipos!inner(tipo, marca, modelo, codigo_interno, numero_serie))",
    )
    .eq("orden_id", id)
    .eq("id", presupuestoId)
    .maybeSingle();
  if (error) return errorPDF("version", error);
  if (!data) return noEncontrado();

  // Las versiones son inmutables. Paginar evita exportar una lista truncada por PostgREST.
  const items: Item[] = [];
  const limite = 500;
  do {
    const { data: pagina, error } = await supabase
      .from("presupuesto_items")
      .select("tipo, descripcion, cantidad, precio_unitario, subtotal")
      .eq("presupuesto_id", presupuestoId)
      .order("id")
      .range(items.length, items.length + limite - 1);
    if (error) return errorPDF("items", error);
    items.push(...pagina);
    if (pagina.length < limite) break;
  } while (true);
  if (!items.length || items.some((item) => item.subtotal === null))
    return errorPDF("datos");

  const numero = String(data.ordenes.numero).padStart(6, "0");
  const modo =
    new URL(request.url).searchParams.get("descargar") === "1"
      ? "attachment"
      : "inline";
  // Cargar el generador después de validar el acceso y distinguir errores de inicio.
  let etapa: "carga" | "generacion" = "carga";
  try {
    const { generarPresupuesto } = await import("./documento");
    etapa = "generacion";
    const pdf = await generarPresupuesto(data, items);
    return new Response(new Uint8Array(pdf), {
      headers: {
        ...privado,
        "Content-Type": "application/pdf",
        "Content-Disposition": `${modo}; filename="OT-${numero}-presupuesto-v${data.version}.pdf"`,
      },
    });
  } catch {
    return errorPDF(etapa);
  }
}
