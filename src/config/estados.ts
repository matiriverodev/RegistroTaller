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

export function etiquetaEstado(estado: EstadoOrden): string {
  return estadosOrden.find((e) => e.valor === estado)?.etiqueta ?? estado;
}

export function varianteEstado(estado: EstadoOrden): VarianteBadge {
  return estadosOrden.find((e) => e.valor === estado)?.variante ?? "outline";
}

export function esEstadoOrden(valor: string): valor is EstadoOrden {
  return estadosOrden.some((e) => e.valor === valor);
}
