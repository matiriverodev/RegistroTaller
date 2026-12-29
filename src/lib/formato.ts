import { TALLER } from "@/config/taller";

const formateador = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
});

export function formatearPesos(monto: number): string {
  return formateador.format(monto);
}

const fechaLocal = new Intl.DateTimeFormat("es-AR", {
  timeZone: TALLER.zonaHoraria,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});
const horaLocal = new Intl.DateTimeFormat("es-AR", {
  timeZone: TALLER.zonaHoraria,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export function fecha(iso: string) {
  return fechaLocal.format(new Date(iso));
}

export function fechaHora(iso: string) {
  return `${fecha(iso)} ${horaLocal.format(new Date(iso))}`;
}
