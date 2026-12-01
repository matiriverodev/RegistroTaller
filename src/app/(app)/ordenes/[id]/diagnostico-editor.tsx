"use client";

import { useActionState, useState } from "react";
import { PencilIcon } from "lucide-react";

import { guardarDiagnostico } from "@/lib/actions/presupuestos";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export function DiagnosticoEditor({
  ordenId,
  diagnostico,
  editable,
}: {
  ordenId: string;
  diagnostico: string | null;
  editable: boolean;
}) {
  const [estado, formAction, pendiente] = useActionState(
    guardarDiagnostico,
    undefined,
  );
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState(diagnostico ?? "");

  if (!editable) {
    return (
      <p className="whitespace-pre-wrap text-muted-foreground">
        {diagnostico || "Todavía no cargado."}
      </p>
    );
  }

  if (!editando) {
    return (
      <div className="flex flex-col gap-2">
        <p className="whitespace-pre-wrap text-muted-foreground">
          {diagnostico || "Todavía no cargado."}
        </p>
        <div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setTexto(diagnostico ?? "");
              setEditando(true);
            }}
          >
            <PencilIcon />
            {diagnostico ? "Editar diagnóstico" : "Cargar diagnóstico"}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-2">
      <input type="hidden" name="orden_id" value={ordenId} />
      <Textarea
        name="diagnostico"
        rows={4}
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        placeholder="Qué se encontró, causa probable, solución propuesta…"
      />
      {estado?.error ? (
        <p className="text-sm text-destructive">{estado.error}</p>
      ) : null}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={pendiente}>
          {pendiente ? "Guardando…" : "Guardar"}
        </Button>
        <Button
          type="button"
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
