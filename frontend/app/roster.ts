import { needsAttention, POLICY_ORDER } from "./lib";
import type { Escalation, Step } from "./lib";

/*
 * Data layer for the coordinator desk.
 *
 * REAL data:      escalations from GET /escalations (Cedar decisions, approvals, delivery log).
 * SIMULATED data: the demo roster below (other elders, 13-day check-in history, contacts).
 *                 The backend has no "list elders" or "check-in history" endpoint yet.
 *                 To go live, replace DEMO_ELDERS with a fetch from such an endpoint.
 */

export type CheckinState = "in" | "pending" | "missed" | "unknown";
export type Risk = "escalated" | "missed" | "pending" | "unknown" | "safe";
export type Contact = { name: string; role: "neighbour" | "coordinator"; consented: boolean };

export type Elder = {
  id: string;
  name: string;
  age: number;
  place: string;
  live: boolean; // true when this elder exists in the real backend
  history: boolean[]; // last 13 completed days, oldest first, true = checked in
  today: CheckinState;
  todayAt?: string;
  contacts: Contact[];
};

export type RosterEntry = Elder & {
  risk: Risk;
  cases: Escalation[];
  pending: Escalation[];
  streak: number;
  missedDays: number;
  rate: number | null; // percent over the completed days, null when there is no history
};

export const CHECKIN_KEY = "aw-checkin";
export const DEMO_KEY = "aw-demo-roster";

const h = (s: string) => s.split("").map((c) => c === "1");
const meena: Contact = { name: "Meena", role: "coordinator", consented: true };

export const DEMO_ELDERS: Elder[] = [
  {
    id: "ramesh", name: "Ramesh", age: 74, place: "UP village", live: true,
    history: h("1111111011111"), today: "pending",
    contacts: [{ name: "Anil", role: "neighbour", consented: true }, meena],
  },
  {
    id: "kamla", name: "Kamla Devi", age: 78, place: "Barabanki", live: false,
    history: h("1111111111111"), today: "in", todayAt: "06:55",
    contacts: [{ name: "Sunita", role: "neighbour", consented: true }, meena],
  },
  {
    id: "shanti", name: "Shanti Devi", age: 81, place: "Sitapur", live: false,
    history: h("1101110110111"), today: "missed",
    contacts: [{ name: "Ramkali", role: "neighbour", consented: true }, meena],
  },
  {
    id: "baburam", name: "Babu Ram", age: 69, place: "Hardoi", live: false,
    history: h("1111111111011"), today: "in", todayAt: "07:30",
    contacts: [{ name: "Dinesh", role: "neighbour", consented: true }, meena],
  },
  {
    id: "gulabo", name: "Gulabo Bai", age: 85, place: "Unnao", live: false,
    history: h("1011010110110"), today: "missed",
    contacts: [{ name: "Pushpa", role: "neighbour", consented: true }, meena],
  },
  {
    id: "hari", name: "Hari Prasad", age: 72, place: "Lakhimpur Kheri", live: false,
    history: h("1111101111111"), today: "pending",
    contacts: [{ name: "Mohan", role: "neighbour", consented: false }, meena],
  },
  {
    id: "savitri", name: "Savitri Devi", age: 76, place: "Rae Bareli", live: false,
    history: h("1111111111111"), today: "in", todayAt: "08:10",
    contacts: [{ name: "Geeta", role: "neighbour", consented: true }, meena],
  },
];

/** "Ramesh-ji", "Ramesh Ji", "Ramesh" all map to "ramesh". */
export const elderKey = (name: string) =>
  (name.trim().split(/[\s-]+/)[0] ?? "").toLowerCase().replace(/[^a-z0-9\u0900-\u097f]/g, "");

/** Today's check-in made with the Home button on this device, if any. */
export function readLocalCheckin(): Date | null {
  try {
    const raw = localStorage.getItem(CHECKIN_KEY);
    if (!raw) return null;
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return null;
    return d.toDateString() === new Date().toDateString() ? d : null;
  } catch {
    return null;
  }
}

const hhmm = (d: Date) => d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });

const RISK_RANK: Record<Risk, number> = { escalated: 0, missed: 1, pending: 2, unknown: 3, safe: 4 };

export function buildRoster(items: Escalation[], demo: boolean, local: Date | null): RosterEntry[] {
  const base = new Map<string, Elder>();
  for (const d of DEMO_ELDERS) {
    if (demo) base.set(d.id, { ...d });
    else if (d.live) base.set(d.id, { ...d, history: [], today: "unknown", todayAt: undefined });
  }
  for (const e of items) {
    const k = elderKey(e.elder_name);
    if (k && !base.has(k)) {
      base.set(k, { id: k, name: e.elder_name, age: 0, place: "", live: true, history: [], today: "unknown", contacts: [] });
    }
  }

  const out: RosterEntry[] = [];
  for (const el of base.values()) {
    const cases = items
      .filter((e) => elderKey(e.elder_name) === el.id)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    const pending = cases.filter(needsAttention);

    let { today, todayAt } = el;
    if (el.id === "ramesh" && local) {
      today = "in";
      todayAt = hhmm(local);
    } else if (pending.length > 0 && today !== "in") {
      today = "missed"; // an open escalation exists because a check-in was missed
    }

    let streak = 0;
    for (let i = el.history.length - 1; i >= 0 && el.history[i]; i--) streak++;
    if (today === "missed") streak = 0;
    else if (today === "in") streak += 1;

    const misses = el.history.filter((x) => !x).length;
    const rate = el.history.length ? Math.round((el.history.filter(Boolean).length / el.history.length) * 100) : null;
    const risk: Risk = pending.length ? "escalated" : today === "missed" ? "missed" : today === "pending" ? "pending" : today === "unknown" ? "unknown" : "safe";

    out.push({ ...el, today, todayAt, risk, cases, pending, streak, missedDays: misses + (today === "missed" ? 1 : 0), rate });
  }
  return out.sort((a, b) => RISK_RANK[a.risk] - RISK_RANK[b.risk] || a.name.localeCompare(b.name));
}

export function checkinSummary(r: RosterEntry[]) {
  const n = (s: CheckinState) => r.filter((x) => x.today === s).length;
  return { total: r.length, in: n("in"), pending: n("pending"), missed: n("missed"), unknown: n("unknown") };
}

/** Share of people who checked in on each of the last 14 days (13 completed days + today so far). */
export function dailyRates(r: RosterEntry[]): { pct: number; partial: boolean }[] | null {
  const withHistory = r.filter((x) => x.history.length > 0);
  if (withHistory.length === 0) return null;
  const days = Math.max(...withHistory.map((x) => x.history.length));
  const series = Array.from({ length: days }, (_, i) => ({
    pct: Math.round((withHistory.filter((x) => x.history[i]).length / withHistory.length) * 100),
    partial: false,
  }));
  series.push({ pct: Math.round((withHistory.filter((x) => x.today === "in").length / withHistory.length) * 100), partial: true });
  return series;
}

/** How many escalation steps each Cedar policy decided (real data). */
export function policyCounts(items: Escalation[]) {
  const m = new Map<string, number>();
  for (const e of items) for (const s of e.steps) for (const p of s.policy_ids) m.set(p, (m.get(p) ?? 0) + 1);
  const known = POLICY_ORDER.filter((p) => m.has(p));
  const extra = [...m.keys()].filter((p) => !POLICY_ORDER.includes(p)).sort();
  return [...known, ...extra].map((id) => ({
    id,
    n: m.get(id) ?? 0,
    deny: id.startsWith("forbid") || id === "no-matching-permit",
  }));
}

/** Request outcomes (real data). Approval time = created_at to the first delivery-log entry. */
export function outcomes(items: Escalation[]) {
  const secs: number[] = [];
  for (const e of items) {
    const first = e.delivery_log.map((d) => new Date(d.at).getTime()).filter((x) => !Number.isNaN(x)).sort((a, b) => a - b)[0];
    const made = new Date(e.created_at).getTime();
    if (first !== undefined && !Number.isNaN(made) && first >= made) secs.push((first - made) / 1000);
  }
  secs.sort((a, b) => a - b);
  const mid = secs.length ? (secs.length % 2 ? secs[(secs.length - 1) / 2] : (secs[secs.length / 2 - 1] + secs[secs.length / 2]) / 2) : null;
  const em = (e: Escalation) => e.steps.find((s) => s.role === "emergency");
  return {
    total: items.length,
    pending: items.filter((e) => e.status === "PENDING_APPROVAL").length,
    approved: items.filter((e) => e.status === "APPROVED").length,
    blocked: items.filter((e) => e.status === "BLOCKED").length,
    emergencyApproved: items.filter((e) => {
      const s = em(e);
      return !!s && s.allowed && s.delivery !== "BLOCKED";
    }).length,
    emergencyHeld: items.filter((e) => e.status === "APPROVED" && em(e)?.delivery === "BLOCKED").length,
    medianSec: mid,
  };
}

export function fmtDuration(sec: number | null): string {
  if (sec === null) return "—";
  if (sec < 90) return `${Math.max(1, Math.round(sec))} s`;
  const m = Math.round(sec / 60);
  if (m < 90) return `${m} min`;
  return `${Math.floor(m / 60)} h ${m % 60} min`;
}

/*
 * SIMULATED history for the History tab. These are NOT Cedar runs: the outcomes are written by hand
 * to follow the policy table in the README, so the tab shows more than one elder. They are marked
 * "demo-" and the UI labels them. They are never counted in analytics.
 */
const MSG = {
  neighbour: "नमस्ते, कृपया आज एक बार उन्हें देख आइए। उनका चेक-इन नहीं हुआ है।",
  coordinator: "चेक-इन छूट गया है। कृपया स्थिति देखकर मंज़ूरी दीजिए।",
  emergency: "ज़रूरत पड़ने पर आपातकालीन सेवा को सूचित करें।",
};
const WHY: Record<string, string> = {
  "allow-neighbour-nudge": "Cold wave active and a check-in was missed",
  "allow-coordinator-escalation": "Check-in missed",
  "allow-emergency-after-approval": "Coordinator approved",
  "forbid-quiet-hours": "Quiet hours: only the coordinator may be contacted",
  "forbid-no-consent": "Contact has not consented",
  "no-matching-permit": "No policy permits this right now",
};

type Out = "send" | "block";
export function demoCases(now: Date): Escalation[] {
  const at = (minAgo: number, plusSec = 0) => new Date(now.getTime() - minAgo * 60000 + plusSec * 1000).toISOString();
  const mk = (
    n: number,
    name: string,
    minAgo: number,
    ctx: { quiet_hours: boolean; cold_wave_active: boolean },
    nb: [string, Out],
    approveAfterSec: number,
  ): Escalation => {
    const id = name.split(" ")[0].toLowerCase();
    const step = (role: "neighbour" | "coordinator" | "emergency", pid: string, o: Out): Step => ({
      role,
      action: "notify",
      contact: { id: `${id}-${role}`, role, consented: pid !== "forbid-no-consent" },
      message_hi: MSG[role],
      allowed: o === "send",
      policy_ids: [pid],
      explanation: WHY[pid] ?? "",
      delivery: o === "send" ? "DRY_RUN_SENT" : "BLOCKED",
    });
    const steps = [step("neighbour", nb[0], nb[1]), step("coordinator", "allow-coordinator-escalation", "send"), step("emergency", "allow-emergency-after-approval", "send")];
    return {
      escalation_id: `demo-${n}`,
      elder_name: name,
      created_at: at(minAgo),
      status: "APPROVED",
      agent_source: "demo",
      context: ctx,
      steps,
      delivery_log: steps
        .filter((s) => s.allowed)
        .map((s, i) => ({ role: s.role, contact_id: s.contact.id, at: at(minAgo, approveAfterSec + i * 20), mode: "dry_run" })),
    };
  };
  const cold = { quiet_hours: false, cold_wave_active: true };
  return [
    mk(1, "Kamla Devi", 310, { quiet_hours: true, cold_wave_active: true }, ["forbid-quiet-hours", "block"], 95),
    mk(2, "Shanti Devi", 1500, cold, ["allow-neighbour-nudge", "send"], 140),
    mk(3, "Hari Prasad", 2900, cold, ["forbid-no-consent", "block"], 210),
    mk(4, "Gulabo Bai", 4300, { quiet_hours: false, cold_wave_active: false }, ["no-matching-permit", "block"], 75),
    mk(5, "Babu Ram", 7200, cold, ["allow-neighbour-nudge", "send"], 180),
    mk(6, "Shanti Devi", 8800, { quiet_hours: true, cold_wave_active: true }, ["forbid-quiet-hours", "block"], 120),
  ];
}