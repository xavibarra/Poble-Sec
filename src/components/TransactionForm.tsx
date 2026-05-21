import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import type { Category, EventType, TransactionType, PaymentMethod, Transaction } from '../types'
import { EVENT_OPTIONS } from '../types'

interface Props {
  type: TransactionType
  onSuccess: () => void
  onCancel: () => void
  editingTransaction?: Transaction | null
}

export default function TransactionForm({ type, onSuccess, onCancel, editingTransaction }: Props) {
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const today = new Date().toISOString().split('T')[0]

  const [form, setForm] = useState({
    amount: editingTransaction ? String(editingTransaction.amount) : '',
    description: editingTransaction?.description ?? '',
    category_id: editingTransaction?.category_id ?? '',
    event: (editingTransaction?.event ?? 'nit_pa_tomaquet') as EventType,
    payment_method: (editingTransaction?.payment_method ?? 'efectiu') as PaymentMethod,
    date: editingTransaction?.date ?? today,
  })

  useEffect(() => {
    supabase
      .from('categories')
      .select('*')
      .order('name')
      .then(({ data }) => setCategories(data ?? []))
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    const amount = parseFloat(form.amount)
    if (isNaN(amount) || amount <= 0) {
      setError("L'import ha de ser un número positiu.")
      return
    }
    setLoading(true)
    const payload = {
      type,
      amount,
      description: form.description || null,
      category_id: form.category_id || null,
      event: form.event,
      payment_method: form.payment_method,
      date: form.date,
    }
    const { error: dbError } = editingTransaction
      ? await supabase.from('transactions').update(payload).eq('id', editingTransaction.id)
      : await supabase.from('transactions').insert(payload)
    setLoading(false)
    if (dbError) setError(dbError.message)
    else onSuccess()
  }

  const label = type === 'cobro' ? 'cobro' : 'gasto'

  return (
    <form onSubmit={handleSubmit} className="space-y-4">

      {/* Mètode de pagament — primer i prominent */}
      <div>
        <label className="label">Mètode de pagament *</label>
        <div className="grid grid-cols-2 rounded-lg overflow-hidden border border-gray-700">
          {(['efectiu', 'targeta'] as const).map(pm => (
            <button
              key={pm}
              type="button"
              onClick={() => setForm(f => ({ ...f, payment_method: pm }))}
              className={`py-3 text-sm font-semibold transition-colors ${
                form.payment_method === pm
                  ? pm === 'efectiu'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-blue-700 text-white'
                  : 'bg-gray-800 text-gray-400 hover:text-gray-200'
              }`}
            >
              {pm === 'efectiu' ? 'Efectiu' : 'Targeta / Transferència'}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="label">Import (€) *</label>
          <input
            type="number"
            step="0.01"
            min="0.01"
            required
            className="input"
            placeholder="0.00"
            value={form.amount}
            onChange={e => setForm(f => ({ ...f, amount: e.target.value }))}
          />
        </div>
        <div>
          <label className="label">Data *</label>
          <input
            type="date"
            required
            className="input"
            value={form.date}
            onChange={e => setForm(f => ({ ...f, date: e.target.value }))}
          />
        </div>
      </div>

      <div>
        <label className="label">Descripció</label>
        <input
          type="text"
          className="input"
          placeholder={`Descripció del ${label}...`}
          value={form.description}
          onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="label">Categoria</label>
          <select
            className="input"
            value={form.category_id}
            onChange={e => setForm(f => ({ ...f, category_id: e.target.value }))}
          >
            <option value="">Sense categoria</option>
            {categories.map(c => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Esdeveniment *</label>
          <select
            className="input"
            required
            value={form.event}
            onChange={e => setForm(f => ({ ...f, event: e.target.value as EventType }))}
          >
            {EVENT_OPTIONS.map(o => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <p className="text-red-400 text-sm bg-red-900/20 border border-red-800 rounded-lg px-3 py-2">
          {error}
        </p>
      )}

      <div className="flex gap-3 justify-end pt-2">
        <button type="button" className="btn-secondary" onClick={onCancel}>
          Cancel·lar
        </button>
        <button type="submit" className="btn-primary" disabled={loading}>
          {loading ? 'Guardant...' : (editingTransaction ? 'Actualitzar' : `Afegir ${label}`)}
        </button>
      </div>
    </form>
  )
}
