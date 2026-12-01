const formateador = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
});

export function formatearPesos(monto: number): string {
  return formateador.format(monto);
}
