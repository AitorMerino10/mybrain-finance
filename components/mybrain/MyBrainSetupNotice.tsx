import Link from 'next/link'

export default function MyBrainSetupNotice() {
  return (
    <div className="rounded-3xl border border-amber-200 bg-amber-50 p-6 sm:p-8">
      <div className="flex flex-col gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-700">
            Configuracion pendiente
          </p>
          <h2 className="mt-2 text-2xl font-bold text-slate-900">
            Faltan las tablas de esta sección
          </h2>
        </div>

        <p className="text-sm leading-7 text-slate-700 sm:text-base">
          Ejecuta en el SQL Editor de Supabase la migración de esta sección
          (carpeta `supabase/migrations`) y vuelve a cargar la página.
        </p>

        <div className="flex flex-wrap gap-3">
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-2xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800"
          >
            Volver a Finance
          </Link>
        </div>
      </div>
    </div>
  )
}
