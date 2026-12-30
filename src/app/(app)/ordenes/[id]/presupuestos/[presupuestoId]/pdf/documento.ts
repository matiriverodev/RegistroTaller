import "server-only";
import pdfmake from "pdfmake";
import fuentes from "pdfmake/build/vfs_fonts";
import type { Content, TableCell } from "pdfmake";
import type { Tables } from "@/lib/supabase/database.types";
import { TALLER } from "@/config/taller";
import { fechaHora, formatearPesos } from "@/lib/formato";

export type Item = Pick<
  Tables<"presupuesto_items">,
  "tipo" | "descripcion" | "cantidad" | "precio_unitario" | "subtotal"
>;
type Presupuesto = Pick<
  Tables<"presupuestos">,
  "version" | "creado_en" | "respuesta" | "total"
> & {
  ordenes: {
    numero: number;
    clientes: { nombre: string };
    equipos: Pick<
      Tables<"equipos">,
      "tipo" | "marca" | "modelo" | "codigo_interno" | "numero_serie"
    >;
  };
};

// Usar las fuentes incluidas en el paquete, sin descargar recursos ni leer archivos del taller.
pdfmake.setUrlAccessPolicy(() => false);
pdfmake.setLocalAccessPolicy(
  (nombre) => nombre === "Courier" || nombre === "Courier-Bold",
);
pdfmake.setFonts({
  Roboto: {
    normal: Buffer.from(fuentes["Roboto-Regular.ttf"] as string, "base64"),
    bold: Buffer.from(fuentes["Roboto-Medium.ttf"] as string, "base64"),
  },
  Mono: { normal: "Courier", bold: "Courier-Bold" },
});

const verde = "#155E4C";
const gris = "#46544F";
const estados = {
  pendiente: "Pendiente",
  aprobado: "Aprobado",
  rechazado: "Rechazado",
};

// Permitir cortes en códigos y palabras sin espacios sin alterar el resto del texto.
function ajustable(texto: string) {
  return texto.replace(/(\S{18})(?=\S)/gu, "$1\u200b");
}

function grupo(titulo: string, items: Item[]): Content {
  const filas: TableCell[][] = items.map((item) => [
    ajustable(item.descripcion),
    { text: String(item.cantidad), style: "numero" },
    { text: formatearPesos(item.precio_unitario), style: "numero" },
    { text: formatearPesos(item.subtotal!), style: "numero" },
  ]);
  return {
    margin: [0, 18, 0, 0],
    table: {
      headerRows: 1,
      keepWithHeaderRows: 1,
      dontBreakRows: true,
      widths: ["*", 60, 102, 112],
      body: [
        [titulo, "Cant.", "Precio unitario", "Subtotal"].map((text, i) => ({
          text,
          bold: true,
          color: verde,
          fillColor: "#EAF1EE",
          alignment: i === 0 ? ("left" as const) : ("right" as const),
        })),
        ...filas,
      ],
    },
    layout: {
      vLineWidth: () => 0,
      hLineWidth: (i) => (i === 0 ? 0 : 0.5),
      hLineColor: () => "#C9D4CE",
      paddingTop: () => 7,
      paddingBottom: () => 7,
      paddingLeft: () => 6,
      paddingRight: () => 6,
    },
  };
}

export function generarPresupuesto(p: Presupuesto, items: Item[]) {
  const { numero, clientes, equipos } = p.ordenes;
  const ot = "OT " + String(numero).padStart(6, "0");
  const version = "Presupuesto v" + p.version;
  const equipo = [equipos.tipo, equipos.marca, equipos.modelo]
    .filter(Boolean)
    .join(" ");
  const materiales = items.filter((i) => i.tipo === "repuesto");
  const trabajo = items.filter((i) => i.tipo === "mano_de_obra");
  return pdfmake
    .createPdf({
      pageSize: "A4",
      pageMargins: [40, 42, 40, 60],
      info: { title: `${ot} - ${version}`, author: TALLER.nombre },
      defaultStyle: {
        font: "Roboto",
        fontSize: 10,
        color: "#202925",
        lineHeight: 1.15,
      },
      styles: {
        numero: { font: "Mono", alignment: "right", fontSize: 9.5 },
        etiqueta: { fontSize: 9, color: gris, margin: [0, 0, 0, 3] },
      },
      footer: (pagina, total) => ({
        margin: [40, 18, 40, 0],
        color: gris,
        fontSize: 9,
        columns: [
          { text: `${ot}   /   ${version}` },
          { text: `Página ${pagina} de ${total}`, alignment: "right" },
        ],
      }),
      content: [
        {
          columns: [
            {
              stack: [
                { text: ot, font: "Mono", bold: true, fontSize: 24 },
                { text: version, fontSize: 17, bold: true, color: verde },
              ],
            },
            {
              alignment: "right",
              stack: [
                { text: TALLER.nombre, bold: true, fontSize: 14 },
                { text: TALLER.subtitulo, color: gris },
                ...[TALLER.direccion, TALLER.telefono].filter(Boolean),
              ],
            },
          ],
        },
        {
          margin: [0, 15, 0, 15],
          columns: [
            { text: "Creado el " + fechaHora(p.creado_en), color: gris },
            {
              text: "Estado de aprobación: " + estados[p.respuesta],
              bold: true,
              alignment: "right",
            },
          ],
        },
        {
          canvas: [
            {
              type: "line",
              x1: 0,
              x2: 515,
              y1: 0,
              y2: 0,
              lineColor: verde,
              lineWidth: 1,
            },
          ],
        },
        {
          margin: [0, 15, 0, 0],
          columnGap: 20,
          columns: [
            {
              stack: [
                { text: "Cliente", style: "etiqueta" },
                { text: ajustable(clientes.nombre), bold: true },
              ],
            },
            {
              stack: [
                { text: "Equipo", style: "etiqueta" },
                { text: ajustable(equipo), bold: true },
                {
                  text: equipos.codigo_interno,
                  font: "Mono",
                  margin: [0, 3, 0, 0],
                },
                ...(equipos.numero_serie
                  ? ["Serie " + ajustable(equipos.numero_serie)]
                  : []),
              ],
            },
          ],
        },
        ...(materiales.length ? [grupo("Materiales", materiales)] : []),
        ...(trabajo.length ? [grupo("Mano de obra", trabajo)] : []),
        {
          margin: [0, 16, 6, 0],
          columns: [
            {
              text: "Total en ARS",
              alignment: "right",
              bold: true,
              fontSize: 13,
            },
            {
              text: formatearPesos(p.total),
              width: "auto",
              margin: [16, 0, 0, 0],
              font: "Mono",
              fontSize: 15,
              bold: true,
              color: verde,
            },
          ],
        },
      ],
    })
    .getBuffer();
}
