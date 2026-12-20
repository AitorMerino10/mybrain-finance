import type { AgentKey } from './types'

/** Los cuatro agentes y cuándo trabajan (hora de Madrid). Los ejecuta una tarea programada de Claude. */
export const AGENTS: Record<AgentKey, { label: string; description: string; schedule: string }> = {
  portfolio: {
    label: 'Análisis de la cartera',
    description: 'Actualiza precios, guarda la foto semanal y revisa cada posición contra su tesis y nuestras reglas: mantener, comprar o vender.',
    schedule: 'Lunes por la mañana',
  },
  holdings: {
    label: 'Noticias de lo que tenemos',
    description: 'Busca noticias y señales de las empresas y fondos de la cartera que puedan hacerlos subir o caer.',
    schedule: 'Lunes a viernes, antes de abrir',
  },
  opportunities: {
    label: 'Ideas nuevas',
    description: 'Busca empresas o fondos que encajen con nuestras reglas y puedan ser interesantes para comprar.',
    schedule: 'Miércoles y sábado',
  },
  market: {
    label: 'Mercado en general',
    description: 'Bancos centrales, tipos, inflación, resultados y geopolítica: lo que puede mover la bolsa.',
    schedule: 'Lunes a viernes, antes de abrir',
  },
}
