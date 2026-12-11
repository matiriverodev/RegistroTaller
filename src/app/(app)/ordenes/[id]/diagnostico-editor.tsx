"use client";

import { guardarDiagnostico } from "@/lib/actions/presupuestos";
import { CampoTextoEditor } from "@/app/(app)/ordenes/[id]/campo-texto-editor";

export function DiagnosticoEditor({
  ordenId,
  diagnostico,
  editable,
}: {
  ordenId: string;
  diagnostico: string | null;
  editable: boolean;
}) {
  return (
    <CampoTextoEditor
      ordenId={ordenId}
      campo="diagnostico"
      valor={diagnostico}
      editable={editable}
      placeholder="Qué se encontró, causa probable, solución propuesta…"
      etiquetaEditar="Editar diagnóstico"
      etiquetaCargar="Cargar diagnóstico"
      etiquetaGuardar="Guardar"
      accion={guardarDiagnostico}
    />
  );
}
