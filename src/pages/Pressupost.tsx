import { useState, useMemo } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import type { BudgetItem, Transaction, EventType, TransactionType, FilterEvent } from '../types'
import { EVENT_LABELS, EVENT_OPTIONS, FILTER_OPTIONS } from '../types'

async function fetchBudget(): Promise<BudgetItem[]> {
  const { data, error } = await supabase
    .from('budget_items')
    .select('*, categories(name)')
    .order('created_at', { ascending: false })
  if (error) throw error
  return data ?? []
}

async function fetchTransactions(): Promise<Transaction[]> {
  const { data, error } = await supabase
    .from('transactions')
    .select('*, categories(name)')
    .order('date', { ascending: false })
  if (error) throw error
  return data ?? []
}

const emptyForm = {
  type: 'gasto' as TransactionType,
  description: '',
  amount: '',
  category_id: '',
  event: 'nit_pa_tomaquet' as EventType,
}

function DesviacioBadge({ value }: { value: number }) {
  const fmt = (n: number) => n.toLocaleString('ca-ES', { style: 'currency', currency: 'EUR' })
  if (value > 0) return <span className="text-green-400 font-semibold">{fmt(value)}</span>
  if (value < 0) return <span className="text-red-400 font-semibold">{fmt(value)}</span>
  return <span className="text-gray-500">—</span>
}

export default function Pressupost() {
  const qc = useQueryClient()
  const { data: budget = [], isLoading: loadingBudget } = useQuery({ queryKey: ['budget'], queryFn: fetchBudget })
  const { data: transactions = [], isLoading: loadingTx } = useQuery({ queryKey: ['transactions'], queryFn: fetchTransactions })

  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<BudgetItem | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [filter, setFilter] = useState<FilterEvent>('tots')

  const [categories, setCategories] = useState<{ id: string; name: string }[]>([])
  useState(() => {
    supabase.from('categories').select('id, name').order('name').then(({ data }) => setCategories(data ?? []))
  })

  const openNew = () => {
    setEditing(null); setForm(emptyForm); setError(null); setShowForm(true)
  }
  const openEdit = (b: BudgetItem) => {
    setEditing(b)
    setForm({ type: b.type, description: b.description, amount: String(b.amount), category_id: b.category_id ?? '', event: b.event })
    setError(null); setShowForm(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const amount = parseFloat(form.amount)
    if (isNaN(amount) || amount <= 0) { setError("L'import ha de ser positiu."); return }
    setSaving(true); setError(null)
    const payload = { type: form.type, description: form.description.trim(), amount, category_id: form.category_id || null, event: form.event }
    const { error: dbErr } = editing
      ? await supabase.from('budget_items').update(payload).eq('id', editing.id)
      : await supabase.from('budget_items').insert(payload)
    setSaving(false)
    if (dbErr) { setError(dbErr.message); return }
    qc.invalidateQueries({ queryKey: ['budget'] })
    setShowForm(false); setEditing(null)
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Segur que vols eliminar aquesta partida?')) return
    setDeleting(id)
    await supabase.from('budget_items').delete().eq('id', id)
    setDeleting(null)
    qc.invalidateQueries({ queryKey: ['budget'] })
  }

  const fmt = (n: number) => n.toLocaleString('ca-ES', { style: 'currency', currency: 'EUR' })

  // Filtered budget and transactions
  const filteredBudget = useMemo(() => {
    if (filter === 'tots') return budget
    if (filter === 'nit_pa_tomaquet') return budget.filter(b => b.event === 'nit_pa_tomaquet' || b.event === 'ambdues')
    if (filter === 'sant_joan') return budget.filter(b => b.event === 'sant_joan' || b.event === 'ambdues')
    return budget.filter(b => b.event === filter)
  }, [budget, filter])

  const filteredTx = useMemo(() => {
    if (filter === 'tots') return transactions
    if (filter === 'nit_pa_tomaquet') return transactions.filter(t => t.event === 'nit_pa_tomaquet' || t.event === 'ambdues')
    if (filter === 'sant_joan') return transactions.filter(t => t.event === 'sant_joan' || t.event === 'ambdues')
    return transactions.filter(t => t.event === filter)
  }, [transactions, filter])

  const budgetCobros = filteredBudget.filter(b => b.type === 'cobro').reduce((s, b) => s + b.amount, 0)
  const budgetGastos = filteredBudget.filter(b => b.type === 'gasto').reduce((s, b) => s + b.amount, 0)
  const realCobros = filteredTx.filter(t => t.type === 'cobro').reduce((s, t) => s + t.amount, 0)
  const realGastos = filteredTx.filter(t => t.type === 'gasto').reduce((s, t) => s + t.amount, 0)
  const budgetSaldo = budgetCobros - budgetGastos
  const realSaldo = realCobros - realGastos

  if (loadingBudget || loadingTx) {
    return <div className="flex items-center justify-center h-64 text-gray-500">Carregant...</div>
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Pressupost</h1>
          <p className="text-gray-400 text-sm mt-1">Ingressos i gastos previstos vs reals</p>
        </div>
        <div className="flex gap-3 items-end">
          <div>
            <label className="text-xs text-gray-400 uppercase tracking-wide block mb-1">Filtre</label>
            <select className="input" value={filter} onChange={e => setFilter(e.target.value as FilterEvent)}>
              {FILTER_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
          {!showForm && (
            <button className="btn-primary whitespace-nowrap" onClick={openNew}>+ Afegir partida</button>
          )}
        </div>
      </div>

      {/* Comparativa KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card space-y-3">
          <div className="text-xs text-gray-400 uppercase tracking-wide">Cobros</div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-400">Pressupost</span>
            <span className="text-blue-300 font-semibold">{fmt(budgetCobros)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-400">Real</span>
            <span className="text-blue-400 font-semibold">{fmt(realCobros)}</span>
          </div>
          <div className="flex justify-between text-sm border-t border-gray-800 pt-2">
            <span className="text-gray-400">Desviació</span>
            <DesviacioBadge value={realCobros - budgetCobros} />
          </div>
        </div>

        <div className="card space-y-3">
          <div className="text-xs text-gray-400 uppercase tracking-wide">Gastos</div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-400">Pressupost</span>
            <span className="text-orange-300 font-semibold">{fmt(budgetGastos)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-400">Real</span>
            <span className="text-orange-400 font-semibold">{fmt(realGastos)}</span>
          </div>
          <div className="flex justify-between text-sm border-t border-gray-800 pt-2">
            <span className="text-gray-400">Desviació</span>
            <DesviacioBadge value={budgetGastos - realGastos} />
          </div>
        </div>

        <div className="card space-y-3">
          <div className="text-xs text-gray-400 uppercase tracking-wide">Saldo</div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-400">Pressupost</span>
            <span className={`font-semibold ${budgetSaldo >= 0 ? 'text-green-300' : 'text-red-300'}`}>{fmt(budgetSaldo)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-400">Real</span>
            <span className={`font-semibold ${realSaldo >= 0 ? 'text-green-400' : 'text-red-400'}`}>{fmt(realSaldo)}</span>
          </div>
          <div className="flex justify-between text-sm border-t border-gray-800 pt-2">
            <span className="text-gray-400">Desviació</span>
            <DesviacioBadge value={realSaldo - budgetSaldo} />
          </div>
        </div>
      </div>

      {/* Formulari */}
      {showForm && (
        <div className="card">
          <h2 className="font-semibold text-white mb-4">{editing ? 'Editar partida' : 'Nova partida pressupostària'}</h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="label">Tipus *</label>
                <select className="input" value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value as TransactionType }))}>
                  <option value="cobro">Ingrés previst</option>
                  <option value="gasto">Gasto previst</option>
                </select>
              </div>
              <div>
                <label className="label">Import (€) *</label>
                <input type="number" step="0.01" min="0.01" required className="input" placeholder="0.00"
                  value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} />
              </div>
              <div>
                <label className="label">Esdeveniment *</label>
                <select className="input" required value={form.event} onChange={e => setForm(f => ({ ...f, event: e.target.value as EventType }))}>
                  {EVENT_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label">Descripció *</label>
                <input type="text" required className="input" placeholder="Concepte de la partida..."
                  value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
              </div>
              <div>
                <label className="label">Categoria</label>
                <select className="input" value={form.category_id} onChange={e => setForm(f => ({ ...f, category_id: e.target.value }))}>
                  <option value="">Sense categoria</option>
                  {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
            </div>

            {error && <p className="text-red-400 text-sm bg-red-900/20 border border-red-800 rounded-lg px-3 py-2">{error}</p>}

            <div className="flex gap-3 justify-end pt-2">
              <button type="button" className="btn-secondary" onClick={() => { setShowForm(false); setEditing(null) }}>Cancel·lar</button>
              <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Guardant...' : (editing ? 'Actualitzar' : 'Afegir partida')}</button>
            </div>
          </form>
        </div>
      )}

      {/* Taula partides */}
      <div className="card">
        <h2 className="font-semibold text-white mb-4">Partides pressupostàries ({filteredBudget.length})</h2>
        {filteredBudget.length === 0 ? (
          <p className="text-gray-500 text-center py-8">Sense partides per al filtre seleccionat.</p>
        ) : (
          <div className="overflow-x-auto -mx-4 sm:mx-0">
            <table className="w-full text-sm min-w-[560px]">
              <thead>
                <tr className="border-b border-gray-800 text-gray-400 text-xs uppercase">
                  <th className="text-left py-2 px-4">Tipus</th>
                  <th className="text-left py-2 px-4">Descripció</th>
                  <th className="text-left py-2 px-4">Categoria</th>
                  <th className="text-left py-2 px-4">Esdeveniment</th>
                  <th className="text-right py-2 px-4">Import</th>
                  <th className="py-2 px-4"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800">
                {filteredBudget.map(b => (
                  <tr key={b.id} className="hover:bg-gray-800/40 transition-colors">
                    <td className="py-2.5 px-4">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${b.type === 'cobro' ? 'bg-blue-900/30 text-blue-300' : 'bg-orange-900/30 text-orange-300'}`}>
                        {b.type === 'cobro' ? 'Ingrés' : 'Gasto'}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-gray-200">{b.description}</td>
                    <td className="py-2.5 px-4 text-gray-400">{b.categories?.name || '—'}</td>
                    <td className="py-2.5 px-4 text-gray-400 whitespace-nowrap">
                      <span className="text-xs px-2 py-0.5 rounded-full bg-gray-800 text-gray-300">
                        {EVENT_LABELS[b.event]}
                      </span>
                    </td>
                    <td className={`py-2.5 px-4 text-right font-semibold whitespace-nowrap ${b.type === 'cobro' ? 'text-blue-400' : 'text-orange-400'}`}>
                      {fmt(b.amount)}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <button onClick={() => openEdit(b)} className="text-gray-500 hover:text-gray-300 text-xs mr-2 transition-colors">Editar</button>
                      <button onClick={() => handleDelete(b.id)} disabled={deleting === b.id} className="text-gray-500 hover:text-red-400 text-xs transition-colors">
                        {deleting === b.id ? '...' : 'Eliminar'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
