import type { VariantProps } from "class-variance-authority";

import type { badgeVariants } from "@/components/ui/badge";
import type { Database } from "@/lib/supabase/database.types";

export type EstadoOrden = Database["public"]["Enums"]["estado_orden"];

type VarianteBadge = VariantProps<typeof badgeVariants>["variant"];

export const estadosOrden: {
  valor: EstadoOrden;
  etiqueta: string;
  variante: VarianteBadge;
}[] = [
  { valor: "recibida", etiqueta: "Recibida", variante: "recibida" },
  {
    valor: "en_diagnostico",
    etiqueta: "En diagnóstico",
    variante: "diagnostico",
  },
  {
    valor: "esperando_aprobacion",
    etiqueta: "Esperando aprobación",
    variante: "aprobacion",
  },
  { valor: "en_reparacion", etiqueta: "En reparación", variante: "reparacion" },
  {
    valor: "esperando_repuesto",
    etiqueta: "Esperando repuesto",
    variante: "repuesto",
  },
  {
    valor: "lista_para_retirar",
    etiqueta: "Lista para retirar",
    variante: "retirada",
  },
  { valor: "entregada", etiqueta: "Entregada", variante: "entregada" },
  {
    valor: "devuelta_sin_reparar",
    etiqueta: "Devuelta sin reparar",
    variante: "devuelta",
  },
];

// Estaciones del flujo lineal para el stepper del detalle de orden
// (DISENO.md §4.2). `devuelta_sin_reparar` es terminal y se muestra
// aparte: puede alcanzarse desde varios puntos del flujo.
export const flujoLineal: EstadoOrden[] = [
  "recibida",
  "en_diagnostico",
  "esperando_aprobacion",
  "en_reparacion",
  "esperando_repuesto",
  "lista_para_retirar",
  "entregada",
];

export function etiquetaEstado(estado: EstadoOrden): string {
  return estadosOrden.find((e) => e.valor === estado)?.etiqueta ?? estado;
}

export function varianteEstado(estado: EstadoOrden): VarianteBadge {
  return estadosOrden.find((e) => e.valor === estado)?.variante ?? "outline";
}

export function esEstadoOrden(valor: string): valor is EstadoOrden {
  return estadosOrden.some((e) => e.valor === valor);
}

export function tituloSalida(estado: EstadoOrden) {
  if (estado === "entregada") return "Comprobante de entrega";
  if (estado === "devuelta_sin_reparar")
    return "Comprobante de devolución sin reparar";
  return "Borrador de entrega";
}
