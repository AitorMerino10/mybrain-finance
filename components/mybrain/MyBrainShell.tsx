'use client'

import { usePathname } from 'next/navigation'
import AppSwitcher from '@/components/AppSwitcher'
import { NOTICE_SLOT, PEOPLE_SLOT } from './SectionPeople'

interface MyBrainShellProps {
  children: React.ReactNode
}

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`)
}

export default function MyBrainShell({ children }: MyBrainShellProps) {
  const pathname = usePathname()

  // Inversiones: cabecera en tinta y fondo gris claro.
  if (isActive(pathname, '/mybrain/inversiones')) {
    return (
      <div className="min-h-screen bg-[#EEF1F5]">
        <header className="sticky top-0 z-40 bg-[#0E1A2E]" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
          <div className="mx-auto flex h-16 max-w-[1440px] items-center px-4 sm:px-6 lg:px-8">
            <AppSwitcher current="inversiones" idSuffix="-inversiones" />
            <div id={PEOPLE_SLOT} className="ml-auto shrink-0 pl-3" />
          </div>
          <div id={NOTICE_SLOT} />
        </header>
        {children}
      </div>
    )
  }

  // Moda: cabecera albaricoque y fondo crema.
  if (isActive(pathname, '/mybrain/ropa')) {
    return (
      <div className="min-h-screen bg-[#FFFDF8]">
        <header className="sticky top-0 z-40 bg-[#F2CFA5]" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
          <div className="mx-auto flex h-16 max-w-6xl items-center px-4 sm:px-6 lg:px-8">
            <AppSwitcher current="ropa" idSuffix="-ropa" />
            <div id={PEOPLE_SLOT} className="ml-auto shrink-0 pl-3" />
          </div>
          <div id={NOTICE_SLOT} />
        </header>
        {children}
      </div>
    )
  }

  // Gastro: cabecera burdeos y fondo crema.
  if (isActive(pathname, '/mybrain/gastro')) {
    return (
      <div className="min-h-screen bg-[#FBF6EA]">
        <header className="sticky top-0 z-40 bg-[#4A1218]" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
          <div className="mx-auto flex h-16 max-w-6xl items-center px-4 sm:px-6 lg:px-8">
            <AppSwitcher current="gastro" idSuffix="-gastro" />
          </div>
        </header>
        {children}
      </div>
    )
  }

  // Watches: cabecera verde británico.
  if (isActive(pathname, '/mybrain/relojes')) {
    return (
      <div className="min-h-screen bg-[#F4EFE3]">
        <header
          className="sticky top-0 z-40 bg-[#183A2B]"
          style={{ paddingTop: 'env(safe-area-inset-top)' }}
        >
          <div className="mx-auto flex h-16 max-w-[1440px] items-center px-4 sm:px-6 lg:px-8">
            <AppSwitcher current="relojes" idSuffix="-relojes" />
            <div id={PEOPLE_SLOT} className="ml-auto shrink-0 pl-3" />
          </div>
          <div id={NOTICE_SLOT} />
        </header>
        <div className="px-4 py-6 sm:px-6 lg:px-8">{children}</div>
      </div>
    )
  }

  // Inicio (/mybrain): la pantalla de selección ocupa todo.
  return <>{children}</>
}
