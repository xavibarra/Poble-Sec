import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import type { Sponsor, EventType, PaymentMethod } from '../types'
import { EVENT_LABELS, EVENT_OPTIONS, PAYMENT_METHOD_LABELS } from '../types'

async function fetchSponsors(): Promise<Sponsor[]> {
  const { data, error } = await supabase
    .from('sponsors')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) throw error
  return data ?? []
}

const emptyForm = {
  name: '',
  amount: '',
  event: 'nit_pa_tomaquet' as EventType,
  collected: false,
  payment_method: 'targeta' as PaymentMethod,
  notes: '',
  date: new Date().toISOString().split('T')[0],
}

export default function Patrocinadors() {
  const qc = useQueryClient()
  const { data: sponsors = [], isLoading } = useQuery({ queryKey: ['sponsors'], queryFn: fetchSponsors })

  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<Sponsor | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)

  const openNew = () => {
    setEditing(null)
    setForm(emptyForm)
    setError(null)
    setShowForm(true)
  }

  const openEdit = (s: Sponsor) => {
    setEditing(s)
    setForm({
      name: s.name,
      amount: String(s.amount),
      event: s.event,
      collected: s.collected,
      payment_method: s.payment_method,
      notes: s.notes ?? '',
      date: s.date,
    })
    setError(null)
    setShowForm(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const amount = parseFloat(form.amount)
    if (isNaN(amount) || amount <= 0) { setError("L'import ha de ser positiu."); return }
    setSaving(true)
    setError(null)
    const payload = {
      name: form.name.trim(),
      amount,
      event: form.event,
      collected: form.collected,
      payment_method: form.payment_method,
      notes: form.notes.trim() || null,
      date: form.date,
    }
    const { error: dbErr } = editing
      ? await supabase.from('sponsors').update(payload).eq('id', editing.id)
      : await supabase.from('sponsors').insert(payload)
    setSaving(false)
    if (dbErr) { setError(dbErr.message); return }
    qc.invalidateQueries({ queryKey: ['sponsors'] })
    qc.invalidateQueries({ queryKey: ['sponsors-collected'] })
    setShowForm(false)
    setEditing(null)
  }

  const toggleCollected = async (s: Sponsor) => {
    await supabase.from('sponsors').update({ collected: !s.collected }).eq('id', s.id)
    qc.invalidateQueries({ queryKey: ['sponsors'] })
    qc.invalidateQueries({ queryKey: ['sponsors-collected'] })
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Segur que vols eliminar aquest patrocinador?')) return
    setDeleting(id)
    await supabase.from('sponsors').delete().eq('id', id)
    setDeleting(null)
    qc.invalidateQueries({ queryKey: ['sponsors'] })
    qc.invalidateQueries({ queryKey: ['sponsors-collected'] })
  }

  const fmt = (n: number) => n.toLocaleString('ca-ES', { style: 'currency', currency: 'EUR' })

  const total = sponsors.reduce((s, x) => s + x.amount, 0)
  const cobrats = sponsors.filter(s => s.collected).reduce((s, x) => s + x.amount, 0)
  const pendents = total - cobrats

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Patrocinadors</h1>
          <p className="text-gray-400 text-sm mt-1">{sponsors.length} patrocinadors registrats</p>
        </div>
        {!showForm && (
          <button className="btn-primary" onClick={openNew}>+ Afegir patrocinador</button>
        )}
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-3 gap-3">
        <div className="card">
          <div className="text-xs text-gray-400 uppercase tracking-wide mb-1">Import total</div>
          <div className="text-xl font-bold text-white">{fmt(total)}</div>
        </div>
        <div className="card">
          <div className="text-xs text-gray-400 uppercase tracking-wide mb-1">Cobrat</div>
          <div className="text-xl font-bold text-green-400">{fmt(cobrats)}</div>
        </div>
        <div className="card">
          <div className="text-xs text-gray-400 uppercase tracking-wide mb-1">Pendent</div>
          <div className="text-xl font-bold text-yellow-400">{fmt(pendents)}</div>
        </div>
      </div>

      {/* Formulari */}
      {showForm && (
        <div className="card">
          <h2 className="font-semibold text-white mb-4">
            {editing ? 'Editar patrocinador' : 'Nou patrocinador'}
          </h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label">Nom del patrocinador *</label>
                <input
                  type="text"
                  required
                  className="input"
                  placeholder="Nom de l'empresa o persona..."
                  value={form.name}
                  onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                />
              </div>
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
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
              <div>
                <label className="label">Data</label>
                <input
                  type="date"
                  className="input"
                  value={form.date}
                  onChange={e => setForm(f => ({ ...f, date: e.target.value }))}
                />
              </div>
            </div>

            {/* Mètode de pagament */}
            <div>
              <label className="label">Forma de cobrament *</label>
              <div className="grid grid-cols-2 gap-2">
                {(['efectiu', 'targeta'] as PaymentMethod[]).map(method => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setForm(f => ({ ...f, payment_method: method }))}
                    className={`py-2.5 px-4 rounded-lg text-sm font-medium border transition-all ${
                      form.payment_method === method
                        ? method === 'efectiu'
                          ? 'bg-emerald-600 border-emerald-500 text-white'
                          : 'bg-blue-600 border-blue-500 text-white'
                        : 'bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-500'
                    }`}
                  >
                    {method === 'efectiu' ? '💵 ' : '💳 '}{PAYMENT_METHOD_LABELS[method]}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="label">Notes</label>
              <input
                type="text"
                className="input"
                placeholder="Contacte, condicions, etc."
                value={form.notes}
                onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
              />
            </div>

            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                className="w-4 h-4 rounded accent-green-500"
                checked={form.collected}
                onChange={e => setForm(f => ({ ...f, collected: e.target.checked }))}
              />
              <span className="text-gray-300 text-sm">Ja cobrat</span>
            </label>

            {error && (
              <p className="text-red-400 text-sm bg-red-900/20 border border-red-800 rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            <div className="flex gap-3 justify-end pt-2">
              <button type="button" className="btn-secondary" onClick={() => { setShowForm(false); setEditing(null) }}>
                Cancel·lar
              </button>
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving ? 'Guardant...' : (editing ? 'Actualitzar' : 'Afegir patrocinador')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Taula */}
      <div className="card">
        {isLoading ? (
          <p className="text-gray-500 text-center py-8">Carregant...</p>
        ) : sponsors.length === 0 ? (
          <p className="text-gray-500 text-center py-8">Encara no hi ha patrocinadors.</p>
        ) : (
          <div className="overflow-x-auto -mx-4 sm:mx-0">
            <table className="w-full text-sm min-w-[640px]">
              <thead>
                <tr className="border-b border-gray-800 text-gray-400 text-xs uppercase">
                  <th className="text-left py-2 px-4">Patrocinador</th>
                  <th className="text-left py-2 px-4">Esdeveniment</th>
                  <th className="text-left py-2 px-4">Data</th>
                  <th className="text-right py-2 px-4">Import</th>
                  <th className="text-center py-2 px-4">Cobrat</th>
                  <th className="text-left py-2 px-4">Pagament</th>
                  <th className="text-left py-2 px-4">Notes</th>
                  <th className="py-2 px-4"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800">
                {sponsors.map(s => (
                  <tr key={s.id} className="hover:bg-gray-800/40 transition-colors">
                    <td className="py-2.5 px-4 text-gray-200 font-medium">{s.name}</td>
                    <td className="py-2.5 px-4">
                      <span className="text-xs px-2 py-0.5 rounded-full bg-purple-900/30 text-purple-300">
                        {EVENT_LABELS[s.event]}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-gray-400 whitespace-nowrap">{s.date}</td>
                    <td className="py-2.5 px-4 text-right font-semibold text-white whitespace-nowrap">
                      {fmt(s.amount)}
                    </td>
                    <td className="py-2.5 px-4 text-center">
                      <button
                        onClick={() => toggleCollected(s)}
                        className={`w-6 h-6 rounded-full border-2 transition-all ${
                          s.collected
                            ? 'bg-green-500 border-green-500 text-white'
                            : 'border-gray-600 hover:border-green-500'
                        }`}
                        title={s.collected ? 'Marcar com a pendent' : 'Marcar com a cobrat'}
                      >
                        {s.collected && (
                          <svg className="w-3 h-3 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                          </svg>
                        )}
                      </button>
                    </td>
                    <td className="py-2.5 px-4">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                        s.payment_method === 'efectiu'
                          ? 'bg-emerald-900/30 text-emerald-400'
                          : 'bg-blue-900/30 text-blue-400'
                      }`}>
                        {s.payment_method === 'efectiu' ? 'Efectiu' : 'Targeta'}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-gray-500 text-xs max-w-[140px] truncate">{s.notes || '—'}</td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <button onClick={() => openEdit(s)} className="text-gray-500 hover:text-gray-300 text-xs mr-2 transition-colors">
                        Editar
                      </button>
                      <button
                        onClick={() => handleDelete(s.id)}
                        disabled={deleting === s.id}
                        className="text-gray-500 hover:text-red-400 text-xs transition-colors"
                      >
                        {deleting === s.id ? '...' : 'Eliminar'}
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
