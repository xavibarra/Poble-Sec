import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import type { Barra, EventType } from '../types'
import { EVENT_LABELS, EVENT_OPTIONS } from '../types'

async function fetchBarres(): Promise<Barra[]> {
  const { data, error } = await supabase
    .from('barres')
    .select('*')
    .order('date', { ascending: false })
  if (error) throw error
  return data ?? []
}

const emptyForm = {
  description: '',
  event: 'nit_pa_tomaquet' as EventType,
  date: new Date().toISOString().split('T')[0],
  canvi: '',
  efectiu: '',
  targeta: '',
  notes: '',
}

function StatRow({ label, value, color = 'text-gray-300', bold = false }: {
  label: string; value: string; color?: string; bold?: boolean
}) {
  return (
    <div className="flex justify-between text-sm">
      <span className="text-gray-400">{label}</span>
      <span className={`${color} ${bold ? 'font-bold' : 'font-medium'}`}>{value}</span>
    </div>
  )
}

export default function Barres() {
  const qc = useQueryClient()
  const { data: barres = [], isLoading } = useQuery({ queryKey: ['barres'], queryFn: fetchBarres })

  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<Barra | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)

  const openNew = () => {
    setEditing(null); setForm(emptyForm); setError(null); setShowForm(true)
  }
  const openEdit = (b: Barra) => {
    setEditing(b)
    setForm({
      description: b.description ?? '',
      event: b.event,
      date: b.date,
      canvi: String(b.canvi),
      efectiu: String(b.efectiu),
      targeta: String(b.targeta),
      notes: b.notes ?? '',
    })
    setError(null); setShowForm(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const canvi = parseFloat(form.canvi) || 0
    const efectiu = parseFloat(form.efectiu) || 0
    const targeta = parseFloat(form.targeta) || 0
    setSaving(true); setError(null)
    const payload = {
      description: form.description.trim() || null,
      event: form.event,
      date: form.date,
      canvi,
      efectiu,
      targeta,
      notes: form.notes.trim() || null,
    }
    const { error: dbErr } = editing
      ? await supabase.from('barres').update(payload).eq('id', editing.id)
      : await supabase.from('barres').insert(payload)
    setSaving(false)
    if (dbErr) { setError(dbErr.message); return }
    qc.invalidateQueries({ queryKey: ['barres'] })
    setShowForm(false); setEditing(null)
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Segur que vols eliminar aquesta sessió de barres?')) return
    setDeleting(id)
    await supabase.from('barres').delete().eq('id', id)
    setDeleting(null)
    qc.invalidateQueries({ queryKey: ['barres'] })
  }

  const fmt = (n: number) => n.toLocaleString('ca-ES', { style: 'currency', currency: 'EUR' })

  // KPIs globals
  const totalCanvi = barres.reduce((s, b) => s + b.canvi, 0)
  const totalEfectiu = barres.reduce((s, b) => s + b.efectiu, 0)
  const totalNetEfectiu = barres.reduce((s, b) => s + (b.efectiu - b.canvi), 0)
  const totalTargeta = barres.reduce((s, b) => s + b.targeta, 0)
  const totalNet = totalNetEfectiu + totalTargeta

  // Preview en temps real dels valors del formulari
  const previewCanvi = parseFloat(form.canvi) || 0
  const previewEfectiu = parseFloat(form.efectiu) || 0
  const previewTargeta = parseFloat(form.targeta) || 0
  const previewNetEfectiu = previewEfectiu - previewCanvi
  const previewTotal = previewNetEfectiu + previewTargeta

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Barres</h1>
          <p className="text-gray-400 text-sm mt-1">
            {barres.length} {barres.length === 1 ? 'sessió' : 'sessions'} registrades
          </p>
        </div>
        {!showForm && (
          <button className="btn-primary" onClick={openNew}>+ Nova sessió</button>
        )}
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="card">
          <div className="text-xs text-gray-400 uppercase tracking-wide mb-1">Canvi donat</div>
          <div className="text-xl font-bold text-yellow-400">{fmt(totalCanvi)}</div>
          <div className="text-xs text-gray-500 mt-1">Es retorna · no compta</div>
        </div>
        <div className="card">
          <div className="text-xs text-gray-400 uppercase tracking-wide mb-1">Net efectiu</div>
          <div className="text-xl font-bold text-emerald-400">{fmt(totalNetEfectiu)}</div>
          <div className="text-xs text-gray-500 mt-1">Cobrat {fmt(totalEfectiu)} − canvi</div>
        </div>
        <div className="card">
          <div className="text-xs text-gray-400 uppercase tracking-wide mb-1">Targeta</div>
          <div className="text-xl font-bold text-blue-400">{fmt(totalTargeta)}</div>
        </div>
        <div className="card border border-green-800/50 bg-gradient-to-br from-green-900/20 to-transparent">
          <div className="text-xs text-gray-400 uppercase tracking-wide mb-1">Total ingressos</div>
          <div className="text-xl font-bold text-green-400">{fmt(totalNet)}</div>
          <div className="text-xs text-gray-500 mt-1">Net efectiu + targeta</div>
        </div>
      </div>

      {/* Formulari */}
      {showForm && (
        <div className="card">
          <h2 className="font-semibold text-white mb-4">
            {editing ? 'Editar sessió' : 'Nova sessió de barres'}
          </h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="label">Descripció</label>
                <input type="text" className="input" placeholder="Ex: Barra principal, Barra terrassa..."
                  value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
              </div>
              <div>
                <label className="label">Esdeveniment *</label>
                <select className="input" required value={form.event}
                  onChange={e => setForm(f => ({ ...f, event: e.target.value as EventType }))}>
                  {EVENT_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Data *</label>
                <input type="date" required className="input" value={form.date}
                  onChange={e => setForm(f => ({ ...f, date: e.target.value }))} />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="label">Canvi donat (€)</label>
                <input type="number" step="0.01" min="0" className="input" placeholder="0.00"
                  value={form.canvi} onChange={e => setForm(f => ({ ...f, canvi: e.target.value }))} />
                <p className="text-xs text-gray-500 mt-1">El canvi es retorna al final</p>
              </div>
              <div>
                <label className="label">Total cobrat en efectiu (€)</label>
                <input type="number" step="0.01" min="0" className="input" placeholder="0.00"
                  value={form.efectiu} onChange={e => setForm(f => ({ ...f, efectiu: e.target.value }))} />
                <p className="text-xs text-gray-500 mt-1">Tot el que hi ha a la caixa</p>
              </div>
              <div>
                <label className="label">Total cobrat en targeta (€)</label>
                <input type="number" step="0.01" min="0" className="input" placeholder="0.00"
                  value={form.targeta} onChange={e => setForm(f => ({ ...f, targeta: e.target.value }))} />
              </div>
            </div>

            {/* Preview en temps real */}
            {(previewCanvi > 0 || previewEfectiu > 0 || previewTargeta > 0) && (
              <div className="bg-gray-800/60 rounded-xl p-4 space-y-2 border border-gray-700">
                <div className="text-xs text-gray-400 uppercase tracking-wide mb-2">Resum d'aquesta sessió</div>
                <StatRow label="Canvi donat (retornat)" value={fmt(previewCanvi)} color="text-yellow-400" />
                <StatRow label="Efectiu cobrat (total caixa)" value={fmt(previewEfectiu)} />
                <StatRow label="Net efectiu (cobrat − canvi)" value={fmt(previewNetEfectiu)}
                  color={previewNetEfectiu >= 0 ? 'text-emerald-400' : 'text-red-400'} />
                <StatRow label="Targeta cobrada" value={fmt(previewTargeta)} color="text-blue-400" />
                <div className="border-t border-gray-700 pt-2">
                  <StatRow label="Total ingressos sessió" value={fmt(previewTotal)}
                    color="text-green-400" bold />
                </div>
              </div>
            )}

            <div>
              <label className="label">Notes</label>
              <input type="text" className="input" placeholder="Observacions..."
                value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
            </div>

            {error && (
              <p className="text-red-400 text-sm bg-red-900/20 border border-red-800 rounded-lg px-3 py-2">{error}</p>
            )}

            <div className="flex gap-3 justify-end pt-2">
              <button type="button" className="btn-secondary"
                onClick={() => { setShowForm(false); setEditing(null) }}>
                Cancel·lar
              </button>
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving ? 'Guardant...' : (editing ? 'Actualitzar' : 'Guardar sessió')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Taula de sessions */}
      <div className="card">
        {isLoading ? (
          <p className="text-gray-500 text-center py-8">Carregant...</p>
        ) : barres.length === 0 ? (
          <p className="text-gray-500 text-center py-8">Encara no hi ha sessions de barres.</p>
        ) : (
          <div className="overflow-x-auto -mx-4 sm:mx-0">
            <table className="w-full text-sm min-w-[700px]">
              <thead>
                <tr className="border-b border-gray-800 text-gray-400 text-xs uppercase">
                  <th className="text-left py-2 px-4">Data</th>
                  <th className="text-left py-2 px-4">Descripció</th>
                  <th className="text-left py-2 px-4">Esdeveniment</th>
                  <th className="text-right py-2 px-4">Canvi</th>
                  <th className="text-right py-2 px-4">Efectiu</th>
                  <th className="text-right py-2 px-4">Net efectiu</th>
                  <th className="text-right py-2 px-4">Targeta</th>
                  <th className="text-right py-2 px-4">Total</th>
                  <th className="py-2 px-4"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800">
                {barres.map(b => {
                  const netEfectiu = b.efectiu - b.canvi
                  const total = netEfectiu + b.targeta
                  return (
                    <tr key={b.id} className="hover:bg-gray-800/40 transition-colors">
                      <td className="py-2.5 px-4 text-gray-400 whitespace-nowrap">{b.date}</td>
                      <td className="py-2.5 px-4 text-gray-200">{b.description || '—'}</td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <span className="text-xs px-2 py-0.5 rounded-full bg-gray-800 text-gray-300">
                          {EVENT_LABELS[b.event]}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right text-yellow-400 whitespace-nowrap">
                        {fmt(b.canvi)}
                      </td>
                      <td className="py-2.5 px-4 text-right text-gray-300 whitespace-nowrap">
                        {fmt(b.efectiu)}
                      </td>
                      <td className="py-2.5 px-4 text-right text-emerald-400 font-medium whitespace-nowrap">
                        {fmt(netEfectiu)}
                      </td>
                      <td className="py-2.5 px-4 text-right text-blue-400 whitespace-nowrap">
                        {fmt(b.targeta)}
                      </td>
                      <td className="py-2.5 px-4 text-right text-green-400 font-bold whitespace-nowrap">
                        {fmt(total)}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <button onClick={() => openEdit(b)}
                          className="text-gray-500 hover:text-gray-300 text-xs mr-2 transition-colors">
                          Editar
                        </button>
                        <button onClick={() => handleDelete(b.id)} disabled={deleting === b.id}
                          className="text-gray-500 hover:text-red-400 text-xs transition-colors">
                          {deleting === b.id ? '...' : 'Eliminar'}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
              <tfoot className="border-t-2 border-gray-700">
                <tr className="text-xs font-semibold text-gray-400 uppercase">
                  <td colSpan={3} className="py-2 px-4">Totals</td>
                  <td className="py-2 px-4 text-right text-yellow-400">{fmt(totalCanvi)}</td>
                  <td className="py-2 px-4 text-right text-gray-300">{fmt(totalEfectiu)}</td>
                  <td className="py-2 px-4 text-right text-emerald-400">{fmt(totalNetEfectiu)}</td>
                  <td className="py-2 px-4 text-right text-blue-400">{fmt(totalTargeta)}</td>
                  <td className="py-2 px-4 text-right text-green-400">{fmt(totalNet)}</td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
