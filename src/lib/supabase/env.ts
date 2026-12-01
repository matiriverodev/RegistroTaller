function requerida(nombre: string, valor: string | undefined): string {
  if (!valor) {
    throw new Error(
      `Falta la variable de entorno ${nombre}. Copiá .env.example a .env.local y completala.`,
    );
  }
  return valor;
}

export const supabaseUrl = () =>
  requerida("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL);

export const supabasePublishableKey = () =>
  requerida(
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );

// Clave secreta de Supabase: solo servidor (Server Actions y Route Handlers).
// Para el entorno local, es el SECRET_KEY que muestra `pnpm supabase:status`.
export const supabaseSecretKey = () =>
  requerida("SUPABASE_SECRET_KEY", process.env.SUPABASE_SECRET_KEY);

// URL pública de la aplicación, usada en los enlaces de los emails de Supabase.
export const appUrl = () =>
  process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
