import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import TransactionForm from '../components/TransactionForm'
import type { Transaction } from '../types'
import { EVENT_LABELS } from '../types'

async function fetchGastos(): Promise<Transaction[]> {
  const { data, error } = await supabase
    .from('transactions')
    .select('*, categories(name)')
    .eq('type', 'gasto')
    .order('date', { ascending: false })
  if (error) throw error
  return data ?? []
}

function PaymentBadge({ method }: { method: 'efectiu' | 'targeta' }) {
  return method === 'efectiu'
    ? <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-900/40 text-emerald-300">Efectiu</span>
    : <span className="text-xs px-2 py-0.5 rounded-full bg-blue-900/40 text-blue-300">Targeta</span>
}

export default function Gastos() {
  const qc = useQueryClient()
  const { data: gastos = [], isLoading } = useQuery({ queryKey: ['gastos'], queryFn: fetchGastos })
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<Transaction | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)

  const handleSuccess = () => {
    qc.invalidateQueries({ queryKey: ['gastos'] })
    qc.invalidateQueries({ queryKey: ['transactions'] })
    setShowForm(false)
    setEditing(null)
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Segur que vols eliminar aquest gasto?')) return
    setDeleting(id)
    await supabase.from('transactions').delete().eq('id', id)
    setDeleting(null)
    qc.invalidateQueries({ queryKey: ['gastos'] })
    qc.invalidateQueries({ queryKey: ['transactions'] })
  }

  const fmt = (n: number) => n.toLocaleString('ca-ES', { style: 'currency', currency: 'EUR' })
  const total = gastos.reduce((s, t) => s + t.amount, 0)
  const totalEfectiu = gastos.filter(t => t.payment_method === 'efectiu').reduce((s, t) => s + t.amount, 0)
  const totalTargeta = gastos.filter(t => t.payment_method === 'targeta').reduce((s, t) => s + t.amount, 0)

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Gastos</h1>
          <p className="text-gray-400 text-sm mt-1">
            {gastos.length} registres · Total: <span className="text-orange-400 font-semibold">{fmt(total)}</span>
            <span className="text-gray-600 mx-2">|</span>
            <span className="text-emerald-400">Efectiu: {fmt(totalEfectiu)}</span>
            <span className="text-gray-600 mx-2">·</span>
            <span className="text-blue-400">Targeta: {fmt(totalTargeta)}</span>
          </p>
        </div>
        {!showForm && !editing && (
          <button className="btn-primary" onClick={() => setShowForm(true)}>+ Afegir gasto</button>
        )}
      </div>

      {(showForm || editing) && (
        <div className="card">
          <h2 className="font-semibold text-white mb-4">{editing ? 'Editar gasto' : 'Nou gasto'}</h2>
          <TransactionForm
            type="gasto"
            editingTransaction={editing}
            onSuccess={handleSuccess}
            onCancel={() => { setShowForm(false); setEditing(null) }}
          />
        </div>
      )}

      <div className="card">
        {isLoading ? (
          <p className="text-gray-500 text-center py-8">Carregant...</p>
        ) : gastos.length === 0 ? (
          <p className="text-gray-500 text-center py-8">Encara no hi ha gastos.</p>
        ) : (
          <div className="overflow-x-auto -mx-4 sm:mx-0">
            <table className="w-full text-sm min-w-[640px]">
              <thead>
                <tr className="border-b border-gray-800 text-gray-400 text-xs uppercase">
                  <th className="text-left py-2 px-4">Data</th>
                  <th className="text-left py-2 px-4">Descripció</th>
                  <th className="text-left py-2 px-4">Categoria</th>
                  <th className="text-left py-2 px-4">Esdeveniment</th>
                  <th className="text-left py-2 px-4">Mètode</th>
                  <th className="text-right py-2 px-4">Import</th>
                  <th className="py-2 px-4"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800">
                {gastos.map(t => (
                  <tr key={t.id} className="hover:bg-gray-800/40 transition-colors">
                    <td className="py-2.5 px-4 text-gray-400 whitespace-nowrap">{t.date}</td>
                    <td className="py-2.5 px-4 text-gray-200">{t.description || '—'}</td>
                    <td className="py-2.5 px-4 text-gray-400">{t.categories?.name || '—'}</td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <span className="bg-yellow-900/30 text-yellow-300 text-xs px-2 py-0.5 rounded-full">
                        {EVENT_LABELS[t.event]}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <PaymentBadge method={t.payment_method} />
                    </td>
                    <td className="py-2.5 px-4 text-right text-orange-400 font-semibold whitespace-nowrap">
                      {fmt(t.amount)}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <button onClick={() => setEditing(t)} className="text-gray-500 hover:text-gray-300 text-xs mr-2 transition-colors">
                        Editar
                      </button>
                      <button onClick={() => handleDelete(t.id)} disabled={deleting === t.id} className="text-gray-500 hover:text-red-400 text-xs transition-colors">
                        {deleting === t.id ? '...' : 'Eliminar'}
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
