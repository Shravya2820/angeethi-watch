"use client";

import { useState } from "react";
import type { Dict } from "./i18n";
import { btn, glass, ROLE_ICON, STATUS_STYLE } from "./lib";
import type { Escalation } from "./lib";

export function Badge({ ok, t }: { ok: boolean; t: Dict }) {
  return (
    <span
      className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ring-1 ${
        ok
          ? "bg-emerald-500/15 text-emerald-700 ring-emerald-500/40 dark:text-emerald-300"
          : "bg-rose-500/15 text-rose-700 ring-rose-500/40 dark:text-rose-300"
      }`}
    >
      {ok ? t.allow : t.deny}
    </span>
  );
}

export function StatusPill({ status, t }: { status: string; t: Dict }) {
  return (
    <span
      className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ${
        STATUS_STYLE[status] ?? "bg-slate-500/15 ring-slate-500/30"
      }`}
    >
      {t.status[status] ?? status}
    </span>
  );
}

export function Avatar({ name, tone }: { name: string; tone: string }) {
  return (
    <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-lg font-bold text-white shadow ${tone}`}>
      {name[0]}
    </span>
  );
}

export function PhoneFrame({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={`mx-auto w-full max-w-[18rem] rounded-[2.2rem] border-[6px] border-slate-800 bg-white/80 p-3 shadow-2xl dark:border-slate-600 dark:bg-slate-900/80 ${className}`}
    >
      <div className="mx-auto mb-3 h-1.5 w-16 rounded-full bg-slate-800/70 dark:bg-slate-500" />
      <div className="min-h-60">{children}</div>
    </div>
  );
}

export function Toggle({ label, hint, on, onChange }: { label: string; hint: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className="flex w-full items-center justify-between gap-4 rounded-2xl border border-white/30 bg-white/40 p-4 text-left transition active:scale-[0.99] dark:border-white/10 dark:bg-white/4"
    >
      <span>
        <span className="block font-medium">{label}</span>
        <span className="block text-xs opacity-65">{hint}</span>
      </span>
      <span className={`relative h-7 w-12 shrink-0 rounded-full transition ${on ? "bg-indigo-600" : "bg-slate-400/50"}`}>
        <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${on ? "left-5.5" : "left-0.5"}`} />
      </span>
    </button>
  );
}

export function MiniSteps({ e, t, stagger = false, plain = false }: { e: Escalation; t: Dict; stagger?: boolean; plain?: boolean }) {
  return (
    <ul className="space-y-2">
      {e.steps.map((s, i) => (
        <li
          key={s.role}
          className="anim-rise flex items-start gap-2 rounded-xl border border-white/30 bg-white/40 p-2.5 text-left dark:border-white/10 dark:bg-white/5"
          style={{ animationDelay: stagger ? `${i * 600}ms` : "0ms" }}
        >
          <span className="text-lg leading-none">{ROLE_ICON[s.role] ?? "•"}</span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium">{t.roles[s.role] ?? s.role}</span>
              <Badge ok={s.allowed} t={t} />
            </div>
            <code className="mt-1 block truncate font-mono text-[10px] opacity-70">{s.policy_ids.join(", ")}</code>
            {plain && (
              <p className="mt-0.5 text-[11px] opacity-70">
                {s.policy_ids.map((p) => t.pol[p]).filter(Boolean).join(" · ")}
              </p>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

export function Ladder({ e, t, stagger }: { e: Escalation; t: Dict; stagger: boolean }) {
  return (
    <ol className="relative space-y-3 pl-10 before:absolute before:bottom-5 before:left-3.75 before:top-5 before:w-px before:bg-linear-to-b before:from-indigo-400/60 before:to-fuchsia-400/20">
      {e.steps.map((s, i) => {
        const delay = stagger ? `${i * 450}ms` : "0ms";
        return (
          <li
            key={s.role}
            className="anim-rise relative rounded-2xl border border-white/30 bg-white/40 p-3.5 dark:border-white/10 dark:bg-white/4"
            style={{ animationDelay: delay }}
          >
            <span
              aria-hidden
              className={`anim-pop absolute -left-10 top-3 flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold text-white shadow-lg ${
                s.allowed ? "bg-emerald-500 shadow-emerald-500/50" : "bg-rose-500 shadow-rose-500/50"
              }`}
              style={{ animationDelay: delay }}
            >
              {s.allowed ? "✓" : "✕"}
            </span>
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium">
                {ROLE_ICON[s.role] ?? "•"} {t.roles[s.role] ?? s.role}
              </span>
              <Badge ok={s.allowed} t={t} />
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {s.policy_ids.map((p) => (
                <code key={p} className="rounded-md bg-slate-500/20 px-2 py-0.5 font-mono text-[11px]">
                  {p}
                </code>
              ))}
            </div>
            <p className="mt-1.5 text-xs opacity-70">
              {s.policy_ids.map((p) => t.pol[p]).filter(Boolean).join(" · ") || s.explanation}
            </p>
            <p className="mt-2 text-[11px] uppercase tracking-wide opacity-50">{t.draft}</p>
            <p className="text-sm leading-relaxed opacity-90">{s.message_hi}</p>
            <p className="mt-1 text-xs opacity-55">{t.delivery[s.delivery] ?? s.delivery}</p>
          </li>
        );
      })}
    </ol>
  );
}

export function Log({ e, t }: { e: Escalation; t: Dict }) {
  if (e.delivery_log.length === 0) return null;
  return (
    <div className="mt-4 rounded-2xl border border-white/30 bg-black/5 p-3 text-xs dark:border-white/10 dark:bg-black/20">
      <p className="mb-1.5 font-semibold">{t.logTitle}</p>
      <ul className="space-y-1 font-mono opacity-85">
        {e.delivery_log.map((d) => (
          <li key={d.role}>
            {new Date(d.at).toLocaleTimeString()} · {d.role} → {d.contact_id}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Actions({
  e,
  t,
  busy,
  onApprove,
}: {
  e: Escalation;
  t: Dict;
  busy: string | null;
  onApprove: (id: string, emergency: boolean) => void;
}) {
  const emergency = e.steps.find((s) => s.role === "emergency");
  const canApprove = e.status === "PENDING_APPROVAL";
  const canEmergency = e.status === "APPROVED" && emergency?.delivery === "BLOCKED";
  const working = busy === e.escalation_id;
  if (!canApprove && !canEmergency) return null;
  return (
    <div className="mt-4 flex flex-col gap-2">
      {canApprove && (
        <button
          disabled={!!busy}
          onClick={() => onApprove(e.escalation_id, false)}
          className={`${btn} bg-linear-to-r from-emerald-600 to-teal-500 py-3.5`}
        >
          {working ? t.approving : t.approveAllowed}
        </button>
      )}
      {canEmergency && (
        <button
          disabled={!!busy}
          onClick={() => onApprove(e.escalation_id, true)}
          className={`${btn} bg-linear-to-r from-rose-600 to-orange-500 py-3.5`}
        >
          {working ? t.approving : t.approveEmergency}
        </button>
      )}
    </div>
  );
}

export function EscalationCard({
  e,
  t,
  busy,
  onApprove,
  collapsible = false,
  defaultOpen = true,
}: {
  e: Escalation;
  t: Dict;
  busy: string | null;
  onApprove: (id: string, emergency: boolean) => void;
  collapsible?: boolean;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const em = e.steps.find((s) => s.role === "emergency");
  const emOk = !!em && em.allowed && em.delivery !== "BLOCKED";
  const show = !collapsible || open;
  return (
    <article className={`${glass} anim-rise p-4`}>
      <button
        type="button"
        onClick={() => collapsible && setOpen(!open)}
        aria-expanded={show}
        className="flex w-full items-start justify-between gap-3 text-left"
      >
        <div>
          <h3 className="font-semibold">{e.elder_name}</h3>
          <p className="text-[11px] opacity-60">
            {new Date(e.created_at).toLocaleString()} · {t.agent}: {e.agent_source}
            {e.context.quiet_hours ? " · 🌙" : ""}
            {e.context.cold_wave_active ? " · ❄️" : ""}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <StatusPill status={e.status} t={t} />
          <div className="flex gap-1" aria-hidden>
            {e.steps.map((s) => (
              <span
                key={s.role}
                className={`flex h-6 w-6 items-center justify-center rounded-full text-xs ${
                  s.allowed ? "bg-emerald-500/20" : "bg-rose-500/20"
                }`}
              >
                {ROLE_ICON[s.role] ?? "•"}
              </span>
            ))}
          </div>
        </div>
      </button>
      {show && (
        <div className="mt-4">
          <Ladder e={e} t={t} stagger={false} />
          <Actions e={e} t={t} busy={busy} onApprove={onApprove} />
          <Log e={e} t={t} />
          {e.status === "APPROVED" && (
            <p className={`mt-3 text-xs font-medium ${emOk ? "text-emerald-700 dark:text-emerald-300" : "text-amber-700 dark:text-amber-300"}`}>
              {emOk ? t.emOkTag : t.emBlockedTag}
            </p>
          )}
        </div>
      )}
    </article>
  );
}