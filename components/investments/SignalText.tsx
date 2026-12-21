import type { ReactNode } from 'react'
import { DISPLAY } from './ui'

/**
 * Texto de las señales e informes, más fácil de leer.
 * - Si el agente escribió en Markdown (líneas, listas, **negritas**, # títulos), se respeta.
 * - Si es un bloque de prosa, se parte en frases: la primera va de entradilla, el resto en párrafos cortos,
 *   y las frases que empiezan por «Por qué ahora:», «Ojo», «Importa porque»… abren un apartado con su título.
 * - Cifras (%, €, $) en negrita para que se vean de un vistazo.
 * Siempre se pinta como texto, nunca como HTML.
 */

type Block = { label: string | null; tone: 'plain' | 'warn'; sentences: string[] }

// Frases con las que los agentes suelen abrir un apartado. El título que se enseña va en el segundo valor.
const CUES: [RegExp, string, Block['tone']?][] = [
  [/^(importa|es importante|esto importa) porque\b/i, 'Por qué importa'],
  [/^por qu[eé] importa\b/i, 'Por qué importa'],
  [/^por qu[eé] ahora\b/i, 'Por qué ahora'],
  [/^c[oó]mo encaja\b/i, 'Cómo encaja'],
  [/^encaja\b/i, 'Cómo encaja'],
  [/^(qu[eé] hacer|qu[eé] har[ií]a|recomendaci[oó]n|propuesta)\b/i, 'Qué hacer'],
  [/^(no cambia|no cambiar[ií]a|mantener|mantenemos)\b/i, 'Qué hacer'],
  [/^(ojo|cuidado|atenci[oó]n)\b/i, 'Ojo', 'warn'],
  [/^(el )?riesgo\b/i, 'Riesgo', 'warn'],
  [/^aun as[ií]\b/i, 'Pero'],
  [/^(en resumen|conclusi[oó]n)\b/i, 'En resumen'],
]

const LABEL_RE = /^([A-ZÁÉÍÓÚÑ¿][^:.!?]{1,38}):\s+(.+)$/

function splitSentences(text: string) {
  const parts = text.replace(/\s+/g, ' ').trim().split(/([.!?…])\s+(?=[¿¡«"“(]?[A-ZÁÉÍÓÚÑ0-9])/)
  const out: string[] = []
  for (let i = 0; i < parts.length; i += 2) {
    const s = `${parts[i]}${parts[i + 1] ?? ''}`.trim()
    if (!s) continue
    // «EE. UU. aprueba…», «p. ej. Visa…», «Sr. X»: si la frase anterior acaba en abreviatura corta, se une.
    const prev = out[out.length - 1]
    if (prev && /(\b[A-ZÁÉÍÓÚ]{1,3}\.|\bp\. ej\.|\bej\.|\bSr\.|\bSra\.|\bnº\.)$/.test(prev)) out[out.length - 1] = `${prev} ${s}`
    else out.push(s)
  }
  return out
}

function structure(text: string): { lead: string | null; blocks: Block[] } {
  const sentences = splitSentences(text)
  if (sentences.length <= 1) return { lead: sentences[0] ?? null, blocks: [] }
  const [lead, ...rest] = sentences
  const blocks: Block[] = []
  let current: Block | null = null
  for (const raw of rest) {
    let s = raw
    let label: string | null = null
    let tone: Block['tone'] = 'plain'
    const explicit = s.match(LABEL_RE)
    if (explicit && explicit[1].split(' ').length <= 5) {
      label = explicit[1]
      s = explicit[2].charAt(0).toUpperCase() + explicit[2].slice(1)
      if (/^(ojo|riesgo|cuidado|atenci)/i.test(label)) tone = 'warn'
    } else {
      const cue = CUES.find(([re]) => re.test(s))
      if (cue) {
        label = cue[1]
        tone = cue[2] ?? 'plain'
        // «Importa porque añade…» → «Por qué importa: Añade…» (sin repetir lo que ya dice el título)
        const stripped = s.replace(/^(importa|es importante|esto importa) porque\s+/i, '')
        if (stripped !== s) s = stripped.charAt(0).toUpperCase() + stripped.slice(1)
      }
    }
    if (label) {
      current = { label, tone, sentences: [s] }
      blocks.push(current)
    } else if (current && (current.label || current.sentences.length < 2)) {
      if (current.label && current.sentences.length >= 3) {
        current = { label: null, tone: 'plain', sentences: [s] }
        blocks.push(current)
      } else current.sentences.push(s)
    } else {
      current = { label: null, tone: 'plain', sentences: [s] }
      blocks.push(current)
    }
  }
  return { lead, blocks }
}

const FIGURE = /([+−-]?\d[\d.,]*\s?(?:%|mil M€|M€|€|M\$|\$|puntos|pb)(?![\wáéíóú]))/g

/** Negritas de Markdown y cifras destacadas. */
export function Inline({ text, dark = false }: { text: string; dark?: boolean }) {
  const strongCls = dark ? 'text-[#90EBD6]' : 'text-[#121418]'
  const nodes: ReactNode[] = []
  text.split(/(\*\*[^*]+\*\*|\*[^*\s][^*]*\*)/g).forEach((part, i) => {
    if (!part) return
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      nodes.push(<strong key={i} className={`font-semibold ${strongCls}`}>{part.slice(2, -2)}</strong>)
      return
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      nodes.push(<em key={i} className={`font-medium not-italic ${dark ? 'text-[#8EC5FF]' : 'text-[#3F6FA3]'}`}>{part.slice(1, -1)}</em>)
      return
    }
    part.split(FIGURE).forEach((bit, j) => {
      if (!bit) return
      if (j % 2 === 1) nodes.push(<span key={`${i}-${j}`} className={`whitespace-nowrap font-semibold ${strongCls}`}>{bit}</span>)
      else nodes.push(<span key={`${i}-${j}`}>{bit}</span>)
    })
  })
  return <>{nodes}</>
}

const looksLikeMarkdown = (t: string) => /\n/.test(t.trim()) || /^\s*(#|[-*]\s)/m.test(t)

export function SignalText({ text, size = 'md' }: { text: string; size?: 'md' | 'sm' }) {
  if (looksLikeMarkdown(text)) return <Markdown text={text} size={size} />
  const { lead, blocks } = structure(text)
  const body = size === 'md' ? 'text-[15px] leading-[1.6]' : 'text-[13.5px] leading-[1.55]'
  return (
    <div className={`flex flex-col gap-3 text-[#2A2E36] ${body}`}>
      {lead && (
        <p className={size === 'md' ? 'text-[16px] font-medium leading-[1.5] text-[#121418]' : 'font-medium text-[#121418]'}>
          <Inline text={lead} />
        </p>
      )}
      {blocks.map((b, i) =>
        b.label ? (
          <div key={i} className={b.tone === 'warn' ? 'rounded-xl bg-[rgba(230,160,30,0.10)] px-3 py-2.5' : 'border-l-2 border-[#8EC5FF] pl-3'}>
            <p className={`mb-0.5 text-[11px] font-semibold uppercase tracking-[0.08em] ${b.tone === 'warn' ? 'text-[#8A5A00]' : 'text-[#3F6FA3]'}`}>{b.label}</p>
            <p>
              <Inline text={b.sentences.join(' ')} />
            </p>
          </div>
        ) : (
          <p key={i}>
            <Inline text={b.sentences.join(' ')} />
          </p>
        ),
      )}
    </div>
  )
}

/** Markdown mínimo: títulos (#), listas (- , 1.) y negritas (**). */
export function Markdown({ text, size = 'md', dark = false }: { text: string; size?: 'md' | 'sm'; dark?: boolean }) {
  const lines = text.split('\n')
  const body = size === 'md' ? 'text-[15px] leading-[1.6]' : 'text-[13.5px] leading-[1.55]'
  return (
    <div className={`flex flex-col gap-2 ${dark ? 'text-white' : 'text-[#2A2E36]'} ${body}`}>
      {lines.map((line, i) => {
        const t = line.trim()
        if (!t) return <div key={i} className="h-0.5" />
        if (t.startsWith('#')) {
          const level = (t.match(/^#+/)?.[0].length ?? 1) <= 2
          return (
            <h3
              key={i}
              className={level ? `mt-3 text-[17px] font-semibold leading-snug ${dark ? 'text-white' : 'text-[#121418]'}` : `mt-2 text-[12px] font-semibold uppercase tracking-[0.08em] ${dark ? 'text-[#8EC5FF]' : 'text-[#3F6FA3]'}`}
              style={level ? { fontFamily: DISPLAY } : undefined}
            >
              {t.replace(/^#+\s*/, '').replace(/\*\*/g, '')}
            </h3>
          )
        }
        const bullet = t.match(/^([-*•]|\d+[.)])\s+(.*)$/)
        if (bullet) {
          const numbered = /\d/.test(bullet[1])
          return (
            <p key={i} className="flex gap-2.5 pl-0.5">
              <span aria-hidden className={numbered ? 'min-w-[1.1rem] font-semibold text-[#3F6FA3]' : 'mt-[0.6em] h-1.5 w-1.5 shrink-0 rounded-full bg-[#8EC5FF]'}>
                {numbered ? bullet[1] : ''}
              </span>
              <span>
                <Inline text={bullet[2]} dark={dark} />
              </span>
            </p>
          )
        }
        return (
          <p key={i}>
            <Inline text={t} dark={dark} />
          </p>
        )
      })}
    </div>
  )
}
