import type { Metadata } from "next";
import { Suspense } from "react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ConfirmClient } from "./confirm-client";

export const metadata: Metadata = {
  title: "Confirmar email",
};

export default function ConfirmPage() {
  return (
    <div className="flex flex-1 items-center justify-center py-10">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Confirmando tu email…</CardTitle>
          <CardDescription>
            Estamos verificando el enlace del correo.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense fallback={null}>
            <ConfirmClient />
          </Suspense>
        </CardContent>
      </Card>
    </div>
  );
}
