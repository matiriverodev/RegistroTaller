"use client";

import { PrinterIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

export function BotonImprimir() {
  return (
    <Button type="button" size="sm" onClick={() => window.print()}>
      <PrinterIcon />
      Imprimir
    </Button>
  );
}
