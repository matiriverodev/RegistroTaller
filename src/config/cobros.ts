import type { Enums } from "@/lib/supabase/database.types";

export const medios: Record<Enums<"medio_cobro">, string> = {
  efectivo: "Efectivo",
  transferencia: "Transferencia",
  debito: "Débito",
  credito: "Crédito",
  mercado_pago: "Mercado Pago",
};

export function leerImporte(valor: string) {
  if (!/^\d{1,12}([.,]\d{1,2})?$/.test(valor.trim())) return null;
  const importe = Number(valor.replace(",", "."));
  return importe > 0 ? importe : null;
}
