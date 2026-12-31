"use client";

import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { QrCodeIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { gestionarQR } from "./acciones-qr";

export function ConsultaQR({
  orden,
  inicial,
  cerrada,
}: {
  orden: string;
  inicial: string | null;
  cerrada: boolean;
}) {
  const [version, cambiarVersion] = useState(inicial);
  const [enlace, mostrar] = useState<string | null>(null);
  const [ocupado, esperar] = useState(false);
  const [aviso, informar] = useState("");

  async function gestionar(emitir: boolean) {
    if (
      version &&
      !window.confirm(
        emitir
          ? "El QR anterior dejará de funcionar. ¿Generar uno nuevo?"
          : "El QR impreso dejará de funcionar. ¿Revocar el acceso?",
      )
    )
      return;
    esperar(true);
    try {
      const nuevo = await gestionarQR(orden, version, emitir);
      if (!nuevo) throw new Error();
      cambiarVersion(nuevo.version);
      mostrar(nuevo.enlace);
      informar(
        emitir
          ? "QR incluido. Ya podés imprimir el comprobante."
          : "Acceso revocado.",
      );
    } catch {
      mostrar(null);
      informar(
        "No pudimos confirmar el cambio. Actualizá el comprobante antes de continuar.",
      );
    } finally {
      esperar(false);
    }
  }
  if (cerrada && !version && !aviso) return null;
  return (
    <section className={enlace ? "break-inside-avoid" : "print:hidden"}>
      <div className="grid gap-2 border-t border-neutral-200 pt-4 text-sm print:hidden">
        <h2 className="font-semibold">Consulta por QR</h2>
        {!enlace && version && (
          <p>Podés imprimir sin QR y conservar el acceso anterior.</p>
        )}
        {!version && !cerrada && (
          <p>
            El cliente podrá consultar el estado hasta 30 días después del
            retiro.
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {!cerrada && !enlace && (
            <Button disabled={ocupado} onClick={() => gestionar(true)}>
              <QrCodeIcon />
              {version ? "Generar un nuevo QR" : "Generar QR"}
            </Button>
          )}
          {version && (
            <Button
              disabled={ocupado}
              variant="ghost"
              className="text-red-800 hover:bg-red-50 hover:text-red-900"
              onClick={() => gestionar(false)}
            >
              Revocar acceso
            </Button>
          )}
        </div>
        <p role="status">{aviso}</p>
      </div>
      {enlace && (
        <div className="flex flex-wrap items-center gap-3 print:flex-nowrap">
          <QRCodeSVG
            value={enlace}
            size={152}
            marginSize={4}
            level="M"
            title="QR para consultar esta orden"
            className="shrink-0 print:size-[40mm]"
          />
          <div className="min-w-40 flex-1 text-sm">
            <p className="font-semibold">
              Escaneá el QR para consultar tu orden
            </p>
            <p>
              Guardá este código. Quien lo tenga podrá ver el estado hasta 30
              días después del retiro.
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
