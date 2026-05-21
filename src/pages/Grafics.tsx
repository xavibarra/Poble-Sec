import { useState, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts'
import { supabase } from '../lib/supabase'
import type { Transaction, Sponsor, Barra, FilterEvent } from '../types'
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

async function fetchBarres(): Promise<Barra[]> {
  const { data, error } = await supabase
    .from('barres')
    .select('*')
    .order('date', { ascending: true })
  if (error) throw error
  return data ?? []
}

const COLORS = ['#3B82F6', '#F97316', '#22C55E', '#A855F7', '#F59E0B', '#06B6D4', '#EC4899', '#84CC16', '#EF4444']
const fmt = (n: number) => `${n.toLocaleString('ca-ES', { minimumFractionDigits: 2 })} €`

// Filtre ESTRICTE: quan filtres per nit o sant, els 'ambdues' NO s'inclouen
function applyFilter<T extends { event: string }>(items: T[], filter: FilterEvent): T[] {
  if (filter === 'tots') return items
  return items.filter(i => i.event === filter)
}

function ChartCard({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className="card space-y-3">
      <div>
        <h2 className="font-semibold text-white text-sm uppercase tracking-wide">{title}</h2>
        {subtitle && <p className="text-xs text-gray-500 mt-0.5">{subtitle}</p>}
      </div>
      {children}
    </div>
  )
}

const CustomTooltip = ({ active, payload, label }: { active?: boolean; payload?: { name: string; value: number; color: string }[]; label?: string }) => {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-gray-900 border border-gray-700 rounded-lg p-3 text-xs shadow-xl">
      {label && <div className="text-gray-400 mb-2 font-medium">{label}</div>}
      {payload.map((p, i) => (
        <div key={i} className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: p.color }} />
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
  const { data: allBarres = [], isLoading: loadingBarres } = useQuery({
    queryKey: ['barres'],
    queryFn: fetchBarres,
  })

  const isLoading = loadingTx || loadingSponsors || loadingBarres

  const filtered = useMemo(() => applyFilter(allTx, filter), [allTx, filter])
  const filteredSponsors = useMemo(() => applyFilter(allSponsors, filter), [allSponsors, filter])
  const filteredBarres = useMemo(() => applyFilter(allBarres, filter), [allBarres, filter])

  const cobros = filtered.filter(t => t.type === 'cobro')
  const gastos = filtered.filter(t => t.type === 'gasto')

  const totalCobros = cobros.reduce((s, t) => s + t.amount, 0)
  const totalGastos = gastos.reduce((s, t) => s + t.amount, 0)
  const totalSponsors = filteredSponsors.reduce((s, sp) => s + sp.amount, 0)
  const totalBarresNet = filteredBarres.reduce((s, b) => s + (b.efectiu - b.canvi) + b.targeta, 0)
  const totalIngressos = totalCobros + totalSponsors + totalBarresNet
  const saldo = totalIngressos - totalGastos

  // KPIs per event (sempre globals, filtre estricte per event, sense ambdues a nit/sant)
  const evKpis = useMemo(() => {
    return (['nit_pa_tomaquet', 'sant_joan', 'ambdues'] as const).map(ev => {
      const evTx = allTx.filter(t => t.event === ev)
      const evBarres = allBarres.filter(b => b.event === ev)
      const evSponsors = allSponsors.filter(s => s.event === ev)
      const c = evTx.filter(t => t.type === 'cobro').reduce((s, t) => s + t.amount, 0)
      const g = evTx.filter(t => t.type === 'gasto').reduce((s, t) => s + t.amount, 0)
      const bn = evBarres.reduce((s, b) => s + (b.efectiu - b.canvi) + b.targeta, 0)
      const sp = evSponsors.reduce((s, sp) => s + sp.amount, 0)
      const ingressos = c + bn + sp
      return { ev, ingressos, gastos: g, saldo: ingressos - g }
    })
  }, [allTx, allBarres, allSponsors])

  // Ingressos vs gastos per categoria (barres + patrocinadors inclosos)
  const byCategory = useMemo(() => {
    const map: Record<string, { category: string; cobros: number; gastos: number }> = {}
    filtered.forEach(t => {
      const cat = t.categories?.name ?? 'Sense categoria'
      if (!map[cat]) map[cat] = { category: cat, cobros: 0, gastos: 0 }
      if (t.type === 'cobro') map[cat].cobros += t.amount
      else map[cat].gastos += t.amount
    })
    if (filteredSponsors.length > 0) {
      if (!map['Patrocinadors']) map['Patrocinadors'] = { category: 'Patrocinadors', cobros: 0, gastos: 0 }
      map['Patrocinadors'].cobros += filteredSponsors.reduce((s, sp) => s + sp.amount, 0)
    }
    if (totalBarresNet > 0) {
      if (!map['Barres']) map['Barres'] = { category: 'Barres', cobros: 0, gastos: 0 }
      map['Barres'].cobros += totalBarresNet
    }
    return Object.values(map).sort((a, b) => (b.cobros + b.gastos) - (a.cobros + a.gastos))
  }, [filtered, filteredSponsors, totalBarresNet])

  // Evolució saldo acumulat per dia (cobros + barres + patrocinadors - gastos)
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
    filteredBarres.forEach(b => {
      const net = (b.efectiu - b.canvi) + b.targeta
      if (!dayMap[b.date]) dayMap[b.date] = 0
      dayMap[b.date] += net
    })
    const sorted = Object.entries(dayMap).sort(([a], [b]) => a.localeCompare(b))
    let acc = 0
    return sorted.map(([date, delta]) => {
      acc += delta
      return { date, saldo: Math.round(acc * 100) / 100 }
    })
  }, [filtered, filteredSponsors, filteredBarres])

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

  // Pastís ingressos per font (cobros per cat + barres + patrocinadors)
  const ingressosPie = useMemo(() => {
    const map: Record<string, number> = {}
    cobros.forEach(t => {
      const cat = t.categories?.name ?? 'Sense categoria'
      map[cat] = (map[cat] ?? 0) + t.amount
    })
    if (totalSponsors > 0) map['Patrocinadors'] = (map['Patrocinadors'] ?? 0) + totalSponsors
    if (totalBarresNet > 0) map['Barres'] = (map['Barres'] ?? 0) + totalBarresNet
    return Object.entries(map)
      .map(([name, value]) => ({ name, value: Math.round(value * 100) / 100 }))
      .sort((a, b) => b.value - a.value)
  }, [cobros, totalSponsors, totalBarresNet])

  // Comparativa per event: Cobros + Barres + Patrocinadors (apilats) vs Gastos
  // Sempre mostra tots els events, sense filtre, sense double-counting
  const byEvent = useMemo(() => {
    return (['nit_pa_tomaquet', 'sant_joan', 'ambdues'] as const).map(ev => {
      const evTx = allTx.filter(t => t.event === ev)
      const evBarres = allBarres.filter(b => b.event === ev)
      const evSponsors = allSponsors.filter(s => s.event === ev)
      const c = evTx.filter(t => t.type === 'cobro').reduce((s, t) => s + t.amount, 0)
      const g = evTx.filter(t => t.type === 'gasto').reduce((s, t) => s + t.amount, 0)
      const bn = evBarres.reduce((s, b) => s + (b.efectiu - b.canvi) + b.targeta, 0)
      const sp = evSponsors.reduce((s, sp) => s + sp.amount, 0)
      return {
        name: EVENT_LABELS[ev],
        Cobros: Math.round(c * 100) / 100,
        Barres: Math.round(bn * 100) / 100,
        Patrocinadors: Math.round(sp * 100) / 100,
        Gastos: Math.round(g * 100) / 100,
      }
    })
  }, [allTx, allBarres, allSponsors])

  if (isLoading) {
    return <div className="flex items-center justify-center h-64 text-gray-500">Carregant dades...</div>
  }

  const saldoColor = saldo >= 0 ? 'text-green-400' : 'text-red-400'
  const saldoBg = saldo >= 0 ? 'from-green-900/30 to-transparent border-green-800' : 'from-red-900/30 to-transparent border-red-800'
  const filterLabel = FILTER_OPTIONS.find(o => o.value === filter)?.label ?? ''

  return (
    <div className="space-y-6">
      {/* Capçalera + filtre */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Gràfics</h1>
          <p className="text-gray-400 text-sm mt-1">Anàlisi econòmica de la Comissió</p>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-gray-400 uppercase tracking-wide">Filtre per esdeveniment</label>
          <select className="input sm:w-56" value={filter} onChange={e => setFilter(e.target.value as FilterEvent)}>
            {FILTER_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
      </div>

      {/* KPI gran: saldo filtrat */}
      <div className={`card bg-gradient-to-br ${saldoBg} border`}>
        <div className="text-xs text-gray-400 uppercase tracking-widest mb-1">
          Saldo · {filterLabel}
        </div>
        <div className={`text-4xl font-bold ${saldoColor}`}>{fmt(saldo)}</div>
        <div className="text-xs text-gray-500 mt-2 flex flex-wrap gap-x-4 gap-y-1">
          <span>Cobros: <span className="text-blue-400">{fmt(totalCobros)}</span></span>
          {totalBarresNet !== 0 && <span>Barres: <span className="text-green-400">{fmt(totalBarresNet)}</span></span>}
          {totalSponsors > 0 && <span>Patrocinadors: <span className="text-purple-400">{fmt(totalSponsors)}</span></span>}
          <span className="text-gray-600">|</span>
          <span>Gastos: <span className="text-orange-400">{fmt(totalGastos)}</span></span>
        </div>
      </div>

      {/* KPIs per event (sempre globals, estrictes) */}
      <div>
        <p className="text-xs text-gray-500 mb-2 uppercase tracking-wide">Resum global per esdeveniment</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {evKpis.map(({ ev, ingressos, gastos: g, saldo: s }) => (
            <div key={ev} className="card">
              <div className="text-xs text-gray-400 mb-1">{EVENT_LABELS[ev]}</div>
              <div className={`text-xl font-bold ${s >= 0 ? 'text-green-400' : 'text-red-400'}`}>{fmt(s)}</div>
              <div className="text-xs text-gray-500 mt-1 flex gap-2 flex-wrap">
                <span>Ing: <span className="text-blue-400">{fmt(ingressos)}</span></span>
                <span>Gas: <span className="text-orange-400">{fmt(g)}</span></span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Gràfic 1: Comparativa per event — apilat ingressos vs gastos */}
      <ChartCard
        title="Comparativa per esdeveniment"
        subtitle="Ingressos (cobros + barres + patrocinadors) vs gastos — sense filtre, sense double-counting"
      >
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={byEvent} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
            <XAxis dataKey="name" tick={{ fill: '#9CA3AF', fontSize: 12 }} />
            <YAxis tick={{ fill: '#9CA3AF', fontSize: 11 }} tickFormatter={v => `${v}€`} width={75} />
            <Tooltip content={<CustomTooltip />} />
            <Legend wrapperStyle={{ color: '#9CA3AF', fontSize: 12 }} />
            <Bar dataKey="Cobros" name="Cobros" fill="#3B82F6" stackId="ing" />
            <Bar dataKey="Barres" name="Barres" fill="#22C55E" stackId="ing" />
            <Bar dataKey="Patrocinadors" name="Patrocinadors" fill="#A855F7" stackId="ing" radius={[4, 4, 0, 0]} />
            <Bar dataKey="Gastos" name="Gastos" fill="#F97316" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* Gràfic 2: Ingressos vs Gastos per categoria (horitzontal) */}
      <ChartCard
        title="Ingressos vs Gastos per categoria"
        subtitle="Inclou barres i patrocinadors cobrats · Respecta el filtre d'esdeveniment"
      >
        {byCategory.length === 0 ? (
          <p className="text-gray-500 text-sm text-center py-8">Sense dades per al filtre seleccionat</p>
        ) : (
          <ResponsiveContainer width="100%" height={Math.max(220, byCategory.length * 48)}>
            <BarChart data={byCategory} layout="vertical" margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" horizontal={false} />
              <XAxis type="number" tick={{ fill: '#9CA3AF', fontSize: 11 }} tickFormatter={v => `${v}€`} />
              <YAxis type="category" dataKey="category" tick={{ fill: '#9CA3AF', fontSize: 11 }} width={110} />
              <Tooltip content={<CustomTooltip />} />
              <Legend wrapperStyle={{ color: '#9CA3AF', fontSize: 12 }} />
              <Bar dataKey="cobros" name="Ingressos" fill="#3B82F6" radius={[0, 4, 4, 0]} />
              <Bar dataKey="gastos" name="Gastos" fill="#F97316" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </ChartCard>

      {/* Gràfic 3 + 4: Pastissos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCard title="Distribució de gastos" subtitle="Per categoria · Respecta el filtre">
          {gastosPie.length === 0 ? (
            <p className="text-gray-500 text-sm text-center py-8">Sense gastos per al filtre seleccionat</p>
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie
                  data={gastosPie}
                  cx="50%" cy="45%"
                  outerRadius={90}
                  dataKey="value"
                  label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                  labelLine={{ stroke: '#6B7280' }}
                >
                  {gastosPie.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip content={<PieTooltip />} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard title="Distribució d'ingressos" subtitle="Cobros per cat. + barres + patrocinadors · Respecta el filtre">
          {ingressosPie.length === 0 ? (
            <p className="text-gray-500 text-sm text-center py-8">Sense ingressos per al filtre seleccionat</p>
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie
                  data={ingressosPie}
                  cx="50%" cy="45%"
                  outerRadius={90}
                  dataKey="value"
                  label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                  labelLine={{ stroke: '#6B7280' }}
                >
                  {ingressosPie.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip content={<PieTooltip />} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      </div>

      {/* Gràfic 5: Evolució temporal del saldo acumulat */}
      <ChartCard
        title="Evolució del saldo acumulat per dia"
        subtitle="Ingressos menys gastos acumulats dia a dia · Inclou barres i patrocinadors · Respecta el filtre"
      >
        {saldoLine.length === 0 ? (
          <p className="text-gray-500 text-sm text-center py-8">Sense dades per al filtre seleccionat</p>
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
    </div>
  )
}
