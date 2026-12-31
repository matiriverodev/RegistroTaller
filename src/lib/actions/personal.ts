"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireUsuario, type RolUsuario } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { texto, type EstadoAccion } from "@/lib/formularios";
import { listarCuentas } from "@/lib/personal";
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

function esRolValido(rol: string): rol is RolUsuario {
  return (ROLES as string[]).includes(rol);
}

export async function invitarPersonal(
  _estado: EstadoInvitacion,
  formData: FormData,
): Promise<EstadoInvitacion> {
  await requireAdmin();

  const nombre = texto(formData, "nombre");
  const email = texto(formData, "email");
  const rol = texto(formData, "rol");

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
  const cuentas = await listarCuentas(admin);
  if (!cuentas) {
    return {
      error: "No se pudieron verificar las cuentas. Reintentá más tarde.",
    };
  }
  const cuenta = cuentas.find(
    (u) => u.email.toLowerCase() === email.toLowerCase(),
  );
  const duplicado = { error: "Ya existe un usuario con ese email." };
  let id: string;
  if (cuenta) {
    if (!cuenta.invitada) return duplicado;
    id = cuenta.id;
  } else {
    const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
      redirectTo: `${appUrl()}/auth/confirm`,
      data: { nombre },
    });
    if (error || !data.user) {
      return { error: "No se pudo enviar la invitación. Probá de nuevo." };
    }
    id = data.user.id;
  }

  // Solo insertar. Un reintento nunca debe cambiar el rol ni reactivar un perfil.
  const { error: perfilError } = await admin.from("perfiles").insert({
    id,
    nombre,
    rol,
  });

  if (perfilError?.code === "23505") return duplicado;
  if (perfilError) {
    return {
      error:
        "Se envió la invitación pero no se pudo crear el perfil. Repetí los datos para completar el perfil sin reenviar el correo.",
    };
  }

  revalidatePath("/personal");
  return {
    exito: cuenta
      ? `Perfil creado para ${email} sin reenviar la invitación.`
      : `Invitación enviada a ${email}.`,
  };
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
  revalidatePath("/", "layout");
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
  revalidatePath("/", "layout");
  return undefined;
}
