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
const STATUS_TEXT = { ok: "Vas bien", ahead: "Por encima del ritmo", over: "Te has pasado" }

// Barra: lo gastado sobre el presupuesto, con una marca (más alta que la barra) donde "tocaría" ir hoy
function barImage(s, width, height, fill, track, marker) {
  const ctx = new DrawContext()
  const pad = marker ? 3 : 0
  ctx.size = new Size(width, height + pad * 2)
  ctx.opaque = false
  ctx.respectScreenScale = true
  const r = height / 2
  const trackPath = new Path()
  trackPath.addRoundedRect(new Rect(0, pad, width, height), r, r)
  ctx.addPath(trackPath)
  ctx.setFillColor(track)
  ctx.fillPath()
  const share = s.budget > 0 ? Math.min(s.spent / s.budget, 1) : 0
  if (share > 0) {
    const p = new Path()
    p.addRoundedRect(new Rect(0, pad, Math.max(height, width * share), height), r, r)
    ctx.addPath(p)
    ctx.setFillColor(fill)
    ctx.fillPath()
  }
  if (marker && s.budget > 0 && s.day) {
    const x = Math.min(width - 3, Math.max(0, width * (s.day / s.daysInMonth) - 1.5))
    const m = new Path()
    m.addRoundedRect(new Rect(x, 0, 3, height + pad * 2), 1.5, 1.5)
    ctx.addPath(m)
    ctx.setFillColor(marker)
    ctx.fillPath()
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
  const img = w.addImage(barImage(s, 140, 7, Color.white(), new Color("#FFFFFF", 0.25), new Color("#FFFFFF", 0.6)))
  img.imageSize = new Size(140, 13)
}

function lockInline(w, s) {
  const left = s.left >= 0 ? "quedan " + euros(s.left) : "pasado " + euros(-s.left)
  w.addText(euros(s.spent) + " · " + left)
}

// Pantalla de inicio: gris plateado, tinta casi negra (la de la app) y el estado en un color sobrio
const INK = new Color("#121418")
const SOFT = new Color("#121418", 0.62)
const TRACK = new Color("#121418", 0.12)
const MARK = new Color("#7C818A")
const STATUS_INK = { ok: new Color("#2D5F4F"), ahead: new Color("#8A5412"), over: new Color("#A1262A") }

function text(stack, value, font, color, o = {}) {
  const t = stack.addText(value)
  t.font = font; t.textColor = color; t.lineLimit = 1
  if (o.scale) t.minimumScaleFactor = o.scale
  return t
}

function partidaRow(stack, p, width) {
  const row = stack.addStack()
  row.layoutVertically()
  const top = row.addStack()
  top.centerAlignContent()
  text(top, p.name, Font.mediumSystemFont(13), INK)
  top.addSpacer()
  text(top, euros(p.spent) + " / " + euros(p.budget), Font.systemFont(13), p.spent > p.budget ? STATUS_INK.over : SOFT, { scale: 0.8 })
  row.addSpacer(4)
  const bar = row.addImage(barImage(p, width, 5, p.spent > p.budget ? STATUS_INK.over : INK, TRACK, null))
  bar.imageSize = new Size(width, 5)
}

function home(w, s, family, stale) {
  const g = new LinearGradient()
  g.colors = [new Color("#F3F4F6"), new Color("#D3D6DB")]
  g.locations = [0, 1]
  w.backgroundGradient = g
  w.setPadding(16, 18, 16, 18)
  const statusInk = STATUS_INK[s.status] || STATUS_INK.ok
  const status = STATUS_TEXT[s.status] + " · " + pct(s) + "%"

  const summary = (stack, width, heroSize) => {
    text(stack, "Mes de " + s.monthName + (stale ? " ⚠︎" : ""), Font.mediumSystemFont(13), SOFT)
    stack.addSpacer(2)
    // En grande lo gastado; debajo, en pequeño, lo que queda hasta el límite (o cuánto te has pasado)
    text(stack, euros(s.spent), Font.boldRoundedSystemFont(heroSize), INK, { scale: 0.6 })
    text(stack, s.left >= 0 ? "quedan " + euros(s.left) + " de " + euros(s.budget) : "te has pasado " + euros(-s.left), Font.systemFont(13), s.left >= 0 ? SOFT : STATUS_INK.over, { scale: 0.7 })
    stack.addSpacer(8)
    const bar = stack.addImage(barImage(s, width, 8, INK, TRACK, MARK))
    bar.imageSize = new Size(width, 14)
    stack.addSpacer(5)
    text(stack, status, Font.semiboldSystemFont(12), statusInk, { scale: 0.7 })
  }

  if (family === "small") {
    summary(w, 126, 28)
    w.addSpacer()
    return
  }

  if (family === "medium") {
    const cols = w.addStack()
    const left = cols.addStack()
    left.layoutVertically()
    left.size = new Size(140, 0)
    summary(left, 140, 30)
    cols.addSpacer(18)
    const right = cols.addStack()
    right.layoutVertically()
    right.addSpacer(4)
    s.partidas.slice(0, 3).forEach((p, i) => {
      if (i > 0) right.addSpacer(9)
      partidaRow(right, p, 130)
    })
    return
  }

  summary(w, 306, 40)
  w.addSpacer(6)
  text(w, "Día " + s.day + " de " + s.daysInMonth + " · a este paso tocaría llevar " + euros(s.pace), Font.systemFont(12), SOFT, { scale: 0.7 })
  w.addSpacer(18)
  s.partidas.forEach((p, i) => {
    if (i > 0) w.addSpacer(14)
    partidaRow(w, p, 306)
  })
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
