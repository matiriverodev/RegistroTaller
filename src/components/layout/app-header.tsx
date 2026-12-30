"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { WrenchIcon } from "lucide-react";

import { navegacionPrincipal } from "@/config/navegacion";
import { cn } from "@/lib/utils";

const MenuMovil = dynamic(() => import("./menu-movil"));

function esRutaActiva(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export function AppHeader({
  privado,
  children,
}: {
  privado: boolean;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const activa = navegacionPrincipal.find((item) =>
    esRutaActiva(pathname, item.href),
  )?.href;

  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur print:hidden [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-offset-2 [&_:focus-visible]:outline-ring [&_:focus-visible]:outline-solid">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-2 px-4 sm:gap-4">
        {privado && <MenuMovil activa={activa} />}

        <Link href="/" className="flex items-center gap-2 font-semibold">
          <WrenchIcon className="size-5" />
          RegistroTaller
        </Link>

        {privado && (
          <nav className="hidden items-center gap-1 md:flex">
            {navegacionPrincipal.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                  activa === item.href &&
                    "bg-accent font-semibold text-accent-foreground",
                )}
              >
                {item.titulo}
              </Link>
            ))}
          </nav>
        )}

        <div className="ml-auto flex items-center gap-1">
          {!privado && pathname === "/" && (
            <a
              href="#funcionalidades"
              className="mr-4 hidden rounded-sm text-sm font-medium hover:underline focus-visible:ring-2 sm:block"
            >
              Funcionalidades
            </a>
          )}
          {children}
        </div>
      </div>
    </header>
  );
}
