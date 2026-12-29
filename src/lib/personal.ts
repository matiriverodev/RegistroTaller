import "server-only";

import { registrarErrorLectura } from "@/lib/lecturas";
import type { createAdminClient } from "@/lib/supabase/admin";

type Cuenta = { id: string; email: string; invitada: boolean };

export async function listarCuentas(
  admin: ReturnType<typeof createAdminClient>,
) {
  const cuentas: Cuenta[] = [];
  const perPage = 50;
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
    if (error) {
      registrarErrorLectura("cuentas de personal", error);
      return null;
    }
    for (const usuario of data.users) {
      if (usuario.email)
        cuentas.push({
          id: usuario.id,
          email: usuario.email,
          invitada: Boolean(usuario.invited_at),
        });
    }
    if (data.users.length < perPage) return cuentas;
  }
}
