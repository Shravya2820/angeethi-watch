export const API = (
  process.env.NEXT_PUBLIC_API_URL ||
  "https://c2f1witjj2.execute-api.ap-south-1.amazonaws.com"
)
  .trim()
  .replace(/\/+$/, "");

export type Step = {
  role: string;
  action: string;
  contact: { id: string; role: string; consented: boolean };
  message_hi: string;
  allowed: boolean;
  policy_ids: string[];
  explanation: string;
  delivery: string;
};
export type Escalation = {
  escalation_id: string;
  elder_name: string;
  created_at: string;
  status: string;
  agent_source: string;
  context: { quiet_hours: boolean; cold_wave_active: boolean };
  steps: Step[];
  delivery_log: { role: string; contact_id: string; at: string; mode: string }[];
};
export type Lang = "en" | "hi";
export type Tab = "home" | "story" | "flow" | "coord" | "history";

export async function call(path: string, body?: object) {
  const res = await fetch(`${API}${path}`, {
    method: body ? "POST" : "GET",
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`${path} failed (${res.status})`);
  return res.json();
}

export const glass =
  "rounded-3xl border backdrop-blur-xl shadow-xl transition duration-300 " +
  "border-white/50 bg-white/60 shadow-indigo-900/5 " +
  "dark:border-white/10 dark:bg-white/[0.06] dark:shadow-black/30";

export const btn =
  "rounded-2xl font-semibold text-white shadow-lg transition duration-200 " +
  "active:scale-[0.97] hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50";

export const POLICY_ORDER = [
  "allow-neighbour-nudge",
  "allow-coordinator-escalation",
  "allow-emergency-after-approval",
  "forbid-no-consent",
  "forbid-quiet-hours",
  "forbid-emergency-without-approval",
];

export const ROLE_ICON: Record<string, string> = { neighbour: "🏠", coordinator: "🧑‍⚕️", emergency: "🚨" };

export const STATUS_STYLE: Record<string, string> = {
  PENDING_APPROVAL: "bg-amber-500/15 text-amber-700 ring-amber-500/40 dark:text-amber-300",
  APPROVED: "bg-emerald-500/15 text-emerald-700 ring-emerald-500/40 dark:text-emerald-300",
  BLOCKED: "bg-rose-500/15 text-rose-700 ring-rose-500/40 dark:text-rose-300",
};

export const needsAttention = (e: Escalation) => e.status === "PENDING_APPROVAL";

export const emergencyApproved = (e: Escalation) => {
  const em = e.steps.find((s) => s.role === "emergency");
  return !!em && em.allowed && em.delivery !== "BLOCKED";
};