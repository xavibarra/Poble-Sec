import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import type { Barra, SaldoInicial, Sponsor, Transaction } from "../types";
import { EVENT_LABELS } from "../types";

async function fetchTransactions(): Promise<Transaction[]> {
  const { data, error } = await supabase
    .from("transactions")
    .select("*, categories(name)")
    .order("date", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

async function fetchSponsors(): Promise<Sponsor[]> {
  const { data, error } = await supabase.from("sponsors").select("*");
  if (error) throw error;
  return data ?? [];
}

async function fetchBarres(): Promise<Barra[]> {
  const { data, error } = await supabase.from("barres").select("*");
  if (error) throw error;
  return data ?? [];
}

async function fetchSaldoInicial(): Promise<SaldoInicial | null> {
  const { data } = await supabase
    .from("saldo_inicial")
    .select("*")
    .limit(1)
    .maybeSingle();
  return data;
}

function KpiCard({
  label,
  value,
  color,
  sub,
}: {
  label: string;
  value: string;
  color: string;
  sub?: string;
}) {
  return (
    <div className="card flex flex-col gap-1">
      <span className="text-xs text-gray-400 uppercase tracking-wide">{label}</span>
      <span className={`text-2xl font-bold ${color}`}>{value}</span>
      {sub && <span className="text-xs text-gray-500">{sub}</span>}
    </div>
  );
}

function BalancePanel({
  title,
  inicial,
  cobros,
  barres,
  gastos,
  sponsors,
  color,
}: {
  title: string;
  inicial: number;
  cobros: number;
  barres: number;
  gastos: number;
  sponsors?: number;
  color: "green" | "blue";
}) {
  const fmt = (n: number) =>
    n.toLocaleString("ca-ES", { style: "currency", currency: "EUR" });
  const saldo = inicial + cobros + barres + (sponsors ?? 0) - gastos;
  const accent = color === "green" ? "text-emerald-400" : "text-blue-400";
  const border = color === "green" ? "border-emerald-800/50" : "border-blue-800/50";
  const bg = color === "green" ? "from-emerald-900/20" : "from-blue-900/20";

  return (
    <div className={`card bg-gradient-to-br ${bg} to-transparent border ${border} space-y-2`}>
      <div className={`text-sm font-semibold ${accent}`}>{title}</div>
      <div className="space-y-1 text-sm">
        <div className="flex justify-between text-gray-400">
          <span>Saldo inicial</span>
          <span className="text-gray-300">{fmt(inicial)}</span>
        </div>
        <div className="flex justify-between text-gray-400">
          <span>+ Cobros</span>
          <span className="text-green-400">+{fmt(cobros)}</span>
        </div>
        {barres !== 0 && (
          <div className="flex justify-between text-gray-400">
            <span>+ Barres (net)</span>
            <span className={barres >= 0 ? "text-green-400" : "text-orange-400"}>
              {barres >= 0 ? "+" : ""}{fmt(barres)}
            </span>
          </div>
        )}
        {sponsors !== undefined && sponsors > 0 && (
          <div className="flex justify-between text-gray-400">
            <span>+ Patrocinadors cobrats</span>
            <span className="text-purple-400">+{fmt(sponsors)}</span>
          </div>
        )}
        <div className="flex justify-between text-gray-400">
          <span>− Gastos</span>
          <span className="text-orange-400">−{fmt(gastos)}</span>
        </div>
      </div>
      <div className={`flex justify-between items-center border-t pt-2 ${border}`}>
        <span className="text-gray-300 font-semibold text-sm">Saldo actual</span>
        <span className={`text-xl font-bold ${saldo >= 0 ? accent : "text-red-400"}`}>
          {fmt(saldo)}
        </span>
      </div>
    </div>
  );
}

export default function Inici() {
  const qc = useQueryClient();
  const { data: transactions = [], isLoading: loadingTx } = useQuery({
    queryKey: ["transactions"],
    queryFn: fetchTransactions,
  });
  const { data: sponsors = [], isLoading: loadingSponsors } = useQuery({
    queryKey: ["sponsors"],
    queryFn: fetchSponsors,
  });
  const { data: barres = [], isLoading: loadingBarres } = useQuery({
    queryKey: ["barres"],
    queryFn: fetchBarres,
  });
  const { data: saldoInicial, isLoading: loadingSaldo } = useQuery({
    queryKey: ["saldo_inicial"],
    queryFn: fetchSaldoInicial,
  });

  const [editingSaldo, setEditingSaldo] = useState(false);
  const [saldoForm, setSaldoForm] = useState({ efectiu: "", bancari: "" });
  const [savingSaldo, setSavingSaldo] = useState(false);

  const loading = loadingTx || loadingSponsors || loadingSaldo || loadingBarres;

  const cobros = transactions.filter((t) => t.type === "cobro");
  const gastos = transactions.filter((t) => t.type === "gasto");
  const sponsorsCobrats = sponsors.filter((s) => s.collected);
  const sponsorsPendents = sponsors.filter((s) => !s.collected);

  const totalCobros = cobros.reduce((s, t) => s + t.amount, 0);
  const totalGastos = gastos.reduce((s, t) => s + t.amount, 0);
  const totalSponsorsCobrats = sponsorsCobrats.reduce((s, t) => s + t.amount, 0);
  const totalSponsorsPendents = sponsorsPendents.reduce((s, t) => s + t.amount, 0);

  const barresNetEfectiu = barres.reduce((s, b) => s + (b.efectiu - b.canvi), 0);
  const barresTargeta = barres.reduce((s, b) => s + b.targeta, 0);
  const totalBarresNet = barresNetEfectiu + barresTargeta;

  const totalIngressos = totalCobros + totalSponsorsCobrats + totalBarresNet;
  const saldo =
    totalIngressos -
    totalGastos +
    (saldoInicial ? saldoInicial.efectiu + saldoInicial.bancari : 0);

  // Per mètode de pagament (reconciliació)
  const cobrosEfectiu = cobros
    .filter((t) => t.payment_method === "efectiu")
    .reduce((s, t) => s + t.amount, 0);
  const gastosEfectiu = gastos
    .filter((t) => t.payment_method === "efectiu")
    .reduce((s, t) => s + t.amount, 0);
  const cobrosTargeta = cobros
    .filter((t) => t.payment_method === "targeta")
    .reduce((s, t) => s + t.amount, 0);
  const gastosTargeta = gastos
    .filter((t) => t.payment_method === "targeta")
    .reduce((s, t) => s + t.amount, 0);

  // Sponsors cobrats per mètode de pagament
  const sponsorsEfectiu = sponsorsCobrats
    .filter((s) => s.payment_method === "efectiu")
    .reduce((s, t) => s + t.amount, 0);
  const sponsorsTargeta = sponsorsCobrats
    .filter((s) => s.payment_method === "targeta")
    .reduce((s, t) => s + t.amount, 0);

  const fmt = (n: number) =>
    n.toLocaleString("ca-ES", { style: "currency", currency: "EUR" });
  const recent = transactions.slice(0, 8);

  const openEditSaldo = () => {
    setSaldoForm({
      efectiu: String(saldoInicial?.efectiu ?? 0),
      bancari: String(saldoInicial?.bancari ?? 0),
    });
    setEditingSaldo(true);
  };

  const saveSaldo = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSaldo(true);
    const payload = {
      efectiu: parseFloat(saldoForm.efectiu) || 0,
      bancari: parseFloat(saldoForm.bancari) || 0,
      updated_at: new Date().toISOString(),
    };
    if (saldoInicial) {
      await supabase
        .from("saldo_inicial")
        .update(payload)
        .eq("id", saldoInicial.id);
    } else {
      await supabase.from("saldo_inicial").insert(payload);
    }
    setSavingSaldo(false);
    setEditingSaldo(false);
    qc.invalidateQueries({ queryKey: ["saldo_inicial"] });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-gray-500">
        Carregant dades...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Inici</h1>
        <p className="text-gray-400 text-sm mt-1">
          Resum econòmic de la Comissió de Festes
        </p>
      </div>

      {/* KPIs globals */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <KpiCard
          label="Saldo total"
          value={fmt(saldo)}
          color={saldo >= 0 ? "text-green-400" : "text-red-400"}
        />
        <KpiCard
          label="Total ingressos"
          value={fmt(totalIngressos)}
          color="text-blue-400"
          sub="Cobros + Barres + Patrocinadors"
        />
        <KpiCard
          label="Total gastos"
          value={fmt(totalGastos)}
          color="text-orange-400"
        />
        <KpiCard
          label="Patrocinadors"
          value={`${sponsorsCobrats.length}/${sponsors.length}`}
          color="text-purple-400"
          sub={`Pendent: ${fmt(totalSponsorsPendents)}`}
        />
      </div>

      {/* Reconciliació efectiu / bancari */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold text-white">Reconciliació de caixa</h2>
          {!editingSaldo && (
            <button
              onClick={openEditSaldo}
              className="text-xs text-gray-400 hover:text-white border border-gray-700 hover:border-gray-500 px-3 py-1 rounded-lg transition-colors"
            >
              Editar saldo inicial
            </button>
          )}
        </div>

        {editingSaldo ? (
          <form onSubmit={saveSaldo} className="card space-y-4">
            <p className="text-sm text-gray-400">
              Introdueix els saldos{" "}
              <strong className="text-gray-200">abans</strong> de qualsevol
              ingrés o gasto d'enguany.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label">Efectiu inicial (€)</label>
                <input
                  type="number"
                  step="0.01"
                  className="input"
                  value={saldoForm.efectiu}
                  onChange={(e) =>
                    setSaldoForm((f) => ({ ...f, efectiu: e.target.value }))
                  }
                />
              </div>
              <div>
                <label className="label">Compte bancari inicial (€)</label>
                <input
                  type="number"
                  step="0.01"
                  className="input"
                  value={saldoForm.bancari}
                  onChange={(e) =>
                    setSaldoForm((f) => ({ ...f, bancari: e.target.value }))
                  }
                />
              </div>
            </div>
            <div className="flex gap-3 justify-end">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setEditingSaldo(false)}
              >
                Cancel·lar
              </button>
              <button type="submit" className="btn-primary" disabled={savingSaldo}>
                {savingSaldo ? "Guardant..." : "Guardar"}
              </button>
            </div>
          </form>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <BalancePanel
              title="Caixa (efectiu)"
              inicial={saldoInicial?.efectiu ?? 0}
              cobros={cobrosEfectiu}
              barres={barresNetEfectiu}
              sponsors={sponsorsEfectiu}
              gastos={gastosEfectiu}
              color="green"
            />
            <BalancePanel
              title="Compte bancari"
              inicial={saldoInicial?.bancari ?? 0}
              cobros={cobrosTargeta}
              barres={barresTargeta}
              sponsors={sponsorsTargeta}
              gastos={gastosTargeta}
              color="blue"
            />
          </div>
        )}
      </div>

      {/* Resum per esdeveniment — filtre ESTRICTE, sense double-counting d'ambdues */}
      <div>
        <h2 className="font-semibold text-white mb-3">Resum per esdeveniment</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {(["nit_pa_tomaquet", "sant_joan", "ambdues"] as const).map((ev) => {
            const evTx = transactions.filter((t) => t.event === ev);
            const evSponsors = sponsors.filter(
              (s) => s.event === ev && s.collected
            );
            const evBarres = barres.filter((b) => b.event === ev);
            const evCobros = evTx
              .filter((t) => t.type === "cobro")
              .reduce((s, t) => s + t.amount, 0);
            const evGastos = evTx
              .filter((t) => t.type === "gasto")
              .reduce((s, t) => s + t.amount, 0);
            const evSponsorsTotal = evSponsors.reduce((s, t) => s + t.amount, 0);
            const evBarresNet = evBarres.reduce(
              (s, b) => s + (b.efectiu - b.canvi) + b.targeta,
              0
            );
            const evIngressos = evCobros + evSponsorsTotal + evBarresNet;
            const evSaldo = evIngressos - evGastos;
            return (
              <div key={ev} className="card space-y-3">
                <h3 className="font-semibold text-white text-sm">{EVENT_LABELS[ev]}</h3>
                <div className="space-y-1 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-400">Cobros</span>
                    <span className="text-blue-400 font-medium">{fmt(evCobros)}</span>
                  </div>
                  {evBarresNet !== 0 && (
                    <div className="flex justify-between">
                      <span className="text-gray-400">Barres (net)</span>
                      <span className="text-green-400 font-medium">{fmt(evBarresNet)}</span>
                    </div>
                  )}
                  {evSponsorsTotal > 0 && (
                    <div className="flex justify-between">
                      <span className="text-gray-400">Patrocinadors</span>
                      <span className="text-purple-400 font-medium">{fmt(evSponsorsTotal)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-gray-400">Gastos</span>
                    <span className="text-orange-400 font-medium">{fmt(evGastos)}</span>
                  </div>
                  <div className="flex justify-between border-t border-gray-800 pt-1 mt-1">
                    <span className="text-gray-300 font-medium">Saldo</span>
                    <span
                      className={`font-bold ${evSaldo >= 0 ? "text-green-400" : "text-red-400"}`}
                    >
                      {fmt(evSaldo)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        <p className="text-xs text-gray-600 mt-2">
          Cada targeta mostra únicament els moviments marcats com a aquell esdeveniment. Els d'«Ambdós» no es reparteixen entre els altres dos.
        </p>
      </div>

      {/* Últimes transaccions */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold text-white">Últimes transaccions</h2>
          <div className="flex gap-3 text-xs">
            <Link to="/cobros" className="text-blue-400 hover:text-blue-300">+ Cobro</Link>
            <Link to="/gastos" className="text-orange-400 hover:text-orange-300">+ Gasto</Link>
            <Link to="/barres" className="text-green-400 hover:text-green-300">+ Barres</Link>
            <Link to="/patrocinadors" className="text-purple-400 hover:text-purple-300">+ Patrocinador</Link>
          </div>
        </div>

        {recent.length === 0 ? (
          <p className="text-gray-500 text-sm text-center py-8">
            Encara no hi ha transaccions.{" "}
            <Link to="/cobros" className="text-blue-400 underline">
              Afegeix-ne una.
            </Link>
          </p>
        ) : (
          <div className="divide-y divide-gray-800">
            {recent.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between py-2.5 gap-2"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-2 h-2 rounded-full flex-shrink-0 ${t.type === "cobro" ? "bg-blue-400" : "bg-orange-400"}`}
                  />
                  <div className="min-w-0">
                    <div className="text-sm text-gray-200 truncate">
                      {t.description || (t.type === "cobro" ? "Cobro" : "Gasto")}
                    </div>
                    <div className="text-xs text-gray-500 flex items-center gap-1 flex-wrap">
                      <span>{t.date}</span>
                      <span>·</span>
                      <span>{EVENT_LABELS[t.event]}</span>
                      {t.categories && (
                        <>
                          <span>·</span>
                          <span>{t.categories.name}</span>
                        </>
                      )}
                      <span>·</span>
                      <span className={t.payment_method === "efectiu" ? "text-emerald-500" : "text-blue-500"}>
                        {t.payment_method === "efectiu" ? "Efectiu" : "Targeta"}
                      </span>
                    </div>
                  </div>
                </div>
                <span
                  className={`font-semibold text-sm flex-shrink-0 ${t.type === "cobro" ? "text-blue-400" : "text-orange-400"}`}
                >
                  {t.type === "cobro" ? "+" : "−"}
                  {fmt(t.amount)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
