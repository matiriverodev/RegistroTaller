import { createClient as createSupabaseClient } from "@supabase/supabase-js";

import type { Database } from "./database.types";
import { supabaseSecretKey, supabaseUrl } from "./env";

// Cliente con la clave secreta: bypasea RLS. Solo para Server Actions y
// Route Handlers del servidor. Nunca importarlo desde un Client Component.
export function createAdminClient() {
  return createSupabaseClient<Database>(supabaseUrl(), supabaseSecretKey(), {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
