import jsQR from "jsqr";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { extractText, getDocumentProxy } from "unpdf";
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

async function crearOrden(r: Page) {
  await r.goto("/ordenes/nueva");
  await r.getByText("+ Cargar cliente nuevo").click();
  await r.locator("#cliente_nombre").fill("Cliente " + randomUUID());
  await r.locator("#cliente_telefono").fill("1155550000");
  await r.locator("#equipo_tipo").fill("Notebook");
  await r.locator("[name=falla_reportada]").fill("No enciende");
  await r.getByText("Crear orden", { exact: true }).click();
  await r.waitForURL(/\/ordenes\/[a-f0-9-]{36}$/);
  return r.url();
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
      const orden = await crearOrden(r);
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
      const png = await r.locator("h1").screenshot({ caret: "initial" });
      await r.locator("[name=foto]").setInputFiles({
        name: "ingreso.png",
        mimeType: "image/png",
        buffer: png,
      });
      await r.getByText("Subir foto", { exact: true }).click();
      await expect(r.getByText("Foto subida.")).toBeVisible();
      await t.goto(orden);
      await expect(t.getByAltText("Foto de ingreso")).toHaveJSProperty(
        "complete",
        true,
      );
      await expect(t.locator("[name=foto]")).toHaveCount(0);
      await t.getByRole("button", { name: "Abrir foto 1 de 1" }).click();
      await descargar(t, "01.png", png);
      await t.keyboard.press("Escape");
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
      await expect(r.getByRole("button", { name: "Quitar foto" })).toHaveCount(
        0,
      );
      await r.getByRole("button", { name: "Abrir foto 1 de 1" }).click();
      await descargar(r, "01.png", png);
      await r.keyboard.press("Escape");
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

test("Presupuestos A4 por versión, descargas y permisos", async ({
  page,
  browser,
  request,
}) => {
  const email = await ingresar(page, "admin");
  const orden = await crearOrden(page);
  const id = orden.split("/").pop()!;
  const v1 = randomUUID();
  const v2 = randomUUID();
  sql(`
    insert into presupuestos(id,orden_id,version,total,respuesta,nota_respuesta,creado_en)
    values ('${v1}','${id}',1,17500.50,'rechazado','Nota privada','2026-12-16T01:30:00Z'),
           ('${v2}','${id}',2,0,'aprobado',null,now());
    insert into presupuesto_items(presupuesto_id,tipo,descripcion,cantidad,precio_unitario)
    values ('${v1}','repuesto','Conector de alimentación',2,1250.25),
           ('${v1}','mano_de_obra','Instalación',1,15000),
           ('${v2}','mano_de_obra','Ajuste sin cargo',1,0);
  `);
  const estado = () =>
    sql(`select row_to_json(p) from presupuestos p where orden_id='${id}' order by version;
    select row_to_json(i) from presupuesto_items i where presupuesto_id in ('${v1}','${v2}') order by id`);
  const antes = estado();
  const ruta = `${orden}/presupuestos/${v1}/pdf`;
  const anonimo = await request.get(ruta, { maxRedirects: 0 });
  expect(anonimo.status()).toBe(307);
  expect(
    (await page.request.get(ruta.replace(id, randomUUID()))).status(),
  ).toBe(404);
  const vista = await page.request.get(ruta);
  expect(vista.status()).toBe(200);
  expect(vista.headers()["content-type"]).toBe("application/pdf");
  expect(vista.headers()["content-disposition"]).toMatch(/^inline/);
  expect(vista.headers()["cache-control"]).toContain("no-store");

  for (const version of [1, 2]) {
    await page.setViewportSize(
      version === 1
        ? { width: 1280, height: 800 }
        : { width: 360, height: 800 },
    );
    await page.goto(orden);
    const enlace = page.getByRole("link", {
      name: `Descargar PDF del presupuesto v${version}`,
    });
    await expect(
      page.getByRole("link", {
        name: `Ver e imprimir presupuesto v${version}`,
      }),
    ).toHaveAttribute(
      "href",
      new URL(version === 1 ? ruta : ruta.replace(v1, v2)).pathname,
    );
    await expect(enlace).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(page.viewportSize()!.width);
    const descarga = page.waitForEvent("download");
    await enlace.click();
    const archivo = await descarga;
    expect(archivo.suggestedFilename()).toMatch(
      /^OT-\d{6}-presupuesto-v[12]\.pdf$/,
    );
    const bytes = await readFile(await archivo.path());
    const { text } = await extractText(new Uint8Array(bytes), {
      mergePages: true,
    });
    expect(text).toContain(`Presupuesto v${version}`);
    expect(text).toContain("RegistroTaller");
    expect(text).toContain("Notebook");
    expect(text).not.toMatch(/Nota privada|No enciende/);
    if (version === 1) {
      expect(text).toContain("15/12/2026 22:30");
      expect(text).toContain("Rechazado");
      expect(text).toContain("Materiales");
      expect(text).toContain("Mano de obra");
      expect(text).toContain(
        "Conector de alimentación 2 $ 1.250,25 $ 2.500,50",
      );
      expect(text).toContain("Total en ARS $ 17.500,50");
      await expect(page.getByText(/\$\s*17\.500,50/)).toBeVisible();
    } else {
      expect(text).toContain("Aprobado");
      expect(text).toContain("Total en ARS $ 0,00");
      expect(text).not.toContain("Conector");
    }
  }
  expect(estado()).toBe(antes);
  const v3 = randomUUID();
  sql(`insert into presupuestos(id,orden_id,version,total) values ('${v3}','${id}',3,1001);
    insert into presupuesto_items(presupuesto_id,tipo,descripcion,cantidad,precio_unitario)
    select '${v3}','repuesto','Pieza '||n||case when n=1 then repeat(' descripción larga',300)||' FINLARGO' else '' end,1,1 from generate_series(1,1001) n`);
  const tecnico = await browser.newPage();
  await ingresar(tecnico, "tecnico");
  const largo = await tecnico.request.get(ruta.replace(v1, v3));
  expect(largo.status()).toBe(200);
  const pdf = await getDocumentProxy(new Uint8Array(await largo.body()));
  const { text, totalPages } = await extractText(pdf);
  expect(totalPages).toBeGreaterThan(1);
  for (let i = 1; i <= totalPages; i++) {
    const hoja = await pdf.getPage(i);
    const { width, height } = hoja.getViewport({ scale: 1 });
    expect(Math.round(width)).toBe(595);
    expect(Math.round(height)).toBe(842);
    expect(text[i - 1]).toContain(`Página ${i} de ${totalPages}`);
  }
  const contenido = text.join(" ");
  expect(contenido).toContain("Pendiente");
  expect(contenido).toContain("FINLARGO");
  expect(contenido.match(/Pieza \d+/g)).toHaveLength(1001);
  expect(contenido).toContain("Total en ARS $ 1.001,00");
  await pdf.loadingTask.destroy();
  await tecnico.close();
  sql(
    `update perfiles set activo=false where id=(select id from auth.users where email='${email}')`,
  );
  const inactivo = await page.request.get(ruta, { maxRedirects: 0 });
  expect(inactivo.status()).toBe(307);
  expect(new URL(inactivo.headers().location, orden).pathname).toBe("/login");
});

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

async function descargar(page: Page, sufijo: string, original: Buffer) {
  const numero = (
    await page.locator("h1").filter({ hasText: /^OT / }).innerText()
  ).replace("OT ", "");
  const espera = page.waitForEvent("download", { timeout: 10000 });
  await page.getByRole("button", { name: "Descargar original" }).click();
  const descarga = await espera;
  expect(descarga.suggestedFilename()).toBe(`OT-${numero}-foto-${sufijo}`);
  expect((await readFile(await descarga.path())).equals(original)).toBe(true);
}

test("Visor de fotos, originales, reintentos y gestos táctiles", async ({
  page,
  browser,
}) => {
  await ingresar(page, "recepcion");
  const orden = await crearOrden(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  const png = await page.screenshot();
  const jpg = await page.screenshot({ type: "jpeg" });
  const heic = await readFile("e2e/fixtures/muestra.heic");
  for (const [i, buffer] of [png, jpg, heic].entries()) {
    const tipo = ["png", "jpeg", "heic"][i];
    await page.locator("[name=foto]").setInputFiles({
      name: "foto." + tipo,
      mimeType: "image/" + tipo,
      buffer,
    });
    await page.getByText("Subir foto", { exact: true }).click();
    await expect(
      page.getByRole("button", { name: `Abrir foto 1 de ${i + 1}` }),
    ).toBeVisible();
  }
  const boton = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await boton("Abrir foto 1 de 3").click();
  const visor = page.getByRole("dialog");
  await expect(visor).toContainText("1 de 3");
  await boton("Pantalla completa").click();
  await expect(boton("Salir de pantalla completa")).toBeVisible();
  await boton("Salir de pantalla completa").click();
  await boton("Ampliar").click();
  await expect(boton("Reducir")).toBeEnabled();
  const imagen = visor.getByAltText(/^Foto 1 de la OT/);
  await expect
    .poll(async () => (await imagen.boundingBox())?.width)
    .toBeGreaterThan(1280);
  await page.mouse.move(640, 360);
  await page.mouse.down();
  await page.mouse.move(800, 360, { steps: 8 });
  await page.mouse.up();
  await expect
    .poll(async () =>
      imagen.evaluate(
        (el) =>
          el.getBoundingClientRect().left +
          el.getBoundingClientRect().width / 2,
      ),
    )
    .toBeGreaterThan(660);
  await boton("Restablecer zoom").click();
  await expect(boton("Reducir")).toBeDisabled();
  await page.keyboard.press("ArrowRight");
  await expect(visor).toContainText("2 de 3");
  await page.route(
    "**/storage/v1/object/orden-fotos/**",
    (route) => route.abort(),
    { times: 1 },
  );
  await boton("Descargar original").click();
  await expect(visor.getByRole("alert")).toContainText("No se pudo descargar");
  await descargar(page, "02.jpg", jpg);
  await boton("Siguiente").click();
  await expect(visor).toContainText("3 de 3");
  await expect(
    visor.getByText(/Vista previa no disponible/).first(),
  ).toBeVisible();
  await descargar(page, "03.heic", heic);
  await page.keyboard.press("Escape");
  await expect(visor).toHaveCount(0);

  const movil = await browser.newPage({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  });
  await ingresar(movil, "admin");
  await movil.goto(orden);
  await movil.getByRole("button", { name: "Abrir foto 1 de 3" }).tap();
  const dialogo = movil.getByRole("dialog");
  await expect(dialogo.getByRole("button", { name: "Ampliar" })).toBeEnabled();
  const cdp = await movil.context().newCDPSession(movil);
  const tocar = (
    type: "touchStart" | "touchMove" | "touchEnd",
    ...xs: number[]
  ) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: xs.map((x, id) => ({ x, y: 420, id })),
    });
  await tocar("touchStart", 150, 240);
  await tocar("touchMove", 120, 270);
  await tocar("touchMove", 80, 310);
  await tocar("touchEnd");
  await expect(dialogo.getByRole("button", { name: "Reducir" })).toBeEnabled();
  // Separar el gesto CDP de dos dedos del toque de Playwright.
  await movil.waitForTimeout(400);
  await dialogo.getByRole("button", { name: "Restablecer zoom" }).tap();
  await expect(dialogo.getByRole("button", { name: "Reducir" })).toBeDisabled();
  // Separar el siguiente gesto del intervalo de doble toque.
  await movil.waitForTimeout(400);
  await tocar("touchStart", 320);
  await tocar("touchMove", 240);
  await tocar("touchMove", 80);
  await tocar("touchEnd");
  await expect(dialogo).toContainText("2 de 3");
  await descargar(movil, "02.jpg", jpg);
  await movil.close();

  // Forzar el vencimiento de la URL inicial, sin alterar el objeto privado.
  const caducada = /\/object\/sign\/orden-fotos\/.*\.png\?/;
  await page.route(caducada, (route) =>
    route.fulfill({ status: 403, body: "Vencido" }),
  );
  await page.reload();
  await boton("Abrir foto 1 de 3").click();
  await expect(
    visor.getByText(/Vista previa no disponible/).first(),
  ).toBeVisible();
  // Supabase firma con precisión de segundos. El 403 simulado no envejece
  // el enlace y una renovación inmediata puede devolver la misma URL.
  const segundo = await page.evaluate(() => Math.floor(Date.now() / 1000));
  await page.waitForFunction(
    (anterior) => Math.floor(Date.now() / 1000) > anterior,
    segundo,
  );
  await page.unroute(caducada);
  await boton("Reintentar").click();
  await expect(imagen).toHaveJSProperty("naturalWidth", 1280);
  await page.keyboard.press("Escape");
  await expect(visor).toHaveCount(0);
  await boton("Abrir foto 1 de 3").click();
  await descargar(page, "01.png", png);
});

test("Portada pública, acceso al tablero y cierre de sesión", async ({
  page,
}) => {
  const portada = page.getByRole("heading", {
    name: "Cada reparación, bajo control.",
  });
  const tablero = page.getByRole("heading", { name: "Órdenes", exact: true });
  await page.goto("/?q=privado&estado=recibida&pagina=2");
  await expect(portada).toBeVisible();
  const preguntas = page.getByRole("region", { name: "Preguntas frecuentes" });
  await expect(preguntas).toBeVisible();
  await expect(page.getByRole("link", { name: "Órdenes" })).toHaveCount(0);
  await expect(page.getByLabel("Buscar órdenes")).toHaveCount(0);
  await page.getByRole("link", { name: "Ver funcionalidades" }).click();
  await expect(page).toHaveURL(/#funcionalidades$/);
  await expect(
    page.getByRole("heading", {
      name: "Una orden para todo el trabajo del taller",
    }),
  ).toBeInViewport();
  const accesos = page
    .getByRole("main")
    .getByRole("link", { name: "Iniciar sesión" });
  await expect(accesos).toHaveCount(2);
  await expect(accesos.last()).toHaveAttribute("href", "/login");
  await accesos.first().click();
  await expect(page).toHaveURL("/login");
  await expect(page.locator("#email")).toBeVisible();
  for (const ruta of [
    "/personal",
    "/cuenta",
    "/ordenes/nueva",
    "/ordenes/" + randomUUID(),
  ]) {
    await page.goto(ruta);
    await expect(page).toHaveURL("/login");
  }
  await ingresar(page, "recepcion");
  await expect(tablero).toBeVisible();
  await expect(preguntas).toHaveCount(0);
  await expect(page).toHaveTitle("Órdenes | RegistroTaller");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex/,
  );
  await expect(page.locator('meta[property="og:image"]')).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Abrir menú" }).click();
  await expect(
    page.getByRole("dialog").getByRole("link", { name: "Órdenes" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/login");
  await expect(page).toHaveURL("/");
  await page.goto("/?q=ejemplo&estado=recibida&pagina=2");
  await expect(page.getByLabel("Buscar órdenes")).toHaveValue("ejemplo");
  await expect(page.locator('select[name="estado"]')).toHaveValue("recibida");
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page).toHaveURL("/login");
  await page.getByRole("link", { name: "RegistroTaller" }).click();
  await expect(portada).toBeVisible();
  await expect(tablero).toHaveCount(0);
});

test("Un perfil desactivado pierde el acceso sin bucles de redirección", async ({
  page,
}) => {
  const email = await ingresar(page, "tecnico");
  await expect(page.getByLabel("Buscar órdenes")).toBeVisible();
  sql(
    `update perfiles set activo=false where id=(select id from auth.users where email='${email}')`,
  );
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Cada reparación, bajo control." }),
  ).toBeVisible();
  await expect(page.getByLabel("Buscar órdenes")).toHaveCount(0);
  await page.goto("/cuenta");
  await expect(page).toHaveURL("/login");
});

test("Abrir otra pregunta cierra la anterior y permite cerrar la última", async ({
  browser,
}) => {
  const page = await browser.newPage({
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  });
  await page.goto("/");
  const seccion = page.getByRole("region", { name: "Preguntas frecuentes" });
  const preguntas = seccion.locator("summary");
  const respuestas = seccion.locator("details p");
  await expect(preguntas).toHaveCount(6);
  await expect(seccion.locator("details[open]")).toHaveCount(0);
  await preguntas.first().click();
  await expect(respuestas.first()).toBeVisible();
  await preguntas.nth(1).tap();
  await expect(respuestas.first()).toBeHidden();
  await expect(respuestas.nth(1)).toBeVisible();
  await preguntas.first().click();
  await expect(respuestas.nth(1)).toBeHidden();
  await expect(respuestas.first()).toBeVisible();
  await preguntas.first().tap();
  await expect(seccion.locator("details[open]")).toHaveCount(0);
  await page.close();
});

test("Las preguntas desplazan las filas gradualmente y respetan el movimiento reducido", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const seccion = page.getByRole("region", { name: "Preguntas frecuentes" });
  await seccion.scrollIntoViewIfNeeded();
  const medir = () =>
    seccion.evaluate(async (elemento) => {
      const [primera, segunda] = elemento.querySelectorAll("summary");
      const posicion = () =>
        segunda.getBoundingClientRect().top + window.scrollY;
      const inicio = posicion();
      primera.click();
      const posiciones = new Set([posicion()]);
      // Medir la fila real, incluidas las transiciones de ::details-content.
      const hasta = performance.now() + 450;
      while (performance.now() < hasta) {
        await new Promise(requestAnimationFrame);
        posiciones.add(posicion());
      }
      return { inicio, fin: posicion(), distintas: posiciones.size };
    });
  const apertura = await medir();
  expect(apertura.fin).toBeGreaterThan(apertura.inicio);
  expect(apertura.distintas).toBeGreaterThan(2);
  const cierre = await medir();
  expect(cierre.fin).toBe(apertura.inicio);
  expect(cierre.distintas).toBeGreaterThan(2);

  await page.emulateMedia({ reducedMotion: "reduce" });
  const inmediata = await medir();
  expect(inmediata.fin).toBeGreaterThan(inmediata.inicio);
  expect(inmediata.distintas).toBe(1);
});

test("La portada móvil conserva la orden y respeta el movimiento reducido", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.goto("/");
  const ejemplo = page.locator("figure");
  await expect(ejemplo).toContainText("OT—000128");
  await expect(ejemplo.locator('[aria-current="step"]')).toHaveText(
    "Reparación",
  );
  await expect(page.getByRole("button", { name: "Abrir menú" })).toHaveCount(0);
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(ejemplo.locator(".portada-avance").first()).toHaveCSS(
    "animation-name",
    "none",
  );
  await page.getByRole("button", { name: "Cambiar tema claro/oscuro" }).click();
  await expect(page.locator("html")).not.toHaveClass(/dark/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(ejemplo.locator(".portada-avance").first()).toHaveCSS(
    "animation-name",
    "portada-avanzar",
  );
  await page.getByRole("link", { name: "Acceso del personal" }).click();
  await expect(page).toHaveURL("/login");
});

test("Metadatos, teclado y aislamiento de la portada", async ({
  page,
  request,
}) => {
  const consultas: string[] = [];
  page.on("request", (r) => {
    const { pathname } = new URL(r.url());
    if (/^\/(rest|storage)\/v1\/|^\/(ordenes|equipos)\//.test(pathname))
      consultas.push(pathname);
  });
  await page.goto("/");
  await expect(page).toHaveTitle(
    "Gestión de reparaciones para talleres | RegistroTaller",
  );
  await expect(page.locator("h1")).toHaveCount(1);
  const base = new URL("/", page.url());
  const canonical = await page
    .locator('link[rel="canonical"]')
    .getAttribute("href");
  const compartida = await page
    .locator('meta[property="og:url"]')
    .getAttribute("content");
  expect(new URL(canonical ?? "").href).toBe(base.href);
  expect(new URL(compartida ?? "").href).toBe(base.href);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    "content",
    new URL("/registro-taller.png", base).href,
  );
  const imagen = await request.get("/registro-taller.png");
  expect(imagen.headers()["content-type"]).toContain("image/png");
  const png = await imagen.body();
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);

  for (const nombre of [
    "RegistroTaller",
    "Funcionalidades",
    "Cambiar tema claro/oscuro",
    "Iniciar sesión",
  ]) {
    await page.keyboard.press("Tab");
    const foco = page.locator(":focus-visible");
    await expect(foco).toHaveAccessibleName(nombre);
    await expect(foco).toHaveCSS("outline-style", "solid");
  }
  await page.keyboard.press("Tab");
  await expect(page.locator("main a").first()).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Ver funcionalidades" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#funcionalidades")).toBeFocused();
  const filas = page.locator('section[aria-labelledby="preguntas"] details');
  await expect(filas).toHaveCount(6);
  for (const fila of await filas.all()) {
    await page.keyboard.press("Tab");
    const pregunta = fila.locator("summary");
    await expect(pregunta).toBeFocused();
    await expect(pregunta).toHaveCSS("outline-style", "solid");
    await page.keyboard.press("Enter");
    await expect(fila.locator("p")).toBeVisible();
    await expect(filas.locator("p:visible")).toHaveCount(1);
  }
  await page.keyboard.press("Space");
  await expect(filas.locator("p:visible")).toHaveCount(0);
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("main").getByRole("link", { name: "Iniciar sesión" }).last(),
  ).toBeFocused();
  expect(consultas).toEqual([]);

  // La sesión del personal se crea en el navegador. request sigue siendo anónimo.
  await ingresar(page, "recepcion");
  const orden = await crearOrden(page);
  const id = orden.split("/").pop();
  const cliente = sql(
    `select c.nombre from clientes c join ordenes o on o.cliente_id=c.id where o.id='${id}'`,
  );
  expect(cliente).toMatch(/^Cliente /);
  await page.goto("/");
  await expect(page.getByText(cliente, { exact: true }).first()).toBeVisible();
  for (const rsc of [false, true]) {
    const respuesta = await request.get("/", {
      headers: rsc ? { RSC: "1" } : { "User-Agent": "facebookexternalhit/1.1" },
    });
    expect(respuesta.status()).toBe(200);
    expect(respuesta.headers()["content-type"]).toContain(
      rsc ? "text/x-component" : "text/html",
    );
    const contenido = await respuesta.text();
    expect(contenido).toContain("Cada reparación, bajo control.");
    expect(contenido).not.toContain(cliente);
    expect(contenido).not.toContain(id);
    expect(contenido).not.toContain("/storage/v1/object/sign/");
    if (!rsc)
      expect(contenido.split("</head>")[0]).toContain('property="og:image"');
  }
});

test("Paginación filtrada y vencimiento de la sesión del personal", async ({
  page,
}) => {
  const lote = "Portada" + randomUUID().slice(0, 8);
  sql(`insert into clientes (nombre,telefono)
    select '${lote}-'||lpad(i::text,2,'0'),'Prueba-'||i from generate_series(1,26) i;
    insert into equipos (cliente_id,tipo)
    select id,'Notebook' from clientes where nombre like '${lote}-%';
    insert into ordenes (cliente_id,equipo_id,falla_reportada)
    select c.id,e.id,'Prueba de paginación' from equipos e join clientes c on e.cliente_id=c.id
    where c.nombre like '${lote}-%' order by c.nombre;`);
  await ingresar(page, "recepcion");
  await page.getByLabel("Buscar órdenes").fill(lote);
  await page.getByLabel("Filtrar por estado").selectOption("recibida");
  await page.getByRole("button", { name: "Buscar", exact: true }).click();
  const filas = page.locator("tbody tr");
  await expect(filas).toHaveCount(25);
  await page.getByRole("link", { name: "Siguiente" }).click();
  await expect(filas).toHaveCount(1);
  await expect(filas).toContainText(lote + "-01");
  await expect(page.getByLabel("Buscar órdenes")).toHaveValue(lote);
  await expect(page.getByLabel("Filtrar por estado")).toHaveValue("recibida");
  const segunda = page.url();
  await page.getByRole("link", { name: "Anterior" }).click();
  await expect(filas).toHaveCount(25);

  // Vencer las cookies del navegador sin cerrar la sesión desde la aplicación.
  const sesion = (await page.context().cookies()).filter((c) =>
    c.name.includes("-auth-token"),
  );
  expect(sesion.length).toBeGreaterThan(0);
  await page.context().addCookies(
    sesion.map((c) => ({
      ...c,
      expires: Math.floor(Date.now() / 1000) - 60,
    })),
  );
  await page.goto(segunda);
  await expect(
    page.getByRole("heading", { name: "Cada reparación, bajo control." }),
  ).toBeVisible();
  await expect(filas).toHaveCount(0);
  await expect(page.getByRole("main")).not.toContainText(lote);
  await page.goto("/cuenta");
  await expect(page).toHaveURL("/login");
});

test("Seña, entrega con deuda y saldo a favor del cliente", async ({
  page,
  browser,
}, info) => {
  await ingresar(page, "recepcion");
  const orden = await crearOrden(page);
  const id = orden.split("/").pop();
  const caja = page.locator("#cobros");
  const resumen = caja.locator("dl");
  const cobrar = async (valor: string, medio: string) => {
    await caja.getByLabel("Medio de pago").selectOption(medio);
    await caja.getByLabel("Importe (ARS)").fill(valor);
    if (valor === "75000,50")
      await expect(caja.getByRole("status")).toContainText(/5\.000,50 a favor/);
    await caja.getByRole("button", { name: "Registrar cobro" }).click();
  };
  await expect(caja.getByLabel("Concepto").locator("option")).toHaveCount(1);
  await cobrar("100,001", "efectivo");
  await expect(caja.getByRole("alert")).toContainText("hasta dos decimales");
  await expect(caja.locator("li")).toHaveCount(0);
  await cobrar("30000", "efectivo");
  await expect(resumen).toContainText(/Anticipo.*30\.000/);
  const t = await browser.newPage();
  await ingresar(t, "tecnico");
  await t.goto(orden);
  await expect(t.locator("h1")).toContainText("OT");
  await expect(t.locator("#cobros")).toHaveCount(0);
  await cambiar(t, "en_diagnostico", "En diagnóstico");
  await presupuestar(t, 1, "100000");
  await cambiar(t, "esperando_aprobacion", "Esperando aprobación");
  await page.reload();
  await page.getByText("Cliente aprobó").click();
  await expect(historial(page).first()).toContainText("En reparación");
  await t.reload();
  await editar(t, "pruebas", "pruebas", "Encendido correcto");
  await cambiar(t, "lista_para_retirar", "Lista para retirar");
  await page.reload();
  await expect(resumen).toContainText(/Saldo pendiente.*70\.000/);
  await cobrar("70000", "transferencia");
  await expect(resumen).toContainText("Orden saldada");
  await caja.locator("summary").first().press("Enter");
  await caja
    .getByRole("textbox", { name: "Motivo de la reversión" })
    .fill("Importe equivocado");
  await caja.getByRole("button", { name: "Confirmar reversión" }).click();
  await expect(resumen).toContainText(/Saldo pendiente.*70\.000/);
  await expect(page.getByText(/Podés entregar el equipo/)).toBeVisible();
  await cambiar(page, "entregada", "Entregada");
  await cobrar("75000,50", "mercado_pago");
  await expect(resumen).toContainText(/Saldo a favor del cliente.*5\.000,50/);
  await expect(caja.locator("li")).toHaveCount(4);
  await expect(caja).toContainText("Importe equivocado");
  async function verificarAnchos(p: Page, nombre: string) {
    for (const colorScheme of ["light", "dark"] as const) {
      await p.emulateMedia({ colorScheme });
      for (const width of [360, 390, 768, 1280, 1440]) {
        await p.setViewportSize({ width, height: 900 });
        await p.reload();
        const zona = p.locator(nombre === "orden" ? "#cobros" : "main");
        await expect(zona).toContainText(
          nombre === "cierre" ? "105.000,50" : "5.000,50",
        );
        await p.evaluate(() => document.fonts.ready.then(() => true));
        expect(
          await zona.evaluate(
            (el) =>
              el.scrollWidth <= el.clientWidth &&
              document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBeTruthy();
        if (width === 360 || width === 1280)
          await zona.screenshot({
            style: "body > header { visibility: hidden; }",
            path: info.outputPath(nombre + colorScheme + width + ".png"),
          });
      }
    }
  }
  await verificarAnchos(page, "orden");
  await page.goto("/cobros");
  await page.getByRole("link", { name: "A favor del cliente" }).click();
  await expect(page.locator(`a[href="/ordenes/${id}#cobros"]`)).toContainText(
    "5.000,50",
  );
  await verificarAnchos(page, "saldos");
  await page.goto("/caja");
  await expect(page).toHaveURL("/");
  const a = await browser.newPage();
  await ingresar(a, "admin");
  await a.getByRole("link", { name: "Cierre diario" }).click();
  await expect(
    a.getByRole("heading", { name: "Total del día" }).locator(".."),
  ).toContainText(/175\.000,50.*70\.000,00.*105\.000,50/);
  await verificarAnchos(a, "cierre");
  await a.getByLabel("Día del taller").fill("2020-01-01");
  await a.getByRole("button", { name: "Consultar" }).click();
  await expect(a).toHaveURL(/dia=2020-01-01/);
  await expect(
    a.getByRole("heading", { name: "Total del día" }).locator(".."),
  ).toContainText(/Neto.*\$\s*0,00/);
  await a.close();
  await t.goto("/cobros");
  await expect(t).toHaveURL("/");
  await t.close();
});

test("Panel de actividad por fecha, demora y rol", async ({
  page,
  browser,
}, info) => {
  await ingresar(page, "admin");
  const urlOrden = await crearOrden(page);
  const id = urlOrden.split("/").pop();
  sql(`update ordenes set creado_en='2032-07-02 03:00Z' where id='${id}';
 update historial_estados set fecha=now()-interval '30 hours' where orden_id='${id}';
 insert into cobros(id,orden_id,cliente_id,fecha,responsable,medio,importe,concepto)
 select gen_random_uuid(),id,cliente_id,'2032-07-02 03:00Z',(select id from perfiles where rol='admin' limit 1),'efectivo',12345.67,'sena' from ordenes where id='${id}';`);
  await page.goto("/");
  await page.getByRole("link", { name: "Panel de actividad" }).click();
  await page.getByLabel("Desde", { exact: true }).fill("2032-07-02");
  await page.getByLabel("Hasta", { exact: true }).fill("2032-07-02");
  await page.locator("summary").press("Enter");
  await page.getByLabel("Recibida", { exact: true }).fill("25");
  await page.getByRole("button", { name: "Aplicar filtros" }).click();
  const neto = page.getByRole("link", { name: /Neto del período/ });
  await expect(neto).toContainText("12.345,67");
  await expect(page.getByRole("link", { name: /Señas netas/ })).toContainText(
    "12.345,67",
  );
  await expect(page.getByRole("link", { name: /Ingresos/ })).toContainText("1");
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    for (const width of [360, 390, 768, 1280, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.reload();
      await expect(neto).toContainText("12.345,67");
      await page.evaluate(() => document.fonts.ready.then(() => true));
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBeTruthy();
      if (width === 360 || width === 1280)
        await page.screenshot({
          fullPage: true,
          path: info.outputPath("panel" + colorScheme + width + ".png"),
        });
    }
  }
  await page.getByRole("link", { name: "Recibida fuera de plazo" }).click();
  await expect(page.locator(`main a[href="/ordenes/${id}"]`)).toContainText(
    "1 d 6 h",
  );
  await page.getByRole("link", { name: "Volver al panel" }).click();
  await expect(
    page.getByRole("link", { name: "Recibida fuera de plazo" }),
  ).toContainText("25 h");
  await neto.click();
  const detalle = page.locator(`main a[href="/ordenes/${id}#cobros"]`);
  await expect(detalle).toContainText("12.345,67");
  await detalle.click();
  await expect(page.locator("#cobros")).toContainText("12.345,67");
  await page.goto("/panel?desde=2032-07-04&hasta=2032-07-02");
  await expect(page.getByText(/Revisá las fechas/)).toBeVisible();
  for (const rol of ["tecnico", "recepcion"] as const) {
    const otro = await browser.newPage();
    await ingresar(otro, rol);
    await expect(
      otro.getByRole("link", { name: "Panel de actividad" }),
    ).toHaveCount(0);
    await otro.goto("/panel?grupo=mes");
    await expect(otro).toHaveURL("/");
    await otro.close();
  }
});

test("Asignación, conflicto, desactivación y relevo", async ({
  page: r,
  browser,
}, info) => {
  const t = await browser.newPage();
  const a = await browser.newPage();
  await ingresar(r, "recepcion");
  const correo = await ingresar(t, "tecnico");
  const adminCorreo = await ingresar(a, "admin");
  const tecnico = sql(`select id from auth.users where email='${correo}'`);
  const adminId = sql(`select id from auth.users where email='${adminCorreo}'`);
  sql(`update perfiles set nombre='Técnica Camila' where id='${tecnico}';
 update perfiles set nombre='Administración Norte' where id='${adminId}';`);
  const url = await crearOrden(r);
  const id = url.split("/").pop();
  await expect(r.locator("#responsable")).toContainText("Sin asignar");
  await a.goto(url);
  await t.goto(url);
  await t.getByRole("button", { name: "Tomar orden" }).click();
  await expect(t.locator("#responsable")).toContainText("Técnica Camila");
  await expect(t.getByLabel("Nuevo responsable")).toHaveCount(0);
  await r.getByLabel("Nuevo responsable").selectOption(adminId);
  await r.getByRole("button", { name: "Asignar", exact: true }).click();
  await expect(r.getByText(/Otra persona cambió/)).toBeVisible();
  await r.getByRole("button", { name: "Actualizar orden" }).click();
  await expect(r.locator("#responsable")).toContainText("Técnica Camila");
  await t.goto("/");
  await t.getByLabel("Filtrar por responsable").selectOption("mis");
  await t.getByRole("button", { name: "Buscar", exact: true }).click();
  await expect(t).toHaveURL(/tecnico=mis/);
  await expect(t.locator("tbody tr")).toHaveCount(1);
  await a.goto("/personal");
  const fila = a.getByRole("row").filter({ hasText: correo });
  await fila.getByRole("button", { name: "Desactivar" }).click();
  await fila.getByRole("link", { name: "Ver órdenes abiertas" }).click();
  await expect(a).toHaveURL(new RegExp("tecnico=" + tecnico));
  await expect(
    a
      .getByRole("row")
      .filter({ has: a.locator(`a[href="/ordenes/${id}"]:visible`) }),
  ).toContainText("Por reasignar");
  await r.goto("/?tecnico=reasignar");
  await r.locator(`a[href="/ordenes/${id}"]:visible`).click();
  await expect(r.locator("#responsable")).toContainText("Por reasignar");
  await r.getByLabel("Nuevo responsable").selectOption(adminId);
  await r.getByRole("button", { name: "Reasignar", exact: true }).click();
  await expect(r.locator("#responsable [aria-live]")).toContainText(
    "Administración Norte",
  );
  await r.locator("#responsable summary").press("Enter");
  await expect(r.locator("#responsable li")).toHaveCount(2);
  await expect(r.locator("#responsable li").last()).toContainText(
    "Técnica Camila tomó la orden",
  );
  await expect(r.locator("#responsable li").first()).toContainText(
    "en reemplazo de Técnica Camila",
  );
  await expect(historial(r)).toHaveCount(1);
  for (const colorScheme of ["light", "dark"] as const) {
    if (colorScheme === "dark")
      await r
        .getByRole("button", { name: "Cambiar tema claro/oscuro" })
        .click();
    await expect(r.locator("html")).toHaveClass(
      colorScheme === "dark" ? /dark/ : /^(?!.*dark)/,
    );
    for (const width of [360, 390, 768, 1280, 1440]) {
      await r.setViewportSize({ width, height: 900 });

      await expect(r.locator("#responsable li").first()).toBeVisible();
      expect(
        await r.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBeTruthy();
      if (width === 360 || width === 1280)
        await r.locator("#responsable").screenshot({
          style: "body > header { visibility: hidden; }",
          path: info.outputPath("asignacion" + colorScheme + width + ".png"),
        });
    }
  }
  await a.goto("/panel");
  await a.getByLabel("Filtrar por responsable").selectOption("mis");
  await a.getByRole("button", { name: "Aplicar filtros" }).click();
  await expect(a).toHaveURL(/tecnico=mis/);
  await expect(
    a.getByRole("heading", { name: /Órdenes abiertas ahora/ }),
  ).toContainText("1");
  await a.locator(`a[href="/?abiertas=1&tecnico=${adminId}"]`).click();
  await expect(a.locator("tbody:visible tr")).toHaveCount(1);
  await a.locator(`a[href="/ordenes/${id}"]:visible`).click();
  await cambiar(a, "en_diagnostico", "En diagnóstico");
  await expect(a.locator("#responsable li")).toHaveCount(2);
  await a.close();
  await t.close();
});

async function leerQR(p: Page) {
  const pixeles = await p
    .locator("article svg[role=img]")
    .evaluate(async (svg) => {
      const imagen = new Image();
      imagen.src =
        "data:image/svg+xml;charset=utf-8," +
        encodeURIComponent(new XMLSerializer().serializeToString(svg));
      await imagen.decode();
      const lienzo = document.createElement("canvas");
      lienzo.width = lienzo.height = 400;
      const ctx = lienzo.getContext("2d")!;
      ctx.drawImage(imagen, 0, 0, 400, 400);
      return Array.from(ctx.getImageData(0, 0, 400, 400).data);
    });
  const leido = jsQR(new Uint8ClampedArray(pixeles), 400, 400);
  if (
    !leido ||
    !/^http:\/\/127\.0\.0\.1:3199\/consulta#[a-f0-9]{64}$/.test(leido.data)
  )
    throw new Error("QR ilegible o destino incorrecto");
  return leido.data;
}

test("Consulta QR, impresión, reemplazo y revocación", async ({
  page,
  browser,
}, info) => {
  await ingresar(page, "recepcion");
  const orden = await crearOrden(page);
  const ingreso = orden + "/comprobante?tipo=ingreso";
  await page.goto(ingreso);
  await page.getByRole("button", { name: "Generar QR" }).click();
  await expect(page.getByText(/QR incluido/)).toBeVisible();
  await page.emulateMedia({ media: "print" });
  const enlace = await leerQR(page);
  const pdf = await page.pdf({ format: "A4" });
  const doc = await getDocumentProxy(new Uint8Array(pdf));
  const impreso = await extractText(doc, { mergePages: true });
  expect(impreso.text).toContain("Escaneá el QR");
  expect(impreso.text).not.toContain("Revocar acceso");
  await doc.loadingTask.destroy();
  await page.emulateMedia({ media: "screen" });
  const cliente = await browser.newPage({
    viewport: { width: 360, height: 800 },
    hasTouch: true,
  });
  const lectura = cliente.waitForResponse((r) =>
    r.url().endsWith("/consulta/estado"),
  );
  await cliente.goto(enlace);
  const respuesta = await lectura;
  expect(respuesta.status()).toBe(200);
  expect(respuesta.headers()["cache-control"]).toContain("no-store");
  expect(Object.keys(await respuesta.json()).sort()).toEqual([
    "estado",
    "fecha",
    "numero",
  ]);
  await expect(cliente.getByText("Recibimos tu equipo.")).toBeVisible();
  await expect(
    cliente.getByRole("link", { name: "Contactar por WhatsApp" }),
  ).toHaveAttribute("href", "https://wa.me/5492615538661");
  await expect(cliente.locator("body")).not.toContainText("Notebook");
  for (const width of [360, 390, 768, 1280, 1440]) {
    for (const p of [page, cliente]) {
      await p.setViewportSize({ width, height: 850 });
      for (const tema of ["claro", "oscuro"]) {
        expect(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
        await p.screenshot({
          animations: "disabled",
          path: info.outputPath(
            (p === cliente ? "consulta" : "ingreso") +
              "-" +
              width +
              "-" +
              tema +
              ".png",
          ),
          fullPage: true,
        });
        await p
          .getByRole("button", { name: "Cambiar tema claro/oscuro" })
          .click();
      }
    }
  }
  const tecnico = await browser.newPage();
  await ingresar(tecnico, "tecnico");
  await tecnico.goto(ingreso);
  await expect(tecnico.locator("article")).toBeVisible();
  await expect(tecnico.getByText("Consulta por QR")).toHaveCount(0);
  await tecnico.goto(orden);
  await cambiar(tecnico, "en_diagnostico", "En diagnóstico");
  await cliente.getByRole("button", { name: "Actualizar" }).press("Enter");
  await expect(cliente.getByText("Estamos revisando tu equipo.")).toBeVisible();
  await page.reload();
  const reemplazo = page.getByRole("button", { name: "Generar un nuevo QR" });
  page.once("dialog", (d) => d.dismiss());
  await reemplazo.click();
  await cliente.reload();
  await expect(cliente.getByText("Estamos revisando tu equipo.")).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await reemplazo.click();
  await expect(page.getByText(/QR incluido/)).toBeVisible();
  const segundo = await leerQR(page);
  const otra = await page.context().newPage();
  await otra.goto(segundo);
  await expect(otra.getByText("Estamos revisando tu equipo.")).toBeVisible();
  await expect(otra.getByRole("button", { name: "Cerrar sesión" })).toHaveCount(
    0,
  );
  await otra.close();
  await cliente.reload();
  await expect(cliente.getByText("Consulta no disponible")).toBeVisible();
  await cliente.goto(segundo);
  await expect(cliente.getByText("Estamos revisando tu equipo.")).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Revocar acceso" }).click();
  await expect(page.getByText("Acceso revocado.")).toBeVisible();
  await cliente.reload();
  await expect(cliente.getByText("Consulta no disponible")).toBeVisible();
  await cliente.goto("/consulta/otra");
  await expect(cliente).toHaveURL("/login");
  await cliente.close();
  await tecnico.close();
});
