"use client";

import { useRef, useState, useTransition } from "react";

import { useRouter } from "next/navigation";
import { crearOrden } from "@/lib/actions/ordenes";
import { Seccion } from "@/components/orden/seccion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

import { SelectorIngreso } from "./selector-ingreso";

export function NuevaOrdenForm() {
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

  function elegirCliente(id: string) {
    setClienteId(id);
    setEquipoId("");
    setEquipoNuevo(false);
  }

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
                aria-label="Buscar cliente por nombre o teléfono"
                placeholder="Buscar por nombre o teléfono…"
                value={filtroCliente}
                onChange={(e) => {
                  setFiltroCliente(e.target.value);
                  elegirCliente("");
                }}
              />
              {filtroCliente.trim() && (
                <SelectorIngreso
                  key={filtroCliente}
                  consulta={{ tipo: "cliente", texto: filtroCliente }}
                  valor={clienteId}
                  elegir={elegirCliente}
                />
              )}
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
          {!clienteNuevo &&
            (clienteId ? (
              <SelectorIngreso
                key={clienteId}
                consulta={{ tipo: "equipo", clienteId }}
                valor={equipoId}
                elegir={(id) => {
                  setEquipoId(id);
                  setEquipoNuevo(false);
                }}
              />
            ) : (
              <p className="text-sm text-muted-foreground">
                Primero elegí un cliente.
              </p>
            ))}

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
