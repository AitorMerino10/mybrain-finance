import type { UserFamily } from '@/lib/family'
import type { MyBrainSectionCard } from '@/types/mybrain'

export const FINANCE_SYSTEM_SECTION_ID = 'system-finance'

export function getFinanceSystemSection(families: UserFamily[]): MyBrainSectionCard {
  const hasFamilies = families.length > 0
  const familyLabel = hasFamilies
    ? `${families.length} ${families.length === 1 ? 'familia' : 'familias'} conectadas`
    : 'Sin familias conectadas'

  return {
    id: FINANCE_SYSTEM_SECTION_ID,
    name: 'Finance',
    description:
      'Tu capa financiera actual dentro de MyBrain. Mantiene familias, transacciones, analítica y toda la lógica existente.',
    href: '/',
    isSystemSection: true,
    systemKey: 'finance',
    logo: '💵',
    color: null,
    brainRegion: 'frontal_right',
    brainPositionX: null,
    brainPositionY: null,
    entryCount: 0,
    metadata: familyLabel,
  }
}

export const WATCHES_SYSTEM_SECTION_ID = 'system-watches'

export function getWatchesSystemSection(brandCount: number): MyBrainSectionCard {
  return {
    id: WATCHES_SYSTEM_SECTION_ID,
    name: 'Relojes',
    description: 'Marcas, modelos, listas y mapa de tu afición por los relojes.',
    href: '/mybrain/relojes',
    isSystemSection: true,
    systemKey: 'watches',
    logo: '⌚',
    color: null,
    brainRegion: 'parietal_right',
    brainPositionX: null,
    brainPositionY: null,
    entryCount: brandCount,
    metadata: `${brandCount} ${brandCount === 1 ? 'marca' : 'marcas'}`,
  }
}

export const INVESTMENTS_SYSTEM_SECTION_ID = 'system-investments'

export function getInvestmentsSystemSection(instrumentCount: number): MyBrainSectionCard {
  return {
    id: INVESTMENTS_SYSTEM_SECTION_ID,
    name: 'Inversiones',
    description: 'Histórico de compras y ventas, lo que vale hoy, dividendos, costes y las señales del agente.',
    href: '/mybrain/inversiones',
    isSystemSection: true,
    systemKey: 'investments',
    logo: '📈',
    color: null,
    brainRegion: 'frontal_left',
    brainPositionX: null,
    brainPositionY: null,
    entryCount: instrumentCount,
    metadata: `${instrumentCount} ${instrumentCount === 1 ? 'inversión' : 'inversiones'}`,
  }
}
