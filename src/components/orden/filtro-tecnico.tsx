import type { Tecnico } from "@/lib/tecnicos";
import { nombresRol } from "@/config/roles";

export function FiltroTecnico({
  valor,
  opciones,
  propias,
}: {
  valor: string;
  opciones: Tecnico[];
  propias: boolean;
}) {
  return (
    <select
      name="tecnico"
      aria-label="Filtrar por responsable"
      defaultValue={valor}
      className="h-8 max-w-full min-w-0 rounded-md border border-input bg-background px-2 text-sm sm:max-w-52"
    >
      <option value="">Todos los responsables</option>
      {propias && <option value="mis">Mis órdenes</option>}
      <option value="sin">Sin asignar</option>
      <option value="reasignar">Por reasignar</option>
      {opciones.map((t) => (
        <option key={t.id} value={t.id}>
          {t.nombre} ({nombresRol[t.rol]}
          {!t.activo ? ", inactivo" : ""})
        </option>
      ))}
    </select>
  );
}
