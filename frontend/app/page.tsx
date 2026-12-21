"use client";

import { useCallback, useEffect, useState } from "react";
import { HomeHero, Logo } from "./art";
import { DICT } from "./i18n";
import { btn, call, emergencyApproved, glass, needsAttention, POLICY_ORDER } from "./lib";
import type { Escalation, Lang, Tab } from "./lib";
import { Avatar, EscalationCard } from "./parts";
import Story from "./story";

type Filter = "all" | "pending" | "approved" | "emergency";

export default function Home() {
  const [lang, setLang] = useState<Lang>("en");
  const [dark, setDark] = useState(true);
  const [tab, setTab] = useState<Tab>("home");
  const [items, setItems] = useState<Escalation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState("");
  const [checkedIn, setCheckedIn] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");

  const t = DICT[lang];

  useEffect(() => {
    try {
      const l = localStorage.getItem("aw-lang");
      if (l === "hi" || l === "en") setLang(l);
      const th = localStorage.getItem("aw-theme");
      if (th) setDark(th === "dark");
    } catch {}
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    try {
      localStorage.setItem("aw-theme", dark ? "dark" : "light");
    } catch {}
  }, [dark]);
  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem("aw-lang", lang);
    } catch {}
  }, [lang]);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(""), 3500);
    return () => clearTimeout(id);
  }, [toast]);

  const refresh = useCallback(async (): Promise<Escalation[]> => {
    try {
      const data = await call("/escalations");
      const list: Escalation[] = data.escalations ?? [];
      setItems(list);
      setError("");
      return list;
    } catch (e) {
      setError(String(e));
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    const id = setInterval(() => {
      if (!busy && document.visibilityState === "visible") refresh();
    }, 10000);
    return () => clearInterval(id);
  }, [busy, refresh]);

  async function checkin() {
    setBusy("checkin");
    try {
      await call("/checkin", { elder_id: "ramesh" });
      setCheckedIn(true);
      setToast(t.tCheckin);
    } catch (e) {
      setToast(String(e));
    } finally {
      setBusy(null);
    }
  }

  async function approve(id: string, emergency: boolean) {
    setBusy(id);
    try {
      await call("/approve", { escalation_id: id, approve_emergency: emergency });
      await refresh();
      setToast(emergency ? t.tEmergency : t.tApproved);
    } catch (e) {
      setToast(String(e));
    } finally {
      setBusy(null);
    }
  }

  const pending = items.filter(needsAttention);
  const handled = items.filter((e) => !needsAttention(e));
  const allowN = items.reduce((n, e) => n + e.steps.filter((s) => s.allowed).length, 0);
  const denyN = items.reduce((n, e) => n + e.steps.filter((s) => !s.allowed).length, 0);
  const filtered = items.filter((e) => {
    if (filter === "pending") return needsAttention(e);
    if (filter === "approved") return e.status === "APPROVED";
    if (filter === "emergency") return emergencyApproved(e);
    return true;
  });

  const tabs: { id: Tab; icon: string }[] = [
    { id: "home", icon: "💚" },
    { id: "story", icon: "🎬" },
    { id: "flow", icon: "🧭" },
    { id: "coord", icon: "🧑‍⚕️" },
    { id: "history", icon: "🗂️" },
  ];

  const loadingBlock = (
    <div className="grid gap-4 lg:grid-cols-2">
      {[0, 1].map((i) => (
        <div key={i} className={`${glass} space-y-3 p-4`}>
          <div className="skeleton h-5 w-1/2 rounded-lg" />
          <div className="skeleton h-16 rounded-xl" />
        </div>
      ))}
    </div>
  );
  const errorBlock = error && (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
      <span>{t.loadFail}</span>
      <button onClick={refresh} className="rounded-lg bg-rose-600 px-3 py-1 font-semibold text-white">
        {t.retry}
      </button>
    </div>
  );

  return (
    <main className="relative min-h-screen overflow-hidden bg-linear-to-br from-sky-100 via-indigo-100 to-fuchsia-100 text-slate-900 dark:from-slate-950 dark:via-indigo-950 dark:to-slate-900 dark:text-slate-100">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="blob absolute -left-24 top-10 h-80 w-80 rounded-full bg-indigo-400/30 blur-3xl dark:bg-indigo-500/25" />
        <div className="blob absolute right-0 top-1/3 h-96 w-96 rounded-full bg-sky-400/30 blur-3xl dark:bg-cyan-500/15" style={{ animationDelay: "-7s" }} />
        <div className="blob absolute bottom-0 left-1/3 h-80 w-80 rounded-full bg-fuchsia-400/25 blur-3xl dark:bg-fuchsia-600/15" style={{ animationDelay: "-13s" }} />
      </div>

      <div className="relative z-10 mx-auto max-w-6xl px-4">
        {/* header */}
        <header className="flex items-center justify-between gap-3 py-4">
          <div className="flex items-center gap-3">
            <Logo />
            <div>
              <h1 className="bg-linear-to-r from-indigo-600 via-sky-600 to-fuchsia-600 bg-clip-text text-xl font-extrabold tracking-tight text-transparent dark:from-indigo-300 dark:via-sky-300 dark:to-fuchsia-300 sm:text-2xl">
                Angeethi Watch
              </h1>
              <p className="hidden text-[11px] opacity-65 sm:block">{t.tagline}</p>
            </div>
          </div>

          <nav aria-label="Main" className="hidden gap-1 lg:flex">
            {tabs.map((x) => (
              <button
                key={x.id}
                onClick={() => setTab(x.id)}
                aria-current={tab === x.id ? "page" : undefined}
                className={`rounded-2xl px-4 py-2 text-sm font-semibold transition ${
                  tab === x.id
                    ? "bg-linear-to-br from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-600/30"
                    : "opacity-70 hover:bg-white/40 hover:opacity-100 dark:hover:bg-white/10"
                }`}
              >
                {x.icon} {t.nav[x.id]}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2 text-xs font-semibold">
            <button onClick={() => setLang(lang === "en" ? "hi" : "en")} aria-label="Switch language" className={`${glass} px-3 py-1.5`}>
              {lang === "en" ? "हिं" : "EN"}
            </button>
            <button onClick={() => setDark(!dark)} aria-label="Toggle light or dark theme" className={`${glass} px-3 py-1.5`}>
              {dark ? "☀️" : "🌙"}
            </button>
          </div>
        </header>

        <div key={tab} className="anim-rise pb-28 lg:pb-12">
          {/* ---------- HOME (elderly view) ---------- */}
          {tab === "home" && (
            <section className="grid gap-5 lg:grid-cols-2">
              <div className={`${glass} overflow-hidden`}>
                <div className="h-40 sm:h-60">
                  <HomeHero />
                </div>
                <div className="p-5 text-center">
                  <p className="text-lg opacity-80">{t.hello}</p>
                  <h2 className="mt-1 text-3xl font-bold">{t.ask}</h2>
                </div>
              </div>

              <div className="space-y-5">
                <div className={`${glass} flex flex-col items-center p-6 text-center`}>
                  <div className="flex h-56 items-center justify-center">
                    {checkedIn ? (
                      <div className="anim-pop flex h-48 w-48 items-center justify-center rounded-full bg-linear-to-br from-emerald-500 to-teal-400 text-7xl text-white shadow-2xl shadow-emerald-500/40">
                        ✓
                      </div>
                    ) : (
                      <button
                        onClick={checkin}
                        disabled={!!busy}
                        aria-label={t.fine}
                        className="pulse-ring h-48 w-48 rounded-full bg-linear-to-br from-emerald-600 to-teal-500 text-3xl font-extrabold text-white shadow-2xl shadow-emerald-600/40 transition active:scale-95 disabled:opacity-60"
                      >
                        {busy === "checkin" ? t.sending : t.fine}
                      </button>
                    )}
                  </div>
                  {checkedIn ? (
                    <p className="anim-rise text-lg font-medium text-emerald-700 dark:text-emerald-300">{t.thanks}</p>
                  ) : (
                    <p className="max-w-sm text-sm leading-relaxed opacity-70">{t.hint}</p>
                  )}
                </div>

                <div className={`${glass} p-5`}>
                  <h3 className="font-semibold">{t.contactsTitle}</h3>
                  <p className="mb-3 text-xs opacity-65">{t.contactsSub}</p>
                  <div className="space-y-2">
                    {[
                      { n: "Anil", r: t.neighbourRole, tone: "bg-sky-500" },
                      { n: "Meena", r: t.coordRole, tone: "bg-violet-500" },
                    ].map((c) => (
                      <div key={c.n} className="flex items-center gap-3 rounded-2xl border border-white/30 bg-white/40 p-3 dark:border-white/10 dark:bg-white/4">
                        <Avatar name={c.n} tone={c.tone} />
                        <div className="flex-1">
                          <p className="font-medium">{c.n}</p>
                          <p className="text-xs opacity-65">{c.r}</p>
                        </div>
                        <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-500/40 dark:text-emerald-300">
                          ✓ {t.agreed}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* ---------- STORY ---------- */}
          {tab === "story" && <Story t={t} refresh={refresh} notify={setToast} goHistory={() => setTab("history")} />}

          {/* ---------- FLOW ---------- */}
          {tab === "flow" && (
            <section>
              <h2 className="text-2xl font-bold">{t.flowTitle}</h2>
              <p className="mb-5 text-sm opacity-70">{t.flowSub}</p>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {t.steps.map((s, i) => (
                  <div key={s.t} className={`${glass} anim-rise flex gap-3 p-4`} style={{ animationDelay: `${i * 90}ms` }}>
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-indigo-600 to-violet-600 font-bold text-white shadow-lg shadow-indigo-600/40">
                      {i + 1}
                    </span>
                    <div>
                      <p className="font-semibold">{s.t}</p>
                      <p className="mt-0.5 text-sm opacity-75">{s.d}</p>
                    </div>
                  </div>
                ))}
              </div>

              <h3 className="mb-3 mt-8 font-semibold">{t.polTitle}</h3>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {POLICY_ORDER.map((p, i) => (
                  <div key={p} className={`${glass} anim-rise p-4`} style={{ animationDelay: `${500 + i * 70}ms` }}>
                    <code
                      className={`rounded-md px-2 py-0.5 font-mono text-[11px] ${
                        p.startsWith("forbid")
                          ? "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                          : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      }`}
                    >
                      {p}
                    </code>
                    <p className="mt-2 text-sm opacity-80">{t.pol[p]}</p>
                  </div>
                ))}
              </div>

              <div className="mt-6 flex flex-col items-center gap-2">
                <button onClick={() => setTab("story")} className={`${btn} bg-linear-to-r from-indigo-600 to-violet-600 px-8 py-4`}>
                  🎬 {t.tryDemo} →
                </button>
                <p className="text-center text-[11px] opacity-60">{t.simNote}</p>
              </div>
            </section>
          )}

          {/* ---------- COORDINATOR DESK ---------- */}
          {tab === "coord" && (
            <section className="space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold">{t.coordTitle}</h2>
                <button onClick={refresh} className={`${glass} px-3 py-1.5 text-xs font-semibold`}>
                  ↻ {t.refresh}
                </button>
              </div>

              <div className="grid grid-cols-3 gap-3">
                {[
                  { l: t.waitingLbl, v: pending.length, c: "text-amber-600 dark:text-amber-300" },
                  { l: t.handledLbl, v: handled.length, c: "text-emerald-600 dark:text-emerald-300" },
                  { l: t.totalLbl, v: items.length, c: "text-indigo-600 dark:text-indigo-300" },
                ].map((s) => (
                  <div key={s.l} className={`${glass} px-4 py-3`}>
                    <p className={`text-2xl font-bold tabular-nums ${s.c}`}>{s.v}</p>
                    <p className="text-xs opacity-65">{s.l}</p>
                  </div>
                ))}
              </div>

              {errorBlock}
              {loading && loadingBlock}

              {!loading && (
                <>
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
                          <EscalationCard key={e.escalation_id} e={e} t={t} busy={busy} onApprove={approve} />
                        ))}
                      </div>
                    )}
                  </div>

                  {handled.length > 0 && (
                    <div>
                      <h3 className="mb-3 font-semibold">{t.recent}</h3>
                      <div className="grid items-start gap-4 lg:grid-cols-2">
                        {handled.slice(0, 4).map((e) => (
                          <EscalationCard key={e.escalation_id} e={e} t={t} busy={busy} onApprove={approve} collapsible defaultOpen={false} />
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </section>
          )}

          {/* ---------- HISTORY ---------- */}
          {tab === "history" && (
            <section className="space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-bold">{t.histTitle}</h2>
                  <p className="text-sm opacity-70">{t.histSub}</p>
                </div>
                <button onClick={refresh} className={`${glass} shrink-0 px-3 py-1.5 text-xs font-semibold`}>
                  ↻ {t.refresh}
                </button>
              </div>

              <div className="grid grid-cols-3 gap-3">
                {[
                  { l: t.totalLbl, v: items.length, c: "text-indigo-600 dark:text-indigo-300" },
                  { l: t.statAllow, v: allowN, c: "text-emerald-600 dark:text-emerald-300" },
                  { l: t.statDeny, v: denyN, c: "text-rose-600 dark:text-rose-300" },
                ].map((s) => (
                  <div key={s.l} className={`${glass} px-4 py-3`}>
                    <p className={`text-2xl font-bold tabular-nums ${s.c}`}>{s.v}</p>
                    <p className="text-xs opacity-65">{s.l}</p>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ["all", t.fAll],
                    ["pending", t.fPending],
                    ["approved", t.fApproved],
                    ["emergency", t.fEmergency],
                  ] as [Filter, string][]
                ).map(([id, label]) => (
                  <button
                    key={id}
                    onClick={() => setFilter(id)}
                    aria-pressed={filter === id}
                    className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${
                      filter === id
                        ? "bg-linear-to-br from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-600/30"
                        : `${glass} opacity-80`
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {errorBlock}
              {loading && loadingBlock}
              {!loading && !error && filtered.length === 0 && (
                <div className={`${glass} p-10 text-center`}>
                  <p className="text-4xl">❄️</p>
                  <p className="mt-2 text-sm opacity-70">{t.empty}</p>
                </div>
              )}
              <div className="grid items-start gap-4 lg:grid-cols-2">
                {filtered.map((e) => (
                  <EscalationCard key={e.escalation_id} e={e} t={t} busy={busy} onApprove={approve} collapsible defaultOpen={false} />
                ))}
              </div>
            </section>
          )}
        </div>
      </div>

      {/* bottom nav (phones and tablets) */}
      <nav
        aria-label="Main"
        className="fixed bottom-3 left-1/2 z-20 w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 lg:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className={`${glass} grid grid-cols-5 gap-1 p-1.5`}>
          {tabs.map((x) => (
            <button
              key={x.id}
              onClick={() => setTab(x.id)}
              aria-label={t.nav[x.id]}
              aria-current={tab === x.id ? "page" : undefined}
              className={`flex flex-col items-center gap-0.5 rounded-2xl py-2 text-[10px] font-semibold transition duration-300 ${
                tab === x.id
                  ? "bg-linear-to-br from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-600/30"
                  : "opacity-70 hover:opacity-100"
              }`}
            >
              <span className="text-lg leading-none">{x.icon}</span>
              <span className="max-w-full truncate px-0.5">{t.nav[x.id]}</span>
            </button>
          ))}
        </div>
      </nav>

      {toast && (
        <div role="status" className={`${glass} anim-toast fixed bottom-28 left-1/2 z-30 max-w-[90vw] -translate-x-1/2 px-5 py-3 text-center text-sm font-medium lg:bottom-8`}>
          {toast}
        </div>
      )}
    </main>
  );
}