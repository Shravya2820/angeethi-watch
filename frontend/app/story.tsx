"use client";

import { useEffect, useRef, useState } from "react";
import { Clock, Room } from "./art";
import type { Dict } from "./i18n";
import { btn, call, glass } from "./lib";
import type { Escalation } from "./lib";
import { Log, MiniSteps, PhoneFrame, Toggle } from "./parts";

const TIMED: Record<number, number> = { 1: 3400, 2: 4400, 3: 3200, 5: 5600 };
const STEP_AT = [-1, -1, 0, 1, 2, 3, 4, 4, 4];

function Center({ icon, title, sub }: { icon: string; title: string; sub?: string }) {
  return (
    <div className="anim-rise flex min-h-52 flex-col items-center justify-center text-center">
      <p className="text-4xl">{icon}</p>
      <p className="mt-2 font-semibold">{title}</p>
      {sub && <p className="mt-1 text-xs opacity-65">{sub}</p>}
    </div>
  );
}

export default function Story({
  t,
  refresh,
  notify,
  goHistory,
}: {
  t: Dict;
  refresh: () => Promise<Escalation[]>;
  notify: (m: string) => void;
  goHistory: () => void;
}) {
  const [phase, setPhase] = useState(0);
  const [auto, setAuto] = useState(true);
  const [cold, setCold] = useState(true);
  const [night, setNight] = useState(false);
  const [esc, setEsc] = useState<Escalation | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [tries, setTries] = useState(0);
  const run = useRef(0);
  const calling = useRef(false);

  // timed phases advance on their own
  useEffect(() => {
    if (!auto) return;
    const d = TIMED[phase];
    if (!d) return;
    const id = setTimeout(() => setPhase((p) => p + 1), d);
    return () => clearTimeout(id);
  }, [phase, auto]);

  // phase 4: the real backend call
  useEffect(() => {
    if (phase !== 4 || esc || calling.current) return;
    calling.current = true;
    const mine = run.current;
    const t0 = Date.now();
    (async () => {
      try {
        const r = await call("/trigger", { elder_id: "ramesh", cold_wave_active: cold, quiet_hours: night });
        const id: string | undefined = r.created?.[0];
        const list = await refresh();
        const found = list.find((x) => x.escalation_id === id) ?? null;
        if (!found) throw new Error("escalation not found");
        await new Promise((res) => setTimeout(res, Math.max(0, 2200 - (Date.now() - t0))));
        if (mine !== run.current) return;
        setEsc(found);
        setPhase(5);
      } catch (e) {
        if (mine === run.current) setErr(String(e));
      } finally {
        if (mine === run.current) calling.current = false;
      }
    })();
  }, [phase, esc, cold, night, refresh, tries]);

  async function approve(emergency: boolean) {
    if (!esc) return;
    setBusy(true);
    try {
      await call("/approve", { escalation_id: esc.escalation_id, approve_emergency: emergency });
      const list = await refresh();
      const f = list.find((x) => x.escalation_id === esc.escalation_id);
      if (f) setEsc(f);
      setPhase(emergency ? 8 : 7);
      notify(emergency ? t.tEmergency : t.tApproved);
    } catch (e) {
      setErr(String(e));
    } finally {
      setBusy(false);
    }
  }

  function restart() {
    run.current += 1;
    calling.current = false;
    setPhase(0);
    setEsc(null);
    setErr("");
    setAuto(true);
  }

  function retry() {
    calling.current = false;
    setErr("");
    setTries((n) => n + 1);
  }

  const kind = phase <= 1 ? "morning" : phase >= 8 ? "safe" : "distress";
  const cap = t.cap[phase];

  /* ---------- elder phone ---------- */
  const elderPhone = () => {
    if (phase <= 3)
      return (
        <div className="anim-rise text-center">
          <p className="text-sm opacity-70">{t.eph.good}</p>
          <p className="mt-1 text-xl font-bold">{t.ask}</p>
          <div
            className={`mx-auto my-5 flex h-28 w-28 items-center justify-center rounded-full bg-linear-to-br from-emerald-600 to-teal-500 text-lg font-extrabold text-white shadow-xl ${
              phase === 1 ? "pulse-ring" : ""
            }`}
          >
            {t.fine}
          </div>
          <p className="min-h-4 text-xs opacity-60">{phase >= 2 ? t.eph.waiting : ""}</p>
        </div>
      );
    if (phase <= 6) return <Center icon="📵" title={t.eph.noCheckin} />;
    if (phase === 7) return <Center icon="🤝" title={t.eph.informed} />;
    return <Center icon="✅" title={t.eph.safe} />;
  };

  /* ---------- coordinator phone ---------- */
  const coordPhone = () => {
    if (phase <= 2) return <Center icon="🟢" title={t.cph.calm} sub={t.cph.calmSub} />;
    if (phase === 3) return <Center icon="❄️" title={t.cph.cold} sub={t.cph.coldSub} />;
    if (phase === 4 || phase === 5 || !esc)
      return (
        <div className="flex min-h-52 flex-col items-center justify-center gap-3 text-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-500/30 border-t-indigo-500" />
          <p className="text-sm opacity-75">{phase === 4 || !esc ? t.cph.drafting : t.cph.checking}</p>
        </div>
      );
    if (phase === 6)
      return (
        <div className="anim-rise space-y-3">
          <div className="rounded-2xl bg-amber-500/15 p-3 ring-1 ring-amber-500/40">
            <p className="text-sm font-semibold">⚠️ {t.cph.alertTitle}</p>
            <p className="text-xs opacity-70">{t.cph.alertSub}</p>
          </div>
          <MiniSteps e={esc} t={t} />
          <button
            disabled={busy}
            onClick={() => approve(false)}
            className={`${btn} w-full bg-linear-to-r from-emerald-600 to-teal-500 py-3 text-sm`}
          >
            {busy ? t.approving : t.approveAllowed}
          </button>
        </div>
      );
    if (phase === 7)
      return (
        <div className="anim-rise space-y-3">
          <Log e={esc} t={t} />
          <p className="rounded-xl bg-rose-500/10 p-2.5 text-xs text-rose-700 dark:text-rose-300">🚨 {t.cph.emBlocked}</p>
          <button
            disabled={busy}
            onClick={() => approve(true)}
            className={`${btn} w-full bg-linear-to-r from-rose-600 to-orange-500 py-3 text-sm`}
          >
            {busy ? t.approving : t.approveEmergency}
          </button>
        </div>
      );
    return (
      <div className="anim-rise space-y-3 text-center">
        <p className="text-3xl">✅</p>
        <p className="font-semibold">{t.cph.done}</p>
        <p className="text-xs opacity-65">{t.cph.doneSub}</p>
        <div className="text-left">
          <Log e={esc} t={t} />
        </div>
      </div>
    );
  };

  return (
    <section>
      <h2 className="text-2xl font-bold">{t.storyTitle}</h2>
      <p className="mb-4 mt-1 max-w-2xl text-sm opacity-70">{t.storySub}</p>

      {phase === 0 && (
        <div className={`${glass} anim-rise mb-5 grid gap-3 p-5 md:grid-cols-[1fr_1fr_auto] md:items-center`}>
          <Toggle label={`❄️ ${t.coldLabel}`} hint={t.coldHint} on={cold} onChange={setCold} />
          <Toggle label={`🌙 ${t.nightLabel}`} hint={t.nightHint} on={night} onChange={setNight} />
          <button
            onClick={() => {
              setPhase(1);
              setAuto(true);
            }}
            className={`${btn} bg-linear-to-r from-indigo-600 to-violet-600 px-6 py-4`}
          >
            ▶ {t.start}
          </button>
        </div>
      )}

      {/* progress + caption */}
      <div className="mb-3 grid grid-cols-8 gap-1.5">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className={`h-1.5 rounded-full transition-all duration-500 ${i + 1 <= phase ? "bg-indigo-600" : "bg-slate-400/30"}`} />
        ))}
      </div>
      <div key={phase} className={`${glass} anim-rise mb-5 flex items-center gap-3 px-5 py-3`}>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-indigo-600 to-violet-600 text-sm font-bold text-white">
          {phase}
        </span>
        <div>
          <p className="font-semibold">{cap.t}</p>
          <p className="text-sm opacity-75">{cap.d}</p>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_1.15fr_1fr]">
        {/* elder side */}
        <div className="space-y-3">
          <p className="text-center text-sm font-semibold">👵 {t.elderPov}</p>
          <div className="relative h-44 overflow-hidden rounded-3xl border border-white/40 shadow-xl dark:border-white/10 sm:h-52">
            <Room kind={kind} />
            <span className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-black/55 px-3 py-1 text-xs font-medium text-white backdrop-blur">
              <Clock spin={phase === 2} />
              {phase <= 1 ? t.morning : t.hoursLater}
            </span>
          </div>
          <p className="text-center text-[11px] opacity-55">{t.illus}</p>
          <PhoneFrame>
            <div key={phase}>{elderPhone()}</div>
          </PhoneFrame>
        </div>

        {/* middle */}
        <div className="order-last lg:order-0">
          <p className="mb-3 text-center text-sm font-semibold">⚙️ {t.midTitle}</p>
          <div className={`${glass} p-4`}>
            {esc && (
              <span className="mb-3 inline-block rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-500/40 dark:text-emerald-300">
                ● {t.live}
              </span>
            )}
            <ol className="space-y-2">
              {t.steps.map((s, i) => {
                const on = STEP_AT[phase] === i;
                const done = STEP_AT[phase] > i;
                return (
                  <li
                    key={s.t}
                    className={`flex items-center gap-3 rounded-2xl border p-2.5 transition-all duration-500 ${
                      on
                        ? "scale-[1.02] border-indigo-500/60 bg-indigo-500/15 shadow-lg shadow-indigo-500/20"
                        : "border-white/20 bg-white/30 dark:border-white/10 dark:bg-white/3"
                    } ${!on && !done ? "opacity-50" : ""}`}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ${
                        done ? "bg-emerald-500" : on ? "bg-indigo-600" : "bg-slate-400/60"
                      }`}
                    >
                      {done ? "✓" : i + 1}
                    </span>
                    <span className="text-sm font-medium">{s.t}</span>
                  </li>
                );
              })}
            </ol>

            {phase === 4 && !err && (
              <div className="mt-3 flex items-center justify-center gap-1.5" aria-hidden>
                {[0, 1, 2].map((i) => (
                  <span key={i} className="h-2 w-2 animate-bounce rounded-full bg-indigo-500" style={{ animationDelay: `${i * 150}ms` }} />
                ))}
              </div>
            )}

            {err && (
              <div className="mt-3 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
                <p className="font-semibold">{t.errTitle}</p>
                <p className="mt-0.5 wrap-break-word opacity-80">{err}</p>
                <button onClick={retry} className="mt-2 rounded-lg bg-rose-600 px-3 py-1 font-semibold text-white">
                  {t.retry}
                </button>
              </div>
            )}

            {esc && phase >= 5 && (
              <div className="mt-4">
                <MiniSteps e={esc} t={t} stagger={phase === 5} plain />
              </div>
            )}
          </div>
        </div>

        {/* coordinator side */}
        <div className="space-y-3">
          <p className="text-center text-sm font-semibold">🧑‍⚕️ {t.coordPov}</p>
          <div className="flex h-44 items-center justify-center rounded-3xl border border-white/40 bg-linear-to-br from-indigo-500/20 to-sky-500/20 text-7xl shadow-xl dark:border-white/10 sm:h-52">
            <span className={phase === 6 ? "buzz" : ""}>{phase >= 6 ? "📲" : "🧑‍⚕️"}</span>
          </div>
          <p className="text-center text-[11px] opacity-55">{t.illus}</p>
          <PhoneFrame className={phase === 6 ? "buzz" : ""}>
            <div key={phase}>{coordPhone()}</div>
          </PhoneFrame>
        </div>
      </div>

      {/* controls */}
      <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
        {phase > 0 && phase < 8 && (
          <>
            <button onClick={() => setAuto(!auto)} className={`${glass} px-4 py-2 text-sm font-semibold`}>
              {auto ? `⏸ ${t.pause}` : `▶ ${t.resume}`}
            </button>
            {TIMED[phase] !== undefined && (
              <button onClick={() => setPhase((p) => p + 1)} className={`${glass} px-4 py-2 text-sm font-semibold`}>
                {t.skip} ›
              </button>
            )}
          </>
        )}
        {phase > 0 && (
          <button onClick={restart} className={`${glass} px-4 py-2 text-sm font-semibold`}>
            ↺ {phase === 8 ? t.runAgain : t.restart}
          </button>
        )}
        {phase === 8 && (
          <button onClick={goHistory} className={`${btn} bg-linear-to-r from-indigo-600 to-violet-600 px-5 py-2 text-sm`}>
            🗂️ {t.viewHistory}
          </button>
        )}
      </div>
      <p className="mt-4 text-center text-[11px] opacity-60">{t.simNote}</p>
    </section>
  );
}