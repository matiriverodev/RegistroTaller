import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Suspense } from "react";

import { AppHeader } from "@/components/layout/app-header";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { UsuarioHeader } from "@/components/layout/usuario-header";
import { getUsuarioActual } from "@/lib/auth";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// La portada y la navegación dependen de la sesión de cada petición.
export const instant = false;

export const metadata: Metadata = {
  title: {
    default: "RegistroTaller",
    template: "%s | RegistroTaller",
  },
  description:
    "Seguimiento de reparaciones para talleres de electrónica e informática.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem("registrotaller-tema");var d=t==="oscuro"||(!t&&window.matchMedia("(prefers-color-scheme: dark)").matches);if(d)document.documentElement.classList.add("dark");}catch(e){}})();`,
          }}
        />
      </head>
      <body className="flex min-h-full flex-col bg-background text-foreground">
        <Suspense fallback={<div className="h-14" aria-hidden />}>
          <Encabezado />
        </Suspense>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
          {children}
        </main>
      </body>
    </html>
  );
}

async function Encabezado() {
  const usuario = await getUsuarioActual();
  return (
    <AppHeader privado={!!usuario}>
      <ThemeToggle />
      <UsuarioHeader usuario={usuario} />
    </AppHeader>
  );
}
