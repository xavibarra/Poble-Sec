import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import type { Category } from '../types'

async function fetchCategories(): Promise<Category[]> {
  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .order('name')
  if (error) throw error
  return data ?? []
}

export default function Categories() {
  const qc = useQueryClient()
  const { data: categories = [], isLoading } = useQuery({
    queryKey: ['categories'],
    queryFn: fetchCategories,
  })

  const [name, setName] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    setSaving(true)
    setError(null)
    const { error: dbError } = await supabase.from('categories').insert({ name: name.trim() })
    setSaving(false)
    if (dbError) {
      setError(dbError.message)
    } else {
      setName('')
      qc.invalidateQueries({ queryKey: ['categories'] })
    }
  }

  const handleUpdate = async (id: string) => {
    if (!editName.trim()) return
    setSaving(true)
    await supabase.from('categories').update({ name: editName.trim() }).eq('id', id)
    setSaving(false)
    setEditingId(null)
    qc.invalidateQueries({ queryKey: ['categories'] })
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Segur que vols eliminar aquesta categoria? Les transaccions associades perdran la categoria.')) return
    setDeletingId(id)
    await supabase.from('categories').delete().eq('id', id)
    setDeletingId(null)
    qc.invalidateQueries({ queryKey: ['categories'] })
  }

  return (
    <div className="space-y-6 max-w-xl">
      <div>
        <h1 className="text-2xl font-bold text-white">Categories</h1>
        <p className="text-gray-400 text-sm mt-1">Gestiona les categories de cobros i gastos</p>
      </div>

      <div className="card">
        <h2 className="font-semibold text-white mb-4">Nova categoria</h2>
        <form onSubmit={handleCreate} className="flex gap-3">
          <input
            type="text"
            className="input flex-1"
            placeholder="Nom de la categoria..."
            value={name}
            onChange={e => setName(e.target.value)}
            required
          />
          <button type="submit" className="btn-primary whitespace-nowrap" disabled={saving}>
            {saving ? '...' : 'Crear'}
          </button>
        </form>
        {error && (
          <p className="text-red-400 text-sm mt-2">{error}</p>
        )}
      </div>

      <div className="card">
        <h2 className="font-semibold text-white mb-4">
          Categories ({categories.length})
        </h2>

        {isLoading ? (
          <p className="text-gray-500 text-center py-8">Carregant...</p>
        ) : categories.length === 0 ? (
          <p className="text-gray-500 text-center py-8">Encara no hi ha categories.</p>
        ) : (
          <ul className="divide-y divide-gray-800">
            {categories.map(cat => (
              <li key={cat.id} className="py-3 flex items-center justify-between gap-3">
                {editingId === cat.id ? (
                  <div className="flex gap-2 flex-1">
                    <input
                      type="text"
                      className="input flex-1"
                      value={editName}
                      onChange={e => setEditName(e.target.value)}
                      autoFocus
                      onKeyDown={e => {
                        if (e.key === 'Enter') handleUpdate(cat.id)
                        if (e.key === 'Escape') setEditingId(null)
                      }}
                    />
                    <button
                      onClick={() => handleUpdate(cat.id)}
                      className="btn-primary text-sm"
                      disabled={saving}
                    >
                      Guardar
                    </button>
                    <button
                      onClick={() => setEditingId(null)}
                      className="btn-secondary text-sm"
                    >
                      Cancel·lar
                    </button>
                  </div>
                ) : (
                  <>
                    <span className="text-gray-200 flex-1">{cat.name}</span>
                    <div className="flex gap-2">
                      <button
                        onClick={() => { setEditingId(cat.id); setEditName(cat.name) }}
                        className="text-gray-500 hover:text-gray-300 text-sm transition-colors"
                      >
                        Editar
                      </button>
                      <button
                        onClick={() => handleDelete(cat.id)}
                        disabled={deletingId === cat.id}
                        className="text-gray-500 hover:text-red-400 text-sm transition-colors"
                      >
                        {deletingId === cat.id ? '...' : 'Eliminar'}
                      </button>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
