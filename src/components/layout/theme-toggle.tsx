"use client";

import { MoonIcon, SunIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

const CLAVE_TEMA = "registrotaller-tema";

// El tema inicial lo aplica el script inline del layout (anti-flash);
// acá solo se alterna la clase .dark y se guarda la preferencia.
export function ThemeToggle() {
  function alternar() {
    const oscuro = document.documentElement.classList.toggle("dark");
    try {
      localStorage.setItem(CLAVE_TEMA, oscuro ? "oscuro" : "claro");
    } catch {
      // Si no se puede guardar (modo privado), el tema dura solo la sesión.
    }
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label="Cambiar tema claro/oscuro"
      title="Cambiar tema"
      onClick={alternar}
    >
      <SunIcon className="dark:hidden" />
      <MoonIcon className="hidden dark:block" />
    </Button>
  );
}
