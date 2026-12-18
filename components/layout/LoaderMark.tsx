/**
 * Tampilan loader IPM (dipakai BootLoader dan app/loading.tsx).
 * Murni CSS + SVG inline: tidak butuh JavaScript, framer-motion, atau Tailwind,
 * jadi tetap bergerak walaupun halaman masih setengah termuat.
 */

const SIZE = 48;
const C = SIZE / 2;

const hexPoints = (r: number) =>
  [0, 60, 120, 180, 240, 300]
    .map((a) => {
      const rad = (a * Math.PI) / 180;
      return `${(C + r * Math.cos(rad)).toFixed(1)},${(C + r * Math.sin(rad)).toFixed(1)}`;
    })
    .join(" ");

// Empat motif garis, mengikuti gaya "kotak menyala bergantian".
const TILES = [
  // lingkaran berlapis
  <g key="circle">
    {[21, 16, 11, 6, 2].map((r) => (
      <circle key={r} cx={C} cy={C} r={r} />
    ))}
  </g>,
  // belah ketupat berlapis
  <g key="diamond">
    {[22, 16, 10, 4].map((s) => (
      <polygon key={s} points={`${C},${C - s} ${C + s},${C} ${C},${C + s} ${C - s},${C}`} />
    ))}
  </g>,
  // segi enam berlapis
  <g key="hex">
    {[22, 16, 10, 4].map((r) => (
      <polygon key={r} points={hexPoints(r)} />
    ))}
  </g>,
  // chevron
  <g key="chevron">
    {[4, 13, 22, 31].map((y) => (
      <polyline key={y} points={`3,${y + 13} ${C},${y} ${SIZE - 3},${y + 13}`} />
    ))}
  </g>,
];

export default function LoaderMark({ children }: { children?: React.ReactNode }) {
  return (
    <>
      <div className="lm-root">
        <div className="lm-logo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo/logo-ipm.png" alt="Logo IPM" width={72} height={72} />
        </div>

        <div className="lm-tiles" aria-hidden="true">
          {TILES.map((t, i) => (
            <svg
              key={i}
              className="lm-tile"
              style={{ animationDelay: `${i * 0.4}s` }}
              width={SIZE}
              height={SIZE}
              viewBox={`0 0 ${SIZE} ${SIZE}`}
              fill="none"
              stroke="#fff"
              strokeWidth="2.2"
              strokeLinejoin="round"
            >
              {t}
            </svg>
          ))}
        </div>

        {children}
      </div>

      <style>{`
        .lm-root { display:flex; flex-direction:column; align-items:center; }
        .lm-logo {
          width: 104px; height: 104px; border-radius: 9999px; background: #fff;
          display:flex; align-items:center; justify-content:center;
          box-shadow: 0 10px 30px rgba(0,0,0,.18);
          animation: lm-rise .7s cubic-bezier(.16,1,.3,1) both;
        }
        .lm-logo img { object-fit: contain; }
        .lm-tiles { display:flex; gap:14px; margin-top:40px; }
        .lm-tile { opacity:.3; animation: lm-glow 1.6s ease-in-out infinite; }
        @keyframes lm-glow {
          0%   { opacity:.3; }
          10%  { opacity:1; }
          25%  { opacity:1; }
          40%  { opacity:.3; }
          100% { opacity:.3; }
        }
        @keyframes lm-rise { from { opacity:0; transform: translateY(10px); } to { opacity:1; transform:none; } }
        @keyframes lm-fadein { from { opacity:0; } to { opacity:1; } }
        @media (prefers-reduced-motion: reduce) {
          .lm-tile { animation:none; opacity:.85; }
          .lm-logo { animation:none; }
        }
      `}</style>
    </>
  );
}

// Latar penuh layar bersama: gradasi biru ke hijau identitas IPM.
export const LOADER_BG =
  "linear-gradient(135deg, #0b57d0 0%, #0a6aa8 55%, #0a9a63 100%)";
