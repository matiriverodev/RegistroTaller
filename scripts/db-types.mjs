// Genera los tipos de la base local. Escribe el archivo solo si la generación termina bien.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";

const destino = "src/lib/supabase/database.types.ts";

const tipos = execFileSync("supabase", ["gen", "types", "typescript"], {
  encoding: "utf8",
  stdio: ["ignore", "pipe", "inherit"],
  shell: process.platform === "win32",
});

writeFileSync(destino, tipos);
