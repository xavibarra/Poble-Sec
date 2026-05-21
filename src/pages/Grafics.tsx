import { useState, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts'
import { supabase } from '../lib/supabase'
import type { Transaction, Sponsor, FilterEvent } from '../types'
import { FILTER_OPTIONS, EVENT_LABELS } from '../types'

async function fetchTransactions(): Promise<Transaction[]> {
  const { data, error } = await supabase
    .from('transactions')
    .select('*, categories(name)')
    .order('date', { ascending: true })
  if (error) throw error
  return data ?? []
}

async function fetchSponsors(): Promise<Sponsor[]> {
  const { data, error } = await supabase
    .from('sponsors')
    .select('*')
    .eq('collected', true)
    .order('date', { ascending: true })
  if (error) throw error
  return data ?? []
}

const COLORS = ['#C0392B', '#F39C12', '#3498DB', '#2ECC71', '#9B59B6', '#1ABC9C', '#E67E22', '#E91E63']
const fmt = (n: number) => `${n.toLocaleString('ca-ES', { minimumFractionDigits: 2 })} €`

function applyFilter<T extends { event: string }>(items: T[], filter: FilterEvent): T[] {
  if (filter === 'tots') return items
  if (filter === 'nit_pa_tomaquet') return items.filter(i => i.event === 'nit_pa_tomaquet' || i.event === 'ambdues')
  if (filter === 'sant_joan') return items.filter(i => i.event === 'sant_joan' || i.event === 'ambdues')
  return items.filter(i => i.event === filter)
}

function SaldoKpi({ cobros, gastos }: { cobros: number; gastos: number }) {
  const saldo = cobros - gastos
  const color = saldo >= 0 ? 'text-green-400' : 'text-red-400'
  const bg = saldo >= 0 ? 'from-green-900/30 to-transparent border-green-800' : 'from-red-900/30 to-transparent border-red-800'
  return (
    <div className={`card bg-gradient-to-br ${bg} border`}>
      <div className="text-xs text-gray-400 uppercase tracking-widest mb-1">Saldo (ingressos − gastos)</div>
      <div className={`text-4xl font-bold ${color}`}>{fmt(saldo)}</div>
      <div className="text-xs text-gray-500 mt-2 flex gap-4">
        <span>Ingressos: <span className="text-blue-400">{fmt(cobros)}</span></span>
        <span>Gastos: <span className="text-orange-400">{fmt(gastos)}</span></span>
      </div>
    </div>
  )
}

function ChartCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="card space-y-4">
      <h2 className="font-semibold text-white text-sm uppercase tracking-wide">{title}</h2>
      {children}
    </div>
  )
}

const CustomTooltip = ({ active, payload, label }: { active?: boolean; payload?: { name: string; value: number; color: string }[]; label?: string }) => {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-gray-900 border border-gray-700 rounded-lg p-3 text-xs shadow-xl">
      {label && <div className="text-gray-400 mb-2">{label}</div>}
      {payload.map((p, i) => (
        <div key={i} className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full" style={{ background: p.color }} />
          <span className="text-gray-300">{p.name}:</span>
          <span className="text-white font-semibold">{fmt(p.value)}</span>
        </div>
      ))}
    </div>
  )
}

const PieTooltip = ({ active, payload }: { active?: boolean; payload?: { name: string; value: number }[] }) => {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-gray-900 border border-gray-700 rounded-lg p-3 text-xs shadow-xl">
      <div className="text-gray-300">{payload[0].name}</div>
      <div className="text-white font-semibold">{fmt(payload[0].value)}</div>
    </div>
  )
}

export default function Grafics() {
  const [filter, setFilter] = useState<FilterEvent>('tots')

  const { data: allTx = [], isLoading: loadingTx } = useQuery({
    queryKey: ['transactions'],
    queryFn: fetchTransactions,
  })
  const { data: allSponsors = [], isLoading: loadingSponsors } = useQuery({
    queryKey: ['sponsors-collected'],
    queryFn: fetchSponsors,
  })

  const isLoading = loadingTx || loadingSponsors

  // Aplica el filtre a transaccions i patrocinadors
  const filtered = useMemo(() => applyFilter(allTx, filter), [allTx, filter])
  const filteredSponsors = useMemo(() => applyFilter(allSponsors, filter), [allSponsors, filter])

  const cobros = filtered.filter(t => t.type === 'cobro')
  const gastos = filtered.filter(t => t.type === 'gasto')

  const totalCobros = cobros.reduce((s, t) => s + t.amount, 0)
  const totalGastos = gastos.reduce((s, t) => s + t.amount, 0)
  const totalSponsors = filteredSponsors.reduce((s, sp) => s + sp.amount, 0)
  const totalIngressos = totalCobros + totalSponsors

  // Barres per categoria (patrocinadors apareixen com a "Patrocinadors")
  const byCategory = useMemo(() => {
    const map: Record<string, { category: string; cobros: number; gastos: number }> = {}
    filtered.forEach(t => {
      const cat = t.categories?.name ?? 'Sense categoria'
      if (!map[cat]) map[cat] = { category: cat, cobros: 0, gastos: 0 }
      if (t.type === 'cobro') map[cat].cobros += t.amount
      else map[cat].gastos += t.amount
    })
    // Afegir patrocinadors com a categoria pròpia
    if (filteredSponsors.length > 0) {
      const cat = 'Patrocinadors'
      if (!map[cat]) map[cat] = { category: cat, cobros: 0, gastos: 0 }
      map[cat].cobros += filteredSponsors.reduce((s, sp) => s + sp.amount, 0)
    }
    return Object.values(map).sort((a, b) => (b.cobros + b.gastos) - (a.cobros + a.gastos))
  }, [filtered, filteredSponsors])

  // Línia: evolució saldo acumulat (transaccions + patrocinadors per data)
  const saldoLine = useMemo(() => {
    const dayMap: Record<string, number> = {}
    filtered.forEach(t => {
      if (!dayMap[t.date]) dayMap[t.date] = 0
      dayMap[t.date] += t.type === 'cobro' ? t.amount : -t.amount
    })
    filteredSponsors.forEach(sp => {
      if (!dayMap[sp.date]) dayMap[sp.date] = 0
      dayMap[sp.date] += sp.amount
    })
    const sorted = Object.entries(dayMap).sort(([a], [b]) => a.localeCompare(b))
    let acc = 0
    return sorted.map(([date, delta]) => {
      acc += delta
      return { date, saldo: Math.round(acc * 100) / 100 }
    })
  }, [filtered, filteredSponsors])

  // Pastís gastos per categoria
  const gastosPie = useMemo(() => {
    const map: Record<string, number> = {}
    gastos.forEach(t => {
      const cat = t.categories?.name ?? 'Sense categoria'
      map[cat] = (map[cat] ?? 0) + t.amount
    })
    return Object.entries(map)
      .map(([name, value]) => ({ name, value: Math.round(value * 100) / 100 }))
      .sort((a, b) => b.value - a.value)
  }, [gastos])

  // Pastís ingressos per categoria (cobros + patrocinadors)
  const cobrosPie = useMemo(() => {
    const map: Record<string, number> = {}
    cobros.forEach(t => {
      const cat = t.categories?.name ?? 'Sense categoria'
      map[cat] = (map[cat] ?? 0) + t.amount
    })
    if (filteredSponsors.length > 0) {
      map['Patrocinadors'] = (map['Patrocinadors'] ?? 0) +
        filteredSponsors.reduce((s, sp) => s + sp.amount, 0)
    }
    return Object.entries(map)
      .map(([name, value]) => ({ name, value: Math.round(value * 100) / 100 }))
      .sort((a, b) => b.value - a.value)
  }, [cobros, filteredSponsors])

  // Barres agrupades: comparativa per esdeveniment (sempre totes les dades)
  const byEvent = useMemo(() => {
    const r = {
      cobros_nit: 0, gastos_nit: 0,
      cobros_sant: 0, gastos_sant: 0,
      cobros_ambdues: 0, gastos_ambdues: 0,
    }
    allTx.forEach(t => {
      if (t.event === 'nit_pa_tomaquet') {
        if (t.type === 'cobro') r.cobros_nit += t.amount; else r.gastos_nit += t.amount
      } else if (t.event === 'sant_joan') {
        if (t.type === 'cobro') r.cobros_sant += t.amount; else r.gastos_sant += t.amount
      } else {
        if (t.type === 'cobro') r.cobros_ambdues += t.amount; else r.gastos_ambdues += t.amount
      }
    })
    // Sumar patrocinadors cobrats a cobros de cada event
    allSponsors.forEach(sp => {
      if (sp.event === 'nit_pa_tomaquet') r.cobros_nit += sp.amount
      else if (sp.event === 'sant_joan') r.cobros_sant += sp.amount
      else r.cobros_ambdues += sp.amount
    })
    return [{ name: 'Resum', ...Object.fromEntries(Object.entries(r).map(([k, v]) => [k, Math.round(v * 100) / 100])) }]
  }, [allTx, allSponsors])

  if (isLoading) {
    return <div className="flex items-center justify-center h-64 text-gray-500">Carregant dades...</div>
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Gràfics</h1>
          <p className="text-gray-400 text-sm mt-1">Anàlisi econòmica de la Comissió</p>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-gray-400 uppercase tracking-wide">Filtre per esdeveniment</label>
          <select
            className="input sm:w-64"
            value={filter}
            onChange={e => setFilter(e.target.value as FilterEvent)}
          >
            {FILTER_OPTIONS.map(o => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>
      </div>

      <SaldoKpi cobros={totalIngressos} gastos={totalGastos} />

      {/* Bar: ingressos vs gastos per categoria */}
      <ChartCard title="Ingressos vs Gastos per categoria (inclou patrocinadors)">
        {byCategory.length === 0 ? (
          <p className="text-gray-500 text-sm text-center py-8">Sense dades</p>
        ) : (
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={byCategory} margin={{ top: 5, right: 10, left: 10, bottom: 60 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis dataKey="category" tick={{ fill: '#9CA3AF', fontSize: 11 }} angle={-35} textAnchor="end" interval={0} />
              <YAxis tick={{ fill: '#9CA3AF', fontSize: 11 }} tickFormatter={v => `${v}€`} width={70} />
              <Tooltip content={<CustomTooltip />} />
              <Legend wrapperStyle={{ color: '#9CA3AF', fontSize: 12, paddingTop: 8 }} />
              <Bar dataKey="cobros" name="Ingressos" fill="#3B82F6" radius={[4, 4, 0, 0]} />
              <Bar dataKey="gastos" name="Gastos" fill="#F97316" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </ChartCard>

      {/* Line: evolució saldo acumulat */}
      <ChartCard title="Evolució del saldo acumulat per dia (inclou patrocinadors)">
        {saldoLine.length === 0 ? (
          <p className="text-gray-500 text-sm text-center py-8">Sense dades</p>
        ) : (
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={saldoLine} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis dataKey="date" tick={{ fill: '#9CA3AF', fontSize: 10 }} />
              <YAxis tick={{ fill: '#9CA3AF', fontSize: 11 }} tickFormatter={v => `${v}€`} width={75} />
              <Tooltip content={<CustomTooltip />} />
              <Line
                type="monotone"
                dataKey="saldo"
                name="Saldo acumulat"
                stroke="#22C55E"
                strokeWidth={2}
                dot={{ fill: '#22C55E', r: 3 }}
                activeDot={{ r: 5 }}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </ChartCard>

      {/* Pies */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCard title="Distribució de gastos per categoria">
          {gastosPie.length === 0 ? (
            <p className="text-gray-500 text-sm text-center py-8">Sense dades</p>
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie data={gastosPie} cx="50%" cy="45%" outerRadius={90} dataKey="value"
                  label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                  labelLine={{ stroke: '#6B7280' }}>
                  {gastosPie.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip content={<PieTooltip />} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard title="Distribució d'ingressos per categoria (inclou patrocinadors)">
          {cobrosPie.length === 0 ? (
            <p className="text-gray-500 text-sm text-center py-8">Sense dades</p>
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie data={cobrosPie} cx="50%" cy="45%" outerRadius={90} dataKey="value"
                  label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                  labelLine={{ stroke: '#6B7280' }}>
                  {cobrosPie.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip content={<PieTooltip />} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      </div>

      {/* Grouped bar: comparativa per esdeveniment */}
      <ChartCard title={`Comparativa: ${EVENT_LABELS.nit_pa_tomaquet} vs ${EVENT_LABELS.sant_joan} (inclou patrocinadors)`}>
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={byEvent} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
            <XAxis dataKey="name" tick={{ fill: '#9CA3AF', fontSize: 11 }} />
            <YAxis tick={{ fill: '#9CA3AF', fontSize: 11 }} tickFormatter={v => `${v}€`} width={75} />
            <Tooltip content={<CustomTooltip />} />
            <Legend wrapperStyle={{ color: '#9CA3AF', fontSize: 12 }} />
            <Bar dataKey="cobros_nit" name="Ingressos Nit pà" fill="#C0392B" radius={[4, 4, 0, 0]} />
            <Bar dataKey="gastos_nit" name="Gastos Nit pà" fill="#E74C3C" opacity={0.7} radius={[4, 4, 0, 0]} />
            <Bar dataKey="cobros_sant" name="Ingressos Sant Joan" fill="#F39C12" radius={[4, 4, 0, 0]} />
            <Bar dataKey="gastos_sant" name="Gastos Sant Joan" fill="#E67E22" opacity={0.7} radius={[4, 4, 0, 0]} />
            <Bar dataKey="cobros_ambdues" name="Ingressos Ambdós" fill="#8B5CF6" radius={[4, 4, 0, 0]} />
            <Bar dataKey="gastos_ambdues" name="Gastos Ambdós" fill="#7C3AED" opacity={0.7} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>
    </div>
  )
}
