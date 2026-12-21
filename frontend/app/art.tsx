export function Logo({ size = 36 }: { size?: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} role="img" aria-label="Angeethi Watch logo">
      <rect width="32" height="32" rx="10" fill="#4f46e5" />
      <path d="M16 5c2 5 7 7 7 13a7 7 0 0 1-14 0c0-3 2-5 3-8 1 1 2 2 2 4 1-3 2-5 2-9z" fill="#fff" />
      <path d="M16 15c1 2 3 3 3 5a3 3 0 0 1-6 0c0-2 2-3 3-5z" fill="#f59e0b" />
    </svg>
  );
}

export function Clock({ spin }: { spin: boolean }) {
  return (
    <svg viewBox="0 0 32 32" className="h-5 w-5" aria-hidden>
      <circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" strokeWidth="2.5" />
      <line x1="16" y1="16" x2="16" y2="7" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className={spin ? "clockhand" : undefined} />
      <line x1="16" y1="16" x2="22" y2="16" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

const STARS: [number, number][] = [[30, 20], [70, 42], [110, 16], [200, 26], [300, 72], [44, 78], [240, 14]];

export function HomeHero() {
  return (
    <svg viewBox="0 0 320 160" preserveAspectRatio="xMidYMid slice" className="h-full w-full" role="img" aria-label="A village house on a snowy night">
      <rect width="320" height="160" fill="#1e1b4b" />
      <circle cx="262" cy="34" r="16" fill="#fef3c7" />
      <circle cx="269" cy="30" r="14" fill="#1e1b4b" />
      {STARS.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="1.4" fill="#fff" opacity="0.8" />
      ))}
      <path d="M0 126c40-14 90-10 140-4s120 8 180-6V160H0z" fill="#e0e7ff" />
      <rect x="118" y="84" width="84" height="48" fill="#7c4a2d" />
      <polygon points="108,86 160,48 212,86" fill="#3f2a1d" />
      <path d="M104 88l56-42 56 42-8 2-48-35-48 35z" fill="#f8fafc" opacity="0.92" />
      <rect x="186" y="52" width="10" height="22" fill="#5b3a29" />
      <rect x="132" y="96" width="22" height="20" rx="3" fill="#fbbf24" />
      <rect x="168" y="102" width="20" height="30" rx="3" fill="#3f2a1d" />
      <path className="smoke" d="M191 50c-6-8 6-12 0-22" stroke="#cbd5e1" strokeWidth="4" strokeLinecap="round" fill="none" />
      {Array.from({ length: 16 }, (_, i) => (
        <circle
          key={i}
          className="snowhero"
          cx={10 + i * 20}
          cy="-6"
          r={1.6 + (i % 3) * 0.5}
          fill="#fff"
          style={{ animationDelay: `${(i % 7) * 0.7}s`, animationDuration: `${4 + (i % 3)}s` }}
        />
      ))}
    </svg>
  );
}

export function Room({ kind }: { kind: "morning" | "distress" | "safe" }) {
  const d = kind === "distress";
  const safe = kind === "safe";
  const label = d ? "Ramesh-ji, cold and unwell, by a coal stove" : safe ? "Ramesh-ji, safe and warm" : "Ramesh-ji at home in the morning";
  return (
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" className="h-full w-full" role="img" aria-label={label}>
      <rect width="320" height="200" fill={d ? "#334155" : safe ? "#fde7c8" : "#fbe3c4"} />
      <rect y="158" width="320" height="42" fill={d ? "#1f2937" : "#c08457"} />

      <rect x="24" y="28" width="86" height="80" rx="6" fill={d ? "#1e293b" : "#bae6fd"} stroke="#8b5e3c" strokeWidth="5" />
      {d ? (
        [32, 44, 56, 70, 82, 94, 102].map((x, i) => (
          <circle key={i} className="flake" cx={x} cy="34" r="2" fill="#fff" style={{ animationDelay: `${i * 0.45}s` }} />
        ))
      ) : (
        <circle cx="48" cy="54" r="11" fill="#fbbf24" />
      )}
      <path d="M67 28v80M24 68h86" stroke="#8b5e3c" strokeWidth="3" />

      <rect x="104" y="146" width="116" height="9" rx="3" fill="#8b5e3c" />
      <rect x="110" y="155" width="6" height="26" fill="#6b4423" />
      <rect x="208" y="155" width="6" height="26" fill="#6b4423" />

      <g className={d ? "shiver" : undefined}>
        <rect x="136" y="104" width="38" height="46" rx="16" fill={d ? "#64748b" : "#f59e0b"} />
        <circle cx="155" cy="92" r="15" fill="#f1c9a0" />
        <path d="M140 90a15 15 0 0 1 30 0c-6-6-24-6-30 0z" fill="#e5e7eb" />
        <circle cx="150" cy="93" r="1.6" fill="#1f2937" />
        <circle cx="160" cy="93" r="1.6" fill="#1f2937" />
        {d ? (
          <path d="M149 103q6-5 12 0" stroke="#1f2937" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        ) : (
          <path d="M149 100q6 6 12 0" stroke="#1f2937" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        )}
        <path d="M128 128h54l6 22h-66z" fill={d ? "#7c3aed" : "#c2410c"} opacity="0.92" />
        {d && <path d="M172 84q4 5 0 9q-4-4 0-9z" fill="#7dd3fc" />}
      </g>

      {d && (
        <g className="anim-pop">
          <circle cx="198" cy="70" r="14" fill="#ef4444" />
          <text x="198" y="77" textAnchor="middle" fontSize="20" fontWeight="700" fill="#fff">!</text>
        </g>
      )}
      {safe && (
        <g className="anim-pop">
          <circle cx="198" cy="70" r="14" fill="#10b981" />
          <path d="M191 70l5 5 9-10" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}

      <path d="M246 162h44l-6 20h-32z" fill="#374151" />
      <ellipse cx="268" cy="162" rx="22" ry="5" fill="#111827" />
      <circle className="ember" cx="260" cy="160" r="4" fill={safe ? "#92400e" : "#f97316"} />
      <circle className="ember" cx="270" cy="159" r="3.4" fill={safe ? "#92400e" : "#fb923c"} style={{ animationDelay: "0.4s" }} />
      <circle className="ember" cx="277" cy="160" r="3" fill={safe ? "#92400e" : "#f97316"} style={{ animationDelay: "0.8s" }} />
      {!safe && (
        <>
          <path className="smoke" d="M266 152c-8-10 8-16 0-28" stroke={d ? "#cbd5e1" : "#94a3b8"} strokeWidth="5" strokeLinecap="round" fill="none" />
          <path className="smoke" d="M278 152c-8-10 8-16 0-28" stroke={d ? "#cbd5e1" : "#94a3b8"} strokeWidth="4" strokeLinecap="round" fill="none" style={{ animationDelay: "1.2s" }} />
        </>
      )}
      {kind === "morning" && (
        <>
          <rect x="196" y="136" width="14" height="12" rx="3" fill="#fff" stroke="#8b5e3c" strokeWidth="1.5" />
          <path className="smoke" d="M203 134c-3-5 3-7 0-12" stroke="#cbd5e1" strokeWidth="2" strokeLinecap="round" fill="none" />
        </>
      )}
    </svg>
  );
}