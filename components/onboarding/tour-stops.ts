export type TourStop = {
  chapter: string
  /** data-tour del elemento que se señala. Con varios, el primero que haya en pantalla */
  target: string | string[]
  title: string
  text: string
  /** Se avanza tocando el propio botón señalado, para que se vea cómo se llega. `go` es adónde lleva, por si no aparece */
  tap?: { go?: string }
  /** Lo que hay que dejar puesto en la pantalla para poder enseñarlo. Nunca guarda nada */
  prepare?: () => void
}

/** La subvertical solo sale al elegir vertical: se elige la primera en el formulario, que se descarta al salir */
function pickFirstVertical() {
  const select = document.querySelector<HTMLSelectElement>('select#category')
  if (!select || select.disabled || select.value || select.options.length < 2) return
  select.value = select.options[1].value
  select.dispatchEvent(new Event('change', { bubbles: true }))
}

/** Entre pantallas siempre hay una parada que enseña qué tocar */
export const TOUR_STOPS: TourStop[] = [
  { chapter: 'Inicio', target: 'resumen', title: 'Tu mes, de un vistazo', text: 'Cuánto llevas gastado y cuánto te queda en cada partida.' },

  { chapter: 'Apuntar', target: 'nuevo', tap: { go: '/?action=new-transaction' }, title: 'Para apuntar, toca el +', text: 'Lo tienes a mano en casi todas las pantallas.' },
  { chapter: 'Apuntar', target: 'importe', title: 'Importe', text: 'Lo que has pagado. Más arriba eliges si es un gasto o un ingreso.' },
  { chapter: 'Apuntar', target: 'vertical', title: 'Vertical', text: 'El tema del gasto, como Ocio. Con «+ Nueva» creas otra sin salir de aquí.' },
  { chapter: 'Apuntar', target: 'subvertical', prepare: pickFirstVertical, title: 'Subvertical', text: 'El detalle, como Comer fuera. Sale al elegir la vertical y rellena sola la partida del presupuesto.' },
  { chapter: 'Apuntar', target: 'mes-declarado', title: 'Mes declarado', text: 'El mes en el que cuenta, aunque pagues otro día. Si cobras el 30 de enero para vivir en febrero, pon febrero.' },
  { chapter: 'Apuntar', target: 'tag', title: 'Tag', text: 'Junta gastos de algo concreto, como un viaje o una boda, aunque sean de verticales distintas.' },
  { chapter: 'Apuntar', target: 'lugar', title: 'Lugar', text: 'Busca el sitio y lo verás luego en el mapa de gastos: el botón 🗺️ de arriba en el móvil.' },
  { chapter: 'Apuntar', target: 'guardar', title: 'Guardar', text: 'Guarda y sal, o guarda y sigue apuntando.' },
  { chapter: 'Apuntar', target: 'cerrar-alta', tap: { go: '/' }, title: 'Para salir sin guardar, toca la ✕', text: 'Mientras apuntas no se ve el menú de abajo. Al cerrar, vuelve.' },

  { chapter: 'Analítica', target: 'nav-analitica', tap: { go: '/analytics' }, title: 'Para ver tus gastos, toca Analítica', text: 'Todo lo que apuntas acaba aquí.' },
  { chapter: 'Analítica', target: 'ana-general', title: 'General', text: 'Ingresos, gastos y beneficio mes a mes, y en qué verticales se va el dinero.' },
  { chapter: 'Analítica', target: 'tab-details', tap: {}, title: 'Toca Detalle', text: 'Es la lista con todos tus movimientos.' },
  { chapter: 'Analítica', target: ['cambiar-importe', 'ana-detalle'], title: 'Cambiar un importe', text: 'Toca el importe de un movimiento, escribe el nuevo y se guarda. Igual con la fecha, la vertical o la tag.' },
  { chapter: 'Analítica', target: 'tab-comparator', tap: {}, title: 'Toca Comparador', text: 'Para enfrentar meses, verticales o tags.' },
  { chapter: 'Analítica', target: 'ana-comparador', title: 'Comparador', text: 'Toca «+ Añadir Caso» dos veces y elige qué comparar. Por ejemplo, Ocio en noviembre y en diciembre.' },
  { chapter: 'Analítica', target: 'tab-budgets', tap: {}, title: 'Toca Presupuestos', text: 'Para saber si vas bien o te estás pasando.' },
  { chapter: 'Analítica', target: 'ana-presupuestos', title: 'Presupuestos', text: 'Lo gastado frente a lo previsto en cada partida, y cómo cambia con los meses.' },

  { chapter: 'Tu presupuesto', target: 'nav-config', tap: { go: '/settings' }, title: 'Para cambiar tu presupuesto, toca Configuración', text: 'En el móvil pone «Config».' },
  { chapter: 'Tu presupuesto', target: 'menu-presupuestos', tap: { go: '/budgets' }, title: 'Toca Presupuestos', text: 'Está en esta fila. Si no lo ves, deslízala.' },
  { chapter: 'Tu presupuesto', target: 'editar-presupuesto', tap: { go: '/budgets/calculator' }, title: 'Ábrelo desde aquí', text: 'Se abre paso a paso. Los importes no cambian hasta que guardas al final.' },
  { chapter: 'Tu presupuesto', target: 'paso-1', tap: {}, title: 'Empieza por Ingresos', text: 'Aquí se eligen también las fechas.' },
  { chapter: 'Tu presupuesto', target: 'periodo', title: 'Un año o las fechas que quieras', text: 'Con «Desde» y «Hasta» haces un presupuesto anual, de un verano o de los meses que elijas. Sin «Hasta», sigue hasta que lo cambies.' },
  { chapter: 'Tu presupuesto', target: 'paso-2', tap: {}, title: 'Toca Partidas', text: 'Son las bolsas en las que repartes el dinero.' },
  { chapter: 'Tu presupuesto', target: 'nueva-partida', title: 'Crear una partida', text: 'Ponle nombre y elige si el importe es al mes o para todo el periodo, como en Viajes.' },
  { chapter: 'Tu presupuesto', target: 'paso-3', tap: {}, title: 'Toca Relacionar', text: 'Para decidir qué gastos van a cada partida.' },
  { chapter: 'Tu presupuesto', target: 'relacionar', title: 'Relacionar verticales y partidas', text: 'Elige la partida de toda la vertical, o ábrela y ponle una distinta a cada subvertical.' },
  { chapter: 'Tu presupuesto', target: 'paso-4', tap: {}, title: 'Toca Importes', text: 'Es la calculadora de cada partida.' },
  { chapter: 'Tu presupuesto', target: 'importe-partida', title: 'Calcular una partida', text: 'Usa la media de lo que has gastado, o abre «Estimar por subvertical» y escribe cuánto crees que gastarás en cada una.' },

  { chapter: 'Verticales', target: 'nav-config', tap: { go: '/settings' }, title: 'Para crear verticales, vuelve a Configuración', text: 'Se abre directamente en Verticales.' },
  { chapter: 'Verticales', target: 'nueva-vertical', title: 'Crear una vertical', text: 'Le pones nombre, icono y sus subverticales.' },
  { chapter: 'Verticales', target: ['nueva-subvertical', 'nueva-vertical'], title: 'Añadir una subvertical', text: 'Toca «+ Subvertical» dentro de su vertical. Con «Editar» cambias nombres o borras.' },

  { chapter: 'Configuración', target: 'menu-config', title: 'El resto de la configuración', text: 'Desliza esta fila: notificaciones, pagos con el móvil, widget, gastos recurrentes y Ayuda, donde puedes repetir este tour.' },
]
