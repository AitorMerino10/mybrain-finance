/**
 * Script de Scriptable (iPhone) para el widget "Cómo va el mes". Se genera con la URL de la app y la clave
 * del widget ya puestas, para copiarlo y pegarlo tal cual en Scriptable.
 * Funciona en la pantalla de bloqueo (círculo, rectángulo y línea sobre la hora) y en la de inicio.
 */
export function buildWidgetScript(endpoint: string, token: string): string {
  return SCRIPT.replace('__ENDPOINT__', JSON.stringify(endpoint)).replace('__TOKEN__', JSON.stringify(token))
}

const SCRIPT = String.raw`// MyBrain · Cómo va el mes (widget para Scriptable)
// Pantalla de bloqueo: mantén pulsada la pantalla → Personalizar → Bloqueo → toca los widgets → Scriptable → elige este script.
// La clave es de SOLO LECTURA: con ella solo se puede ver este resumen. Si la pierdes, bórrala en Configuración → Widget del iPhone.
const ENDPOINT = __ENDPOINT__
const TOKEN = __TOKEN__
const APP_URL = ENDPOINT.replace(/\/api\/widget$/, "/")

const fm = FileManager.local()
const cachePath = fm.joinPath(fm.documentsDirectory(), "mybrain-widget.json")

async function loadSummary() {
  try {
    const req = new Request(ENDPOINT)
    req.headers = { Authorization: "Bearer " + TOKEN }
    req.timeoutInterval = 15
    const data = await req.loadJSON()
    if (req.response.statusCode !== 200) throw new Error(data.error || "Error " + req.response.statusCode)
    fm.writeString(cachePath, JSON.stringify(data))
    return { data, stale: false }
  } catch (e) {
    if (fm.fileExists(cachePath)) return { data: JSON.parse(fm.readString(cachePath)), stale: true, error: String(e.message || e) }
    return { data: null, stale: true, error: String(e.message || e) }
  }
}

const euros = (v) => Math.round(v).toLocaleString("es-ES") + " €"
const pct = (s) => (s.budget > 0 ? Math.round((s.spent / s.budget) * 100) : 0)
const STATUS_COLOR = { ok: new Color("#2BB673"), ahead: new Color("#F2A33A"), over: new Color("#E5484D") }
const STATUS_TEXT = { ok: "Vas bien", ahead: "Por encima del ritmo", over: "Te has pasado" }

// Barra: lo gastado sobre el presupuesto, con una marca donde "tocaría" ir hoy
function barImage(s, width, height, fill, track, marker) {
  const ctx = new DrawContext()
  ctx.size = new Size(width, height)
  ctx.opaque = false
  ctx.respectScreenScale = true
  const r = height / 2
  const trackPath = new Path()
  trackPath.addRoundedRect(new Rect(0, 0, width, height), r, r)
  ctx.addPath(trackPath)
  ctx.setFillColor(track)
  ctx.fillPath()
  const share = s.budget > 0 ? Math.min(s.spent / s.budget, 1) : 0
  if (share > 0) {
    const p = new Path()
    p.addRoundedRect(new Rect(0, 0, Math.max(height, width * share), height), r, r)
    ctx.addPath(p)
    ctx.setFillColor(fill)
    ctx.fillPath()
  }
  if (s.budget > 0) {
    const x = Math.min(width - 2, Math.max(0, width * (s.day / s.daysInMonth) - 1))
    ctx.setFillColor(marker)
    ctx.fillRect(new Rect(x, 0, 2, height))
  }
  return ctx.getImage()
}

// Anillo para el círculo de la pantalla de bloqueo
function ringImage(s, size) {
  const ctx = new DrawContext()
  ctx.size = new Size(size, size)
  ctx.opaque = false
  ctx.respectScreenScale = true
  const c = size / 2, radius = size / 2 - 4, lw = 5
  const arc = (from, to, color) => {
    const steps = Math.max(2, Math.round((to - from) * 60))
    const p = new Path()
    for (let i = 0; i <= steps; i++) {
      const a = -Math.PI / 2 + 2 * Math.PI * (from + ((to - from) * i) / steps)
      const pt = new Point(c + radius * Math.cos(a), c + radius * Math.sin(a))
      i === 0 ? p.move(pt) : p.addLine(pt)
    }
    ctx.addPath(p)
    ctx.setStrokeColor(color)
    ctx.setLineWidth(lw)
    ctx.strokePath()
  }
  arc(0, 1, new Color("#FFFFFF", 0.25))
  const share = s.budget > 0 ? Math.min(s.spent / s.budget, 1) : 0
  if (share > 0) arc(0, share, Color.white())
  return ctx.getImage()
}

function lockCircular(w, s) {
  const stack = w.addStack()
  stack.size = new Size(58, 58)
  stack.backgroundImage = ringImage(s, 58)
  stack.centerAlignContent()
  stack.layoutVertically()
  const top = stack.addStack(); top.addSpacer()
  const t1 = top.addText(pct(s) + "%"); t1.font = Font.boldRoundedSystemFont(14); top.addSpacer()
  const bottom = stack.addStack(); bottom.addSpacer()
  const t2 = bottom.addText("mes"); t2.font = Font.systemFont(9); t2.textOpacity = 0.7; bottom.addSpacer()
}

function lockRectangular(w, s, stale) {
  const t1 = w.addText("MyBrain · " + s.monthName + (stale ? " ⚠︎" : ""))
  t1.font = Font.semiboldSystemFont(14); t1.lineLimit = 1
  const t2 = w.addText(euros(s.spent) + " de " + euros(s.budget))
  t2.font = Font.systemFont(14); t2.lineLimit = 1; t2.minimumScaleFactor = 0.7
  w.addSpacer(4)
  const img = w.addImage(barImage(s, 140, 7, Color.white(), new Color("#FFFFFF", 0.25), new Color("#FFFFFF", 0.9)))
  img.imageSize = new Size(140, 7)
}

function lockInline(w, s) {
  const left = s.left >= 0 ? "Quedan " + euros(s.left) : "Pasado " + euros(-s.left)
  w.addText(left + " · " + pct(s) + "%")
}

function home(w, s, family, stale) {
  const fg = Color.dynamic(new Color("#14213D"), Color.white())
  const soft = Color.dynamic(new Color("#14213D", 0.6), new Color("#FFFFFF", 0.65))
  const track = Color.dynamic(new Color("#14213D", 0.12), new Color("#FFFFFF", 0.18))
  w.backgroundColor = Color.dynamic(Color.white(), new Color("#10243E"))
  w.setPadding(16, 16, 16, 16)
  const color = STATUS_COLOR[s.status] || STATUS_COLOR.ok

  const head = w.addText("Gasto de " + s.monthName + (stale ? " ⚠︎" : ""))
  head.font = Font.mediumSystemFont(13); head.textColor = soft; head.lineLimit = 1
  w.addSpacer(2)
  const hero = w.addText(s.left >= 0 ? euros(s.left) : "−" + euros(-s.left))
  hero.font = Font.boldRoundedSystemFont(family === "small" ? 28 : 34); hero.textColor = fg; hero.minimumScaleFactor = 0.6; hero.lineLimit = 1
  const sub = w.addText((s.left >= 0 ? "quedan de " : "por encima de ") + euros(s.budget))
  sub.font = Font.systemFont(13); sub.textColor = soft; sub.lineLimit = 1
  w.addSpacer(8)
  const barWidth = family === "small" ? 130 : 300
  const bar = w.addImage(barImage(s, barWidth, 10, color, track, fg))
  bar.imageSize = new Size(barWidth, 10)
  w.addSpacer(6)
  const status = w.addText(STATUS_TEXT[s.status] + " · " + pct(s) + "% · día " + s.day + "/" + s.daysInMonth)
  status.font = Font.semiboldSystemFont(12); status.textColor = color; status.lineLimit = 1; status.minimumScaleFactor = 0.7

  if (family !== "small") {
    w.addSpacer(10)
    const rows = family === "medium" ? s.partidas.filter((p) => p.periodicity === "monthly").slice(0, 3) : s.partidas
    for (const p of rows) {
      const row = w.addStack()
      row.centerAlignContent()
      const name = row.addText(p.name)
      name.font = Font.systemFont(13); name.textColor = fg; name.lineLimit = 1
      row.addSpacer()
      const val = row.addText(euros(p.spent) + " / " + euros(p.budget))
      val.font = Font.systemFont(13)
      val.textColor = p.spent > p.budget ? STATUS_COLOR.over : soft
      w.addSpacer(3)
    }
  }
  w.addSpacer()
}

const family = config.widgetFamily || "large"
const { data, stale, error } = await loadSummary()
const w = new ListWidget()
w.url = APP_URL
w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000)

if (!data) {
  const t = w.addText(family.startsWith("accessory") ? "MyBrain: sin datos" : "MyBrain: no se pudo cargar (" + error + ")")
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
