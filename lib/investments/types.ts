/** Id del bróker (pml_dim_inv_broker). Cada usuario tiene su lista. */
export type Broker = string

export type BrokerDef = { id: string; name: string; color: string; order: number }

/** Tipo de inversión del usuario. base dice cómo se comporta en los cálculos. */
export type KindDef = { id: string; name: string; base: InstrumentKind; color: string; order: number }

export type InstrumentKind =
  | 'stock'
  | 'fund'
  | 'index_fund'
  | 'etf'
  | 'money_market'
  | 'fixed_income'
  | 'cash_account'
  | 'unlisted'

export type OperationType =
  | 'buy'
  | 'sell'
  | 'subscription'
  | 'redemption'
  | 'transfer_in'
  | 'transfer_out'
  | 'dividend'
  | 'interest'
  | 'fee'
  | 'deposit'
  | 'withdrawal'

export type AgentKey = 'portfolio' | 'holdings' | 'opportunities' | 'market'

export type Instrument = {
  id: string
  name: string
  isin: string | null
  ticker: string | null
  /** Comportamiento (base del tipo) */
  kind: InstrumentKind
  kindId: string
  kindName: string
  currency: string
  terPct: number | null
  incentivePct: number | null
  /** Código de Yahoo Finance para el precio diario (si no hay, el ticker o el ISIN) */
  priceSymbol: string | null
  /** Interés anual de las cuentas remuneradas */
  interestPct: number | null
  plan: string | null
  note: string | null
  isWatchlist: boolean
}

export type Operation = {
  id: string
  instrumentId: string
  broker: Broker
  date: string
  isDateApprox: boolean
  type: OperationType
  quantity: number | null
  price: number | null
  priceCurrency: string | null
  amountEur: number
  feesEur: number
  fxCostEur: number
  taxEur: number
  netEur: number | null
  realizedPnlEur: number | null
  note: string | null
  source: string | null
  /** Al comprar opciones: ganancia en especie, lo pagado por ella (null = aún no se sabe) y su explicación */
  benefitInKindEur: number | null
  benefitTaxEur: number | null
  taxNote: string | null
}

export type Valuation = {
  instrumentId: string
  broker: Broker
  date: string
  quantity: number | null
  price: number | null
  priceCurrency: string | null
  valueEur: number
  investedEur: number | null
}

export type Thesis = {
  id: string
  instrumentId: string
  thesis: string
  conditions: string[]
  maxWeightPct: number | null
  reviewDate: string | null
  status: 'active' | 'review' | 'broken' | 'closed'
}

export type Rule = { id: string; order: number; rule: string }

export type Signal = {
  id: string
  date: string
  agent: AgentKey
  instrumentId: string | null
  subject: string | null
  title: string
  summary: string
  impact: 'positive' | 'negative' | 'neutral' | 'mixed'
  action: 'buy' | 'hold' | 'sell' | 'watch' | 'none'
  confidence: 'low' | 'medium' | 'high'
  horizon: string | null
  urls: string[]
  isRead: boolean
  isFavorite: boolean
  topicId: string | null
}

/** Tema que seguimos: una señal o idea que los agentes siguen investigando. */
export type Topic = {
  id: string
  created: string
  title: string
  note: string | null
  instrumentId: string | null
  originSignalId: string | null
  status: 'following' | 'closed'
  lastUpdate: string | null
  lastChecked: string | null
}

export type Report = { id: string; date: string; agent: AgentKey; title: string; body: string }

/** Posición actual: lo que tenemos hoy en cada instrumento y bróker. */
export type Position = {
  key: string
  instrument: Instrument
  broker: Broker
  quantity: number | null
  investedEur: number
  valueEur: number | null
  valueDate: string | null
  pnlEur: number | null
  pnlPct: number | null
  dividendsEur: number
  costsEur: number
}

export type PrivateEventType = 'option_grant' | 'option_exercise' | 'valuation'

/** Empresas no cotizadas: opciones que nos dan, opciones ejercidas y valoraciones de la empresa. */
export type PrivateEvent = {
  id: string
  instrumentId: string
  date: string
  type: PrivateEventType
  shares: number | null
  /** Divisa del precio y precio en ella; priceEur es su equivalente en euros ese día, si se sabe */
  currency: string
  price: number | null
  priceEur: number | null
  companyValuationEur: number | null
  round: string | null
  vestingDate: string | null
  /** Paquetes: meses hasta tenerlas todas y meses del primer tramo */
  vestingMonths: number | null
  cliffMonths: number | null
  /** Compras: de qué paquete salen y con qué operación se pagaron */
  grantId: string | null
  operationId: string | null
  note: string | null
}

export type InvestmentData = {
  brokers: BrokerDef[]
  kinds: KindDef[]
  instruments: Instrument[]
  operations: Operation[]
  valuations: Valuation[]
  theses: Thesis[]
  rules: Rule[]
  signals: Signal[]
  reports: Report[]
  privateEvents: PrivateEvent[]
  topics: Topic[]
}
