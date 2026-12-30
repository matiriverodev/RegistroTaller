"use client";

import { useMemo, useState } from "react";
import { DownloadIcon, MinusIcon, PlusIcon, RotateCcwIcon } from "lucide-react";
import Lightbox, { useController } from "yet-another-react-lightbox";
import Fullscreen from "yet-another-react-lightbox/plugins/fullscreen";
import Zoom from "yet-another-react-lightbox/plugins/zoom";
import "yet-another-react-lightbox/styles.css";

import { createClient } from "@/lib/supabase/client";
import type { FotoOrden } from "./fotos-orden";

function Control({
  titulo,
  deshabilitado,
  accion,
  children,
  clase = "yarl__button",
}: {
  titulo: string;
  deshabilitado: boolean;
  accion: () => void;
  children: React.ReactNode;
  clase?: string;
}) {
  const { focus } = useController();
  return (
    <button
      type="button"
      className={clase}
      title={titulo}
      aria-label={titulo}
      disabled={deshabilitado}
      onClick={() => {
        // Mantener las flechas y Escape activos si el control se deshabilita.
        focus();
        accion();
      }}
    >
      {children}
    </button>
  );
}

function Descargar({ foto, nombre }: { foto: FotoOrden; nombre: string }) {
  const [pendiente, setPendiente] = useState(false);
  const [error, setError] = useState(false);

  async function descargar() {
    setPendiente(true);
    setError(false);
    try {
      // Consultar Storage con la sesión actual, incluso si venció la miniatura.
      const { data, error } = await createClient()
        .storage.from("orden-fotos")
        .download(foto.ruta, {}, { cache: "no-store" });
      if (error || !data.size) {
        setError(true);
        return;
      }
      const enlace = document.createElement("a");
      enlace.href = URL.createObjectURL(data);
      enlace.download = nombre;
      enlace.click();
      // Dar tiempo al navegador para iniciar la descarga.
      setTimeout(() => URL.revokeObjectURL(enlace.href), 30000);
    } catch {
      setError(true);
    } finally {
      setPendiente(false);
    }
  }

  return (
    <>
      <Control
        titulo="Descargar original"
        deshabilitado={pendiente}
        accion={descargar}
      >
        <DownloadIcon className="size-6" />
      </Control>
      {(pendiente || error) && (
        <p
          role={error ? "alert" : "status"}
          className="fixed inset-x-4 top-16 mx-auto w-fit rounded-lg bg-neutral-900 px-4 py-2 text-center text-sm text-white"
        >
          {error
            ? "No se pudo descargar la foto. Revisá tu conexión y volvé a intentarlo."
            : "Descargando…"}
        </p>
      )}
    </>
  );
}

export default function VisorFotos({
  numero,
  fotos,
  indice,
  cambiar,
  cerrar,
}: {
  numero: number;
  fotos: FotoOrden[];
  indice: number;
  cambiar: (indice: number) => void;
  cerrar: () => void;
}) {
  const [enlaces, setEnlaces] = useState<Record<string, string>>({});
  const [fallo, setFallo] = useState<string | null>(null);
  const [renovando, setRenovando] = useState(false);
  const orden = String(numero).padStart(6, "0");
  const foto = fotos[indice];
  const extension = foto.ruta.split(".").pop()?.toLowerCase();
  const nombre = `OT-${orden}-foto-${String(indice + 1).padStart(2, "0")}.${extension}`;
  const slides = useMemo(
    () =>
      fotos.map((f, i) => ({
        src: enlaces[f.id] || f.url || "data:,",
        alt: `Foto ${i + 1} de la OT ${orden}`,
      })),
    [fotos, enlaces, orden],
  );

  async function renovar() {
    setRenovando(true);
    setFallo(null);
    try {
      const { data, error } = await createClient()
        .storage.from("orden-fotos")
        .createSignedUrl(foto.ruta, 3600);
      if (error) setFallo(foto.id);
      else setEnlaces((prev) => ({ ...prev, [foto.id]: data.signedUrl }));
    } catch {
      setFallo(foto.id);
    } finally {
      setRenovando(false);
    }
  }

  return (
    <Lightbox
      open
      close={cerrar}
      slides={slides}
      index={indice}
      on={{ view: ({ index }) => cambiar(index) }}
      plugins={[Zoom, Fullscreen]}
      carousel={{ finite: true, preload: 1, padding: "0px" }}
      controller={{ aria: true }}
      zoom={{ maxZoomPixelRatio: 4, scrollToZoom: true }}
      labels={{
        Lightbox: "Visor de fotos",
        Carousel: "Galería",
        Slide: "Foto",
        "Photo gallery": "Fotos de ingreso",
        "{index} of {total}": "{index} de {total}",
        Previous: "Anterior",
        Next: "Siguiente",
        Close: "Cerrar",
        "Zoom in": "Ampliar",
        "Zoom out": "Reducir",
        "Enter Fullscreen": "Pantalla completa",
        "Exit Fullscreen": "Salir de pantalla completa",
      }}
      styles={{
        root: { "--yarl__icon_size": "28px" },
        toolbar: {
          background: "rgba(0,0,0,0.65)",
          borderBottomLeftRadius: "12px",
        },
      }}
      toolbar={{
        buttons: [
          "zoom",
          "fullscreen",
          <Descargar key={foto.id} foto={foto} nombre={nombre} />,
          "close",
        ],
      }}
      render={{
        buttonZoom: ({
          zoom,
          zoomIn,
          zoomOut,
          changeZoom,
          maxZoom,
          disabled,
        }) => (
          <>
            <Control
              titulo="Reducir"
              deshabilitado={disabled || zoom <= 1}
              accion={zoomOut}
            >
              <MinusIcon className="size-6" />
            </Control>
            <Control
              titulo="Restablecer zoom"
              deshabilitado={disabled || zoom <= 1}
              accion={() => changeZoom(1)}
            >
              <RotateCcwIcon className="size-5" />
            </Control>
            <Control
              titulo="Ampliar"
              deshabilitado={disabled || zoom >= maxZoom}
              accion={zoomIn}
            >
              <PlusIcon className="size-6" />
            </Control>
          </>
        ),
        controls: () => (
          <div
            aria-live="polite"
            className="pointer-events-none absolute inset-x-0 bottom-4 mx-auto flex w-fit gap-4 rounded-lg bg-black/75 px-4 py-2 font-mono text-sm text-white"
          >
            <span>OT {orden}</span>
            <span>
              {indice + 1} de {fotos.length}
            </span>
          </div>
        ),
        iconError: () => (
          <div className="w-[min(55vw,24rem)] text-center text-sm leading-normal text-white">
            <p>
              {fallo === foto.id
                ? "No se pudo renovar el enlace."
                : "Vista previa no disponible. Podés descargar el original."}
            </p>
            <Control
              titulo="Reintentar"
              deshabilitado={renovando}
              clase="mt-3 rounded-md border px-3 py-2"
              accion={renovar}
            >
              {renovando ? "Cargando…" : "Reintentar"}
            </Control>
          </div>
        ),
      }}
    />
  );
}
