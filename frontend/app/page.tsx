"use client";

import { useCallback, useEffect, useState } from "react";

const API = (
  process.env.NEXT_PUBLIC_API_URL ||
  "https://c2f1witjj2.execute-api.ap-south-1.amazonaws.com"
)
  .trim()
  .replace(/\/+$/, "");

/* ---------- types ---------- */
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
type Lang = "en" | "hi";
type Tab = "elder" | "flow" | "demo" | "coord";

/* ---------- translations ---------- */
const en = {
  tagline: "Cold-wave welfare checks that respect consent",
  nav: { elder: "Check-in", flow: "How it works", demo: "Demo", coord: "Coordinator" },
  hello: "Hello, Ramesh-ji",
  ask: "Are you okay today?",
  fine: "I'm fine",
  sending: "Sending…",
  thanks: "Thank you. Your check-in is recorded.",
  hint: "Tap once a day. If you miss it during a cold wave, people you agreed to may be asked to check on you.",
  flowTitle: "How Angeethi Watch works",
  flowSub: "From a missed check-in to a safe, approved action.",
  steps: [
    { t: "Missed check-in", d: "Ramesh-ji doesn't tap “I'm fine” today." },
    { t: "Cold-wave alert", d: "A cold-wave warning is active (simulated in this demo)." },
    { t: "Agent proposes", d: "An agent drafts a ladder: neighbour, then coordinator, then emergency. It never sends anything." },
    { t: "Cedar decides", d: "Policies check consent, quiet hours and approval. A forbid rule always beats a permit." },
    { t: "Human approves", d: "The coordinator approves. Only allowed steps are delivered, as a dry run here." },
  ],
  polTitle: "The rules Cedar enforces",
  tryDemo: "Try the demo",
  demoTitle: "Guided demo",
  demoSteps: ["Scene", "Missed", "Ladder", "Approve"],
  d1Title: "Set the scene",
  d1Sub: "Choose what is happening around Ramesh-ji.",
  coldLabel: "Cold-wave alert",
  coldHint: "Simulated weather alert (a flag, not a live feed)",
  nightLabel: "Night time",
  nightHint: "Quiet hours: only the coordinator may be contacted",
  next: "Next",
  d2Title: "Ramesh-ji misses his check-in",
  d2Sub: "The agent will propose a ladder. Cedar checks every step.",
  simulate: "Simulate missed check-in",
  running: "Running…",
  d3Title: "Cedar checks the ladder",
  d3Sub: "Each step is allowed or denied by a named policy.",
  toApprove: "Go to approval",
  d4Title: "Coordinator decides",
  d4Sub: "Approve the allowed steps. Emergency stays blocked until you approve it.",
  approveAllowed: "Approve allowed steps",
  approveEmergency: "Approve emergency call",
  approving: "Approving…",
  again: "Run again",
  allDone: "All steps handled. Deliveries are logged as a dry run.",
  coordTitle: "Escalations",
  coordEmpty: "No escalations yet. Run the demo.",
  refresh: "Refresh",
  retry: "Retry",
  loadFail: "Could not load escalations.",
  agent: "agent",
  logTitle: "Delivery log (dry run)",
  draft: "Message draft (Hindi)",
  allow: "ALLOW",
  deny: "DENY",
  simNote: "Simulated: the weather alert is a flag, the agent uses a fixed plan, and delivery is a dry run.",
  tApproved: "Approved. Allowed steps logged as dry-run deliveries.",
  tEmergency: "Emergency approved. Cedar re-checked and allowed it.",
  tCheckin: "Check-in recorded.",
  status: { PENDING_APPROVAL: "Awaiting approval", APPROVED: "Approved", BLOCKED: "Blocked" } as Record<string, string>,
  delivery: { PENDING: "Pending", DRY_RUN_SENT: "Logged (dry run)", BLOCKED: "Blocked", SENT: "Sent" } as Record<string, string>,
  roles: { neighbour: "Neighbour", coordinator: "Coordinator", emergency: "Emergency services" } as Record<string, string>,
  pol: {
    "allow-neighbour-nudge": "Neighbour may be nudged when a cold wave is active and a check-in is missed",
    "allow-coordinator-escalation": "Coordinator may be notified after a missed check-in",
    "allow-emergency-after-approval": "Emergency call only after coordinator approval",
    "forbid-no-consent": "Never contact someone who has not consented",
    "forbid-quiet-hours": "At night, only the coordinator may be contacted",
    "forbid-emergency-without-approval": "Blocks the emergency call without approval",
    "no-matching-permit": "No policy permits this right now",
  } as Record<string, string>,
};
type Dict = typeof en;

const hi: Dict = {
  tagline: "सहमति का सम्मान करने वाली शीत-लहर देखभाल",
  nav: { elder: "चेक-इन", flow: "कैसे चलता है", demo: "डेमो", coord: "समन्वयक" },
  hello: "नमस्ते, रमेश जी",
  ask: "क्या आप आज ठीक हैं?",
  fine: "मैं ठीक हूँ",
  sending: "भेज रहे हैं…",
  thanks: "धन्यवाद। आपका चेक-इन दर्ज हो गया।",
  hint: "दिन में एक बार दबाइए। शीत लहर में चूक जाएँ तो आपकी सहमति वाले लोगों से आपको देखने को कहा जा सकता है।",
  flowTitle: "अंगीठी वॉच कैसे काम करता है",
  flowSub: "चेक-इन छूटने से सुरक्षित, मंज़ूर कार्रवाई तक।",
  steps: [
    { t: "चेक-इन छूटा", d: "आज रमेश जी ने “मैं ठीक हूँ” नहीं दबाया।" },
    { t: "शीत लहर चेतावनी", d: "शीत लहर की चेतावनी सक्रिय है (इस डेमो में नकली)।" },
    { t: "एजेंट सुझाव देता है", d: "एजेंट सीढ़ी बनाता है: पड़ोसी, फिर समन्वयक, फिर आपातकाल। वह खुद कुछ नहीं भेजता।" },
    { t: "Cedar तय करता है", d: "नीतियाँ सहमति, रात के घंटे और मंज़ूरी जाँचती हैं। मनाही हमेशा अनुमति से ऊपर रहती है।" },
    { t: "इंसान मंज़ूरी देता है", d: "समन्वयक मंज़ूरी देता है। केवल अनुमत कदम पहुँचाए जाते हैं, यहाँ डेमो रूप में।" },
  ],
  polTitle: "Cedar के नियम",
  tryDemo: "डेमो आज़माएँ",
  demoTitle: "गाइडेड डेमो",
  demoSteps: ["दृश्य", "चूक", "सीढ़ी", "मंज़ूरी"],
  d1Title: "दृश्य चुनिए",
  d1Sub: "रमेश जी के आसपास क्या हो रहा है, चुनिए।",
  coldLabel: "शीत लहर चेतावनी",
  coldHint: "नकली मौसम चेतावनी (फ़्लैग, लाइव डेटा नहीं)",
  nightLabel: "रात का समय",
  nightHint: "शांत घंटे: केवल समन्वयक से संपर्क हो सकता है",
  next: "आगे",
  d2Title: "रमेश जी का चेक-इन छूट गया",
  d2Sub: "एजेंट सीढ़ी सुझाएगा। Cedar हर कदम जाँचेगा।",
  simulate: "चेक-इन छूटना दिखाएँ",
  running: "चल रहा है…",
  d3Title: "Cedar सीढ़ी जाँचता है",
  d3Sub: "हर कदम को एक नामित नीति अनुमति देती है या रोकती है।",
  toApprove: "मंज़ूरी पर जाएँ",
  d4Title: "समन्वयक का फ़ैसला",
  d4Sub: "अनुमत कदमों को मंज़ूरी दें। आपातकाल तब तक रुका रहेगा जब तक आप मंज़ूर न करें।",
  approveAllowed: "अनुमत कदम मंज़ूर करें",
  approveEmergency: "आपातकालीन कॉल मंज़ूर करें",
  approving: "मंज़ूर हो रहा है…",
  again: "फिर से चलाएँ",
  allDone: "सभी कदम पूरे। डिलीवरी डेमो रूप में दर्ज हुई।",
  coordTitle: "एस्केलेशन",
  coordEmpty: "अभी कोई एस्केलेशन नहीं। डेमो चलाइए।",
  refresh: "रीफ़्रेश",
  retry: "फिर कोशिश करें",
  loadFail: "एस्केलेशन लोड नहीं हो सके।",
  agent: "एजेंट",
  logTitle: "डिलीवरी लॉग (डेमो)",
  draft: "संदेश का मसौदा (हिंदी)",
  allow: "ALLOW",
  deny: "DENY",
  simNote: "नकली: मौसम चेतावनी एक फ़्लैग है, एजेंट तय योजना इस्तेमाल करता है, और डिलीवरी डेमो है।",
  tApproved: "मंज़ूर। अनुमत कदम डेमो डिलीवरी के रूप में दर्ज हुए।",
  tEmergency: "आपातकाल मंज़ूर। Cedar ने दोबारा जाँचकर अनुमति दी।",
  tCheckin: "चेक-इन दर्ज हो गया।",
  status: { PENDING_APPROVAL: "मंज़ूरी का इंतज़ार", APPROVED: "मंज़ूर", BLOCKED: "रोका गया" },
  delivery: { PENDING: "लंबित", DRY_RUN_SENT: "दर्ज (डेमो)", BLOCKED: "रोका गया", SENT: "भेजा गया" },
  roles: { neighbour: "पड़ोसी", coordinator: "समन्वयक", emergency: "आपातकालीन सेवा" },
  pol: {
    "allow-neighbour-nudge": "शीत लहर में चेक-इन छूटने पर पड़ोसी को सूचित किया जा सकता है",
    "allow-coordinator-escalation": "चेक-इन छूटने पर समन्वयक को सूचित किया जा सकता है",
    "allow-emergency-after-approval": "आपातकालीन कॉल केवल समन्वयक की मंज़ूरी के बाद",
    "forbid-no-consent": "जिसने सहमति नहीं दी, उससे कभी संपर्क नहीं",
    "forbid-quiet-hours": "रात में केवल समन्वयक से संपर्क हो सकता है",
    "forbid-emergency-without-approval": "मंज़ूरी के बिना आपातकालीन कॉल रोकता है",
    "no-matching-permit": "अभी कोई नीति इसकी अनुमति नहीं देती",
  },
};
const DICT: Record<Lang, Dict> = { en, hi };

const POLICY_ORDER = [
  "allow-neighbour-nudge",
  "allow-coordinator-escalation",
  "allow-emergency-after-approval",
  "forbid-no-consent",
  "forbid-quiet-hours",
  "forbid-emergency-without-approval",
];
const ROLE_ICON: Record<string, string> = { neighbour: "🏠", coordinator: "🧑‍⚕️", emergency: "🚨" };
const STATUS_STYLE: Record<string, string> = {
  PENDING_APPROVAL: "bg-amber-500/15 text-amber-700 ring-amber-500/40 dark:text-amber-300",
  APPROVED: "bg-emerald-500/15 text-emerald-700 ring-emerald-500/40 dark:text-emerald-300",
  BLOCKED: "bg-rose-500/15 text-rose-700 ring-rose-500/40 dark:text-rose-300",
};

/* ---------- api ---------- */
async function call(path: string, body?: object) {
  const res = await fetch(`${API}${path}`, {
    method: body ? "POST" : "GET",
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`${path} failed (${res.status})`);
  return res.json();
}

/* ---------- shared styles ---------- */
const glass =
  "rounded-3xl border backdrop-blur-xl shadow-xl transition duration-300 " +
  "border-white/50 bg-white/60 shadow-indigo-900/5 " +
  "dark:border-white/10 dark:bg-white/[0.06] dark:shadow-black/30";
const btn =
  "rounded-2xl font-semibold text-white shadow-lg transition duration-200 " +
  "active:scale-[0.97] hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50";

/* ---------- small components ---------- */
function Ladder({ e, t, stagger }: { e: Escalation; t: Dict; stagger: boolean }) {
  return (
    <ol className="relative space-y-3 pl-10 before:absolute before:bottom-5 before:left-[15px] before:top-5 before:w-px before:bg-linear-to-b before:from-indigo-400/60 before:to-fuchsia-400/20">
      {e.steps.map((s, i) => {
        const delay = stagger ? `${i * 450}ms` : "0ms";
        return (
          <li
            key={s.role}
            className="anim-rise relative rounded-2xl border border-white/30 bg-white/40 p-3.5 dark:border-white/10 dark:bg-white/[0.04]"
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
              <span
                className={`anim-pop rounded-full px-3 py-1 text-xs font-extrabold tracking-wide ring-1 ${
                  s.allowed
                    ? "bg-emerald-500/15 text-emerald-700 ring-emerald-500/40 shadow-[0_0_14px_rgba(16,185,129,0.35)] dark:text-emerald-300"
                    : "bg-rose-500/15 text-rose-700 ring-rose-500/40 shadow-[0_0_14px_rgba(244,63,94,0.35)] dark:text-rose-300"
                }`}
                style={{ animationDelay: delay }}
              >
                {s.allowed ? t.allow : t.deny}
              </span>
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

function Log({ e, t }: { e: Escalation; t: Dict }) {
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

function Actions({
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

function Toggle({
  label,
  hint,
  on,
  onChange,
}: {
  label: string;
  hint: string;
  on: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className="flex w-full items-center justify-between gap-4 rounded-2xl border border-white/30 bg-white/40 p-4 text-left transition active:scale-[0.99] dark:border-white/10 dark:bg-white/[0.04]"
    >
      <span>
        <span className="block font-medium">{label}</span>
        <span className="block text-xs opacity-65">{hint}</span>
      </span>
      <span className={`relative h-7 w-12 shrink-0 rounded-full transition ${on ? "bg-indigo-600" : "bg-slate-400/50"}`}>
        <span
          className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${on ? "left-[22px]" : "left-0.5"}`}
        />
      </span>
    </button>
  );
}

/* ---------- page ---------- */
export default function Home() {
  const [lang, setLang] = useState<Lang>("en");
  const [dark, setDark] = useState(true);
  const [tab, setTab] = useState<Tab>("elder");
  const [items, setItems] = useState<Escalation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState("");
  const [checkedIn, setCheckedIn] = useState(false);
  const [cold, setCold] = useState(true);
  const [night, setNight] = useState(false);
  const [step, setStep] = useState(1);
  const [curId, setCurId] = useState<string | null>(null);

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

  async function simulate() {
    setBusy("trigger");
    try {
      const r = await call("/trigger", { elder_id: "ramesh", cold_wave_active: cold, quiet_hours: night });
      await refresh();
      setCurId(r.created?.[0] ?? null);
      setStep(3);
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

  function resetDemo() {
    setStep(1);
    setCurId(null);
  }

  const cur = items.find((i) => i.escalation_id === curId) ?? null;
  const curEmergency = cur?.steps.find((s) => s.role === "emergency");
  const curDone = !!cur && cur.status === "APPROVED" && curEmergency?.delivery !== "BLOCKED";

  const tabs: { id: Tab; icon: string }[] = [
    { id: "elder", icon: "💚" },
    { id: "flow", icon: "🧭" },
    { id: "demo", icon: "▶️" },
    { id: "coord", icon: "🧑‍⚕️" },
  ];

  return (
    <main className="relative min-h-screen overflow-hidden bg-linear-to-br from-sky-100 via-indigo-100 to-fuchsia-100 text-slate-900 dark:from-slate-950 dark:via-indigo-950 dark:to-slate-900 dark:text-slate-100">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="blob absolute -left-24 top-10 h-80 w-80 rounded-full bg-indigo-400/30 blur-3xl dark:bg-indigo-500/25" />
        <div
          className="blob absolute right-0 top-1/3 h-96 w-96 rounded-full bg-sky-400/30 blur-3xl dark:bg-cyan-500/15"
          style={{ animationDelay: "-7s" }}
        />
        <div
          className="blob absolute bottom-0 left-1/3 h-80 w-80 rounded-full bg-fuchsia-400/25 blur-3xl dark:bg-fuchsia-600/15"
          style={{ animationDelay: "-13s" }}
        />
      </div>

      <div className="relative z-10 mx-auto flex min-h-screen max-w-md flex-col px-4">
        {/* header */}
        <header className="flex items-center justify-between gap-2 py-4">
          <div>
            <h1 className="bg-linear-to-r from-indigo-600 via-sky-600 to-fuchsia-600 bg-clip-text text-2xl font-extrabold tracking-tight text-transparent dark:from-indigo-300 dark:via-sky-300 dark:to-fuchsia-300">
              Angeethi Watch
            </h1>
            <p className="text-[11px] opacity-65">{t.tagline}</p>
          </div>
          <div className="flex items-center gap-2 text-xs font-semibold">
            <button
              onClick={() => setLang(lang === "en" ? "hi" : "en")}
              aria-label="Switch language"
              className={`${glass} px-3 py-1.5`}
            >
              {lang === "en" ? "हिं" : "EN"}
            </button>
            <button
              onClick={() => setDark(!dark)}
              aria-label="Toggle light or dark theme"
              className={`${glass} px-3 py-1.5`}
            >
              {dark ? "☀️" : "🌙"}
            </button>
          </div>
        </header>

        {/* screens */}
        <div key={tab} className="anim-rise flex-1 pb-28">
          {/* ---------- ELDER ---------- */}
          {tab === "elder" && (
            <section className="flex flex-col items-center pt-6 text-center">
              <p className="text-lg opacity-80">{t.hello}</p>
              <h2 className="mt-1 text-3xl font-bold">{t.ask}</h2>

              <div className="my-10 flex h-64 items-center justify-center">
                {checkedIn ? (
                  <div className="anim-pop flex h-56 w-56 items-center justify-center rounded-full bg-linear-to-br from-emerald-500 to-teal-400 text-8xl text-white shadow-2xl shadow-emerald-500/40">
                    ✓
                  </div>
                ) : (
                  <button
                    onClick={checkin}
                    disabled={!!busy}
                    aria-label={t.fine}
                    className="pulse-ring h-56 w-56 rounded-full bg-linear-to-br from-emerald-600 to-teal-500 text-4xl font-extrabold text-white shadow-2xl shadow-emerald-600/40 transition active:scale-95 disabled:opacity-60"
                  >
                    {busy === "checkin" ? t.sending : t.fine}
                  </button>
                )}
              </div>

              {checkedIn ? (
                <p className="anim-rise text-xl font-medium text-emerald-700 dark:text-emerald-300">{t.thanks}</p>
              ) : (
                <p className="max-w-xs text-sm leading-relaxed opacity-70">{t.hint}</p>
              )}
            </section>
          )}

          {/* ---------- FLOW ---------- */}
          {tab === "flow" && (
            <section>
              <h2 className="text-2xl font-bold">{t.flowTitle}</h2>
              <p className="mb-5 text-sm opacity-70">{t.flowSub}</p>

              <ol className="relative space-y-3 pl-12 before:absolute before:bottom-6 before:left-[19px] before:top-6 before:w-px before:bg-linear-to-b before:from-indigo-400/70 before:to-fuchsia-400/20">
                {t.steps.map((s, i) => (
                  <li
                    key={s.t}
                    className={`${glass} anim-rise relative p-4`}
                    style={{ animationDelay: `${i * 90}ms` }}
                  >
                    <span className="absolute -left-12 top-3.5 flex h-10 w-10 items-center justify-center rounded-full bg-linear-to-br from-indigo-600 to-violet-600 font-bold text-white shadow-lg shadow-indigo-600/40">
                      {i + 1}
                    </span>
                    <p className="font-semibold">{s.t}</p>
                    <p className="mt-0.5 text-sm opacity-75">{s.d}</p>
                  </li>
                ))}
              </ol>

              <h3 className="mb-2 mt-7 font-semibold">{t.polTitle}</h3>
              <div className="space-y-2">
                {POLICY_ORDER.map((p, i) => (
                  <div
                    key={p}
                    className={`${glass} anim-rise p-3`}
                    style={{ animationDelay: `${500 + i * 70}ms` }}
                  >
                    <code
                      className={`rounded-md px-2 py-0.5 font-mono text-[11px] ${
                        p.startsWith("forbid")
                          ? "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                          : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      }`}
                    >
                      {p}
                    </code>
                    <p className="mt-1 text-sm opacity-80">{t.pol[p]}</p>
                  </div>
                ))}
              </div>

              <button
                onClick={() => setTab("demo")}
                className={`${btn} mt-6 w-full bg-linear-to-r from-indigo-600 to-violet-600 py-4`}
              >
                {t.tryDemo} →
              </button>
              <p className="mt-3 text-center text-[11px] opacity-60">{t.simNote}</p>
            </section>
          )}

          {/* ---------- DEMO ---------- */}
          {tab === "demo" && (
            <section>
              <h2 className="text-2xl font-bold">{t.demoTitle}</h2>
              <div className="mb-5 mt-3 grid grid-cols-4 gap-2">
                {t.demoSteps.map((label, i) => (
                  <div key={label}>
                    <div
                      className={`h-1.5 rounded-full transition-all duration-500 ${
                        i + 1 <= step ? "bg-indigo-600" : "bg-slate-400/30"
                      }`}
                    />
                    <p className={`mt-1 text-[11px] ${i + 1 === step ? "font-semibold" : "opacity-50"}`}>{label}</p>
                  </div>
                ))}
              </div>

              <div key={step} className="anim-rise">
                {step === 1 && (
                  <div className={`${glass} space-y-3 p-5`}>
                    <h3 className="text-lg font-semibold">{t.d1Title}</h3>
                    <p className="text-sm opacity-70">{t.d1Sub}</p>
                    <Toggle label={`❄️ ${t.coldLabel}`} hint={t.coldHint} on={cold} onChange={setCold} />
                    <Toggle label={`🌙 ${t.nightLabel}`} hint={t.nightHint} on={night} onChange={setNight} />
                    <button
                      onClick={() => setStep(2)}
                      className={`${btn} w-full bg-linear-to-r from-indigo-600 to-violet-600 py-3.5`}
                    >
                      {t.next} →
                    </button>
                  </div>
                )}

                {step === 2 && (
                  <div className={`${glass} space-y-4 p-5 text-center`}>
                    <p className="text-5xl">📵</p>
                    <h3 className="text-lg font-semibold">{t.d2Title}</h3>
                    <p className="text-sm opacity-70">{t.d2Sub}</p>
                    <button
                      onClick={simulate}
                      disabled={!!busy}
                      className={`${btn} w-full bg-linear-to-r from-indigo-600 to-violet-600 py-4`}
                    >
                      {busy === "trigger" ? t.running : t.simulate}
                    </button>
                  </div>
                )}

                {step === 3 && (
                  <div>
                    <h3 className="text-lg font-semibold">{t.d3Title}</h3>
                    <p className="mb-4 text-sm opacity-70">{t.d3Sub}</p>
                    {cur ? (
                      <>
                        <Ladder e={cur} t={t} stagger />
                        <button
                          onClick={() => setStep(4)}
                          className={`${btn} anim-rise mt-5 w-full bg-linear-to-r from-indigo-600 to-violet-600 py-3.5`}
                          style={{ animationDelay: "1600ms" }}
                        >
                          {t.toApprove} →
                        </button>
                      </>
                    ) : (
                      <div className="skeleton h-40 rounded-2xl" />
                    )}
                  </div>
                )}

                {step === 4 && (
                  <div>
                    <h3 className="text-lg font-semibold">{t.d4Title}</h3>
                    <p className="mb-4 text-sm opacity-70">{t.d4Sub}</p>
                    {cur ? (
                      <>
                        <Ladder e={cur} t={t} stagger={false} />
                        <Actions e={cur} t={t} busy={busy} onApprove={approve} />
                        <Log e={cur} t={t} />
                        {curDone && (
                          <p className="anim-rise mt-4 rounded-2xl bg-emerald-500/15 p-3 text-center text-sm text-emerald-700 dark:text-emerald-300">
                            {t.allDone}
                          </p>
                        )}
                      </>
                    ) : (
                      <div className="skeleton h-40 rounded-2xl" />
                    )}
                    <button onClick={resetDemo} className={`${glass} mt-4 w-full py-3 text-sm font-semibold`}>
                      ↺ {t.again}
                    </button>
                  </div>
                )}
              </div>
              <p className="mt-5 text-center text-[11px] opacity-60">{t.simNote}</p>
            </section>
          )}

          {/* ---------- COORDINATOR ---------- */}
          {tab === "coord" && (
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold">{t.coordTitle}</h2>
                <button onClick={refresh} className={`${glass} px-3 py-1.5 text-xs font-semibold`}>
                  ↻ {t.refresh}
                </button>
              </div>

              {error && (
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
                  <span>{t.loadFail}</span>
                  <button onClick={refresh} className="rounded-lg bg-rose-600 px-3 py-1 font-semibold text-white">
                    {t.retry}
                  </button>
                </div>
              )}

              {loading && (
                <div className="space-y-3">
                  {[0, 1].map((i) => (
                    <div key={i} className={`${glass} space-y-3 p-4`}>
                      <div className="skeleton h-5 w-1/2 rounded-lg" />
                      <div className="skeleton h-16 rounded-xl" />
                    </div>
                  ))}
                </div>
              )}

              {!loading && !error && items.length === 0 && (
                <div className={`${glass} p-10 text-center`}>
                  <p className="text-4xl">❄️</p>
                  <p className="mt-2 text-sm opacity-70">{t.coordEmpty}</p>
                </div>
              )}

              {items.map((e, idx) => (
                <article
                  key={e.escalation_id}
                  className={`${glass} anim-rise p-4`}
                  style={{ animationDelay: `${Math.min(idx, 5) * 70}ms` }}
                >
                  <div className="mb-3 flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-semibold">{e.elder_name}</h3>
                      <p className="text-[11px] opacity-60">
                        {new Date(e.created_at).toLocaleString()} · {t.agent}: {e.agent_source}
                        {e.context.quiet_hours ? " · 🌙" : ""}
                        {e.context.cold_wave_active ? " · ❄️" : ""}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ${
                        STATUS_STYLE[e.status] ?? "bg-slate-500/15 ring-slate-500/30"
                      }`}
                    >
                      {t.status[e.status] ?? e.status}
                    </span>
                  </div>
                  <Ladder e={e} t={t} stagger={false} />
                  <Actions e={e} t={t} busy={busy} onApprove={approve} />
                  <Log e={e} t={t} />
                </article>
              ))}
            </section>
          )}
        </div>
      </div>

      {/* bottom nav */}
      <nav
        aria-label="Main"
        className="fixed bottom-3 left-1/2 z-20 w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className={`${glass} grid grid-cols-4 gap-1 p-1.5`}>
          {tabs.map((x) => (
            <button
              key={x.id}
              onClick={() => setTab(x.id)}
              aria-label={t.nav[x.id]}
              aria-current={tab === x.id ? "page" : undefined}
              className={`flex flex-col items-center gap-0.5 rounded-2xl py-2 text-[11px] font-semibold transition duration-300 ${
                tab === x.id
                  ? "bg-linear-to-br from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-600/30"
                  : "opacity-70 hover:opacity-100"
              }`}
            >
              <span className="text-lg leading-none">{x.icon}</span>
              {t.nav[x.id]}
            </button>
          ))}
        </div>
      </nav>

      {toast && (
        <div
          role="status"
          className={`${glass} anim-toast fixed bottom-28 left-1/2 z-30 max-w-[90vw] -translate-x-1/2 px-5 py-3 text-center text-sm font-medium`}
        >
          {toast}
        </div>
      )}
    </main>
  );
}