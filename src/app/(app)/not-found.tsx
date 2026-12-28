import Link from "next/link";
export default function NoEncontrado() {
  return (
    <div className="space-y-3">
      <h1 className="text-xl font-semibold">Registro no encontrado</h1>
      <p>Revisá el enlace o buscá el registro en el listado.</p>
      <Link href="/" className="underline">
        Volver a órdenes
      </Link>
    </div>
  );
}
