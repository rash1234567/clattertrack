export function Locomotive() {
  return (
    <svg className="ct-loco" viewBox="0 0 520 168" role="img" aria-label="Locomotive">
      <ellipse cx="250" cy="152" rx="210" ry="8" fill="#140b22" opacity="0.28" />

      <g className="ct-carriage">
        <rect x="8" y="78" width="118" height="58" rx="10" fill="#6d4a86" />
        <rect x="8" y="78" width="118" height="16" rx="8" fill="#8a68a4" />
        <rect x="20" y="98" width="22" height="18" rx="3" fill="#f7e7b2" />
        <rect x="50" y="98" width="22" height="18" rx="3" fill="#d7f6ff" />
        <rect x="80" y="98" width="22" height="18" rx="3" fill="#f7e7b2" />
        <rect x="18" y="72" width="98" height="8" rx="3" fill="#c9a15a" />
      </g>

      <g className="ct-tender">
        <rect x="132" y="84" width="78" height="52" rx="8" fill="#5c2a3e" />
        <rect x="140" y="74" width="62" height="16" rx="6" fill="#3d2430" />
        <rect x="146" y="78" width="50" height="8" rx="3" fill="#2a1a22" />
        <rect x="150" y="96" width="42" height="8" rx="2" fill="#8d4a28" />
      </g>

      <path d="M214 92h150l18-26h46l16 26h18v44H214z" fill="#9d2344" />
      <rect x="248" y="70" width="92" height="26" rx="13" fill="#b43352" />
      <rect x="214" y="104" width="196" height="32" rx="8" fill="#7c1636" />
      <rect x="300" y="58" width="58" height="50" rx="8" fill="#64122e" />
      <rect x="312" y="68" width="34" height="22" rx="4" fill="#b7f3ff" />
      <rect x="318" y="74" width="10" height="16" rx="2" fill="#fff6d4" opacity="0.85" />
      <path d="M322 58v-22h18l8 10v12z" fill="#3c2430" />
      <rect x="326" y="28" width="12" height="12" rx="2" fill="#3c2430" />
      <circle className="ct-steam" cx="332" cy="18" r="6" fill="#fff4e4" />
      <circle className="ct-steam ct-steam-b" cx="346" cy="10" r="4" fill="#fff4e4" />

      <circle className="ct-lamp" cx="430" cy="86" r="9" fill="#ffe7a3" />
      <circle cx="430" cy="86" r="4" fill="#fff8df" />
      <path d="M438 100h46l-10 16h-28z" fill="#241820" />
      <rect x="214" y="112" width="16" height="8" rx="2" fill="#f0c36a" />
      <rect x="236" y="86" width="18" height="8" rx="2" fill="#f0c36a" />

      <Wheel cx={48} cy={136} r={15} />
      <Wheel cx={96} cy={136} r={15} />
      <Wheel cx={156} cy={138} r={13} />
      <Wheel cx={196} cy={138} r={13} />
      <Wheel cx={262} cy={140} r={16} />
      <Wheel cx={312} cy={140} r={16} />
      <Wheel cx={392} cy={142} r={12} />
    </svg>
  );
}

function Wheel({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  return (
    <g className="ct-wheel">
      <circle cx={cx} cy={cy} r={r} fill="#241820" />
      <circle cx={cx} cy={cy} r={r * 0.45} fill="#f0c36a" />
      <rect x={cx - 1.2} y={cy - r * 0.7} width="2.4" height={r * 1.4} rx="1" fill="#f0c36a" />
      <rect x={cx - r * 0.7} y={cy - 1.2} width={r * 1.4} height="2.4" rx="1" fill="#f0c36a" />
    </g>
  );
}
