export type EventType = 'nit_pa_tomaquet' | 'sant_joan' | 'ambdues'
export type TransactionType = 'cobro' | 'gasto'
export type PaymentMethod = 'efectiu' | 'targeta'

export const EVENT_LABELS: Record<EventType, string> = {
  nit_pa_tomaquet: 'Nit pà amb tomàquet',
  sant_joan: 'Sant Joan',
  ambdues: 'Ambdós',
}

export const EVENT_COLORS: Record<EventType, string> = {
  nit_pa_tomaquet: '#C0392B',
  sant_joan: '#F39C12',
  ambdues: '#8B5CF6',
}

export const EVENT_OPTIONS: { value: EventType; label: string }[] = [
  { value: 'nit_pa_tomaquet', label: 'Nit pà amb tomàquet' },
  { value: 'sant_joan', label: 'Sant Joan' },
  { value: 'ambdues', label: 'Ambdós (compartit)' },
]

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  efectiu: 'Efectiu',
  targeta: 'Targeta / Transferència',
}

export interface Category {
  id: string
  name: string
  created_at: string
}

export interface Transaction {
  id: string
  type: TransactionType
  amount: number
  description: string | null
  category_id: string | null
  event: EventType
  payment_method: PaymentMethod
  date: string
  created_at: string
  categories?: Category | null
}

export interface Sponsor {
  id: string
  name: string
  amount: number
  event: EventType
  collected: boolean
  payment_method: PaymentMethod
  notes: string | null
  date: string
  created_at: string
}

export interface BudgetItem {
  id: string
  type: TransactionType
  description: string
  amount: number
  category_id: string | null
  event: EventType
  created_at: string
  categories?: Category | null
}

export interface Barra {
  id: string
  description: string | null
  event: EventType
  canvi: number
  efectiu: number
  targeta: number
  date: string
  notes: string | null
  created_at: string
}

export interface AjuntamentItem {
  id: string
  description: string
  amount: number
  event: EventType
  paid: boolean
  date: string
  notes: string | null
  created_at: string
}

export interface SaldoInicial {
  id: string
  efectiu: number
  bancari: number
  updated_at: string
}

export type FilterEvent = EventType | 'tots'

export const FILTER_OPTIONS: { value: FilterEvent; label: string }[] = [
  { value: 'tots', label: 'Tots els esdeveniments' },
  { value: 'nit_pa_tomaquet', label: 'Nit pà amb tomàquet' },
  { value: 'sant_joan', label: 'Sant Joan' },
  { value: 'ambdues', label: 'Ambdós (compartits)' },
]
