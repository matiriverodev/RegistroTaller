"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { TAMANO_PAGINA } from "@/lib/lecturas";
import { opcionesIngreso, type Consulta } from "./opciones";

type Props = {
  consulta: Consulta;
  valor: string;
  elegir: (id: string) => void;
};

// El formulario cambia la key al cambiar la búsqueda o el cliente.
export function SelectorIngreso(props: Props) {
  const [pagina, cambiarPagina] = useState(1);
  const [intento, reintentar] = useState(0);
  function ir(n: number) {
    props.elegir("");
    cambiarPagina(n);
  }
  return (
    <Opciones
      key={`${pagina}-${intento}`}
      {...props}
      pagina={pagina}
      ir={ir}
      reintentar={() => reintentar(intento + 1)}
    />
  );
}

function Opciones({
  consulta,
  valor,
  elegir,
  pagina,
  ir,
  reintentar,
}: Props & {
  pagina: number;
  ir: (n: number) => void;
  reintentar: () => void;
}) {
  const [opciones, setOpciones] =
    useState<Awaited<ReturnType<typeof opcionesIngreso>>>();
  const cliente = consulta.tipo === "cliente";
  const termino = cliente ? consulta.texto : consulta.clienteId;
  const recurso = cliente ? "clientes" : "equipos";
  useEffect(() => {
    let vigente = true;
    const timer = setTimeout(
      async () => {
        const solicitud: Consulta = cliente
          ? { tipo: "cliente", texto: termino }
          : { tipo: "equipo", clienteId: termino };
        const datos = await opcionesIngreso(solicitud, pagina).catch(
          () => null,
        );
        if (vigente) setOpciones(datos);
      },
      cliente ? 250 : 0,
    );
    return () => {
      vigente = false;
      clearTimeout(timer);
    };
  }, [cliente, termino, pagina]);
  if (opciones === undefined)
    return (
      <p role="status" className="text-sm text-muted-foreground">
        Buscando {recurso}…
      </p>
    );
  if (opciones === null)
    return (
      <div role="alert" className="flex items-center gap-2 text-sm">
        No se pudieron cargar los {recurso}.
        <Button type="button" size="sm" variant="outline" onClick={reintentar}>
          Reintentar
        </Button>
      </div>
    );
  return (
    <>
      {opciones.length ? (
        <select
          aria-label={cliente ? "Cliente" : "Equipo"}
          className="h-8 w-full min-w-0 rounded-md border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          value={valor}
          onChange={(e) => elegir(e.target.value)}
        >
          <option value="">
            {cliente ? "Elegí un cliente…" : "Elegí un equipo…"}
          </option>
          {opciones.slice(0, TAMANO_PAGINA).map((o) => (
            <option key={o.id} value={o.id}>
              {o.etiqueta}
            </option>
          ))}
        </select>
      ) : (
        <p role="status" className="text-sm text-muted-foreground">
          {cliente
            ? "Ningún cliente coincide con la búsqueda."
            : "Este cliente todavía no tiene equipos registrados."}
        </p>
      )}
      {(pagina > 1 || opciones.length > TAMANO_PAGINA) && (
        <div className="flex items-center gap-2 text-sm">
          {pagina > 1 && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => ir(pagina - 1)}
            >
              Anterior
            </Button>
          )}
          Página {pagina}
          {opciones.length > TAMANO_PAGINA && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => ir(pagina + 1)}
            >
              Siguiente
            </Button>
          )}
        </div>
      )}
    </>
  );
}
