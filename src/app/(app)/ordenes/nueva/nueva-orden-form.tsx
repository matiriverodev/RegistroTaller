"use client";

import { useMemo, useRef, useState, useTransition } from "react";

import { useRouter } from "next/navigation";
import { crearOrden } from "@/lib/actions/ordenes";
import { Seccion } from "@/components/orden/seccion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type ClienteItem = {
  id: string;
  nombre: string;
  telefono: string;
  email: string | null;
};

type EquipoItem = {
  id: string;
  cliente_id: string;
  tipo: string;
  marca: string | null;
  modelo: string | null;
  numero_serie: string | null;
  codigo_interno: string;
};

const claseSelect =
  "h-8 w-full rounded-md border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

function describirEquipo(equipo: EquipoItem) {
  const detalle = [equipo.marca, equipo.modelo].filter(Boolean).join(" ");
  const serie = equipo.numero_serie ? ` · serie ${equipo.numero_serie}` : "";
  return `${equipo.codigo_interno} — ${equipo.tipo}${detalle ? ` ${detalle}` : ""}${serie}`;
}

export function NuevaOrdenForm({
  clientes,
  equipos,
}: {
  clientes: ClienteItem[];
  equipos: EquipoItem[];
}) {
  const router = useRouter();
  const solicitud = useRef<string | null>(null);
  const [error, setError] = useState("");
  const [pendiente, iniciar] = useTransition();

  // Conservar el formulario y la misma solicitud si se pierde la respuesta.
  function enviar(datos: FormData) {
    solicitud.current ??= crypto.randomUUID();
    datos.set("solicitud_id", solicitud.current);
    setError("");
    iniciar(async () => {
      try {
        const resultado = await crearOrden(datos);
        if ("error" in resultado) setError(resultado.error);
        else router.replace(`/ordenes/${resultado.ordenId}`);
      } catch {
        setError(
          "No se pudo confirmar el ingreso. Reintentá con los mismos datos.",
        );
      }
    });
  }

  const [filtroCliente, setFiltroCliente] = useState("");
  const [clienteId, setClienteId] = useState("");
  const [clienteNuevo, setClienteNuevo] = useState(false);
  const [equipoId, setEquipoId] = useState("");
  const [equipoNuevo, setEquipoNuevo] = useState(false);

  const clientesFiltrados = useMemo(() => {
    const texto = filtroCliente.trim().toLowerCase();
    if (!texto) return clientes;
    return clientes.filter(
      (c) =>
        c.id === clienteId ||
        c.nombre.toLowerCase().includes(texto) ||
        c.telefono.toLowerCase().includes(texto),
    );
  }, [clientes, filtroCliente, clienteId]);

  const equiposDelCliente = useMemo(
    () => equipos.filter((e) => e.cliente_id === clienteId),
    [equipos, clienteId],
  );

  const mostrarCamposEquipo = clienteNuevo || (clienteId !== "" && equipoNuevo);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        enviar(new FormData(event.currentTarget));
      }}
      className="flex flex-col gap-8"
    >
      {/* Cliente */}
      <Seccion
        titulo="Cliente"
        descripcion="Buscalo por nombre o teléfono, o cargá uno nuevo."
      >
        <div className="flex flex-col gap-4">
          {!clienteNuevo ? (
            <>
              <Input
                placeholder="Buscar por nombre o teléfono…"
                value={filtroCliente}
                onChange={(e) => setFiltroCliente(e.target.value)}
              />
              <select
                aria-label="Cliente"
                className={claseSelect}
                value={clienteId}
                onChange={(e) => {
                  setClienteId(e.target.value);
                  setEquipoId("");
                  setEquipoNuevo(false);
                }}
              >
                <option value="">Elegí un cliente…</option>
                {clientesFiltrados.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre} — {c.telefono}
                  </option>
                ))}
              </select>
              {clientesFiltrados.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Ningún cliente coincide con la búsqueda. Cargá uno nuevo con
                  el botón de abajo.
                </p>
              ) : null}
            </>
          ) : (
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="cliente_nombre" className="text-sm font-medium">
                  Nombre y apellido
                </label>
                <Input id="cliente_nombre" name="cliente_nombre" required />
              </div>
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="cliente_telefono"
                  className="text-sm font-medium"
                >
                  Teléfono
                </label>
                <Input id="cliente_telefono" name="cliente_telefono" required />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="cliente_email" className="text-sm font-medium">
                  Email (opcional)
                </label>
                <Input id="cliente_email" name="cliente_email" type="email" />
              </div>
            </div>
          )}

          {clienteNuevo ? (
            <input type="hidden" name="cliente_nuevo" value="on" />
          ) : null}
          <Button
            type="button"
            variant={clienteNuevo ? "secondary" : "outline"}
            size="sm"
            className="w-fit"
            onClick={() => {
              const nuevo = !clienteNuevo;
              setClienteNuevo(nuevo);
              if (nuevo) {
                setClienteId("");
                setEquipoId("");
                setEquipoNuevo(true);
              } else {
                setEquipoNuevo(false);
              }
            }}
          >
            {clienteNuevo ? "✓ Cliente nuevo" : "+ Cargar cliente nuevo"}
          </Button>
          {clienteId && !clienteNuevo ? (
            <input type="hidden" name="cliente_id" value={clienteId} />
          ) : null}
        </div>
      </Seccion>

      {/* Equipo */}
      <Seccion
        titulo="Equipo"
        descripcion="Elegí un equipo ya registrado del cliente o cargá uno nuevo."
      >
        <div className="flex flex-col gap-4">
          {clienteNuevo ? null : (
            <select
              aria-label="Equipo"
              className={claseSelect}
              value={equipoId}
              disabled={!clienteId}
              onChange={(e) => {
                setEquipoId(e.target.value);
                setEquipoNuevo(false);
              }}
            >
              <option value="">
                {clienteId ? "Elegí un equipo…" : "Primero elegí un cliente"}
              </option>
              {equiposDelCliente.map((e) => (
                <option key={e.id} value={e.id}>
                  {describirEquipo(e)}
                </option>
              ))}
            </select>
          )}

          {!clienteNuevo ? (
            <Button
              type="button"
              variant={equipoNuevo ? "secondary" : "outline"}
              size="sm"
              className="w-fit"
              disabled={!clienteId && !clienteNuevo}
              onClick={() => {
                const nuevo = !equipoNuevo;
                setEquipoNuevo(nuevo);
                if (nuevo) setEquipoId("");
              }}
            >
              {equipoNuevo ? "✓ Equipo nuevo" : "+ Cargar equipo nuevo"}
            </Button>
          ) : null}

          {mostrarCamposEquipo ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="equipo_tipo" className="text-sm font-medium">
                  Tipo de equipo *
                </label>
                <Input
                  id="equipo_tipo"
                  name="equipo_tipo"
                  placeholder="Celular, notebook, tablet…"
                  required={mostrarCamposEquipo}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="equipo_marca" className="text-sm font-medium">
                  Marca
                </label>
                <Input id="equipo_marca" name="equipo_marca" />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="equipo_modelo" className="text-sm font-medium">
                  Modelo
                </label>
                <Input id="equipo_modelo" name="equipo_modelo" />
              </div>
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="equipo_numero_serie"
                  className="text-sm font-medium"
                >
                  Número de serie
                </label>
                <Input id="equipo_numero_serie" name="equipo_numero_serie" />
              </div>
            </div>
          ) : null}

          {equipoId && !equipoNuevo && !clienteNuevo ? (
            <input type="hidden" name="equipo_id" value={equipoId} />
          ) : null}
          {clienteNuevo ? (
            <input type="hidden" name="equipo_nuevo" value="on" />
          ) : equipoNuevo ? (
            <input type="hidden" name="equipo_nuevo" value="on" />
          ) : null}
        </div>
      </Seccion>

      {/* Orden */}
      <Seccion
        titulo="Orden de reparación"
        descripcion="La falla reportada por el cliente al entregar el equipo."
      >
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="falla_reportada" className="text-sm font-medium">
              Falla reportada *
            </label>
            <Textarea
              id="falla_reportada"
              name="falla_reportada"
              placeholder="Qué problema tiene el equipo según el cliente…"
              required
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="accesorios" className="text-sm font-medium">
                Accesorios entregados
              </label>
              <Input
                id="accesorios"
                name="accesorios"
                placeholder="Cargador, funda, cables…"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="estado_fisico" className="text-sm font-medium">
                Estado físico del equipo
              </label>
              <Input
                id="estado_fisico"
                name="estado_fisico"
                placeholder="Rayones, golpes, pantalla rota…"
              />
            </div>
          </div>
        </div>
      </Seccion>

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      <div>
        <Button type="submit" size="lg" disabled={pendiente}>
          {pendiente ? "Creando…" : "Crear orden"}
        </Button>
      </div>
    </form>
  );
}
