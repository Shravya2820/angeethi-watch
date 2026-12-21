"use client";

import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { CO } from "./coord-i18n";
import type { CoDict } from "./coord-i18n";
import type { Dict } from "./i18n";
import { glass, needsAttention } from "./lib";
import type { Escalation, Lang } from "./lib";
import { Avatar, EscalationCard } from "./parts";
import { buildRoster, checkinSummary, dailyRates, fmtDuration, outcomes, policyCounts, readLocalCheckin } from "./roster";
import type { CheckinState, RosterEntry, Risk } from "./roster";

type Filter = "all" | "attention" | "waiting" | "safe";

const RISK_TONE: Record<Risk, string> = {
  escalated: "bg-amber-500",
  missed: "bg-rose-500",
  pending: "bg-slate-500",
  unknown: "bg-slate-400",
  safe: "bg-emerald-500",
};
const RISK_PILL: Record<Risk, string> = {
  escalated: "bg-amber-500/15 text-amber-700 ring-amber-500/40 dark:text-amber-300",
  missed: "bg-rose-500/15 text-rose-700 ring-rose-500/40 dark:text-rose-300",
  pending: "bg-slate-500/15 text-slate-700 ring-slate-500/30 dark:text-slate-300",
  unknown: "bg-slate-500/10 text-slate-600 ring-slate-500/20 dark:text-slate-400",
  safe: "bg-emerald-500/15 text-emerald-700 ring-emerald-500/40 dark:text-emerald-300",
};
const DOT: Record<CheckinState, string> = {
  in: "bg-emerald-500",
  missed: "bg-rose-500",
  pending: "bg-transparent ring-2 ring-amber-500",
  unknown: "bg-slate-400/40",
};

function riskLabel(r: RosterEntry, c: CoDict) {
  if (r.risk === "escalated") return c.stEscalated;
  if (r.risk === "missed") return c.stMissed;
  if (r.risk === "pending") return c.stPending;
  if (r.risk === "unknown") return c.stUnknown;
  return r.todayAt ? `${c.stIn} ${r.todayAt}` : c.stIn;
}

function Kpi({ label, value, tone }: { label: string; value: number | string; tone: string }) {
  return (
    <div className={`${glass} px-4 py-3`}>
      <p className={`text-2xl font-bold tabular-nums ${tone}`}>{value}</p>
      <p className="text-xs opacity-65">{label}</p>
    </div>
  );
}

function Panel({ title, sub, children, className = "" }: { title: string; sub?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`${glass} p-5 ${className}`}>
      <h3 className="font-semibold">{title}</h3>
      {sub && <p className="mb-3 text-xs opacity-65">{sub}</p>}
      {!sub && <div className="mb-3" />}
      {children}
    </section>
  );
}

function Donut({ parts }: { parts: { n: number; stroke: string }[] }) {
  const total = parts.reduce((a, p) => a + p.n, 0);
  let offset = 25; // start at 12 o'clock
  return (
    <svg viewBox="0 0 36 36" className="h-36 w-36 shrink-0" role="img" aria-label={parts.map((p) => p.n).join(", ")}>
      <circle cx="18" cy="18" r="15.915" fill="none" strokeWidth="4.5" className="stroke-slate-400/25" />
      {total > 0 &&
        parts.map((p, i) => {
          const len = (p.n / total) * 100;
          const el = (
            <circle
              key={i}
              cx="18"
              cy="18"
              r="15.915"
              fill="none"
              strokeWidth="4.5"
              strokeDasharray={`${len} ${100 - len}`}
              strokeDashoffset={offset}
              className={p.stroke}
            />
          );
          offset -= len;
          return len > 0 ? el : null;
        })}
      <text x="18" y="19.5" textAnchor="middle" className="fill-current text-[8px] font-bold">
        {total}
      </text>
    </svg>
  );
}

function Dots({ r, c }: { r: RosterEntry; c: CoDict }) {
  if (r.history.length === 0) return null;
  return (
    <div className="flex gap-[3px]" role="img" aria-label={c.legend} title={c.legend}>
      {r.history.map((ok, i) => (
        <span key={i} className={`h-2.5 w-2.5 rounded-full ${DOT[ok ? "in" : "missed"]}`} />
      ))}
      <span className={`h-2.5 w-2.5 rounded-full ${DOT[r.today]}`} />
    </div>
  );
}

type Props = {
  items: Escalation[];
  t: Dict;
  lang: Lang;
  loading: boolean;
  busy: string | null;
  onApprove: (id: string, emergency: boolean) => void;
  onRefresh: () => void;
  demo: boolean;
  onToggleDemo: () => void;
  errorBlock: ReactNode;
  loadingBlock: ReactNode;
};

export default function Coord({ items, t, lang, loading, busy, onApprove, onRefresh, demo, onToggleDemo, errorBlock, loadingBlock }: Props) {
  const c = CO[lang];
  const [local, setLocal] = useState<Date | null>(null);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sel, setSel] = useState<string | null>(null);

  useEffect(() => {
    setLocal(readLocalCheckin());
  }, [items]);

  const roster = useMemo(() => buildRoster(items, demo, local), [items, demo, local]);
  const pending = useMemo(() => items.filter(needsAttention), [items]);
  const handled = useMemo(() => items.filter((e) => !needsAttention(e)), [items]);
  const sum = useMemo(() => checkinSummary(roster), [roster]);
  const rates = useMemo(() => dailyRates(roster), [roster]);
  const pol = useMemo(() => policyCounts(items), [items]);
  const out = useMemo(() => outcomes(items), [items]);
  const polMax = Math.max(1, ...pol.map((p) => p.n));
  const worst = useMemo(
    () => roster.filter((r) => r.history.length > 0 && r.missedDays > 0).sort((a, b) => b.missedDays - a.missedDays)[0],
    [roster],
  );

  const shown = roster.filter((r) => {
    if (q && !r.name.toLowerCase().includes(q.trim().toLowerCase())) return false;
    if (filter === "attention") return r.risk === "escalated" || r.risk === "missed";
    if (filter === "waiting") return r.risk === "pending";
    if (filter === "safe") return r.risk === "safe";
    return true;
  });
  const chosen = roster.find((r) => r.id === sel) ?? null;

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">{c.title}</h2>
          <p className="text-sm opacity-70">{c.sub}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            role="switch"
            aria-checked={demo}
            onClick={onToggleDemo}
            className={`${glass} flex items-center gap-2 px-3 py-1.5 text-xs font-semibold`}
          >
            <span className={`relative h-5 w-9 rounded-full transition ${demo ? "bg-indigo-600" : "bg-slate-400/50"}`}>
              <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${demo ? "left-[18px]" : "left-0.5"}`} />
            </span>
            {c.demoLabel}
          </button>
          <button onClick={onRefresh} className={`${glass} px-3 py-1.5 text-xs font-semibold`}>
            ↻ {t.refresh}
          </button>
        </div>
      </div>

      <p className="rounded-2xl border border-indigo-500/30 bg-indigo-500/10 px-4 py-2.5 text-xs leading-relaxed">
        {demo ? c.demoOnNote : c.demoOffNote}
      </p>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <Kpi label={c.kPeople} value={sum.total} tone="text-indigo-600 dark:text-indigo-300" />
        <Kpi label={c.kChecked} value={`${sum.in}/${sum.total}`} tone="text-emerald-600 dark:text-emerald-300" />
        <Kpi label={c.kMissed} value={sum.missed} tone="text-rose-600 dark:text-rose-300" />
        <Kpi label={c.kWaiting} value={pending.length} tone="text-amber-600 dark:text-amber-300" />
        <Kpi label={c.kEmergency} value={out.emergencyApproved} tone="text-fuchsia-600 dark:text-fuchsia-300" />
      </div>

      {errorBlock}
      {loading && loadingBlock}

      {!loading && (
        <>
          {/* approval queue (real requests) */}
          <div>
            <h3 className="mb-3 font-semibold">{t.attention}</h3>
            {pending.length === 0 ? (
              <div className={`${glass} p-8 text-center`}>
                <p className="text-4xl">☀️</p>
                <p className="mt-2 text-sm opacity-70">{t.noAttention}</p>
              </div>
            ) : (
              <div className="grid items-start gap-4 lg:grid-cols-2">
                {pending.map((e) => (
                  <EscalationCard key={e.escalation_id} e={e} t={t} busy={busy} onApprove={onApprove} />
                ))}
              </div>
            )}
          </div>

          {/* insights */}
          <div>
            <h3 className="mb-3 font-semibold">{c.insights}</h3>
            <div className="grid gap-4 lg:grid-cols-3">
              <Panel title={c.todayTitle}>
                <div className="flex items-center gap-5">
                  <Donut
                    parts={[
                      { n: sum.in, stroke: "stroke-emerald-500" },
                      { n: sum.pending, stroke: "stroke-amber-500" },
                      { n: sum.missed, stroke: "stroke-rose-500" },
                      { n: sum.unknown, stroke: "stroke-slate-400" },
                    ]}
                  />
                  <ul className="space-y-1.5 text-sm">
                    {[
                      { l: c.lIn, n: sum.in, d: "bg-emerald-500" },
                      { l: c.lPending, n: sum.pending, d: "bg-amber-500" },
                      { l: c.lMissed, n: sum.missed, d: "bg-rose-500" },
                      { l: c.lUnknown, n: sum.unknown, d: "bg-slate-400" },
                    ]
                      .filter((x) => x.n > 0)
                      .map((x) => (
                        <li key={x.l} className="flex items-center gap-2">
                          <span className={`h-2.5 w-2.5 rounded-full ${x.d}`} />
                          <span className="tabular-nums font-semibold">{x.n}</span>
                          <span className="opacity-70">{x.l}</span>
                        </li>
                      ))}
                  </ul>
                </div>
              </Panel>

              <Panel title={c.rateTitle} sub={c.rateSub} className="lg:col-span-2">
                {rates ? (
                  <>
                    <div className="flex h-32 items-end gap-1.5" role="img" aria-label={c.rateTitle}>
                      {rates.map((d, i) => (
                        <div key={i} className="flex h-full flex-1 flex-col justify-end" title={`${d.pct}%`}>
                          <span className="mb-0.5 text-center text-[9px] tabular-nums opacity-60">{d.pct}</span>
                          <div
                            className={`rounded-t-lg ${
                              d.partial
                                ? "border-2 border-dashed border-indigo-500/60 bg-indigo-500/20"
                                : "bg-linear-to-t from-indigo-600 to-sky-400"
                            }`}
                            style={{ height: `${Math.max(d.pct, 3)}%` }}
                          />
                        </div>
                      ))}
                    </div>
                    <div className="mt-1.5 flex justify-between text-[10px] opacity-55">
                      <span>{c.rateStart}</span>
                      <span>{c.rateEnd}</span>
                    </div>
                    {worst && (
                      <p className="mt-2 text-xs opacity-75">
                        {c.lowest}: <span className="font-semibold">{worst.name}</span> ({worst.missedDays})
                      </p>
                    )}
                  </>
                ) : (
                  <p className="py-8 text-center text-sm opacity-60">{c.noHistory}</p>
                )}
              </Panel>

              <Panel title={c.policyTitle} sub={c.policySub} className="lg:col-span-2">
                {pol.length === 0 ? (
                  <p className="py-6 text-center text-sm opacity-60">{c.noPolicy}</p>
                ) : (
                  <ul className="space-y-2">
                    {pol.map((p) => (
                      <li key={p.id} className="grid grid-cols-[minmax(0,8.5rem)_1fr_1.5rem] items-center gap-3 text-xs sm:grid-cols-[15rem_1fr_2rem]">
                        <code className="break-all font-mono sm:truncate sm:break-normal" title={t.pol[p.id] ?? p.id}>
                          {p.id}
                        </code>
                        <div className="h-3 rounded-full bg-slate-400/20">
                          <div
                            className={`h-3 rounded-full ${p.deny ? "bg-rose-500" : "bg-emerald-500"}`}
                            style={{ width: `${(p.n / polMax) * 100}%` }}
                          />
                        </div>
                        <span className="text-right font-semibold tabular-nums">{p.n}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>

              <Panel title={c.outTitle}>
                <div className="grid grid-cols-3 gap-2 text-center">
                  {[
                    { l: c.oAwaiting, n: out.pending, tone: "text-amber-600 dark:text-amber-300" },
                    { l: c.oApproved, n: out.approved, tone: "text-emerald-600 dark:text-emerald-300" },
                    { l: c.oBlocked, n: out.blocked, tone: "text-rose-600 dark:text-rose-300" },
                  ].map((s) => (
                    <div key={s.l} className="rounded-2xl bg-white/30 p-2 dark:bg-white/[0.04]">
                      <p className={`text-xl font-bold tabular-nums ${s.tone}`}>{s.n}</p>
                      <p className="text-[10px] opacity-65">{s.l}</p>
                    </div>
                  ))}
                </div>
                <dl className="mt-3 space-y-1.5 text-xs">
                  <div className="flex justify-between gap-2">
                    <dt className="opacity-70">{c.oMedian}</dt>
                    <dd className="font-semibold tabular-nums">{fmtDuration(out.medianSec)}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="opacity-70">{t.emOkTag}</dt>
                    <dd className="font-semibold tabular-nums">{out.emergencyApproved}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="opacity-70">{c.oEmHeld}</dt>
                    <dd className="font-semibold tabular-nums">{out.emergencyHeld}</dd>
                  </div>
                </dl>
              </Panel>
            </div>
          </div>

          {/* people */}
          <div>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-semibold">{c.peopleTitle}</h3>
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={c.search}
                aria-label={c.search}
                className={`${glass} w-full px-4 py-2 text-sm outline-none placeholder:opacity-50 focus:ring-2 focus:ring-indigo-500/50 sm:w-60`}
              />
            </div>
            <div className="mb-4 flex flex-wrap gap-2">
              {(
                [
                  ["all", c.fAll],
                  ["attention", c.fAttention],
                  ["waiting", c.fWaiting],
                  ["safe", c.fSafe],
                ] as [Filter, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setFilter(id)}
                  aria-pressed={filter === id}
                  className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${
                    filter === id ? "bg-linear-to-br from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-600/30" : `${glass} opacity-80`
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {shown.length === 0 ? (
              <div className={`${glass} p-8 text-center text-sm opacity-70`}>{c.noPeople}</div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {shown.map((r) => (
                  <button
                    key={r.id}
                    onClick={() => setSel(sel === r.id ? null : r.id)}
                    aria-pressed={sel === r.id}
                    className={`${glass} anim-rise p-4 text-left ${sel === r.id ? "ring-2 ring-indigo-500/70" : "hover:brightness-105"}`}
                  >
                    <div className="flex items-start gap-3">
                      <Avatar name={r.name} tone={RISK_TONE[r.risk]} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{r.name}</p>
                        <p className="truncate text-xs opacity-65">
                          {[r.age ? `${r.age} ${c.yrs}` : "", r.place].filter(Boolean).join(" · ")}
                        </p>
                      </div>
                      <span className="rounded-full bg-slate-500/15 px-2 py-0.5 text-[10px] font-semibold opacity-80">
                        {r.live ? c.liveTag : c.demoTag}
                      </span>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ${RISK_PILL[r.risk]}`}>{riskLabel(r, c)}</span>
                      {r.cases.length > 0 && (
                        <span className="text-[11px] opacity-65">{c.requestsN(r.cases.length)}</span>
                      )}
                    </div>
                    {r.history.length > 0 && (
                      <div className="mt-3 flex items-center justify-between gap-2">
                        <Dots r={r} c={c} />
                        <span className="text-[11px] opacity-65">
                          {r.streak} {c.streak}
                        </span>
                      </div>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* person detail */}
          {chosen && (
            <section className={`${glass} anim-rise space-y-4 p-5`} aria-label={c.detailTitle}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Avatar name={chosen.name} tone={RISK_TONE[chosen.risk]} />
                  <div>
                    <h3 className="font-semibold">{chosen.name}</h3>
                    <p className="text-xs opacity-65">
                      {riskLabel(chosen, c)}
                      {chosen.rate !== null ? ` · ${c.rateLine(chosen.rate)}` : ""}
                    </p>
                  </div>
                </div>
                <button onClick={() => setSel(null)} className={`${glass} px-3 py-1 text-xs font-semibold`}>
                  {c.close}
                </button>
              </div>

              {chosen.history.length > 0 && <Dots r={chosen} c={c} />}

              {chosen.contacts.length > 0 && (
                <div>
                  <p className="mb-2 text-sm font-semibold">{c.contactsTitle}</p>
                  <div className="space-y-2">
                    {chosen.contacts.map((k) => (
                      <div key={k.name} className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/30 bg-white/40 p-3 dark:border-white/10 dark:bg-white/[0.04]">
                        <Avatar name={k.name} tone={k.role === "coordinator" ? "bg-violet-500" : "bg-sky-500"} />
                        <div className="flex-1">
                          <p className="font-medium">{k.name}</p>
                          <p className="text-xs opacity-65">{k.role === "coordinator" ? t.coordRole : t.roles.neighbour}</p>
                        </div>
                        {k.consented ? (
                          <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-500/40 dark:text-emerald-300">
                            ✓ {c.agreed}
                          </span>
                        ) : (
                          <span className="rounded-full bg-rose-500/15 px-2.5 py-1 text-[11px] font-semibold text-rose-700 ring-1 ring-rose-500/40 dark:text-rose-300">
                            ✕ {c.noConsent}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <p className="mb-2 text-sm font-semibold">{c.casesTitle}</p>
                {chosen.pending.length > 0 && <p className="mb-2 text-xs text-amber-700 dark:text-amber-300">{c.awaitingAbove(chosen.pending.length)}</p>}
                {chosen.cases.length === chosen.pending.length ? (
                  <p className="text-sm opacity-65">{c.noCases}</p>
                ) : (
                  <div className="grid items-start gap-4 lg:grid-cols-2">
                    {chosen.cases
                      .filter((e) => !needsAttention(e))
                      .map((e) => (
                        <EscalationCard key={e.escalation_id} e={e} t={t} busy={busy} onApprove={onApprove} collapsible defaultOpen={false} />
                      ))}
                  </div>
                )}
              </div>
            </section>
          )}

          {handled.length > 0 && (
            <div>
              <h3 className="mb-3 font-semibold">{c.recent}</h3>
              <div className="grid items-start gap-4 lg:grid-cols-2">
                {handled.slice(0, 4).map((e) => (
                  <EscalationCard key={e.escalation_id} e={e} t={t} busy={busy} onApprove={onApprove} collapsible defaultOpen={false} />
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}