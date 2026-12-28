export const TAMANO_PAGINA = 25;

export function paginaValida(valor: string | string[] | undefined) {
  if (typeof valor !== "string" || !/^[1-9]\d{0,7}$/.test(valor)) return 1;
  return Number(valor);
}

export function esIdValido(id: string) {
  return /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id);
}

// Nunca incluir búsquedas, identificadores, mensajes ni detalles del proveedor.
export function registrarErrorLectura(
  consulta: string,
  error: { code?: string },
) {
  const codigo = error.code ?? "";
  console.error("Error de lectura", {
    consulta,
    codigo: /^(?:[0-9A-Z]{5}|PGRST\d{3})$/.test(codigo) ? codigo : "SIN_CODIGO",
  });
}
