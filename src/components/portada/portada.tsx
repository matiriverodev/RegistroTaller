import Link from "next/link";
import type { ReactNode } from "react";
import { CheckIcon, ChevronDownIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  etiquetaEstado,
  varianteEstado,
  type EstadoOrden,
} from "@/config/estados";
import { Notebook } from "./notebook";
import "./portada.css";

const preguntas = [
  [
    "¿Qué datos guarda una orden de reparación?",
    "En la misma orden podés consultar los datos del cliente y del equipo, la falla que informó, las fotos, el diagnóstico, las versiones del presupuesto, las pruebas y el historial de estados.",
  ],
  [
    "¿Quién puede ingresar al sistema?",
    "Solo el personal del taller con una cuenta y un perfil activo. Los clientes no tienen acceso a las órdenes.",
  ],
  [
    "¿Cómo consigo una cuenta?",
    "Pedile una invitación a quien administra el taller. Vas a recibir un correo con un enlace para crear tu contraseña.",
  ],
  [
    "¿Qué puede hacer cada rol?",
    "Recepción registra ingresos, respuestas de clientes a los presupuestos y entregas. Los técnicos cargan diagnósticos, presupuestos y pruebas. Administración también puede hacer todas esas tareas y gestionar los accesos.",
  ],
  [
    "¿Desde qué dispositivos puedo trabajar?",
    "Podés abrir RegistroTaller en el navegador de tu computadora, tablet o celular con conexión a internet.",
  ],
  [
    "¿Qué comprobantes puedo imprimir?",
    "Desde la orden podés imprimir el comprobante de ingreso y el de entrega. Si el cliente retira el equipo sin reparar, el comprobante indica la devolución.",
  ],
];

function Estado({ valor }: { valor: EstadoOrden }) {
  return <Badge variant={varianteEstado(valor)}>{etiquetaEstado(valor)}</Badge>;
}

function OrdenEjemplo() {
  return (
    <figure
      aria-label="Orden de ejemplo"
      className="mx-auto w-full max-w-xl overflow-hidden rounded-xl border bg-card"
    >
      <div className="portada-placa">
        <div className="flex items-center justify-between gap-2 px-4 pt-5 sm:px-6">
          <span className="font-mono text-xl font-semibold tracking-tight text-white sm:text-2xl">
            OT—000128
          </span>
          <Estado valor="en_reparacion" />
        </div>
        <Notebook />
      </div>
      <div className="flex items-baseline justify-between gap-2 px-4 pt-4 sm:px-6">
        <span className="font-semibold">Notebook Lenovo</span>
        <span className="text-xs text-muted-foreground">Ejemplo ficticio</span>
      </div>
      <ol
        className="relative mx-1 my-5 grid grid-cols-5 text-center text-[.66rem] sm:mx-3 sm:text-xs"
        aria-label="Progreso de la orden"
      >
        {["Ingreso", "Diagnóstico", "Aprobación", "Reparación", "Entrega"].map(
          (paso, i) => (
            <li
              key={paso}
              aria-current={i === 3 ? "step" : undefined}
              className="relative text-muted-foreground aria-[current=step]:font-semibold aria-[current=step]:text-foreground"
            >
              {i < 4 && (
                <span
                  aria-hidden
                  className="absolute top-3 left-1/2 h-0.5 w-full bg-border"
                >
                  {i < 3 && (
                    <span
                      className="portada-avance block h-full bg-primary"
                      style={{
                        animationDelay: `${i * 300}ms`,
                      }}
                    />
                  )}
                </span>
              )}
              <span
                className="relative mx-auto mb-2 grid size-6 place-items-center rounded-full border-2 border-border bg-card data-[current=true]:border-primary data-[done=true]:border-primary data-[done=true]:bg-primary data-[done=true]:text-primary-foreground"
                data-done={i < 3}
                data-current={i === 3}
              >
                {i < 3 ? (
                  <CheckIcon className="size-3.5" />
                ) : (
                  i === 3 && <span className="size-2 rounded-full bg-primary" />
                )}
              </span>
              {paso}
            </li>
          ),
        )}
      </ol>
    </figure>
  );
}

const etapas = [
  [
    "Ingreso",
    "Registrá los datos del cliente, la falla y las fotos del equipo.",
  ],
  ["Diagnóstico", "Detallá el problema y prepará el presupuesto."],
  ["Reparación", "Anotá la respuesta del cliente, los avances y las pruebas."],
  ["Entrega", "Imprimí el comprobante y conservá el historial del equipo."],
];

const ordenes = [
  ["000128", "Notebook Lenovo", "en_reparacion"],
  ["000127", "Monitor LG", "en_diagnostico"],
  ["000126", "Tablet Samsung", "lista_para_retirar"],
] as const;

function Funcion({
  titulo,
  descripcion,
  children,
}: {
  titulo: string;
  descripcion: string;
  children: ReactNode;
}) {
  return (
    <section className="grid items-center gap-6 border-t py-10 md:grid-cols-2 md:gap-16 md:py-16 md:even:[&>div:first-child]:order-last">
      <div>
        <h3 className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
          {titulo}
        </h3>
        <p className="mt-3 max-w-md leading-relaxed text-pretty text-muted-foreground">
          {descripcion}
        </p>
      </div>
      <div className="rounded-lg bg-muted p-4 text-sm sm:p-7">{children}</div>
    </section>
  );
}

function Acceso() {
  return (
    <Button
      asChild
      size="lg"
      className="h-11 px-6 hover:bg-primary hover:underline"
    >
      <Link href="/login" prefetch={false}>
        Iniciar sesión
      </Link>
    </Button>
  );
}

export function Portada() {
  return (
    <div className="portada">
      <section className="grid items-center gap-10 pt-6 pb-14 sm:py-16 lg:grid-cols-[1.1fr_1fr] lg:gap-14 lg:py-20">
        <div>
          <h1 className="text-[clamp(2.25rem,9.8vw,4.25rem)] leading-[1.04] font-semibold tracking-[-0.05em] text-balance lg:text-[clamp(3rem,5.8vw,4.25rem)]">
            Cada reparación, bajo control.
          </h1>
          <p className="mt-6 max-w-lg leading-relaxed text-pretty text-muted-foreground sm:text-lg">
            En tu taller de electrónica o informática, recepción y técnicos
            comparten una sola orden con el diagnóstico, el presupuesto y las
            pruebas de cada equipo.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2">
            <Acceso />
            <Button asChild variant="link" className="h-11 px-0">
              <a href="#funcionalidades">Ver funcionalidades</a>
            </Button>
          </div>
        </div>
        <OrdenEjemplo />
      </section>
      <section
        id="funcionalidades"
        tabIndex={-1}
        aria-labelledby="titulo-funcionalidades"
        className="scroll-mt-14 border-t pt-12 sm:pt-16"
      >
        <h2
          id="titulo-funcionalidades"
          className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl"
        >
          Una orden para todo el trabajo del taller
        </h2>
        <ol className="my-10 grid gap-6 sm:grid-cols-2 lg:my-14 lg:grid-cols-4">
          {etapas.map(([paso, texto], i) => (
            <li key={paso} className="flex gap-3 lg:block">
              <span className="font-mono text-sm leading-7 text-primary">
                0{i + 1}
              </span>
              <div>
                <h3 className="text-lg font-semibold lg:mt-2">{paso}</h3>
                <p className="mt-1 text-pretty text-muted-foreground">
                  {texto}
                </p>
              </div>
            </li>
          ))}
        </ol>
        <div>
          <Funcion
            titulo="Encontrá una orden mientras atendés"
            descripcion="Buscá por número, cliente o equipo. Filtrá por estado para ver qué se puede retirar y consultá el historial si el equipo vuelve al taller."
          >
            <ul
              aria-label="Ejemplos de órdenes"
              className="divide-y divide-foreground/15"
            >
              {ordenes.map(([numero, equipo, estado]) => (
                <li
                  key={numero}
                  className="flex items-center justify-between gap-2 py-3"
                >
                  <span className="flex flex-wrap gap-x-3">
                    <span className="font-mono text-primary">{numero}</span>
                    {equipo}
                  </span>
                  <Estado valor={estado} />
                </li>
              ))}
            </ul>
          </Funcion>
          <Funcion
            titulo="Consultá qué aprobó el cliente"
            descripcion="Guardá las fotos del ingreso y el diagnóstico junto con cada versión del presupuesto. Cuando cambie el importe, podés revisar la propuesta anterior y la respuesta del cliente."
          >
            <p className="font-mono font-medium text-primary">OT—000128</p>
            <p className="mt-2 text-base font-medium">
              El conector de carga está dañado.
            </p>
            <dl className="mt-4 space-y-3 border-t border-dashed border-foreground/25 pt-4">
              <div className="flex justify-between gap-2">
                <dt>Presupuesto inicial</dt>
                <dd className="font-mono">$ 42.000</dd>
              </div>
              <div className="flex justify-between gap-2 font-medium">
                <dt>Revisión aprobada</dt>
                <dd className="font-mono">$ 38.000</dd>
              </div>
            </dl>
          </Funcion>
          <Funcion
            titulo="Coordiná la entrega con recepción"
            descripcion="Los técnicos registran las pruebas. Recepción consulta el resultado e imprime los comprobantes de ingreso y entrega. Administración gestiona los accesos de cada persona."
          >
            <p className="mb-4 flex items-center justify-between gap-2">
              <span className="font-mono font-medium text-primary">
                OT—000126
              </span>
              <Estado valor="lista_para_retirar" />
            </p>
            <dl className="space-y-4">
              <div>
                <dt className="font-semibold">Técnico</dt>
                <dd>Probé la pantalla táctil y la carga de la batería.</dd>
              </div>
              <div>
                <dt className="font-semibold">Recepción</dt>
                <dd>El cliente retira la tablet con su cargador.</dd>
              </div>
            </dl>
          </Funcion>
        </div>
      </section>
      <section
        aria-labelledby="preguntas"
        className="grid gap-6 border-t py-12 sm:py-16 lg:grid-cols-[1fr_2fr] lg:gap-16"
      >
        <h2
          id="preguntas"
          className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl"
        >
          Preguntas frecuentes
        </h2>
        <div className="divide-y divide-foreground/15">
          {preguntas.map(([pregunta, respuesta]) => (
            <details
              key={pregunta}
              name="preguntas-frecuentes"
              className="group"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-semibold hover:underline sm:text-lg [&::-webkit-details-marker]:hidden">
                {pregunta}
                <ChevronDownIcon
                  aria-hidden="true"
                  className="size-5 shrink-0 text-primary group-open:rotate-180"
                />
              </summary>
              <div className="overflow-hidden">
                <p className="max-w-prose pb-5 leading-relaxed text-pretty text-muted-foreground">
                  {respuesta}
                </p>
              </div>
            </details>
          ))}
        </div>
      </section>
      <section className="flex flex-wrap items-center justify-between gap-6 border-y py-12 sm:py-16">
        <div>
          <h2 className="text-3xl font-semibold tracking-tight text-balance">
            Todo el taller, en una sola aplicación.
          </h2>
          <p className="mt-2 text-muted-foreground">
            Iniciá sesión para continuar con tus órdenes de trabajo.
          </p>
        </div>
        <Acceso />
      </section>
      <footer className="flex justify-between pt-6 text-sm text-muted-foreground">
        <span>RegistroTaller</span>
        <Link
          href="/login"
          prefetch={false}
          className="hover:underline focus-visible:ring-2"
        >
          Acceso del personal
        </Link>
      </footer>
    </div>
  );
}
