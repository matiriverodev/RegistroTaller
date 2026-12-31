"use client";

import { useEffect, useState } from "react";
import { MessageCircleIcon, RefreshCwIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  etiquetaEstado,
  varianteEstado,
  type EstadoOrden,
} from "@/config/estados";
import { TALLER } from "@/config/taller";
import { fechaHora } from "@/lib/formato";

type Estado = EstadoOrden | "revision";
const mensajes: Record<Estado, string> = {
  recibida: "Recibimos tu equipo.",
  en_diagnostico: "Estamos revisando tu equipo.",
  esperando_aprobacion:
    "Tu presupuesto está disponible. Comunicate con el taller para responder.",
  revision:
    "Comunicate con el taller para coordinar el retiro o revisar el presupuesto.",
  en_reparacion: "Estamos trabajando en tu equipo.",
  esperando_repuesto: "Estamos esperando un repuesto para continuar.",
  lista_para_retirar: "Tu equipo está listo para retirar.",
  entregada: "Entregamos tu equipo.",
  devuelta_sin_reparar: "Devolvimos tu equipo sin reparar.",
};

type Resultado =
  | { numero: number; estado: Estado; fecha: string }
  | "cargando"
  | "invalido"
  | "limite"
  | "error";

export function Consulta() {
  const [resultado, mostrar] = useState<Resultado>("cargando");
  useEffect(() => {
    let controlador: AbortController;
    async function consultar() {
      controlador?.abort();
      controlador = new AbortController();
      const { signal } = controlador;
      mostrar("cargando");
      try {
        const secreto = window.location.hash.slice(1);
        if (!/^[a-f0-9]{64}$/.test(secreto)) return mostrar("invalido");
        const r = await fetch("/consulta/estado", {
          method: "POST",
          body: secreto,
          credentials: "omit",
          cache: "no-store",
          signal,
        });
        const nuevo = r.ok
          ? await r.json()
          : r.status === 404
            ? "invalido"
            : r.status === 429
              ? "limite"
              : "error";
        if (!signal.aborted) mostrar(nuevo);
      } catch {
        if (!signal.aborted) mostrar("error");
      }
    }
    void consultar();
    window.addEventListener("hashchange", consultar);
    return () => {
      controlador.abort();
      window.removeEventListener("hashchange", consultar);
    };
  }, []);

  return (
    <section className="mx-auto max-w-md py-4 sm:py-14">
      <div aria-live="polite" className="grid gap-4">
        {typeof resultado === "object" ? (
          <>
            <h1 className="font-mono text-4xl font-semibold tracking-tight">
              OT {String(resultado.numero).padStart(6, "0")}
            </h1>
            <Badge
              className="h-auto rounded-lg px-3 py-1.5 text-base"
              variant={
                resultado.estado === "revision"
                  ? "devuelta"
                  : varianteEstado(resultado.estado)
              }
            >
              {resultado.estado === "revision"
                ? "Coordinar con el taller"
                : etiquetaEstado(resultado.estado)}
            </Badge>
            <p className="text-lg">{mensajes[resultado.estado]}</p>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">
                Última actualización
                <br />
                <time className="font-mono" dateTime={resultado.fecha}>
                  {fechaHora(resultado.fecha)}
                </time>
              </p>
              <Button
                variant="outline"
                size="lg"
                onClick={() => window.location.reload()}
              >
                <RefreshCwIcon />
                Actualizar
              </Button>
            </div>
          </>
        ) : resultado === "cargando" ? (
          <p>Consultando la orden…</p>
        ) : (
          <>
            <h1 className="text-2xl font-semibold">Consulta no disponible</h1>
            <p>
              {resultado === "invalido"
                ? "Comunicate con el taller para solicitar un nuevo acceso."
                : resultado === "limite"
                  ? "Esperá un minuto y volvé a intentarlo."
                  : "No pudimos consultar la orden. Volvé a intentarlo en unos minutos."}
            </p>
          </>
        )}
      </div>
      <footer className="mt-8 grid gap-3 border-t pt-5">
        <p className="text-sm text-muted-foreground">
          {TALLER.direccion} · {TALLER.telefono}
        </p>
        <Button asChild className="h-11">
          <a href={TALLER.whatsapp} rel="noreferrer noopener" target="_blank">
            <MessageCircleIcon />
            Contactar por WhatsApp
          </a>
        </Button>
      </footer>
    </section>
  );
}
