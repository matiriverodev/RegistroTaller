import { createHash, createHmac } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { supabaseSecretKey } from "@/lib/supabase/env";

const headers = { "Cache-Control": "private, no-store" };
function fallo(status: number) {
  return new Response(null, { status, headers });
}

// Algunos proxies omiten Content-Length. Acotar la lectura también en ese caso.
async function leerSecreto(request: Request) {
  const lector = request.body?.getReader();
  if (!lector) return "";
  let texto = "";
  while (true) {
    const { value, done } = await lector.read();
    if (done) return texto;
    if (texto.length + value.byteLength > 64) {
      await lector.cancel();
      return "";
    }
    texto += Buffer.from(value).toString("latin1");
  }
}

export async function POST(request: Request) {
  try {
    // Vercel sobrescribe este encabezado. Fuera de Vercel se comparte el límite.
    const ip = process.env.VERCEL
      ? request.headers.get("x-vercel-forwarded-for")
      : null;
    const origen = createHmac("sha256", supabaseSecretKey())
      .update("qr:" + (ip || "local"))
      .digest("hex");
    const body = await leerSecreto(request);
    const huella = /^[a-f0-9]{64}$/.test(body)
      ? createHash("sha256").update(body).digest("hex")
      : "";
    const { data, error } = await createAdminClient()
      .rpc("consultar_qr", { p_huella: huella, p_origen: origen })
      .maybeSingle();
    if (error) return fallo(503);
    if (!data) return fallo(404);
    if (data.estado === "limite") return fallo(429);
    const { numero, estado, fecha } = data;
    return Response.json({ numero, estado, fecha }, { headers });
  } catch {
    return fallo(503);
  }
}
