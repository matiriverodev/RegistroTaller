import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Suspense } from "react";

import { AppHeader } from "@/components/layout/app-header";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { UsuarioHeader } from "@/components/layout/usuario-header";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Toda la app requiere sesión y muestra datos por usuario:
// no aplica la validación de navegación instantánea.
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
        <AppHeader>
          <ThemeToggle />
          <Suspense fallback={null}>
            <UsuarioHeader />
          </Suspense>
        </AppHeader>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
          {children}
        </main>
      </body>
    </html>
  );
}
