# Diseño — RegistroTaller

Sistema de diseño de la aplicación y plan de aplicación por fases.
Este documento es autocontenido: cualquier agente o persona puede ejecutar
cualquier fase usando solo este archivo y el código del repo.

La app es una herramienta interna de uso diario para talleres de
electrónica e informática: recepción y técnicos siguen cada orden de
reparación desde el ingreso hasta la entrega. El diseño debe priorizar
**legibilidad rápida, densidad controlada y estado siempre visible**.

---

## 1. Concepto

### "La orden como ticket de trabajo"

Una orden de reparación es, físicamente, un ticket que avanza por
estaciones del taller: recepción → diagnóstico → aprobación → reparación →
pruebas → entrega. La interfaz traduce esa metáfora:

- **El número de orden es el elemento héroe** de cada pantalla que lo
  muestra. Va en `font-mono`, tamaño grande, siempre con `padStart(6)`.
- **Los estados son estaciones de un flujo real** (existe una secuencia
  válida en `transiciones_estado`), así que se muestran como un stepper de
  progreso — no como badges genéricos idénticos.
- **Densidad alta pero calma**: es una herramienta de mostrador y de
  banco de trabajo. Tablas compactas, pocos adornos, jerarquía por peso
  y color, no por sombras y bordes.

### Lo memorable, una sola cosa por pantalla

| Pantalla       | Elemento memorable                          |
| -------------- | ------------------------------------------- |
| Login          | El número de orden como motivo de marca     |
| Órdenes (home) | Tabla-tablero: número mono + estado legible |
| Detalle        | Encabezado-ticket con stepper de estados    |
| Comprobante    | Documento "papel" monocromo, imprimible     |

Todo lo demás queda quieto y disciplinado.

### Anti-patrones prohibidos

Además de los tells genéricos de diseño generado (fondos crema +
terracota, near-black + acento ácido, broadsheet, SaaS-card kit, eyebrows
en ALL-CAPS, meta strings con `·`, `→` en links), este repo prohíbe
específicamente:

- **Cards redondeadas idénticas para todo**: no envolver cada sección en
  `Card` con la misma sombra/borde. Las secciones del detalle de orden se
  separan con espacio y títulos, no con una tarjeta por bloque.
- **Badges outline/default sin semántica**: el estado de una orden usa
  siempre la variante de color que le corresponde (ver §3).
- **Gradientes y sombras decorativas**: no aportan a una herramienta
  interna; la elevación se sugiere con borde y fondo, no con `shadow-*`.
- **Iconos de adorno**: solo íconos que informan (buscar, imprimir,
  tema, menú). Nada de íconos "porque queda bien".

---

## 2. Tokens

Los tokens viven en `src/app/globals.css` (Tailwind v4, `@theme inline`).
Los nombres existentes (`--background`, `--primary`, etc.) se **reutilizan**:
se cambian los valores, no el esquema. Los tokens de estado son nuevos.

Formato: la app ya usa `oklch()`; los hex son referencia visual aproximada.

### 2.1 Paleta — tema claro (`:root`)

Neutros fríos con tinte verdoso ("mesada de trabajo"), nunca crema ni
gris cálido:

| Token                    | Valor oklch              | ≈ Hex     | Uso                                        |
| ------------------------ | ------------------------ | --------- | ------------------------------------------ |
| `--background`           | `oklch(0.972 0.004 165)` | `#F2F5F3` | Fondo de página                            |
| `--foreground`           | `oklch(0.24 0.015 170)`  | `#232826` | Texto principal                            |
| `--card`                 | `oklch(0.985 0.003 165)` | `#F8FAF8` | Superficies elevadas                       |
| `--card-foreground`      | `oklch(0.24 0.015 170)`  | `#232826` | Texto sobre card                           |
| `--popover`              | `oklch(0.985 0.003 165)` | `#F8FAF8` | Popovers                                   |
| `--popover-foreground`   | `oklch(0.24 0.015 170)`  | `#232826` |                                            |
| `--primary`              | `oklch(0.50 0.09 168)`   | `#17705A` | **Verde placa**: acciones primarias, marca |
| `--primary-foreground`   | `oklch(0.98 0.01 160)`   | `#F4FBF8` | Texto sobre primary                        |
| `--secondary`            | `oklch(0.945 0.008 165)` | `#E7EBE8` | Acciones secundarias                       |
| `--secondary-foreground` | `oklch(0.30 0.02 170)`   | `#333B39` |                                            |
| `--muted`                | `oklch(0.945 0.008 165)` | `#E7EBE8` | Fondos sutiles                             |
| `--muted-foreground`     | `oklch(0.50 0.02 170)`   | `#5C6663` | Texto secundario                           |
| `--accent`               | `oklch(0.93 0.02 165)`   | `#DFEAE4` | Hover de items de navegación               |
| `--accent-foreground`    | `oklch(0.32 0.05 168)`   | `#1F4A3E` |                                            |
| `--destructive`          | `oklch(0.55 0.19 25)`    | `#C0392B` | Errores y `devuelta_sin_reparar`           |
| `--border`               | `oklch(0.895 0.01 165)`  | `#D4DBD7` | Bordes                                     |
| `--input`                | `oklch(0.895 0.01 165)`  | `#D4DBD7` | Bordes de inputs                           |
| `--ring`                 | `oklch(0.50 0.09 168)`   | `#17705A` | Foco = color de marca                      |
| `--radius`               | `0.5rem`                 | `8px`     | Radios más cortos: look "industrial"       |

Sidebar y charts: heredar los mismos valores que `secondary`/`muted`
(no se usan activamente hoy; mantenerlos coherentes con la paleta).

### 2.2 Paleta — tema oscuro (`.dark`)

| Token                    | Valor oklch              | ≈ Hex     |
| ------------------------ | ------------------------ | --------- |
| `--background`           | `oklch(0.185 0.008 170)` | `#161B1A` |
| `--foreground`           | `oklch(0.93 0.01 165)`   | `#E4EDE9` |
| `--card`                 | `oklch(0.225 0.01 170)`  | `#1E2423` |
| `--card-foreground`      | `oklch(0.93 0.01 165)`   | `#E4EDE9` |
| `--popover`              | `oklch(0.225 0.01 170)`  | `#1E2423` |
| `--popover-foreground`   | `oklch(0.93 0.01 165)`   | `#E4EDE9` |
| `--primary`              | `oklch(0.72 0.12 165)`   | `#4FBF9B` |
| `--primary-foreground`   | `oklch(0.18 0.02 170)`   | `#15201C` |
| `--secondary`            | `oklch(0.27 0.012 170)`  | `#262D2B` |
| `--secondary-foreground` | `oklch(0.90 0.01 165)`   | `#DCE6E1` |
| `--muted`                | `oklch(0.27 0.012 170)`  | `#262D2B` |
| `--muted-foreground`     | `oklch(0.66 0.02 170)`   | `#8B9994` |
| `--accent`               | `oklch(0.30 0.03 168)`   | `#2C3A35` |
| `--accent-foreground`    | `oklch(0.88 0.04 165)`   | `#CFE3DA` |
| `--destructive`          | `oklch(0.65 0.19 25)`    | `#E0604F` |
| `--border`               | `oklch(1 0 0 / 12%)`     | —         |
| `--input`                | `oklch(1 0 0 / 15%)`     | —         |
| `--ring`                 | `oklch(0.72 0.12 165)`   | `#4FBF9B` |

### 2.3 Tokens de estado (`--estado-*`)

Los 8 estados de `src/config/estados.ts` tienen color propio. Se definen
como pares `texto`/`fondo` por estado para usar en badges, stepper y
tableta. Valores claros (en `.dark` se aclaran ~`L+0.15`, `C` similar):

| Estado                 | Token                  | Texto (oklch)          | Fondo (oklch)          | Lectura                        |
| ---------------------- | ---------------------- | ---------------------- | ---------------------- | ------------------------------ |
| `recibida`             | `--estado-recibida`    | `oklch(0.45 0.03 250)` | `oklch(0.94 0.02 250)` | Gris azulado: recién ingresada |
| `en_diagnostico`       | `--estado-diagnostico` | `oklch(0.48 0.12 255)` | `oklch(0.94 0.03 255)` | Azul: trabajo técnico          |
| `esperando_aprobacion` | `--estado-aprobacion`  | `oklch(0.50 0.11 70)`  | `oklch(0.95 0.04 85)`  | Ámbar: espera del cliente      |
| `en_reparacion`        | `--estado-reparacion`  | `oklch(0.46 0.09 168)` | `oklch(0.93 0.03 168)` | Verde marca: trabajo activo    |
| `esperando_repuesto`   | `--estado-repuesto`    | `oklch(0.52 0.13 55)`  | `oklch(0.95 0.04 60)`  | Naranja: insumo pendiente      |
| `lista_para_retirar`   | `--estado-retirada`    | `oklch(0.50 0.13 150)` | `oklch(0.93 0.04 150)` | Esmeralda: casi lista          |
| `entregada`            | `--estado-entregada`   | `oklch(0.42 0.02 170)` | `oklch(0.92 0.01 170)` | Gris verdoso apagado: cerrada  |
| `devuelta_sin_reparar` | `--estado-devuelta`    | `var(--destructive)`   | `oklch(0.94 0.03 25)`  | Rojo: sin reparar              |

Implementación sugerida: declarar cada par como custom properties
(`--estado-recibida-fg`, `--estado-recibida-bg`, …) en `:root`/`.dark`,
exponerlos en `@theme inline` como `--color-estado-*` para usarlos con
utilidades Tailwind (`text-estado-diagnostico`, `bg-estado-aprobacion`, etc.).

### 2.4 Radio, espaciado, motion

- `--radius: 0.5rem` (8px). Botones e inputs se ven más "de taller" que
  con 10px; no bajar de `rounded-md` en elementos interactivos.
- Espaciado: escala Tailwind por defecto. Separación entre secciones del
  detalle: `gap-8`/`gap-10`; dentro de secciones: `gap-3`/`gap-4`.
- Motion: solo transiciones que responden a acción del usuario
  (`transition-colors` en hover/focus). Nada defade-and-slide en cada
  sección. Respetar `prefers-reduced-motion` (Tailwind ya lo permite con
  `motion-safe:` cuando haga falta).

---

## 3. Tipografía

Dos familias, ambas ya cargadas en `src/app/layout.tsx`:

- **Geist Sans** (`--font-sans`): toda la UI — textos, botones, títulos,
  etiquetas. `antialiased` ya está en `<html>`.
- **Geist Mono** (`--font-geist-mono` → `--font-mono`): **datos
  técnicos**, nunca texto corrido.

### Dónde va mono obligatoriamente

| Dato                     | Ejemplo            | Motivo                               |
| ------------------------ | ------------------ | ------------------------------------ |
| Número de orden          | `000042`           | Identificador, se dicta por teléfono |
| Código interno de equipo | `EQ-000007`        | Idem                                 |
| Número de serie          | `PF2ABC123`        | Dato exacto, se copia/pega           |
| Precios y totales        | `$ 110.000`        | Alineación de columnas               |
| Fechas en comprobantes   | `07/12/2026 14:32` | Documento formal                     |
| Versión de presupuesto   | `v3`               | Dato                                 |

### Escala

| Rol                    | Clases Tailwind                                                                |
| ---------------------- | ------------------------------------------------------------------------------ |
| Título de página       | `text-2xl font-semibold tracking-tight`                                        |
| Número de orden (hero) | `font-mono text-4xl font-semibold tracking-tight` (detalle), `text-lg` (tabla) |
| Título de sección      | `text-sm font-semibold` + `text-muted-foreground` descriptivo                  |
| Cuerpo / tabla         | `text-sm`                                                                      |
| Metadatos              | `text-xs text-muted-foreground`                                                |

Interlineado: default. Largo de línea < 80 caracteres en textos largos
(diagnóstico, notas). No usar itálica para acentos ni versalitas para
etiquetas.

---

## 4. Componentes

### 4.1 Badge de estado (`src/components/ui/badge.tsx` + `src/config/estados.ts`)

Hoy `estadosOrden` mapea a variantes genéricas (`secondary`, `outline`,
`default`, `destructive`). Se reemplaza por variantes semánticas que
usan los tokens `--estado-*`:

- Agregar variantes al `badgeVariants` cva: `recibida`, `diagnostico`,
  `aprobacion`, `reparacion`, `repuesto`, `retirada`, `entregada`,
  `devuelta` — cada una `text-estado-X bg-estado-X/…` (o clases con los
  custom properties directamente).
- Actualizar `estadosOrden[].variante` en `src/config/estados.ts` para
  apuntar a las nuevas variantes. `etiquetaEstado`/`esEstadoOrden` no
  cambian.
- El badge mantiene `rounded-full` (pill) — es la única forma
  "redondeada" del sistema; el resto usa `rounded-md/lg`.

### 4.2 Stepper de estados (componente nuevo)

`src/components/orden/stepper-estados.tsx` (cliente, sin estado propio —
recibe `estadoActual` y `historial` como props).

- Muestra las 8 estaciones en orden de flujo. En desktop: horizontal con
  nodo + etiqueta; en móvil: solo nodos con la etiqueta del estado actual.
- Nodo: completado = fondo `--estado-*` sólido con check; actual = anillo
  del color del estado + punto; pendiente = borde gris.
- El orden lineal es una simplificación: `devuelta_sin_reparar` es
  terminal y puede alcanzarse desde varios puntos; el stepper lo muestra
  como estación final atenuada cuando no aplica. No es un wizard — es
  solo lectura del estado.
- **No confundir con el selector de cambio de estado**
  (`acciones-estado.tsx`), que sigue existiendo aparte.

### 4.3 Tabla de órdenes → tablero (`src/components/orden/listado-ordenes.tsx`)

La tabla se mantiene (es el formato correcto para datos densos), con
cambios:

- Número de orden: `font-mono`, peso semibold, tamaño `text-base`.
- Estado: badge semántico (4.1).
- Fila: `hover:bg-muted/50` + cursor pointer en toda la fila (link
  estirado o `onClick` con router) — hoy solo el número es clickeable.
- Encabezado de tabla: `text-xs font-medium uppercase tracking-wide
text-muted-foreground`? **No** — prohibido versalitas decorativas. Usar
  `text-xs font-medium text-muted-foreground` en sentence case.
- Filtros: el `<select>` nativo se reemplaza por un `Select` de shadcn o
  se mantiene nativo pero con las clases del sistema (`h-8 rounded-md
border-input bg-card text-sm`).

### 4.4 Button / Input / Textarea

- Button: mantener variantes cva; `default` usa `--primary` (verde
  placa). `size="lg"` para la acción principal de cada pantalla (Nueva
  orden, Guardar diagnóstico). Focus visible ya existe (`ring-3
ring-ring/50`) — conservar.
- Input/Textarea: `rounded-md`, `border-input`, focus ring `--ring`.
  Placeholder en `text-muted-foreground`.
- Select nativo del filtro: mismas clases que Input.

### 4.5 Card

Regla de uso: **Card solo para contenido que flota sobre el fondo**
(tabla de órdenes, formulario de presupuesto, empty states). Las
secciones informativas del detalle de orden (datos del cliente, equipo,
falla) **no** van en cards: título `text-sm font-semibold` + contenido,
separadas por `Separator` o espacio. Menos cajas = más información
visible.

### 4.6 Timeline del historial

Hoy es una lista de eventos con fecha/estado/nota. Mejora:

- Cada evento muestra `estado_anterior → estado_nuevo` con los badges
  semánticos pequeños (`size="xs"` del badge).
- Fecha en mono `text-xs`.
- Línea vertical con nodo por evento (el paso del tiempo es una
  secuencia real → marcadores apropiados).

### 4.7 Comprobante (`src/app/(app)/ordenes/[id]/comprobante/`)

- Estilo "papel": fondo blanco siempre (forzar `bg-white
text-neutral-900` aunque el tema sea oscuro — es un documento para
  imprimir).
- Número de orden grande en mono arriba a la izquierda; datos del taller
  (nombre, dirección — hardcodear en un `TALLER` const o config) arriba
  a la derecha.
- Datos en dos columnas con etiquetas `text-xs text-neutral-500` y
  valores `text-sm`; montos en mono.
- `print:` ya oculta el header; agregar `@media print` para márgenes y
  `size: A4` si hace falta.

---

### 4.8 Presupuesto en PDF

Ubicar «Descargar PDF» y «Ver e imprimir» debajo de los ítems de cada
versión. En celular, permitir que los botones pasen a otra línea. Incluir
la versión en el nombre accesible de cada enlace.

Para imprimir en A4, usar fondo blanco, orden grande en Courier y taller a
la derecha. Identificar versión, fecha local y estado con texto. Presentar
cliente y equipo en dos columnas. Separar materiales y mano de obra en
tablas con encabezados repetidos, cantidades e importes monoespaciados a
la derecha y el total en ARS al final. Repetir orden, versión y número de
página en el pie. Conservar el mismo papel en ambos temas.

### 4.9 Cobros y cierre diario

En la orden, agrupar importe aprobado y versión, cobrado neto y saldo.
Usar cifras monoespaciadas en ARS. Expresar la deuda o el crédito con texto
y valor absoluto. Mostrar un guion cuando todavía no haya importe acordado.
Anticipar el excedente al escribir. Mostrar la deuda junto al cambio de
estado y permitir la entrega.

Listar los movimientos más recientes primero. Conservar autor, fecha local,
referencia y vínculo con la reversión. Pedir motivo y confirmación al
desplegar la corrección. En celular, apilar los importes y permitir que
las referencias largas se dividan en varias líneas.

Desde Órdenes, ofrecer filtros por saldo a recepción y administración.
Reservar el cierre diario para administración. Alinear ingresos, reversiones
y neto por medio en escritorio y agruparlos bajo el nombre del medio en celular.

### 4.10 Panel de actividad

El elemento central es la distribución de órdenes abiertas. Acompañar la
etiqueta de estado con una barra proporcional al total abierto, la cantidad
exacta, la mayor espera y las órdenes que superan el plazo. Mantener los
valores legibles sin depender de la barra ni del color. Separar las respuestas
pendientes de los presupuestos rechazados.

Mostrar fechas y plazos sobre el resumen. Distinguir la carga actual de los
movimientos históricos. Alinear importes y cantidades en monoespaciada.
En celular, apilar movimientos y cobros. Cada enlace lleva a una lista
paginada que conserva los filtros al volver al panel.

### 4.11 Responsable técnico

Mostrar el nombre o «Sin asignar» debajo del progreso de la orden. Si el
responsable deja de estar habilitado, conservar el nombre y destacar «Por
reasignar» con texto. Ofrecer una acción según el rol y mostrar los cambios
previos dentro de un desplegable con navegación por teclado. Ante un
conflicto, explicar qué cambió y ofrecer actualizar la orden.

En el listado ubicar al responsable bajo el estado para evitar otra columna.
En el panel, agrupar el trabajo abierto por responsable con cantidades y
tiempos monoespaciados. Indicar que esa sección abarca todo el taller.

### 4.12 Consulta por QR

En el ingreso, agrupar los controles de emisión y revocación antes de las firmas. Ocultarlos al imprimir. Conservar el QR negro sobre blanco, con cuatro módulos libres alrededor, 40 mm de lado y la indicación de uso junto al código. Mantener el bloque entero al paginar.

En `/consulta`, priorizar el número OT de seis dígitos en mono, el estado escrito con su color y una frase de acción. Mostrar la fecha local junto a Actualizar. Reservar el pie para el contacto por WhatsApp. Ofrecer el mismo mensaje ante códigos desconocidos, vencidos y revocados. Probar teclado, ambos temas y anchos desde 360 px.

## 5. Pantallas

### 5.0 Portada pública (`/`)

**Base de navegación (7.1).** Sin perfil activo, mostrar la marca, el
selector de tema y el acceso a `/login`. El título «Cada reparación, bajo
control.» presenta el beneficio. Explicar en pocas líneas qué comparten
recepción y técnicos. El acceso debe quedar visible en el primer vistazo.
Con perfil activo, la misma URL abre directamente el listado de §5.2.
Reservar el menú de órdenes para el personal, también en celular.

**Presentación visual (7.2).** Usar la orden de ejemplo OT—000128 como
protagonista frente al título. En celular, ubicarla debajo de las acciones.
Reutilizar Geist, Geist Mono, verde placa y las etiquetas de estado del
producto. Identificar el ejemplo como ficticio. Evitar controles simulados
que parezcan operativos. El enlace «Ver funcionalidades» lleva al recorrido
por ingreso, diagnóstico, reparación y entrega.

Alternar ejemplos y texto para mostrar la búsqueda y el historial, las
evidencias de la reparación y el trabajo por roles. Cerrar con el acceso del
personal. Conservar la jerarquía en ambos temas. El progreso animado de la
orden tiene una versión estática con movimiento reducido.

En `src/components/portada/`, el dibujo vectorial de la notebook y sus
pistas se apoyan sobre una placa verde oscura en ambos temas. El ejemplo
de cinco hitos resume un caso concreto. Mantener el flujo completo de
estados en el detalle privado. Los tres tramos hasta «Reparación» se
dibujan una vez, en 900 ms en total.

Desde 1024 px, ubicar la orden junto al texto. A partir de 768 px,
alternar la ubicación de los ejemplos de listado, presupuesto y entrega.
En pantallas chicas, mostrar cada explicación antes de su ejemplo. El
enlace del encabezado a las funcionalidades aparece desde 640 px. El
enlace junto al botón de acceso permanece disponible en todos los anchos.

**Preguntas frecuentes.** Entre las funcionalidades y el cierre, ubicar el
H2 sobre las preguntas y, desde 1024 px, a la izquierda. Cada fila usa
`details` y `summary` con foco visible y una flecha verde que gira al abrir.
Las respuestas empiezan cerradas. Los elementos `details` comparten el mismo
`name` para que abrir una pregunta cierre la anterior. Volver a activar la
pregunta abierta deja todas cerradas.

Al cambiar de pregunta, contraer la respuesta anterior en 300 ms y expandir
la nueva en 350 ms al mismo tiempo. Las filas acompañan el cambio de altura
real del contenido. Usar `ease-in-out`, 250 ms para la opacidad y 300 ms
para el giro de la flecha. Con movimiento reducido, cambiar de inmediato.
Sin soporte para `::details-content` y transiciones discretas, conservar
la apertura y el cierre nativos.

**Accesibilidad y vista previa (7.3).** Mantener un único H1. Al activar
«Ver funcionalidades», el foco pasa a la sección para continuar desde allí
con Tab. El indicador de foco debe distinguirse en los dos temas y quedar
fuera del encabezado fijo. En los accesos principales, subrayar el texto al
pasar el cursor y conservar el fondo opaco para mantener el contraste.

La tarjeta de Open Graph (`public/registro-taller.png`, 1200 × 630) combina
la marca, el título y el plano de la notebook con la orden ficticia. Revisar
la imagen si cambia la identidad de la portada. Mantener los datos del
taller fuera de las vistas previas. La URL canónica y la imagen se resuelven
con `NEXT_PUBLIC_APP_URL`.

**Encabezado privado en celular.** Por debajo de 640 px, identificar
Personal y Cerrar sesión con iconos y nombres accesibles. Mostrar el
nombre y el rol desde 768 px y el texto de Cambiar contraseña desde
1024 px. Conservar los accesos dentro de la pantalla a 360 px.

### 5.1 Login (`src/app/login/`)

```
┌──────────────────────────────────────────────┐
│                                              │
│         OT—000000                            │  ← motivo: número de orden
│         en mono gigante, verde placa,        │     fantasma o como marca
│         muy atenuado                        │
│                                              │
│         ┌────────────────────────┐           │
│         │  Iniciar sesión        │  card     │
│         │  email + contraseña    │  angosta  │
│         └────────────────────────┘           │
│                                              │
└──────────────────────────────────────────────┘
```

- El header global se mantiene (con toggle de tema y usuario).
- El motivo "OT—000000" va detrás o arriba de la card, atenuado
  (`text-estado-*` o `text-primary/15`), como grabado en la mesada —
  no como titular.
- Copy actual ya cumple ("Iniciá con el email y la contraseña que te
  asignó el taller."): voz activa, específica. Mantener.

### 5.2 Órdenes — inicio del personal (`src/components/orden/listado-ordenes.tsx`)

```
Órdenes                                    [+ Nueva orden]
Seguimiento de reparaciones desde el ingreso hasta la entrega.

[🔍 Número, serie, código, nombre o teléfono…] [Estado ▾] [Buscar] [Limpiar]

┌──────────────────────────────────────────────────────────────────┐
│ N°        Equipo                    Cliente        Estado    Ingreso │
│ 000006    Notebook Lenovo          Laura F.        ● Lista…  05/12  │
│ 000005    Celular Samsung A54      Carlos P.       ◐ Esper…   04/12  │
│ 000004    PC escritorio Armadas    Ana G.          ○ Recibida 03/12  │
└──────────────────────────────────────────────────────────────────┘
```

- La tabla es el layout correcto: no convertirla en cards.
- Estado con color de fondo suave del token `--estado-*` (badge pill).
- Fila completa clickeable → detalle.
- Empty state: conservar card centrada con ícono `ClipboardListIcon`,
  texto actual (ya está bien escrito).

### 5.3 Nueva orden (`src/app/(app)/ordenes/nueva/`)

- Formulario en secciones con títulos `text-sm font-semibold` y
  separadores — no una card por sección.
- El botón de submit: `size="lg"` "Crear orden" (verbo exacto).
- Selectores de cliente/equipo existentes se mantienen; revisarlos en la
  fase para que usen los estilos del sistema.

### 5.4 Detalle de orden (`src/app/(app)/ordenes/[id]/page.tsx`)

La pantalla más importante. Estructura nueva:

```
← Órdenes

OT 000006                                    [Lista para retirar]
Notebook Lenovo Ideapad · EQ-000005          ← equipo, mono en código
Laura Fernández · 11 5555-0000               ← cliente
Ingreso: 03/12/2026 · Recepción: Ana G.

●━━━━━●━━━━━●━━━━━◐━━━━━○━━━━━○━━━━━○━━━━━○   ← STEPPER (8 estaciones)
Recib.  Diagn.  Aprob.  Repar.  Repues.  Retiro  Entrega  Devuelta

┌ Datos de la orden ──────────────────────────────────────────────┐
│ Falla reportada: No enciende…                                   │
│ Accesorios: Cargador original                                  │
│ Estado físico: Tapa rota, sin golpes en pantalla               │
└─────────────────────────────────────────────────────────────────┘

Diagnóstico            [Editar]
El equipo no muestra imagen…

Presupuestos           [+ Nuevo presupuesto]
 v1 · $ 110.000 · Aprobado por el cliente el 04/12
   • Pantalla — $ 80.000
   • Mano de obra — $ 30.000

Pruebas realizadas     [Editar]
Se encendió y cargó correctamente…

Fotos                  [Subir foto]
[miniaturas]

Cambiar estado         [selector + nota + botón]

Historial              (timeline, §4.6)
```

- Encabezado "ticket": número `font-mono text-4xl`, equipo y cliente en
  `text-sm`, fechas en mono `text-xs`. El badge de estado actual se
  mantiene pero grande.
- Stepper debajo del encabezado, antes de cualquier sección.
- Secciones con título + contenido, separadas por espacio/`Separator`;
  solo Presupuestos y Fotos conservan card por su naturaleza de
  "objeto interactivo".
- Acciones de estado (`acciones-estado.tsx`) quedan como sección propia,
  no flotando.

### 5.5 Equipo (`src/app/(app)/equipos/[id]/page.tsx`)

- Header del equipo: código interno `EQ-XXXXXX` en mono grande (es el
  "número de orden" de esta pantalla).
- Tabla de órdenes del equipo: mismo estilo que el tablero home.

### 5.6 Personal (`src/app/(app)/personal/`)

- Tabla simple de usuarios: nombre, email, rol (badge), estado
  (Activo/Inactivo), acciones.
- Formulario de invitación en card (es un objeto de formulario).
- Sin cambios estructurales; hereda tokens y tipografía.

### 5.7 Resto de pantallas

- `/restablecer-contrasena`, `/auth/confirm`: misma card angosta que
  login, copy de la sección "Escritura" de la skill.
- Errores y empty states: texto que dice qué pasó y cómo resolverlo,
  sin "ups" ni disculpas.

---

## 6. Plan de aplicación por fases

Cada fase es **un PR independiente**, mergeable y verificable por sí
solo. Orden estricto: cada fase asume las anteriores.

### Fase 0 — Tokens (`src/app/globals.css`) — completada

> Estado: implementada en la rama `devin/diseno-fase0-tokens`.

- Reescribir `:root` y `.dark` con los valores de §2.1/§2.2.
- Agregar tokens `--estado-*` (§2.3) y su mapeo en `@theme inline`.
- Cambiar `--radius` a `0.5rem`.
- Sidebar/charts: valores coherentes con la nueva paleta.
- **No tocar** componentes ni páginas: el cambio es solo de tokens; las
  pantallas se verán distintas pero funcionales.
- **Hecho cuando**: `pnpm dev` muestra la nueva paleta en ambas temas;
  `pnpm build` sin errores; contraste legible en dark mode.
- **Riesgo**: `ring-ring/50` y demás opacidades siguen funcionando porque
  los tokens mantienen su nombre.

### Fase 1 — Primitivos (`src/components/ui/`, `src/config/estados.ts`) — completada

> Estado: implementada en [PR #20](https://github.com/matiriverodev/RegistroTaller/pull/20).

- `badge.tsx`: agregar variantes semánticas por estado (§4.1).
- `estados.ts`: mapear `variante` a las nuevas variantes.
- `button.tsx`/`input.tsx`/`textarea.tsx`: ajustar radios/clases si la
  Fase 0 los dejó inconsistentes (el `rounded-lg` hardcodeado de Input).
- **Hecho cuando**: todos los badges de estado en la app tienen color
  semántico; `pnpm typecheck && pnpm lint && pnpm build` en verde.
- **Riesgo**: `varianteRespuesta` en `ordenes/[id]/page.tsx` usa
  variantes de badge para presupuestos (pendiente/aprobado/rechazado) —
  mapearlas a variantes existentes o nuevas coherentes
  (`aprobado`→`retirada`/`reparacion`, `rechazado`→`devuelta`,
  `pendiente`→`aprobacion`).

### Fase 2 — Chrome y auth (`src/components/layout/`, `src/app/login/`, `src/app/restablecer-contrasena/`, `src/app/auth/`) — completada

> Estado: mergeada en [PR #21](https://github.com/matiriverodev/RegistroTaller/pull/21).

- `app-header.tsx`: marca con el motivo de orden o afinar el wordmark;
  nav activo con `bg-accent`/`text-accent-foreground` en vez de solo
  `text-foreground`.
- `login/page.tsx` + `login-form.tsx`: motivo "OT—000000" de fondo,
  card angosta centrada.
- Empty states de todas las pantallas: revisar copy (voz activa,
  dirección de acción).
- **Hecho cuando**: login y navegación se ven como parte del sistema;
  toggle de tema sigue funcionando sin flash.

### Fase 3 — Listado (`src/components/orden/listado-ordenes.tsx`) — en PR

> Estado: implementada en [PR #22](https://github.com/matiriverodev/RegistroTaller/pull/22).

- Tabla → tablero (§5.2): mono, badges semánticos, fila clickeable,
  select estilizado, empty state revisado.
- **Hecho cuando**: búsqueda y filtro funcionan igual que antes
  (`?q=`, `?estado=`), la fila entera navega al detalle.

### Fase 4 — Detalle de orden (`src/app/(app)/ordenes/[id]/`) — en PR

> Estado: 4a (encabezado ticket + stepper + timeline) mergeada en [PR #23](https://github.com/matiriverodev/RegistroTaller/pull/23); 4b (secciones de trabajo) en [PR #24](https://github.com/matiriverodev/RegistroTaller/pull/24).

- Nuevo `stepper-estados.tsx` (§4.2).
- Reorganizar `page.tsx` al layout §5.4: encabezado ticket, stepper,
  secciones sin cards excesivas, timeline mejorado (§4.6).
- `acciones-estado.tsx`: sección propia con estilos del sistema.
- `presupuesto-form.tsx`, `responder-presupuesto.tsx`,
  `campo-texto-editor.tsx`, `diagnostico-editor.tsx`, `fotos-orden.tsx`:
  heredar tokens; revisar jerarquía de títulos.
- **Hecho cuando**: un técnico puede identificar estado, estación del
  flujo y siguiente acción sin leer más de un título; los cambios de
  estado y presupuestos funcionan igual (RPCs intactos).
- **Riesgo**: es la fase más grande — si crece mucho, separar en 4a
  (encabezado + stepper + timeline) y 4b (secciones de trabajo).

### Fase 5 — Resto de pantallas — en PR

> Estado: implementada en [PR #25](https://github.com/matiriverodev/RegistroTaller/pull/25).

- `ordenes/nueva/`: secciones con títulos, submit `lg`.
- `equipos/[id]/page.tsx`: header con código mono + tabla estilo tablero.
- `personal/`: tabla + form de invitación con tokens.
- `comprobante/page.tsx`: estilo papel imprimible (§4.7).
- **Hecho cuando**: todas las rutas `(app)` comparten el sistema.

### Fase 6 — Verificación transversal — en PR

> Estado: checklist recorrida en [PR #26](https://github.com/matiriverodev/RegistroTaller/pull/26). Fixes aplicados: reset global de `prefers-reduced-motion`, `focus-visible` en links de fila, `codigo_interno` en mono en la tabla home, `text-estado-reparacion` en mensaje de invitación (Fase 5). Verificado por revisión: tokens `--estado-*` en ambos temas, scroll horizontal en tablas, stepper colapsado en móvil, comprobante papel + `@page A4`, sin gradientes ni hardcodeos que no inviertan.

- [x] Modo oscuro: todos los tokens `--estado-*` legibles; sin elementos
      con colores hardcodeados que no inviertan.
- [x] Mobile (<640px): stepper colapsado, tablas con scroll horizontal,
      header con menú Sheet funcionando.
- [x] `print:` en comprobante: fondo blanco, header oculto, márgenes.
- [x] `prefers-reduced-motion`: sin animaciones no esenciales.
- [x] Foco de teclado visible en todos los interactivos (`focus-visible:ring`).
- [x] Contraste: `muted-foreground` sobre `background` ≥ 4.5:1 en ambos
      temas (verificar con DevTools o una herramienta de contraste).
- [x] `pnpm typecheck && pnpm lint && pnpm format:check && pnpm build`.
- [x] Autocrítica anti-patrones: recorrer cada pantalla y marcar
      cualquier card-idéntica, eyebrow, meta-string con `·`, gradiente
      o sombra decorativa que haya quedado.

---

## 7. Cómo revisar un PR de diseño (checklist para el revisor)

1. ¿El número de orden / código interno se lee como dato técnico
   (mono) y destaca donde corresponde?
2. ¿El estado de cada orden se distingue por color sin leer la etiqueta?
3. ¿Hay alguna card que podría ser una sección con título?
4. ¿Algún texto nuevo está en voz activa y dice qué hace?
5. ¿Se introdujo algún patrón de los anti-patrones prohibidos?
6. ¿Funciona en dark mode y en mobile?

---

## Referencias

- Tokens y Tailwind v4: `src/app/globals.css`
- Estados y etiquetas: `src/config/estados.ts`
- Navegación: `src/config/navegacion.ts`
- Skill de diseño aplicada: `frontend-design` (anthropics/skills)
- Plan de tareas del producto: `PLAN.md`
