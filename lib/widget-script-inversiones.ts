/**
 * Script de Scriptable (iPhone) para el widget de inversiones. Se genera con la URL de la app y la clave del widget
 * ya puestas, para copiarlo y pegarlo tal cual en Scriptable. Solo enseña porcentajes, nunca euros.
 * Se adapta al tamaño: pantalla de bloqueo (círculo, rectángulo, línea) y de inicio (pequeño, mediano, grande).
 */
export function buildInvestmentsWidgetScript(endpoint: string, token: string): string {
  return SCRIPT.replace('__ENDPOINT__', JSON.stringify(endpoint)).replace('__TOKEN__', JSON.stringify(token))
}

const SCRIPT = String.raw`// MyBrain · Inversiones (widget para Scriptable)
// Solo porcentajes: el widget nunca enseña (ni recibe) cantidades en euros.
// El color y qué abre al tocarlo se cambian en las dos líneas de ajustes de abajo.
// Pequeño: año, mes y semana. Mediano: además, por tipo de inversión. Grande: además, lo que más sube y baja en la semana.
// Círculo de la pantalla de bloqueo: enseña el año. Para ver otro periodo, en el widget pon como Parameter "mes" o "semana".
// La clave es de SOLO LECTURA. Si la pierdes, bórrala en Configuración → Widget del iPhone.

// ---- Puedes cambiar estas dos líneas aquí mismo en Scriptable (no hace falta una clave nueva) ----
// Color del fondo: "negro", "gris" (como el widget de gastos) o "azul"
const COLOR = "negro"
// Al tocar el widget: "navegador" abre la web en tu navegador. "app" intenta abrir MyBrain añadida a la pantalla de inicio,
// pero en algunos iPhone iOS no lo admite y abre Scriptable
const ABRIR = "navegador"
// ---------------------------------------------------------------------------------------------------

const ENDPOINT = __ENDPOINT__
const TOKEN = __TOKEN__
const APP_URL = ENDPOINT.replace(/\/api\/widget\/inversiones$/, "/mybrain/inversiones")
// webapp:// abre la web añadida a la pantalla de inicio (iOS 16.4 o posterior); si no la tienes añadida, no hace nada
const OPEN_URL = ABRIR === "app" ? APP_URL.replace(/^https?:\/\//, "webapp://") : APP_URL

const fm = FileManager.local()
const cachePath = fm.joinPath(fm.documentsDirectory(), "mybrain-inversiones-widget.json")

async function loadSummary() {
  try {
    const req = new Request(ENDPOINT)
    req.headers = { Authorization: "Bearer " + TOKEN }
    req.timeoutInterval = 20
    const data = await req.loadJSON()
    if (req.response.statusCode !== 200) throw new Error(data.error || "Error " + req.response.statusCode)
    fm.writeString(cachePath, JSON.stringify(data))
    return { data, stale: false }
  } catch (e) {
    if (fm.fileExists(cachePath)) return { data: JSON.parse(fm.readString(cachePath)), stale: true, error: String(e.message || e) }
    return { data: null, stale: true, error: String(e.message || e) }
  }
}

// +8,3 % / −1,2 % / —
function pct(v, withSpace = true) {
  if (v === null || v === undefined) return "—"
  const n = Math.abs(v * 100)
  const body = n.toLocaleString("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 })
  const sign = Math.round(n * 10) === 0 ? "" : v > 0 ? "+" : "−"
  return sign + body + (withSpace ? " %" : "%")
}

function asOfText(iso) {
  if (!iso) return ""
  const d = new Date(iso + "T12:00:00Z")
  return d.toLocaleDateString("es-ES", { day: "numeric", month: "short", timeZone: "UTC" }).replace(".", "")
}

// Temas: tinta, texto suave, línea, verde para lo que sube y salmón suave (nada de rojo) para lo que baja
const THEMES = {
  negro: { bg: ["#24272D", "#121418"], ink: "#FFFFFF", text: ["#FFFFFF", 0.85], soft: "#A6AAB2", line: ["#FFFFFF", 0.1], gain: "#90EBD6", loss: "#F2B8A8" },
  azul: { bg: ["#0E1A2E", "#060D18"], ink: "#FFFFFF", text: ["#FFFFFF", 0.85], soft: "#A6AAB2", line: ["#FFFFFF", 0.1], gain: "#90EBD6", loss: "#F2B8A8" },
  gris: { bg: ["#F3F4F6", "#D3D6DB"], ink: "#121418", text: ["#121418", 0.85], soft: "#5E636E", line: ["#121418", 0.12], gain: "#1F7A66", loss: "#A3442F" },
}
const T = THEMES[COLOR] || THEMES.negro
const BG_TOP = new Color(T.bg[0])
const BG_BOTTOM = new Color(T.bg[1])
const INK = new Color(T.ink)
const TEXT = new Color(T.text[0], T.text[1])
const SOFT = new Color(T.soft)
const LINE = new Color(T.line[0], T.line[1])
const GAIN = new Color(T.gain)
const LOSS = new Color(T.loss)
const tone = (v) => (v === null || v === undefined || Math.abs(v) < 0.0005 ? SOFT : v > 0 ? GAIN : LOSS)

const PERIODS = [
  { key: "year", label: "Año", long: "Este año" },
  { key: "month", label: "Mes", long: "Este mes" },
  { key: "week", label: "Semana", short: "Sem.", long: "Esta semana" },
]

function text(stack, value, font, color, o = {}) {
  const t = stack.addText(value)
  t.font = font
  t.textColor = color
  t.lineLimit = 1
  if (o.scale) t.minimumScaleFactor = o.scale
  if (o.right) t.rightAlignText()
  return t
}

// ---------- Pantalla de bloqueo (iOS la tiñe: sin colores propios) ----------

function lockCircular(w, s) {
  const param = String(args.widgetParameter || "").toLowerCase()
  const key = param.startsWith("sem") ? "week" : param.startsWith("mes") ? "month" : "year"
  const label = { year: "año", month: "mes", week: "sem." }[key]
  const stack = w.addStack()
  stack.size = new Size(58, 58)
  stack.cornerRadius = 29
  stack.backgroundColor = new Color("#FFFFFF", 0.15)
  stack.layoutVertically()
  stack.centerAlignContent()
  stack.addSpacer()
  const top = stack.addStack(); top.addSpacer()
  const t1 = top.addText(pct(s.total[key], false)); t1.font = Font.boldRoundedSystemFont(13); t1.minimumScaleFactor = 0.6; t1.lineLimit = 1; top.addSpacer()
  const bottom = stack.addStack(); bottom.addSpacer()
  const t2 = bottom.addText(label); t2.font = Font.systemFont(9); t2.textOpacity = 0.7; bottom.addSpacer()
  stack.addSpacer()
}

function lockRectangular(w, s, stale) {
  const t = w.addText("Inversiones" + (stale ? " ⚠︎" : ""))
  t.font = Font.semiboldSystemFont(13); t.lineLimit = 1
  w.addSpacer(3)
  const row = w.addStack()
  PERIODS.forEach((p, i) => {
    if (i > 0) row.addSpacer()
    const col = row.addStack()
    col.layoutVertically()
    const l = col.addText(p.short || p.label); l.font = Font.systemFont(11); l.textOpacity = 0.7
    const v = col.addText(pct(s.total[p.key], false)); v.font = Font.boldRoundedSystemFont(15); v.minimumScaleFactor = 0.6; v.lineLimit = 1
  })
}

function lockInline(w, s) {
  // La línea sobre la hora es corta: A = año, M = mes, S = semana
  w.addText("A " + pct(s.total.year, false) + " · M " + pct(s.total.month, false) + " · S " + pct(s.total.week, false))
}

// ---------- Pantalla de inicio ----------

function header(w, s, stale) {
  const row = w.addStack()
  row.centerAlignContent()
  text(row, "Inversiones", Font.semiboldSystemFont(14), INK)
  row.addSpacer()
  text(row, (stale ? "⚠︎ " : "") + asOfText(s.asOf), Font.systemFont(11), SOFT)
}

function small(w, s, stale) {
  header(w, s, stale)
  w.addSpacer()
  PERIODS.forEach((p, i) => {
    if (i > 0) w.addSpacer(6)
    text(w, p.long, Font.systemFont(11), SOFT)
    text(w, pct(s.total[p.key]), Font.boldRoundedSystemFont(20), tone(s.total[p.key]), { scale: 0.6 })
  })
}

// Tabla: nombre | Año | Mes | Sem.
const COL = 52
function tableHeader(w, nameWidth) {
  const row = w.addStack()
  const name = row.addStack(); name.size = new Size(nameWidth, 0)
  name.addSpacer()
  PERIODS.forEach((p) => {
    const c = row.addStack(); c.size = new Size(COL, 0); c.addSpacer()
    text(c, p.short || p.label, Font.mediumSystemFont(11), SOFT, { right: true })
  })
}

function tableRow(w, label, values, nameWidth, bold, size) {
  const row = w.addStack()
  row.centerAlignContent()
  const name = row.addStack(); name.size = new Size(nameWidth, 0)
  text(name, label, bold ? Font.semiboldSystemFont(size) : Font.systemFont(size), bold ? INK : TEXT, { scale: 0.75 })
  name.addSpacer()
  PERIODS.forEach((p) => {
    const c = row.addStack(); c.size = new Size(COL, 0); c.addSpacer()
    text(c, pct(values[p.key], false), bold ? Font.boldRoundedSystemFont(size) : Font.mediumRoundedSystemFont(size), tone(values[p.key]), { scale: 0.7, right: true })
  })
}

function divider(w, width) {
  const ctx = new DrawContext()
  ctx.size = new Size(width, 1)
  ctx.opaque = false
  ctx.setFillColor(LINE)
  ctx.fillRect(new Rect(0, 0, width, 1))
  const img = w.addImage(ctx.getImage())
  img.imageSize = new Size(width, 1)
}

// Los tipos vienen del que más pesa al que menos: si no caben todos, se quedan fuera los pequeños
function table(w, s, maxKinds, nameWidth, gap, size) {
  tableHeader(w, nameWidth)
  w.addSpacer(gap)
  tableRow(w, "Total", s.total, nameWidth, true, size)
  w.addSpacer(gap)
  divider(w, nameWidth + COL * 3)
  s.kinds.slice(0, maxKinds).forEach((k) => {
    w.addSpacer(gap)
    tableRow(w, k.name, k, nameWidth, false, size)
  })
}

function moverColumn(stack, title, list, width) {
  const col = stack.addStack()
  col.layoutVertically()
  col.size = new Size(width, 0)
  text(col, title, Font.mediumSystemFont(11), SOFT)
  if (list.length === 0) {
    col.addSpacer(5)
    text(col, "—", Font.systemFont(13), SOFT)
  }
  list.forEach((m) => {
    col.addSpacer(5)
    const row = col.addStack()
    row.centerAlignContent()
    const name = row.addStack(); name.size = new Size(width - 52, 0)
    text(name, m.name, Font.systemFont(13), TEXT, { scale: 0.7 })
    name.addSpacer()
    const value = row.addStack(); value.size = new Size(52, 0); value.addSpacer()
    text(value, pct(m.week, false), Font.mediumRoundedSystemFont(13), tone(m.week), { scale: 0.7, right: true })
  })
}

function home(w, s, family, stale) {
  const g = new LinearGradient()
  g.colors = [BG_TOP, BG_BOTTOM]
  g.locations = [0, 1]
  w.backgroundGradient = g

  if (family === "small") {
    w.setPadding(14, 16, 14, 16)
    small(w, s, stale)
    return
  }

  w.setPadding(14, 16, 14, 16)
  header(w, s, stale)
  w.addSpacer(family === "medium" ? 6 : 12)

  if (family === "medium") {
    table(w, s, 4, 140, 2, 12)
    w.addSpacer()
    return
  }

  table(w, s, 6, 140, 7, 13)
  w.addSpacer(16)
  text(w, "Esta semana", Font.semiboldSystemFont(13), INK)
  w.addSpacer(6)
  const movers = w.addStack()
  moverColumn(movers, "Lo que más sube", s.movers.up, 140)
  movers.addSpacer(16)
  moverColumn(movers, "Lo que más baja", s.movers.down, 140)
  w.addSpacer()
}

const family = config.widgetFamily || "large"
const { data, stale, error } = await loadSummary()
const w = new ListWidget()
w.url = OPEN_URL
w.refreshAfterDate = new Date(Date.now() + 30 * 60 * 1000)

if (!data) {
  const t = w.addText(family.startsWith("accessory") ? "Inversiones: sin datos" : "Inversiones: no se pudo cargar (" + error + ")")
  t.font = Font.systemFont(13)
} else if (family === "accessoryCircular") lockCircular(w, data)
else if (family === "accessoryRectangular") lockRectangular(w, data, stale)
else if (family === "accessoryInline") lockInline(w, data)
else home(w, data, family, stale)

if (config.runsInWidget) Script.setWidget(w)
else if (family === "small") await w.presentSmall()
else if (family === "medium") await w.presentMedium()
else await w.presentLarge()
Script.complete()
`
