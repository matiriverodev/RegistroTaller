"use client";

import { useRef, useState, useTransition } from "react";
import { ImagePlusIcon, Trash2Icon } from "lucide-react";
import { eliminarFoto, registrarFoto } from "@/lib/actions/fotos";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";

export type FotoOrden = { id: string; url: string };
const extensiones = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
  ["image/heic", "heic"],
]);
const maximo = 5 * 1024 * 1024;

function validar(archivo: File) {
  if (!archivo.size) return "Elegí una foto que no esté vacía.";
  if (archivo.size > maximo)
    return "La foto supera los 5 MiB. Elegí un archivo más chico.";
  if (!extensiones.has(archivo.type))
    return "Elegí una imagen JPG, PNG, WebP o HEIC.";
  return "";
}

function VistaPrevia({ url }: { url: string }) {
  const [fallo, setFallo] = useState(false);
  if (!url || fallo)
    return (
      <div className="grid aspect-square place-content-center rounded-lg border p-3 text-center text-xs text-muted-foreground">
        Vista previa no disponible.
        {url && (
          <a className="underline" href={url} target="_blank" rel="noreferrer">
            Abrir archivo
          </a>
        )}
      </div>
    );
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt="Foto de ingreso"
      onError={() => setFallo(true)}
      className="aspect-square w-full rounded-lg border object-cover"
    />
  );
}

export function FotosOrden({
  ordenId,
  fotos,
  editable,
}: {
  ordenId: string;
  fotos: FotoOrden[];
  editable: boolean;
}) {
  const [pendiente, iniciar] = useTransition();
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const nombre = useRef("");

  function fallar(texto: string) {
    setMensaje("");
    setError(texto);
  }

  function subir(archivo: File) {
    const problema = validar(archivo);
    if (problema) return fallar(problema);
    setError("");
    setMensaje("Subiendo foto…");
    iniciar(async () => {
      try {
        // Conservar la clave hasta confirmar el registro para reintentar sin duplicar.
        nombre.current ||= `${crypto.randomUUID()}.${extensiones.get(archivo.type)}`;
        const ruta = `${ordenId}/${nombre.current}`;
        const { error: fallo } = await createClient()
          .storage.from("orden-fotos")
          .upload(ruta, archivo, { upsert: false, contentType: archivo.type });
        if (fallo && Number(fallo.statusCode) !== 409) {
          return fallar(
            [400, 401, 403].includes(Number(fallo.statusCode))
              ? "Storage rechazó la foto. Revisá el formato, tus permisos y que la orden siga abierta."
              : "No se pudo subir la foto. Revisá la conexión y reintentá.",
          );
        }
        setMensaje("Registrando foto…");
        const resultado = await registrarFoto(ordenId, nombre.current);
        if ("error" in resultado) return fallar(resultado.error);
        nombre.current = "";
        if (input.current) input.current.value = "";
        setMensaje("Foto subida.");
      } catch {
        fallar(
          "No se pudo confirmar la carga. Revisá la conexión y reintentá con la misma foto.",
        );
      }
    });
  }

  function quitar(id: string) {
    if (!window.confirm("¿Quitar esta foto?")) return;
    setError("");
    setMensaje("Quitando foto…");
    iniciar(async () => {
      try {
        const resultado = await eliminarFoto(ordenId, id);
        if ("error" in resultado) return fallar(resultado.error);
        setMensaje("Foto eliminada.");
      } catch {
        fallar(
          "No se pudo confirmar el borrado. Revisá la conexión y reintentá.",
        );
      }
    });
  }

  return (
    <div className="flex flex-col gap-4" aria-busy={pendiente}>
      {fotos.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Todavía no hay fotos de esta orden.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {fotos.map((foto) => (
            <figure key={foto.id} className="relative">
              <VistaPrevia key={foto.url} url={foto.url} />
              {editable && (
                <Button
                  type="button"
                  variant="secondary"
                  size="icon"
                  className="absolute top-1 right-1 size-9"
                  aria-label="Quitar foto"
                  disabled={pendiente}
                  onClick={() => quitar(foto.id)}
                >
                  <Trash2Icon className="size-4" />
                </Button>
              )}
            </figure>
          ))}
        </div>
      )}
      {editable && (
        <form
          className="flex min-w-0 flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const foto = input.current?.files?.[0];
            if (foto) subir(foto);
          }}
        >
          <label className="text-sm">
            Foto de ingreso · JPG, PNG, WebP o HEIC de hasta 5 MiB
            <input
              ref={input}
              type="file"
              name="foto"
              required
              accept={Array.from(extensiones.keys()).join(",")}
              disabled={pendiente}
              onChange={(e) => {
                nombre.current = "";
                const f = e.target.files?.[0];
                setError(f ? validar(f) : "");
                setMensaje("");
              }}
              className="mt-2 block w-full text-sm file:mr-3 file:rounded-md file:border file:bg-transparent file:px-3 file:py-1.5 file:text-sm"
            />
          </label>
          <Button
            type="submit"
            variant="outline"
            size="sm"
            className="w-fit"
            disabled={pendiente}
          >
            <ImagePlusIcon />
            Subir foto
          </Button>
        </form>
      )}
      {pendiente && (
        <progress
          aria-label="Operación de foto en curso"
          className="h-1 w-full"
        />
      )}
      {mensaje && (
        <p role="status" className="text-sm text-muted-foreground">
          {mensaje}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
