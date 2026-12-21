"use client";

import { useCallback, useEffect, useState } from "react";

const API = (
  process.env.NEXT_PUBLIC_API_URL ||
  "https://c2f1witjj2.execute-api.ap-south-1.amazonaws.com"
)
  .trim()
  .replace(/\/+$/, "");

type Step = {
  role: string;
  action: string;
  contact: { id: string; role: string; consented: boolean };
  message_hi: string;
  allowed: boolean;
  policy_ids: string[];
  explanation: string;
  delivery: string;
};
type Escalation = {
  escalation_id: string;
  elder_name: string;
  created_at: string;
  status: string;
  agent_source: string;
  context: { quiet_hours: boolean; cold_wave_active: boolean };
  steps: Step[];
  delivery_log: { role: string; contact_id: string; at: string; mode: string }[];
};

const ROLE_LABEL: Record<string, string> = {
  neighbour: "Neighbour",
  coordinator: "Coordinator",
  emergency: "Emergency services",
};
const ROLE_ICON: Record<string, string> = {
  neighbour: "🏠",
  coordinator: "🧑‍⚕️",
  emergency: "🚨",
};
const STATUS_STYLE: Record<string, string> = {
  PENDING_APPROVAL: "bg-amber-500/15 text-amber-700 ring-amber-500/40 dark:text-amber-300",
  APPROVED: "bg-emerald-500/15 text-emerald-700 ring-emerald-500/40 dark:text-emerald-300",
  BLOCKED: "bg-rose-500/15 text-rose-700 ring-rose-500/40 dark:text-rose-300",
};

async function call(path: string, body?: object) {
  const res = await fetch(`${API}${path}`, {
    method: body ? "POST" : "GET",
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`${path} failed (${res.status})`);
  return res.json();
}

const glass =
  "rounded-3xl border backdrop-blur-xl shadow-xl transition duration-300 " +
  "border-white/50 bg-white/55 shadow-indigo-900/5 " +
  "dark:border-white/10 dark:bg-white/[0.06] dark:shadow-black/30";

const btn =
  "rounded-xl font-semibold text-white shadow-lg transition duration-200 " +
  "hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0 active:scale-[0.98] " +
  "disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0";

export default function Home() {
  const [dark, setDark] = useState(true);
  const [items, setItems] = useState<Escalation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [quiet, setQuiet] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState("");

  useEffect(() => {
    try {
      const t = localStorage.getItem("aw-theme");
      if (t) setDark(t === "dark");
    } catch {}
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    try {
      localStorage.setItem("aw-theme", dark ? "dark" : "light");
    } catch {}
  }, [dark]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const refresh = useCallback(async () => {
    try {
      const data = await call("/escalations");
      setItems(data.escalations ?? []);
      setError("");
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Auto-refresh every 10s, paused while a request is running or the tab is hidden.
  useEffect(() => {
    const id = setInterval(() => {
      if (!busy && document.visibilityState === "visible") refresh();
    }, 10000);
    return () => clearInterval(id);
  }, [busy, refresh]);

  async function run(label: string, path: string, body: object, note: string) {
    setBusy(label);
    try {
      await call(path, body);
      setToast(note);
      await refresh();
    } catch (e) {
      setToast(String(e));
    } finally {
      setBusy(null);
    }
  }

  const allowedCount = items.reduce((n, e) => n + e.steps.filter((s) => s.allowed).length, 0);
  const deniedCount = items.reduce((n, e) => n + e.steps.filter((s) => !s.allowed).length, 0);

  return (
    <main className="relative min-h-screen overflow-hidden bg-gradient-to-br from-sky-100 via-indigo-100 to-fuchsia-100 text-slate-900 dark:from-slate-950 dark:via-indigo-950 dark:to-slate-900 dark:text-slate-100">
      {/* animated background glow */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-0">
        <div className="blob absolute -left-24 top-10 h-96 w-96 rounded-full bg-indigo-400/30 blur-3xl dark:bg-indigo-500/25" />
        <div
          className="blob absolute right-0 top-1/3 h-[28rem] w-[28rem] rounded-full bg-sky-400/30 blur-3xl dark:bg-cyan-500/15"
          style={{ animationDelay: "-7s" }}
        />
        <div
          className="blob absolute bottom-0 left-1/3 h-96 w-96 rounded-full bg-fuchsia-400/25 blur-3xl dark:bg-fuchsia-600/15"
          style={{ animationDelay: "-13s" }}
        />
      </div>

      <div className="relative z-10 mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {/* header */}
        <header className="anim-rise mb-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="bg-gradient-to-r from-indigo-600 via-sky-600 to-fuchsia-600 bg-clip-text text-4xl font-extrabold tracking-tight text-transparent dark:from-indigo-300 dark:via-sky-300 dark:to-fuchsia-300">
              Angeethi Watch
            </h1>
            <p className="mt-1 max-w-xl text-sm opacity-75">
              Consent-scoped cold-wave welfare checks. The agent proposes, Cedar decides, a human approves.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="rounded-full bg-amber-500/15 px-3 py-1.5 font-medium text-amber-700 ring-1 ring-amber-500/40 dark:text-amber-300">
              Delivery: dry run
            </span>
            <button
              onClick={() => setDark(!dark)}
              className={`${glass} px-4 py-1.5 font-medium hover:-translate-y-0.5`}
              aria-label="Toggle light or dark theme"
            >
              {dark ? "☀️ Light" : "🌙 Dark"}
            </button>
          </div>
        </header>

        {/* stats */}
        <div className="anim-rise mb-6 grid grid-cols-3 gap-3" style={{ animationDelay: "80ms" }}>
          {[
            { label: "Escalations", value: items.length, tone: "text-indigo-600 dark:text-indigo-300" },
            { label: "Cedar ALLOW", value: allowedCount, tone: "text-emerald-600 dark:text-emerald-300" },
            { label: "Cedar DENY", value: deniedCount, tone: "text-rose-600 dark:text-rose-300" },
          ].map((s) => (
            <div key={s.label} className={`${glass} px-4 py-3 hover:-translate-y-0.5`}>
              <p className={`text-2xl font-bold tabular-nums ${s.tone}`}>{s.value}</p>
              <p className="text-xs opacity-65">{s.label}</p>
            </div>
          ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
          {/* left column */}
          <aside className="space-y-6">
            <section className={`${glass} anim-rise p-5`} style={{ animationDelay: "140ms" }}>
              <h2 className="mb-1 font-semibold">Elder view</h2>
              <p className="mb-4 text-xs opacity-70">Ramesh-ji, 74, lives alone. One big button.</p>
              <button
                disabled={!!busy}
                aria-label="I am fine, check in"
                onClick={() =>
                  run("checkin", "/checkin", { elder_id: "ramesh" }, "Check-in recorded. Missed count reset.")
                }
                className={`${btn} pulse-ring w-full bg-gradient-to-r from-emerald-600 to-teal-500 py-5 text-2xl`}
              >
                {busy === "checkin" ? "…" : "मैं ठीक हूँ"}
              </button>
            </section>

            <section className={`${glass} anim-rise p-5`} style={{ animationDelay: "200ms" }}>
              <h2 className="mb-1 font-semibold">Simulate a cold wave</h2>
              <p className="mb-4 text-xs opacity-70">
                Fires the escalate Lambda as if Ramesh-ji missed his check-in during a cold wave.
              </p>
              <label className="mb-4 flex cursor-pointer items-center gap-3 rounded-xl border border-white/30 bg-white/30 px-3 py-2 text-sm dark:border-white/10 dark:bg-white/5">
                <input
                  type="checkbox"
                  checked={quiet}
                  onChange={(e) => setQuiet(e.target.checked)}
                  className="h-4 w-4 accent-indigo-600"
                />
                <span>
                  Quiet hours <code className="rounded bg-slate-500/20 px-1.5 py-0.5 text-[11px]">forbid-quiet-hours</code>
                </span>
              </label>
              <button
                disabled={!!busy}
                aria-label="Trigger a missed check-in during a cold wave"
                onClick={() =>
                  run("trigger", "/trigger", { elder_id: "ramesh", quiet_hours: quiet }, "Escalation created. Cedar checked every step.")
                }
                className={`${btn} w-full bg-gradient-to-r from-indigo-600 to-violet-600 py-3.5`}
              >
                {busy === "trigger" ? "Running…" : "Missed check-in + cold wave"}
              </button>
            </section>

            <section className={`${glass} anim-rise p-5 text-xs leading-relaxed opacity-80`} style={{ animationDelay: "260ms" }}>
              The agent only drafts. Every step passes through Cedar. In this demo the agent uses a fixed stub plan,
              delivery is a dry run, and the cold wave is a flag.
            </section>
          </aside>

          {/* escalations */}
          <section className="space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold">Escalations</h2>
              <button
                onClick={refresh}
                aria-label="Refresh escalations"
                className={`${glass} px-4 py-1.5 text-sm font-medium hover:-translate-y-0.5`}
              >
                ↻ Refresh
              </button>
            </div>

            {error && (
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
                <span>Could not load escalations. {error}</span>
                <button onClick={refresh} className="rounded-lg bg-rose-600 px-3 py-1 font-semibold text-white">
                  Retry
                </button>
              </div>
            )}

            {loading && (
              <div className="space-y-4">
                {[0, 1].map((i) => (
                  <div key={i} className={`${glass} space-y-3 p-5`}>
                    <div className="skeleton h-5 w-1/3 rounded-lg" />
                    <div className="skeleton h-16 w-full rounded-xl" />
                    <div className="skeleton h-16 w-full rounded-xl" />
                  </div>
                ))}
              </div>
            )}

            {!loading && !error && items.length === 0 && (
              <div className={`${glass} p-10 text-center`}>
                <p className="text-4xl">❄️</p>
                <p className="mt-2 font-medium">No escalations yet</p>
                <p className="text-sm opacity-70">Trigger a missed check-in on the left.</p>
              </div>
            )}

            {items.map((e, idx) => {
              const emergency = e.steps.find((s) => s.role === "emergency");
              const canApprove = e.status === "PENDING_APPROVAL";
              const canApproveEmergency = e.status === "APPROVED" && emergency?.delivery === "BLOCKED";
              return (
                <article
                  key={e.escalation_id}
                  className={`${glass} anim-rise p-5 hover:-translate-y-0.5`}
                  style={{ animationDelay: `${Math.min(idx, 5) * 70}ms` }}
                >
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-lg font-semibold">{e.elder_name}: missed check-in</h3>
                      <p className="text-xs opacity-60">
                        {new Date(e.created_at).toLocaleString()} · agent: {e.agent_source}
                        {e.context.quiet_hours ? " · quiet hours" : ""}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 ${
                        STATUS_STYLE[e.status] ?? "bg-slate-500/15 ring-slate-500/30"
                      }`}
                    >
                      {e.status.replace("_", " ")}
                    </span>
                  </div>

                  {/* timeline */}
                  <ol className="relative space-y-3 pl-9 before:absolute before:bottom-4 before:left-[15px] before:top-4 before:w-px before:bg-gradient-to-b before:from-indigo-400/60 before:to-fuchsia-400/20">
                    {e.steps.map((s) => (
                      <li
                        key={s.role}
                        className="relative rounded-2xl border border-white/30 bg-white/40 p-3.5 transition hover:bg-white/60 dark:border-white/10 dark:bg-white/[0.04] dark:hover:bg-white/[0.08]"
                      >
                        <span
                          className={`absolute -left-9 top-3 flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold text-white shadow-lg ${
                            s.allowed
                              ? "bg-emerald-500 shadow-emerald-500/50"
                              : "bg-rose-500 shadow-rose-500/50"
                          }`}
                          aria-hidden
                        >
                          {s.allowed ? "✓" : "✕"}
                        </span>

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-medium">
                            {ROLE_ICON[s.role] ?? "•"} {ROLE_LABEL[s.role] ?? s.role}{" "}
                            <span className="text-sm opacity-55">({s.contact.id})</span>
                          </span>
                          <span
                            className={`rounded-full px-3.5 py-1 text-sm font-extrabold tracking-wide ring-1 ${
                              s.allowed
                                ? "bg-emerald-500/15 text-emerald-700 ring-emerald-500/40 shadow-[0_0_16px_rgba(16,185,129,0.35)] dark:text-emerald-300"
                                : "bg-rose-500/15 text-rose-700 ring-rose-500/40 shadow-[0_0_16px_rgba(244,63,94,0.35)] dark:text-rose-300"
                            }`}
                          >
                            {s.allowed ? "ALLOW" : "DENY"}
                          </span>
                        </div>

                        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                          {s.policy_ids.map((p) => (
                            <code key={p} className="rounded-md bg-slate-500/20 px-2 py-0.5 font-mono">
                              {p}
                            </code>
                          ))}
                          <span className="opacity-70">{s.explanation}</span>
                        </div>

                        <p className="mt-2 text-sm leading-relaxed opacity-90">{s.message_hi}</p>
                        <p className="mt-1.5 text-xs opacity-55">Delivery: {s.delivery}</p>
                      </li>
                    ))}
                  </ol>

                  <div className="mt-5 flex flex-wrap gap-2">
                    {canApprove && (
                      <button
                        disabled={!!busy}
                        aria-label="Approve allowed steps"
                        onClick={() =>
                          run(
                            e.escalation_id,
                            "/approve",
                            { escalation_id: e.escalation_id, approve_emergency: false },
                            "Approved. Allowed steps logged as dry-run deliveries."
                          )
                        }
                        className={`${btn} bg-gradient-to-r from-emerald-600 to-teal-500 px-5 py-2.5 text-sm`}
                      >
                        {busy === e.escalation_id ? "Approving…" : "Approve allowed steps"}
                      </button>
                    )}
                    {canApproveEmergency && (
                      <button
                        disabled={!!busy}
                        aria-label="Coordinator approves the emergency call"
                        onClick={() =>
                          run(
                            e.escalation_id,
                            "/approve",
                            { escalation_id: e.escalation_id, approve_emergency: true },
                            "Emergency approved. Cedar re-checked and allowed it."
                          )
                        }
                        className={`${btn} bg-gradient-to-r from-rose-600 to-orange-500 px-5 py-2.5 text-sm`}
                      >
                        {busy === e.escalation_id ? "Approving…" : "Coordinator approves emergency call"}
                      </button>
                    )}
                  </div>

                  {e.delivery_log.length > 0 && (
                    <div className="mt-5 rounded-2xl border border-white/30 bg-black/5 p-3 text-xs dark:border-white/10 dark:bg-black/20">
                      <p className="mb-1.5 font-semibold">Delivery log (dry run)</p>
                      <ul className="space-y-1 font-mono opacity-85">
                        {e.delivery_log.map((d) => (
                          <li key={d.role}>
                            {new Date(d.at).toLocaleTimeString()} · {d.role} → {d.contact_id} · {d.mode}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </article>
              );
            })}
          </section>
        </div>
      </div>

      {toast && (
        <div
          role="status"
          className={`${glass} anim-toast fixed bottom-6 left-1/2 z-20 max-w-[90vw] -translate-x-1/2 px-5 py-3 text-sm font-medium`}
        >
          {toast}
        </div>
      )}
    </main>
  );
}