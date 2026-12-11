"use client";

import { useActionState, useRef } from "react";
import { ImagePlusIcon, Trash2Icon } from "lucide-react";

import { eliminarFoto, subirFoto } from "@/lib/actions/fotos";
import { Button } from "@/components/ui/button";

export type FotoOrden = {
  id: string;
  ruta: string;
  url: string;
  creado_en: string;
};

export function FotosOrden({
  ordenId,
  fotos,
  editable,
}: {
  ordenId: string;
  fotos: FotoOrden[];
  editable: boolean;
}) {
  const [estadoSubida, formSubida, subiendo] = useActionState(
    subirFoto,
    undefined,
  );
  const [estadoBorrado, accionBorrado] = useActionState(
    eliminarFoto,
    undefined,
  );
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="flex flex-col gap-4">
      {fotos.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {editable
            ? "Todavía no hay fotos. Subí la primera con el formulario de abajo."
            : "Todavía no hay fotos de esta orden."}
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {fotos.map((foto) => (
            <figure key={foto.id} className="group relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={foto.url}
                alt={`Foto de la orden ${ordenId.slice(0, 8)}`}
                className="aspect-square w-full rounded-lg border object-cover"
              />
              {editable ? (
                <form
                  action={accionBorrado}
                  className="absolute top-1 right-1"
                  onSubmit={(e) => {
                    if (!window.confirm("¿Quitar esta foto?")) {
                      e.preventDefault();
                    }
                  }}
                >
                  <input type="hidden" name="orden_id" value={ordenId} />
                  <input type="hidden" name="foto_id" value={foto.id} />
                  <input type="hidden" name="ruta" value={foto.ruta} />
                  <Button
                    type="submit"
                    variant="secondary"
                    size="icon"
                    className="size-7 opacity-80"
                    aria-label="Quitar foto"
                  >
                    <Trash2Icon className="size-3.5" />
                  </Button>
                </form>
              ) : null}
            </figure>
          ))}
        </div>
      )}

      {estadoBorrado?.error ? (
        <p className="text-sm text-destructive">{estadoBorrado.error}</p>
      ) : null}

      {editable ? (
        <form
          action={formSubida}
          className="flex flex-col gap-2"
          onSubmit={() => {
            // El input se limpia después de cada envío.
            setTimeout(() => {
              if (inputRef.current) inputRef.current.value = "";
            }, 0);
          }}
        >
          <input type="hidden" name="orden_id" value={ordenId} />
          <input
            ref={inputRef}
            type="file"
            name="foto"
            accept="image/jpeg,image/png,image/webp,image/heic"
            required
            className="text-sm file:mr-3 file:rounded-md file:border file:bg-transparent file:px-3 file:py-1.5 file:text-sm"
          />
          {estadoSubida?.error ? (
            <p className="text-sm text-destructive">{estadoSubida.error}</p>
          ) : null}
          {estadoSubida?.ok ? (
            <p className="text-sm text-muted-foreground">Foto subida.</p>
          ) : null}
          <div>
            <Button
              type="submit"
              variant="outline"
              size="sm"
              disabled={subiendo}
            >
              <ImagePlusIcon />
              {subiendo ? "Subiendo…" : "Subir foto"}
            </Button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
