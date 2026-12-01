"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireUsuario, type RolUsuario } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { appUrl } from "@/lib/supabase/env";

const ROLES: RolUsuario[] = ["admin", "recepcion", "tecnico"];

async function requireAdmin() {
  const usuario = await requireUsuario();
  if (usuario.rol !== "admin") {
    redirect("/");
  }
  return usuario;
}

export type EstadoInvitacion = { error?: string; exito?: string } | undefined;

export type EstadoAccion = { error?: string } | undefined;

function esRolValido(rol: string): rol is RolUsuario {
  return (ROLES as string[]).includes(rol);
}

export async function invitarPersonal(
  _estado: EstadoInvitacion,
  formData: FormData,
): Promise<EstadoInvitacion> {
  await requireAdmin();

  const nombre = String(formData.get("nombre") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const rol = String(formData.get("rol") ?? "");

  if (!nombre) {
    return { error: "Completá el nombre." };
  }
  if (!email.includes("@")) {
    return { error: "Ingresá un email válido." };
  }
  if (!esRolValido(rol)) {
    return { error: "Elegí un rol válido." };
  }

  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
    redirectTo: `${appUrl()}/auth/confirm`,
    data: { nombre },
  });

  if (error || !data.user) {
    const mensaje = error?.message ?? "";
    return {
      error: mensaje.toLowerCase().includes("already")
        ? "Ya existe un usuario con ese email."
        : "No se pudo enviar la invitación. Probá de nuevo.",
    };
  }

  const { error: perfilError } = await admin.from("perfiles").insert({
    id: data.user.id,
    nombre,
    rol,
  });

  if (perfilError) {
    return {
      error:
        "Se envió la invitación pero no se pudo crear el perfil. Avisale al equipo técnico.",
    };
  }

  revalidatePath("/personal");
  return { exito: `Invitación enviada a ${email}.` };
}

export async function cambiarRolPersonal(
  personalId: string,
  rol: string,
): Promise<EstadoAccion> {
  const admin = await requireAdmin();

  if (!esRolValido(rol)) {
    return { error: "Rol inválido." };
  }
  if (personalId === admin.id && rol !== "admin") {
    return { error: "No podés quitarte el rol de administrador." };
  }

  const supabase = createAdminClient();
  const { error } = await supabase
    .from("perfiles")
    .update({ rol })
    .eq("id", personalId);

  if (error) {
    return { error: "No se pudo cambiar el rol." };
  }

  revalidatePath("/personal");
  return undefined;
}

export async function alternarActivoPersonal(
  personalId: string,
  activo: boolean,
): Promise<EstadoAccion> {
  const admin = await requireAdmin();

  if (personalId === admin.id && !activo) {
    return { error: "No podés desactivar tu propio usuario." };
  }

  const supabase = createAdminClient();
  const { error } = await supabase
    .from("perfiles")
    .update({ activo })
    .eq("id", personalId);

  if (error) {
    return { error: "No se pudo actualizar el estado del usuario." };
  }

  revalidatePath("/personal");
  return undefined;
}
