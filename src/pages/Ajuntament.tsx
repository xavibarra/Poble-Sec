import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import type { AjuntamentItem, EventType } from '../types'
import { EVENT_LABELS, EVENT_OPTIONS } from '../types'

async function fetchItems(): Promise<AjuntamentItem[]> {
  const { data, error } = await supabase
    .from('ajuntament_items')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) throw error
  return data ?? []
}

const emptyForm = {
  description: '',
  amount: '',
  event: 'nit_pa_tomaquet' as EventType,
  paid: false,
  date: new Date().toISOString().split('T')[0],
  notes: '',
}

export default function Ajuntament() {
  const qc = useQueryClient()
  const { data: items = [], isLoading } = useQuery({ queryKey: ['ajuntament'], queryFn: fetchItems })

  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<AjuntamentItem | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)

  const openNew = () => {
    setEditing(null); setForm(emptyForm); setError(null); setShowForm(true)
  }
  const openEdit = (item: AjuntamentItem) => {
    setEditing(item)
    setForm({
      description: item.description,
      amount: String(item.amount),
      event: item.event,
      paid: item.paid,
      date: item.date,
      notes: item.notes ?? '',
    })
    setError(null); setShowForm(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const amount = parseFloat(form.amount)
    if (isNaN(amount) || amount <= 0) { setError("L'import ha de ser positiu."); return }
    setSaving(true); setError(null)
    const payload = {
      description: form.description.trim(),
      amount,
      event: form.event,
      paid: form.paid,
      date: form.date,
      notes: form.notes.trim() || null,
    }
    const { error: dbErr } = editing
      ? await supabase.from('ajuntament_items').update(payload).eq('id', editing.id)
      : await supabase.from('ajuntament_items').insert(payload)
    setSaving(false)
    if (dbErr) { setError(dbErr.message); return }
    qc.invalidateQueries({ queryKey: ['ajuntament'] })
    setShowForm(false); setEditing(null)
  }

  const togglePaid = async (item: AjuntamentItem) => {
    await supabase.from('ajuntament_items').update({ paid: !item.paid }).eq('id', item.id)
    qc.invalidateQueries({ queryKey: ['ajuntament'] })
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Segur que vols eliminar aquesta partida?')) return
    setDeleting(id)
    await supabase.from('ajuntament_items').delete().eq('id', id)
    setDeleting(null)
    qc.invalidateQueries({ queryKey: ['ajuntament'] })
  }

  const fmt = (n: number) => n.toLocaleString('ca-ES', { style: 'currency', currency: 'EUR' })

  const total = items.reduce((s, i) => s + i.amount, 0)
  const pagat = items.filter(i => i.paid).reduce((s, i) => s + i.amount, 0)
  const pendent = total - pagat

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Ajuntament</h1>
          <p className="text-gray-400 text-sm mt-1">
            Partides que paga l'ajuntament · No afecten el balanç de la Comissió
          </p>
        </div>
        {!showForm && (
          <button className="btn-primary" onClick={openNew}>+ Afegir partida</button>
        )}
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-3 gap-3">
        <div className="card">
          <div className="text-xs text-gray-400 uppercase tracking-wide mb-1">Total sol·licitat</div>
          <div className="text-xl font-bold text-white">{fmt(total)}</div>
          <div className="text-xs text-gray-500 mt-1">{items.length} partides</div>
        </div>
        <div className="card">
          <div className="text-xs text-gray-400 uppercase tracking-wide mb-1">Pagat</div>
          <div className="text-xl font-bold text-green-400">{fmt(pagat)}</div>
          <div className="text-xs text-gray-500 mt-1">{items.filter(i => i.paid).length} partides</div>
        </div>
        <div className="card">
          <div className="text-xs text-gray-400 uppercase tracking-wide mb-1">Pendent</div>
          <div className="text-xl font-bold text-yellow-400">{fmt(pendent)}</div>
          <div className="text-xs text-gray-500 mt-1">{items.filter(i => !i.paid).length} partides</div>
        </div>
      </div>

      {/* Avís informatiu */}
      <div className="bg-gray-800/50 border border-gray-700 rounded-xl px-4 py-3 text-sm text-gray-400">
        Aquestes partides les assumeix l'ajuntament. No compten com a gastos ni ingressos de la Comissió.
      </div>

      {/* Formulari */}
      {showForm && (
        <div className="card">
          <h2 className="font-semibold text-white mb-4">
            {editing ? 'Editar partida' : 'Nova partida de l\'ajuntament'}
          </h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="label">Descripció *</label>
                <input type="text" required className="input"
                  placeholder="Ex: So i llum, Servei de neteja, Seguretat..."
                  value={form.description}
                  onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="label">Import (€) *</label>
                <input type="number" step="0.01" min="0.01" required className="input"
                  placeholder="0.00" value={form.amount}
                  onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} />
              </div>
              <div>
                <label className="label">Esdeveniment *</label>
                <select className="input" required value={form.event}
                  onChange={e => setForm(f => ({ ...f, event: e.target.value as EventType }))}>
                  {EVENT_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Data</label>
                <input type="date" className="input" value={form.date}
                  onChange={e => setForm(f => ({ ...f, date: e.target.value }))} />
              </div>
            </div>

            <div>
              <label className="label">Notes</label>
              <input type="text" className="input" placeholder="Empresa, contacte, referència..."
                value={form.notes}
                onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
            </div>

            <label className="flex items-center gap-3 cursor-pointer">
              <input type="checkbox" className="w-4 h-4 rounded accent-green-500"
                checked={form.paid}
                onChange={e => setForm(f => ({ ...f, paid: e.target.checked }))} />
              <span className="text-gray-300 text-sm">L'ajuntament ja ha pagat aquesta partida</span>
            </label>

            {error && (
              <p className="text-red-400 text-sm bg-red-900/20 border border-red-800 rounded-lg px-3 py-2">{error}</p>
            )}

            <div className="flex gap-3 justify-end pt-2">
              <button type="button" className="btn-secondary"
                onClick={() => { setShowForm(false); setEditing(null) }}>
                Cancel·lar
              </button>
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving ? 'Guardant...' : (editing ? 'Actualitzar' : 'Afegir partida')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Taula */}
      <div className="card">
        {isLoading ? (
          <p className="text-gray-500 text-center py-8">Carregant...</p>
        ) : items.length === 0 ? (
          <p className="text-gray-500 text-center py-8">Encara no hi ha partides registrades.</p>
        ) : (
          <div className="overflow-x-auto -mx-4 sm:mx-0">
            <table className="w-full text-sm min-w-[600px]">
              <thead>
                <tr className="border-b border-gray-800 text-gray-400 text-xs uppercase">
                  <th className="text-left py-2 px-4">Descripció</th>
                  <th className="text-left py-2 px-4">Esdeveniment</th>
                  <th className="text-left py-2 px-4">Data</th>
                  <th className="text-right py-2 px-4">Import</th>
                  <th className="text-center py-2 px-4">Pagat</th>
                  <th className="text-left py-2 px-4">Notes</th>
                  <th className="py-2 px-4"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800">
                {items.map(item => (
                  <tr key={item.id} className={`hover:bg-gray-800/40 transition-colors ${item.paid ? 'opacity-60' : ''}`}>
                    <td className="py-2.5 px-4 text-gray-200 font-medium">{item.description}</td>
                    <td className="py-2.5 px-4">
                      <span className="text-xs px-2 py-0.5 rounded-full bg-gray-800 text-gray-300">
                        {EVENT_LABELS[item.event]}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-gray-400 whitespace-nowrap">{item.date}</td>
                    <td className="py-2.5 px-4 text-right font-semibold text-white whitespace-nowrap">
                      {fmt(item.amount)}
                    </td>
                    <td className="py-2.5 px-4 text-center">
                      <button
                        onClick={() => togglePaid(item)}
                        className={`w-6 h-6 rounded-full border-2 transition-all ${
                          item.paid
                            ? 'bg-green-500 border-green-500 text-white'
                            : 'border-gray-600 hover:border-green-500'
                        }`}
                        title={item.paid ? 'Marcar com a pendent' : 'Marcar com a pagat'}
                      >
                        {item.paid && (
                          <svg className="w-3 h-3 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                          </svg>
                        )}
                      </button>
                    </td>
                    <td className="py-2.5 px-4 text-gray-500 text-xs max-w-[160px] truncate">{item.notes || '—'}</td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <button onClick={() => openEdit(item)}
                        className="text-gray-500 hover:text-gray-300 text-xs mr-2 transition-colors">
                        Editar
                      </button>
                      <button onClick={() => handleDelete(item.id)} disabled={deleting === item.id}
                        className="text-gray-500 hover:text-red-400 text-xs transition-colors">
                        {deleting === item.id ? '...' : 'Eliminar'}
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
