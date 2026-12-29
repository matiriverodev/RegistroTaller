import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/supabase/database.types";

const proyecto = process.env.E2E_PROJECT ?? "";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
if (
  !/^taller-e2e-[a-z0-9]+$/.test(proyecto) ||
  url !== "http://127.0.0.1:56321"
) {
  throw new Error("Ejecutá pnpm test:e2e con Supabase descartable.");
}
const admin = createClient<Database>(url, process.env.SUPABASE_SECRET_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
function sql(sentencia: string) {
  return execFileSync(
    "docker",
    [
      "exec",
      "-i",
      "supabase_db_" + proyecto,
      "psql",
      "-U",
      "postgres",
      "-At",
      "-v",
      "ON_ERROR_STOP=1",
    ],
    { input: sentencia, encoding: "utf8" },
  ).trim();
}

async function ingresar(page: Page, rol: "admin" | "tecnico" | "recepcion") {
  const email = rol + randomUUID() + "@example.com";
  const password = randomUUID();
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error) throw error;
  await admin
    .from("perfiles")
    .insert({ id: data.user.id, nombre: rol, rol })
    .throwOnError();
  await page.goto("/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await page.waitForURL("/");
  return email;
}

const historial = (p: Page) =>
  p
    .locator("section")
    .filter({ has: p.getByRole("heading", { name: "Historial", exact: true }) })
    .locator("li");
async function cambiar(p: Page, estado: string, etiqueta: string) {
  await p.locator("#estado_destino").selectOption(estado);
  await p.getByRole("button", { name: "Cambiar estado" }).click();
  await expect(historial(p).first()).toContainText(etiqueta);
}

async function editar(p: Page, campo: string, nombre: string, valor: string) {
  const area = p.locator(`textarea[name="${campo}"]`);
  await p.getByText("Cargar " + nombre, { exact: true }).click();
  await area.fill(valor);
  const guardar = p.getByRole("button", { name: "Guardar", exact: true });
  await guardar.click();
  await expect(area).toHaveCount(0);
  await expect(p.getByText(valor, { exact: true })).toBeVisible();
  const editar = p.getByText("Editar " + nombre, { exact: true });
  await editar.click();
  await area.fill("Borrador temporal");
  // Provocar un rechazo de la acción sin modificar la orden.
  await area
    .locator("xpath=ancestor::form")
    .locator("[name=orden_id]")
    .evaluate((el) => el.remove());
  await guardar.click();
  await expect(
    p.getByRole("alert").filter({ hasText: "Falta la orden" }),
  ).toBeVisible();
  await expect(area).toHaveValue("Borrador temporal");
  await p.getByRole("button", { name: "Cancelar" }).click();
  await editar.click();
  await expect(area).toHaveValue(valor);
  await expect(p.getByText("Falta la orden.")).toHaveCount(0);
  await p.getByRole("button", { name: "Cancelar" }).click();
}

async function presupuestar(p: Page, version: number, precio: string) {
  await p.getByPlaceholder("Descripción").fill("Fuente de alimentación");
  await p.getByPlaceholder("Precio").fill(precio);
  await p.getByText("Guardar presupuesto", { exact: true }).click();
  await expect(p.getByText("v" + version, { exact: true })).toBeVisible();
}

for (const devolver of [false, true]) {
  test(
    devolver ? "Devolución sin reparar" : "Entrega con presupuesto revisado",
    async ({ page: r, browser }) => {
      const t = await browser.newPage();
      await ingresar(r, "recepcion");
      await ingresar(t, "tecnico");
      await t.goto("/personal");
      await expect(t).toHaveURL("/");
      await r.goto("/ordenes/nueva");
      await r.getByText("+ Cargar cliente nuevo").click();
      await r.locator("#cliente_nombre").fill("Cliente " + randomUUID());
      await r.locator("#cliente_telefono").fill("1155550000");
      await r.locator("#equipo_tipo").fill("Notebook");
      await r.locator("[name=falla_reportada]").fill("No enciende");
      await r.getByText("Crear orden", { exact: true }).click();
      await r.waitForURL(/\/ordenes\/[a-f0-9-]{36}$/);
      const orden = r.url();
      const id = orden.split("/").pop();
      const instante = "2026-12-16T01:30:00Z";
      sql(`update ordenes set creado_en='${instante}' where id='${id}';
 update historial_estados set fecha='${instante}' where orden_id='${id}';`);
      await r.goto("/");
      await expect(
        r.locator("tr").filter({ has: r.locator(`a[href="/ordenes/${id}"]`) }),
      ).toContainText("15/12/2026");
      await r.goto(orden);
      await expect(r.getByText(/Ingreso: 15\/12\/2026/)).toBeVisible();
      await expect(historial(r).last()).toContainText("15/12/2026 22:30");
      const documento = r.locator("article");
      await r.goto(orden + "/comprobante?tipo=ingreso");
      await expect(documento).toContainText("Comprobante de ingreso");
      await expect(documento).toContainText("15/12/2026 22:30");
      await r.goto(orden);
      await r.locator("[name=foto]").setInputFiles({
        name: "ingreso.png",
        mimeType: "image/png",
        buffer: await r.locator("h1").screenshot({ caret: "initial" }),
      });
      await r.getByText("Subir foto", { exact: true }).click();
      await expect(r.getByText("Foto subida.")).toBeVisible();
      await t.goto(orden);
      await expect(t.getByAltText("Foto de ingreso")).toHaveJSProperty(
        "complete",
        true,
      );
      await expect(t.locator("[name=foto]")).toHaveCount(0);
      await cambiar(t, "en_diagnostico", "En diagnóstico");
      await editar(t, "diagnostico", "diagnóstico", "Falla de fuente");
      await presupuestar(t, 1, "875");
      await cambiar(t, "esperando_aprobacion", "Esperando aprobación");
      const salida = orden + "/comprobante?tipo=entrega";
      await r.goto(salida);
      await expect(documento).toContainText("v1 · pendiente");
      await expect(documento).not.toContainText("Importe acordado");
      await r.goto(orden);
      await r.getByText("Cliente rechazó").click();
      await expect(r.getByText("Rechazado", { exact: true })).toBeVisible();
      await r.goto(salida);
      await r.emulateMedia({ media: "print" });
      await expect(documento).toContainText("Borrador de entrega");
      await expect(documento).toContainText("v1 · rechazado");
      await expect(documento).not.toContainText(
        /\$\s*875|Importe acordado|Firma del cliente/,
      );
      await r.emulateMedia({ media: "screen" });
      if (!devolver) {
        await t.goto(orden);
        await presupuestar(t, 2, "0");
        await r.goto(orden);
        await r.getByText("Cliente aprobó").click();
        await expect(historial(r).first()).toContainText("En reparación");
        await t.goto(orden);
        await editar(t, "pruebas", "pruebas", "Encendido correcto");
        await cambiar(t, "lista_para_retirar", "Lista para retirar");
      }
      await r.goto(orden);
      const estado = devolver ? "Devuelta sin reparar" : "Entregada";
      await cambiar(r, devolver ? "devuelta_sin_reparar" : "entregada", estado);
      await expect(historial(r)).toHaveCount(devolver ? 4 : 6);
      await r.goto(salida);
      await r.emulateMedia({ media: "print" });
      await expect(documento).toContainText(
        devolver
          ? "Comprobante de devolución sin reparar"
          : "Comprobante de entrega",
      );
      await expect(documento).toContainText("Falla de fuente");
      await expect(documento).toContainText("Firma del cliente");
      await expect(documento).not.toContainText(
        /Borrador|Trabajo realizado|\$\s*875/,
      );
      if (devolver) {
        await expect(documento).not.toContainText("Importe acordado");
      } else {
        await expect(documento).toContainText("v2 · aprobado");
        await expect(documento).toContainText(/Importe acordado\s*\$\s*0,00/);
        await expect(documento).toContainText("Encendido correcto");
      }
      await t.close();
    },
  );
}

test("Personal pagina Auth y recupera una invitación sin duplicados", async ({
  page,
  request,
}) => {
  const emailAdmin = await ingresar(page, "admin");
  for (let i = 0; i < 51; i++) {
    const { error } = await admin.auth.admin.createUser({
      email: randomUUID() + "@example.com",
      email_confirm: true,
    });
    if (error) throw error;
  }
  const segunda = await admin.auth.admin.listUsers({ page: 2, perPage: 50 });
  expect(segunda.data.users.map((u) => u.email)).toContain(emailAdmin);
  await page.goto("/personal");
  await expect(
    page.getByRole("cell", { name: emailAdmin, exact: true }),
  ).toBeVisible();
  const email = randomUUID() + "@example.com";
  async function enviar(rol: string) {
    await page.locator("#nombre").fill("Invitación de prueba");
    await page.locator("#email").fill(email);
    await page.locator("#rol").selectOption(rol);
    await page.getByRole("button", { name: "Enviar invitación" }).click();
  }
  sql(
    "alter table perfiles add constraint simular_fallo check(nombre <> 'Invitación de prueba') not valid",
  );
  try {
    await enviar("tecnico");
    await expect(page.getByText(/Se envió la invitación pero/)).toBeVisible();
  } finally {
    sql("alter table perfiles drop constraint simular_fallo");
  }
  const cuenta = () => sql(`select id from auth.users where email='${email}'`);
  const id = cuenta();
  expect(id).toMatch(/^[a-f0-9-]{36}$/);
  await enviar("tecnico");
  await expect(page.getByText(/Perfil creado para/)).toBeVisible();
  await enviar("admin");
  await expect(page.getByText(/Ya existe un usuario/)).toBeVisible();
  expect(cuenta()).toBe(id);
  expect(sql(`select rol from perfiles where id='${id}'`)).toBe("tecnico");
  const mensajes = await request.get("http://127.0.0.1:56324/api/v1/search", {
    params: { query: "to:" + email },
  });
  expect((await mensajes.json()).total).toBe(1);
});
