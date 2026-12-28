"use client";

import { useActionState, useState } from "react";
import { PlusIcon, Trash2Icon } from "lucide-react";

import { crearPresupuesto } from "@/lib/actions/presupuestos";
import { formatearPesos } from "@/lib/formato";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const claseSelect =
  "h-8 w-full rounded-md border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

type Item = {
  tipo: "repuesto" | "mano_de_obra";
  descripcion: string;
  cantidad: string;
  precio_unitario: string;
};

const itemVacio: Item = {
  tipo: "repuesto",
  descripcion: "",
  cantidad: "1",
  precio_unitario: "",
};

export function PresupuestoForm({ ordenId }: { ordenId: string }) {
  const [estado, formAction, pendiente] = useActionState(
    crearPresupuesto,
    undefined,
  );
  const [items, setItems] = useState<Item[]>([{ ...itemVacio }]);

  const itemsJson = JSON.stringify(
    items.map((i) => ({
      tipo: i.tipo,
      descripcion: i.descripcion,
      cantidad: Number(i.cantidad),
      precio_unitario: i.precio_unitario.trim()
        ? Number(i.precio_unitario.replace(",", "."))
        : null,
    })),
  );

  const total = items.reduce((acc, i) => {
    const cantidad = Number(i.cantidad);
    const precio = Number(i.precio_unitario.replace(",", "."));
    return (
      acc +
      (Number.isFinite(cantidad) && Number.isFinite(precio)
        ? cantidad * precio
        : 0)
    );
  }, 0);

  function actualizar(index: number, cambios: Partial<Item>) {
    setItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, ...cambios } : item)),
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <input type="hidden" name="orden_id" value={ordenId} />
      <input type="hidden" name="items" value={itemsJson} />

      <div className="overflow-x-auto">
        <div className="flex min-w-[36rem] flex-col gap-2">
          {items.map((item, index) => (
            <div
              key={index}
              className="grid grid-cols-[7rem_1fr_4.5rem_7rem_2rem] items-end gap-2"
            >
              <select
                aria-label="Tipo de ítem"
                className={claseSelect}
                value={item.tipo}
                onChange={(e) =>
                  actualizar(index, {
                    tipo: e.target.value as Item["tipo"],
                  })
                }
              >
                <option value="repuesto">Repuesto</option>
                <option value="mano_de_obra">Mano de obra</option>
              </select>
              <Input
                aria-label="Descripción"
                required
                placeholder="Descripción"
                value={item.descripcion}
                onChange={(e) =>
                  actualizar(index, { descripcion: e.target.value })
                }
              />
              <Input
                aria-label="Cantidad"
                required
                type="number"
                min={1}
                step={1}
                placeholder="Cant."
                value={item.cantidad}
                onChange={(e) =>
                  actualizar(index, { cantidad: e.target.value })
                }
              />
              <Input
                aria-label="Precio unitario"
                required
                type="number"
                min={0}
                step="0.01"
                placeholder="Precio"
                value={item.precio_unitario}
                onChange={(e) =>
                  actualizar(index, { precio_unitario: e.target.value })
                }
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Quitar ítem"
                disabled={items.length === 1}
                onClick={() =>
                  setItems((prev) => prev.filter((_, i) => i !== index))
                }
              >
                <Trash2Icon />
              </Button>
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setItems((prev) => [...prev, { ...itemVacio }])}
        >
          <PlusIcon />
          Agregar ítem
        </Button>
        <p className="text-sm font-medium">
          Total estimado:{" "}
          <span className="font-mono">{formatearPesos(total)}</span>
        </p>
      </div>

      {estado?.error ? (
        <p role="alert" className="text-sm text-destructive">
          {estado.error}
        </p>
      ) : null}

      <div>
        <Button type="submit" disabled={pendiente}>
          {pendiente ? "Guardando…" : "Guardar presupuesto"}
        </Button>
      </div>
    </form>
  );
}
