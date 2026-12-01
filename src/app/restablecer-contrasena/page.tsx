import type { Metadata } from "next";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { RestablecerForm } from "./restablecer-form";

export const metadata: Metadata = {
  title: "Crear contraseña",
};

export default function RestablecerContrasenaPage() {
  return (
    <div className="flex flex-1 items-center justify-center py-10">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Creá tu contraseña</CardTitle>
          <CardDescription>
            Es la que vas a usar para iniciar sesión en la app.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <RestablecerForm />
        </CardContent>
      </Card>
    </div>
  );
}
