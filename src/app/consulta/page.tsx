import { Consulta } from "./consulta";

export const metadata = {
  title: "Consulta de orden",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function PaginaConsulta() {
  return <Consulta />;
}
