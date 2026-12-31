import Link from "next/link";
import { Button } from "@/components/ui/button";

export function Paginacion({
  pagina,
  siguiente,
  filtros = {},
  ancla = "",
}: {
  pagina: number;
  ancla?: string;
  siguiente: boolean;
  filtros?: Record<string, string>;
}) {
  if (pagina === 1 && !siguiente) return null;
  function enlace(n: number) {
    const params = new URLSearchParams(filtros);
    params.set("pagina", String(n));
    return "?" + params.toString() + ancla;
  }
  return (
    <nav
      aria-label={ancla ? "Páginas de cobros" : "Páginas de órdenes"}
      className="flex flex-wrap items-center justify-center gap-3 text-sm"
    >
      {pagina > 1 && (
        <Button variant="outline" size="sm" asChild>
          <Link href={enlace(pagina - 1)}>Anterior</Link>
        </Button>
      )}
      <span aria-current="page">Página {pagina}</span>
      {siguiente && (
        <Button variant="outline" size="sm" asChild>
          <Link href={enlace(pagina + 1)}>Siguiente</Link>
        </Button>
      )}
    </nav>
  );
}
