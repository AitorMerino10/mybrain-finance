import type { AgentKey } from './types'

/** Página de la tarea programada en Claude, donde está el botón «Run now». */
export const taskUrl = (taskId: string) => `https://claude.ai/code/routines/${taskId}`

/** Los cuatro agentes y cuándo trabajan (hora de Madrid). Los ejecuta una tarea programada de Claude (taskId). */
export const AGENTS: Record<AgentKey, { label: string; description: string; schedule: string; taskId: string }> = {
  portfolio: {
    label: 'Análisis de la cartera',
    description: 'Actualiza precios, guarda la foto semanal y revisa cada posición contra su tesis y nuestras reglas: mantener, comprar o vender.',
    schedule: 'Lunes por la mañana',
    taskId: 'trig_01H5FivUQLBsGiiBULSPAt8P',
  },
  holdings: {
    label: 'Noticias de lo que tenemos',
    description: 'Busca noticias y señales de las empresas y fondos de la cartera que puedan hacerlos subir o caer.',
    schedule: 'Lunes a viernes, antes de abrir',
    taskId: 'trig_01RupWcDmMujjPrtyNy3vHs5',
  },
  opportunities: {
    label: 'Ideas nuevas',
    description: 'Busca empresas o fondos que encajen con nuestras reglas y puedan ser interesantes para comprar.',
    schedule: 'Miércoles y sábado',
    taskId: 'trig_01T7fV61F8afk3pScctaGP6Y',
  },
  market: {
    label: 'Mercado en general',
    description: 'Bancos centrales, tipos, inflación, resultados y geopolítica: lo que puede mover la bolsa.',
    schedule: 'Lunes a viernes, antes de abrir',
    taskId: 'trig_01LzE3Jh1SKiNcnmHYPRNzeH',
  },
}
