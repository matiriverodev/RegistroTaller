"use client";

import { useActionState, useState } from "react";
import { PencilIcon } from "lucide-react";

import type { EstadoAccion } from "@/lib/formularios";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

type AccionCampo = (
  estado: EstadoAccion,
  formData: FormData,
) => Promise<EstadoAccion>;

export function CampoTextoEditor({
  ordenId,
  campo,
  valor,
  editable,
  placeholder,
  etiquetaEditar,
  etiquetaCargar,
  etiquetaGuardar,
  accion,
}: {
  ordenId: string;
  campo: string;
  valor: string | null;
  editable: boolean;
  placeholder: string;
  etiquetaEditar: string;
  etiquetaCargar: string;
  etiquetaGuardar: string;
  accion: AccionCampo;
}) {
  const [estado, formAction, pendiente] = useActionState(accion, undefined);
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState(valor ?? "");

  const [mostrarError, setMostrarError] = useState(false);
  const [prevEstado, setPrevEstado] = useState(estado);
  if (estado !== prevEstado) {
    setPrevEstado(estado);
    setMostrarError(Boolean(estado?.error));
    if (estado && !estado.error) {
      setEditando(false);
    }
  }

  if (!editable) {
    return (
      <p className="whitespace-pre-wrap text-muted-foreground">
        {valor || "Todavía no cargado."}
      </p>
    );
  }

  if (!editando) {
    return (
      <div className="flex flex-col gap-2">
        <p className="whitespace-pre-wrap text-muted-foreground">
          {valor || "Todavía no cargado."}
        </p>
        <div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setMostrarError(false);
              setTexto(valor ?? "");
              setEditando(true);
            }}
          >
            <PencilIcon />
            {valor ? etiquetaEditar : etiquetaCargar}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-2">
      <input type="hidden" name="orden_id" value={ordenId} />
      <Textarea
        name={campo}
        rows={4}
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        placeholder={placeholder}
      />
      {mostrarError && estado?.error ? (
        <p role="alert" className="text-sm text-destructive">
          {estado.error}
        </p>
      ) : null}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={pendiente}>
          {pendiente ? "Guardando…" : etiquetaGuardar}
        </Button>
        <Button
          type="button"
          disabled={pendiente}
          variant="ghost"
          size="sm"
          onClick={() => setEditando(false)}
        >
          Cancelar
        </Button>
      </div>
    </form>
  );
}
