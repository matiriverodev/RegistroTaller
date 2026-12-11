import { Fragment } from "react";
import { CheckIcon } from "lucide-react";

import {
  flujoLineal,
  varianteEstado,
  type EstadoOrden,
} from "@/config/estados";
import { cn } from "@/lib/utils";

// Estaciones del stepper: las 7 del flujo lineal más `devuelta_sin_reparar`
// como estación terminal atenuada (DISENO.md §4.2).
const estaciones: { estado: EstadoOrden; etiqueta: string }[] = [
  { estado: "recibida", etiqueta: "Recibida" },
  { estado: "en_diagnostico", etiqueta: "Diagnóstico" },
  { estado: "esperando_aprobacion", etiqueta: "Aprobación" },
  { estado: "en_reparacion", etiqueta: "Reparación" },
  { estado: "esperando_repuesto", etiqueta: "Repuesto" },
  { estado: "lista_para_retirar", etiqueta: "Retiro" },
  { estado: "entregada", etiqueta: "Entregada" },
  { estado: "devuelta_sin_reparar", etiqueta: "Devuelta" },
];

type TipoNodo = "completado" | "actual" | "pendiente";

// La variante del badge coincide con el sufijo de los tokens --estado-*.
function varsEstado(estado: EstadoOrden) {
  const variante = varianteEstado(estado);
  return {
    color: `var(--estado-${variante})`,
    suave: `var(--estado-${variante}-soft)`,
  };
}

function Nodo({ estado, tipo }: { estado: EstadoOrden; tipo: TipoNodo }) {
  if (tipo === "pendiente") {
    return (
      <span className="size-6 rounded-full border-2 border-border sm:size-7" />
    );
  }

  const vars = varsEstado(estado);

  if (tipo === "completado") {
    return (
      <span
        className="grid size-6 place-items-center rounded-full border-2 sm:size-7"
        style={{
          backgroundColor: vars.suave,
          borderColor: vars.color,
          color: vars.color,
        }}
      >
        <CheckIcon className="size-3.5" />
      </span>
    );
  }

  return (
    <span
      className="grid size-6 place-items-center rounded-full border-2 bg-card sm:size-7"
      style={{ borderColor: vars.color, boxShadow: `0 0 0 3px ${vars.suave}` }}
    >
      <span
        className="size-2 rounded-full sm:size-2.5"
        style={{ backgroundColor: vars.color }}
      />
    </span>
  );
}

// Stepper de solo lectura del estado de la orden: muestra en qué estación
// del flujo está el equipo. No es un wizard ni reemplaza al selector de
// cambio de estado.
export function StepperEstados({
  estadoActual,
}: {
  estadoActual: EstadoOrden;
}) {
  const posicion = flujoLineal.indexOf(estadoActual);
  const esDevuelta = estadoActual === "devuelta_sin_reparar";

  function tipoDe(estado: EstadoOrden): TipoNodo {
    if (esDevuelta) {
      return estado === "devuelta_sin_reparar" ? "actual" : "pendiente";
    }
    if (estado === estadoActual) return "actual";
    const pos = flujoLineal.indexOf(estado);
    return pos !== -1 && pos < posicion ? "completado" : "pendiente";
  }

  return (
    <div aria-label="Progreso de la orden">
      <span className="sr-only">
        Estado actual: {etiquetaCorta(estadoActual)}
      </span>
      <ol className="flex items-center">
        {estaciones.map((estacion, i) => {
          const tipo = tipoDe(estacion.estado);
          const esActual = tipo === "actual";
          const anterior = i > 0 ? tipoDe(estaciones[i - 1].estado) : null;
          const conectorColor =
            anterior === "completado" || anterior === "actual"
              ? varsEstado(estaciones[i - 1].estado).color
              : null;

          return (
            <Fragment key={estacion.estado}>
              {i > 0 ? (
                <li
                  aria-hidden
                  className={cn(
                    "mx-1 h-0.5 flex-1 sm:mx-1.5",
                    !conectorColor && "bg-border",
                  )}
                  style={
                    conectorColor
                      ? {
                          backgroundColor: `color-mix(in oklch, ${conectorColor} 45%, transparent)`,
                        }
                      : undefined
                  }
                />
              ) : null}
              <li className="flex flex-col items-center gap-1.5">
                <Nodo estado={estacion.estado} tipo={tipo} />
                <span
                  className={cn(
                    "max-w-14 text-center text-[10px] leading-tight sm:max-w-none sm:text-[11px]",
                    esActual
                      ? "font-medium text-foreground"
                      : "hidden text-muted-foreground sm:block",
                  )}
                >
                  {estacion.etiqueta}
                </span>
              </li>
            </Fragment>
          );
        })}
      </ol>
    </div>
  );
}

function etiquetaCorta(estado: EstadoOrden): string {
  return estaciones.find((e) => e.estado === estado)?.etiqueta ?? estado;
}
