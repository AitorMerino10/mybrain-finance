const DEFINITIONS: Array<[string, string]> = [
  ['Familia', 'El espacio compartido donde viven los movimientos. Puedes tener varias y cambiar de una a otra en el menú.'],
  ['Vertical y subvertical', 'El tema del gasto y su detalle (Ocio › Comer fuera). Las creas y ordenas tú.'],
  ['Tag', 'Agrupa movimientos de distintas verticales: un viaje, una boda, una reforma.'],
  ['Partida', 'Una bolsa de dinero con un propósito (Fijo, Vida, Viajes…). Puede ser mensual o anual.'],
  ['Reparto del ingreso', 'Cómo se divide cada ingreso entre las partidas. Lo que no se reparte va a ahorro.'],
  ['Cierre de mes', 'El día 1 decides qué hacer con lo que sobró en cada partida: pasarlo a ahorro o al mes siguiente.'],
  ['Control de gasto', 'Un tope para una vertical o subvertical concreta. Solo vigila y avisa.'],
  ['Mes declarado', 'El mes en el que cuenta el movimiento. Útil si cobras a final de mes y quieres imputarlo al siguiente.'],
  ['Gasto pendiente', 'Un pago que ha llegado del atajo o de un recurrente y aún no cuenta. Al completarlo pasa a ser un gasto normal.'],
  ['Gasto recurrente', 'Un gasto que se repite (alquiler, luz). El día del cobro se crea solo como pendiente.'],
]

export default function Glossary() {
  return (
    <details className="rounded-2xl border border-gray-100 bg-white px-4 shadow-sm sm:px-6">
      <summary className="flex min-h-[52px] cursor-pointer items-center text-sm font-semibold text-gray-700">Qué significa cada palabra</summary>
      <dl className="space-y-2.5 pb-5">
        {DEFINITIONS.map(([term, text]) => (
          <div key={term}>
            <dt className="text-sm font-semibold text-gray-900">{term}</dt>
            <dd className="text-sm leading-relaxed text-gray-600">{text}</dd>
          </div>
        ))}
      </dl>
    </details>
  )
}
