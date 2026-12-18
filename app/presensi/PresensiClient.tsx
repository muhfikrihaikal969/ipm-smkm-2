"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import Link from "next/link";
import { Bricolage_Grotesque, Instrument_Sans } from "next/font/google";
import {
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  X,
  Navigation,
  Loader2,
  ShieldCheck,
  CalendarCheck2,
  Briefcase,
  CalendarX2,
  CalendarClock,
  Lock,
  RefreshCw,
  ChevronDown,
  MapPin,
  ExternalLink,
  Hourglass,
  Info,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const displayFont = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-ipm-display",
  display: "swap",
});
const bodyFont = Instrument_Sans({
  subsets: ["latin"],
  variable: "--font-ipm-body",
  display: "swap",
});

type Anggota = {
  id: string;
  nama: string;
  bidang: string;
};

type ModeLokasi = "sekolah" | "kustom" | "tanpa";

type LokasiSesi = {
  mode_lokasi: ModeLokasi;
  lokasi_nama: string | null;
  lokasi_lat: number | null;
  lokasi_lng: number | null;
  radius_m: number;
};

type SesiAktif = LokasiSesi & {
  id: string;
  nama_kegiatan: string;
  waktu_tutup: string;
};

type Titik = { lat: number; lng: number };

type GpsReading = {
  lat: number;
  lng: number;
  accuracy: number;
  capturedAt: number;
};

type Zone = "idle" | "in" | "out" | "expired";

type KategoriIzin = "umum" | "pkl";
type Cakupan = "sesi" | "tanggal";
type IzinAktif = { kategori: KategoriIzin; sampaiAt: string };

// Batas hari per jenis izin. Server (ajukan_izin) memakai angka yang sama dan tetap penentu akhir.
const MAKS_HARI: Record<KategoriIzin, number> = { umum: 14, pkl: 200 };
const KATEGORI_IZIN: { v: KategoriIzin; label: string; note: string; icon: typeof Briefcase }[] = [
  { v: "umum", label: "Izin biasa", note: "Keperluan pribadi atau sekolah", icon: CalendarX2 },
  { v: "pkl", label: "Sedang PKL", note: "Berlaku selama masa PKL", icon: Briefcase },
];
const DURASI_CEPAT: Record<KategoriIzin, { hari: number; label: string }[]> = {
  umum: [
    { hari: 1, label: "1 hari" },
    { hari: 2, label: "2 hari" },
    { hari: 3, label: "3 hari" },
    { hari: 7, label: "1 minggu" },
  ],
  pkl: [
    { hari: 30, label: "1 bulan" },
    { hari: 90, label: "3 bulan" },
    { hari: 180, label: "6 bulan" },
  ],
};

// Sekolah dipakai sebagai lokasi bawaan. Rapat di luar sekolah memakai titik yang
// ditandai admin per sesi. Server (submit_presensi_aman) tetap penentu akhir.
const SCHOOL = { lat: -6.4307877443825925, lng: 106.96295062175803, name: "SMK Muhammadiyah 2 Cileungsi" };
const SCHOOL_RADIUS_M = 100;
const LOKASI_COLS = "mode_lokasi, lokasi_nama, lokasi_lat, lokasi_lng, radius_m";
const MAX_GPS_ACCURACY_METERS = 120;
const GPS_FRESHNESS_SECONDS = 90;

// Radar geometry (SVG units). Cincin terluar = 1,5 x radius sesi.
const RADAR_R = 88;
const RADAR_RANGE_FACTOR = 1.5;
const FRESH_CIRCUMFERENCE = 2 * Math.PI * 96;

function getDistanceInMeters(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function normalizeLokasi(row: Record<string, unknown>): LokasiSesi {
  const mode: ModeLokasi =
    row.mode_lokasi === "kustom" || row.mode_lokasi === "tanpa" ? row.mode_lokasi : "sekolah";
  const radius = Number(row.radius_m);
  return {
    mode_lokasi: mode,
    lokasi_nama:
      typeof row.lokasi_nama === "string" && row.lokasi_nama.trim() ? row.lokasi_nama.trim() : null,
    lokasi_lat: typeof row.lokasi_lat === "number" ? row.lokasi_lat : null,
    lokasi_lng: typeof row.lokasi_lng === "number" ? row.lokasi_lng : null,
    radius_m: Number.isFinite(radius) && radius >= 20 ? radius : SCHOOL_RADIUS_M,
  };
}

function resolveTarget(s: LokasiSesi): Titik | null {
  if (s.mode_lokasi === "tanpa") return null;
  if (s.mode_lokasi === "sekolah") return { lat: SCHOOL.lat, lng: SCHOOL.lng };
  return s.lokasi_lat !== null && s.lokasi_lng !== null
    ? { lat: s.lokasi_lat, lng: s.lokasi_lng }
    : null;
}

const mapsUrl = (t: Titik) =>
  `https://www.google.com/maps/search/?api=1&query=${t.lat},${t.lng}`;

function getOrCreateDeviceHash(): string {
  const storageKey = "ipm_smkm2_device_id";
  let baseId = localStorage.getItem(storageKey);

  if (!baseId) {
    baseId =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
    localStorage.setItem(storageKey, baseId);
  }

  const traits = `${navigator.platform || "web"}_${screen.width}x${screen.height}`;
  return `${baseId}_${traits}`.slice(0, 64);
}

function formatRemaining(ms: number) {
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h} jam ${m} menit`;
  if (m > 0) return `${m} menit ${s} detik`;
  return `${s} detik`;
}

// Tanggal "YYYY-MM-DD" menurut WIB, supaya tidak meleset sehari di UTC.
function todayWIB() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
}

function addDays(ymd: string, n: number) {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

function dayCount(from: string, to: string) {
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.round((b - a) / 86400000) + 1;
}

function fmtTgl(v: string) {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T12:00:00+07:00`) : new Date(v);
  if (Number.isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "Asia/Jakarta",
  }).format(d);
}

function useNow(enabled: boolean) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (!enabled) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [enabled]);
  return now;
}

/* ------------------------------------------------------------------ */
/* Styles: design tokens + keyframes, scoped under .ipm-root           */
/* ------------------------------------------------------------------ */
const styles = `
.ipm-root{
  --paper:#EEF1EA;--ink:#0D2A20;--ink-2:#3A5046;--muted:#58695F;
  --line:#D6DED5;--field:#F3F6F1;
  --pine:#0E6B47;--pine-deep:#0A5237;--pine-soft:#DDEFE4;--live:#7FE3B0;
  --red:#B83A2B;--red-soft:#FBE6E2;--amber:#85560A;--amber-soft:#FBEFD6;--blue:#2A5A9A;
  --ease:cubic-bezier(.22,.9,.3,1);
  background:var(--paper);color:var(--ink);
  font-family:var(--font-ipm-body),system-ui,sans-serif;
}
.ipm-display{font-family:var(--font-ipm-display),var(--font-ipm-body),system-ui,sans-serif}
.ipm-num{font-variant-numeric:tabular-nums}
.ipm-muted{color:var(--muted)}
.ipm-focus:focus-visible{outline:2px solid var(--pine);outline-offset:3px}

/* ticket */
.ipm-ticket{filter:drop-shadow(0 18px 28px rgba(13,42,32,.14))}
.ipm-stub{background:var(--ink);color:#fff}
.ipm-notch{position:absolute;top:-12px;width:24px;height:24px;border-radius:50%;background:var(--paper)}
.ipm-body{background:#fff}
.ipm-live{position:relative;display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--live)}
.ipm-live::after{content:"";position:absolute;inset:0;border-radius:50%;background:var(--live);animation:ipm-ping 1.8s ease-out infinite}

/* fields */
.ipm-label{display:block;margin-bottom:.5rem;font-size:.875rem;font-weight:700;color:var(--ink)}
.ipm-field{width:100%;min-height:3rem;border-radius:14px;border:1.5px solid var(--line);background:var(--field);padding:.65rem .95rem;font-size:.9375rem;font-weight:500;color:var(--ink);transition:border-color .2s,box-shadow .2s,background-color .2s}
.ipm-field::placeholder{color:var(--muted)}
.ipm-field:focus-visible{outline:none;border-color:var(--pine);background:#fff;box-shadow:0 0 0 4px rgba(14,107,71,.16)}
select.ipm-field{appearance:none;-webkit-appearance:none;padding-right:2.75rem;cursor:pointer}

/* buttons */
.ipm-btn{min-height:3rem;width:100%;border-radius:14px;padding:.65rem 1rem;font-size:.9375rem;font-weight:700;display:inline-flex;align-items:center;justify-content:center;gap:.5rem;cursor:pointer;transition:background-color .2s,color .2s,transform .12s,box-shadow .2s}
.ipm-btn:active:not(:disabled){transform:scale(.98)}
.ipm-btn:disabled{opacity:.6;cursor:not-allowed}
.ipm-btn-primary{background:var(--pine);color:#fff}
.ipm-btn-primary:hover:not(:disabled){background:var(--pine-deep)}
.ipm-btn-ghost{background:#fff;color:var(--ink);border:1.5px solid var(--ink)}
.ipm-btn-ghost:hover:not(:disabled){background:var(--ink);color:#fff}
.ipm-btn-text{min-height:2.5rem;display:inline-flex;align-items:center;gap:.375rem;padding:0 .5rem;border-radius:10px;font-size:.875rem;font-weight:700;color:var(--pine);cursor:pointer}
.ipm-btn-text:hover{background:var(--pine-soft)}

/* status segmented control */
.ipm-seg{position:relative;display:grid;grid-template-columns:repeat(3,1fr);padding:4px;border-radius:16px;background:var(--field);border:1.5px solid var(--line)}
.ipm-seg-thumb{position:absolute;top:4px;bottom:4px;left:4px;width:calc((100% - 8px) / 3);border-radius:12px;transition:transform .38s var(--ease),background-color .3s}
.ipm-seg-thumb[data-status="hadir"]{background:var(--pine)}
.ipm-seg-thumb[data-status="izin"]{background:var(--amber)}
.ipm-seg-thumb[data-status="sakit"]{background:var(--blue)}
.ipm-seg button{position:relative;z-index:1;min-height:2.75rem;border-radius:12px;font-size:.9375rem;font-weight:700;color:var(--ink-2);cursor:pointer;transition:color .25s}
.ipm-seg button[aria-pressed="true"]{color:#fff}

/* pilihan izin */
.ipm-opt{display:flex;align-items:flex-start;gap:.65rem;width:100%;min-height:3.5rem;text-align:left;border-radius:14px;border:1.5px solid var(--line);background:var(--field);padding:.75rem .85rem;cursor:pointer;transition:border-color .2s,background-color .2s,box-shadow .2s,transform .12s}
.ipm-opt:hover{border-color:var(--muted)}
.ipm-opt:active{transform:scale(.985)}
.ipm-opt[aria-pressed="true"]{border-color:var(--amber);background:var(--amber-soft);box-shadow:0 0 0 3px rgba(133,86,10,.12)}
.ipm-opt-ico{display:grid;place-items:center;flex:none;width:2.25rem;height:2.25rem;border-radius:10px;background:#fff;color:var(--muted);transition:background-color .25s,color .25s}
.ipm-opt[aria-pressed="true"] .ipm-opt-ico{background:var(--amber);color:#fff}
.ipm-chip{min-height:2.75rem;padding:0 1rem;border-radius:999px;border:1.5px solid var(--line);background:#fff;font-size:.875rem;font-weight:700;color:var(--ink-2);cursor:pointer;transition:background-color .2s,color .2s,border-color .2s,transform .12s}
.ipm-chip:hover{border-color:var(--ink)}
.ipm-chip:active{transform:scale(.97)}
.ipm-chip[aria-pressed="true"]{background:var(--ink);border-color:var(--ink);color:#fff}
input[type="date"].ipm-field{min-width:0;font-variant-numeric:tabular-nums}

/* six-digit code */
.ipm-slot{height:3.5rem;border-radius:14px;border:1.5px solid var(--line);background:var(--field);display:grid;place-items:center;font-size:1.5rem;font-weight:800;transition:border-color .2s,box-shadow .2s,background-color .2s}
.ipm-slot[data-filled="true"]{background:#fff;border-color:var(--ink)}
.ipm-slot[data-active="true"]{background:#fff;border-color:var(--pine);box-shadow:0 0 0 4px rgba(14,107,71,.16)}
.ipm-pop{animation:ipm-pop .24s var(--ease)}
.ipm-caret{width:2px;height:1.5rem;background:var(--pine);animation:ipm-blink 1s steps(1) infinite}

/* location */
.ipm-geo{--zone:var(--muted);--zone-soft:rgba(88,105,95,.06)}
.ipm-geo[data-zone="in"]{--zone:var(--pine);--zone-soft:rgba(14,107,71,.13)}
.ipm-geo[data-zone="out"]{--zone:var(--red);--zone-soft:rgba(184,58,43,.1)}
.ipm-geo[data-zone="expired"]{--zone:var(--amber);--zone-soft:rgba(133,86,10,.1)}
.ipm-geo-panel{border:1.5px solid var(--line);background:var(--field);border-radius:20px;padding:1.25rem 1rem 1rem}
.ipm-zone-text{color:var(--zone)}
.ipm-track{fill:none;stroke:var(--line);stroke-width:3}
.ipm-fresh{fill:none;stroke:var(--zone);stroke-width:3;stroke-linecap:round;transition:stroke-dashoffset 1s linear,stroke .3s}
.ipm-r-outer{fill:#fff;stroke:var(--line);stroke-width:1;stroke-dasharray:3 4}
.ipm-r-zone{fill:var(--zone-soft);stroke:var(--zone);stroke-width:1.75;transition:fill .4s,stroke .4s}
.ipm-r-inner{fill:none;stroke:var(--line);stroke-width:1}
.ipm-cross{stroke:var(--line);stroke-width:1;fill:none}
.ipm-dot-g{transition:transform .8s var(--ease)}
.ipm-dot{fill:var(--zone);stroke:#fff;stroke-width:2.5;transition:fill .3s;animation:ipm-pop .4s var(--ease);transform-box:fill-box;transform-origin:center}
.ipm-dot[data-expired="true"]{opacity:.55}
.ipm-pulse{fill:var(--zone);transform-box:fill-box;transform-origin:center;animation:ipm-pulse 1.9s ease-out infinite}
.ipm-sweep{transform-origin:100px 100px;animation:ipm-spin 1.8s linear infinite}
.ipm-legend{display:flex;justify-content:center;gap:1.25rem;font-size:.8125rem;color:var(--muted)}
.ipm-legend i{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:.375rem;vertical-align:baseline}

/* panels */
.ipm-note{display:flex;gap:.625rem;align-items:flex-start;border-radius:14px;background:var(--field);border:1.5px solid var(--line);padding:.75rem .9rem;font-size:.875rem;line-height:1.5;color:var(--ink-2)}
.ipm-tile{display:grid;place-items:center;width:3rem;height:3rem;border-radius:14px;background:var(--pine-soft);color:var(--pine)}

/* success stamp */
.ipm-burst{background:var(--pine-soft);animation:ipm-burst 1s ease-out .6s both}
.ipm-stamp-ring{stroke:var(--pine);stroke-dasharray:240;stroke-dashoffset:240;animation:ipm-draw .7s var(--ease) .1s forwards}
.ipm-stamp-check{stroke:var(--pine);stroke-dasharray:52;stroke-dashoffset:52;animation:ipm-draw .45s var(--ease) .65s forwards}

/* skeleton */
.ipm-skel{position:relative;overflow:hidden;border-radius:12px;background:rgba(13,42,32,.07)}
.ipm-skel-dark{background:rgba(255,255,255,.12)}
.ipm-skel::after{content:"";position:absolute;inset:0;transform:translateX(-100%);background:linear-gradient(90deg,transparent,rgba(255,255,255,.55),transparent);animation:ipm-shimmer 1.4s infinite}

/* toast */
.ipm-toast{background:var(--ink);color:#fff;box-shadow:0 14px 34px -12px rgba(13,42,32,.5)}
.ipm-toast-bar{position:absolute;left:0;right:0;bottom:0;height:3px;transform-origin:left;background:rgba(255,255,255,.35);animation:ipm-bar 4.5s linear forwards}

/* entrances */
.ipm-rise{animation:ipm-rise .65s var(--ease) both}
.ipm-swap{animation:ipm-swap .28s var(--ease) both}

@keyframes ipm-rise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@keyframes ipm-swap{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
@keyframes ipm-pop{from{opacity:0;transform:scale(.55)}to{opacity:1;transform:scale(1)}}
@keyframes ipm-blink{50%{opacity:0}}
@keyframes ipm-spin{to{transform:rotate(360deg)}}
@keyframes ipm-pulse{0%{opacity:.45;transform:scale(1)}100%{opacity:0;transform:scale(3.4)}}
@keyframes ipm-ping{0%{opacity:.6;transform:scale(1)}100%{opacity:0;transform:scale(3)}}
@keyframes ipm-draw{to{stroke-dashoffset:0}}
@keyframes ipm-burst{0%{opacity:0;transform:scale(.7)}30%{opacity:.9}100%{opacity:0;transform:scale(1.7)}}
@keyframes ipm-shimmer{to{transform:translateX(100%)}}
@keyframes ipm-bar{from{transform:scaleX(1)}to{transform:scaleX(0)}}

@media (prefers-reduced-motion:reduce){
  .ipm-root *,.ipm-root *::before,.ipm-root *::after{
    animation-duration:.01ms !important;animation-iteration-count:1 !important;
    transition-duration:.01ms !important;
  }
}
`;

/* ------------------------------------------------------------------ */
/* Small presentational components                                     */
/* ------------------------------------------------------------------ */

function GpsRadar({
  point,
  zone,
  detecting,
  ageSeconds,
  label,
  radius,
  scale,
}: {
  point: { x: number; y: number } | null;
  zone: Zone;
  detecting: boolean;
  ageSeconds: number;
  label: string;
  radius: number;
  scale: number;
}) {
  const progress = Math.min(1, Math.max(0, ageSeconds / GPS_FRESHNESS_SECONDS));
  const zoneRadius = radius * scale;

  return (
    <svg
      viewBox="0 0 200 200"
      role="img"
      aria-label={label}
      className="mx-auto block w-full max-w-57.5"
    >
      <defs>
        <linearGradient
          id="ipm-sweep-grad"
          gradientUnits="userSpaceOnUse"
          x1="32"
          y1="43"
          x2="100"
          y2="12"
        >
          <stop offset="0" stopColor="#0E6B47" stopOpacity="0" />
          <stop offset="1" stopColor="#0E6B47" stopOpacity="0.4" />
        </linearGradient>
      </defs>

      <circle cx="100" cy="100" r="96" className="ipm-track" />
      {point && (
        <circle
          cx="100"
          cy="100"
          r="96"
          className="ipm-fresh"
          transform="rotate(-90 100 100)"
          strokeDasharray={FRESH_CIRCUMFERENCE}
          strokeDashoffset={FRESH_CIRCUMFERENCE * progress}
        />
      )}

      <circle cx="100" cy="100" r={RADAR_R} className="ipm-r-outer" />
      <circle cx="100" cy="100" r={zoneRadius} className="ipm-r-zone" />
      <circle cx="100" cy="100" r={zoneRadius / 2} className="ipm-r-inner" />
      <path d="M100 14V186M14 100H186" className="ipm-cross" />
      <text
        x="100"
        y={100 + zoneRadius + 11}
        textAnchor="middle"
        fontSize="9"
        fontWeight="600"
        fill="#58695F"
      >
        {radius} m
      </text>

      {detecting && (
        <g className="ipm-sweep">
          <path d="M100 100L32.6 43.4A88 88 0 0 1 100 12Z" fill="url(#ipm-sweep-grad)" />
        </g>
      )}

      <circle cx="100" cy="100" r="5" fill="#0D2A20" stroke="#fff" strokeWidth="2" />

      {point && (
        <g className="ipm-dot-g" style={{ transform: `translate(${point.x}px, ${point.y}px)` }}>
          {zone === "in" && <circle cx="100" cy="100" r="6.5" className="ipm-pulse" />}
          <circle
            cx="100"
            cy="100"
            r="6.5"
            className="ipm-dot"
            data-expired={zone === "expired"}
          />
        </g>
      )}
    </svg>
  );
}

function CodeInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (next: string) => void;
}) {
  const [focused, setFocused] = useState(false);
  const active = Math.min(value.length, 5);

  return (
    <div className="relative">
      <div className="grid grid-cols-6 gap-2" aria-hidden="true">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="ipm-slot ipm-display ipm-num"
            data-filled={i < value.length}
            data-active={focused && i === active}
          >
            {value[i] ? (
              <span key={`${i}-${value[i]}`} className="ipm-pop">
                {value[i]}
              </span>
            ) : focused && i === active ? (
              <span className="ipm-caret" />
            ) : null}
          </div>
        ))}
      </div>
      <input
        id="input-kode-akses"
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]{6}"
        required
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 6))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        className="absolute inset-0 h-full w-full cursor-text opacity-0"
      />
    </div>
  );
}

function Stamp() {
  return (
    <div className="relative mx-auto size-24">
      <span className="ipm-burst absolute inset-0 rounded-full" />
      <svg viewBox="0 0 96 96" className="relative size-24" aria-hidden="true">
        <circle
          cx="48"
          cy="48"
          r="38"
          fill="none"
          strokeWidth="5"
          transform="rotate(-90 48 48)"
          className="ipm-stamp-ring"
        />
        <path
          d="M31 49l12 12 23-25"
          fill="none"
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="ipm-stamp-check"
        />
      </svg>
    </div>
  );
}

function TicketSkeleton() {
  return (
    <div className="ipm-ticket ipm-rise" style={{ animationDelay: "90ms" }} aria-busy="true">
      <p role="status" className="sr-only">
        Memeriksa sesi rapat aktif...
      </p>
      <div className="ipm-stub space-y-4 rounded-t-[28px] px-6 pb-6 pt-6">
        <div className="ipm-skel ipm-skel-dark h-4 w-24" />
        <div className="ipm-skel ipm-skel-dark h-8 w-4/5" />
        <div className="flex gap-6 pt-2">
          <div className="ipm-skel ipm-skel-dark h-9 w-16" />
          <div className="ipm-skel ipm-skel-dark h-9 w-20" />
          <div className="ipm-skel ipm-skel-dark h-9 w-24" />
        </div>
      </div>
      <div className="ipm-body space-y-5 rounded-b-[28px] px-6 pb-6 pt-7">
        <div className="ipm-skel h-12 w-full" />
        <div className="ipm-skel h-12 w-full" />
        <div className="ipm-skel h-40 w-full" />
      </div>
    </div>
  );
}

function IzinFields({
  idp,
  kategori,
  onKategori,
  allowSesi,
  cakupan,
  onCakupan,
  mulai,
  sampai,
  onMulai,
  onSampai,
  minDate,
  alasan,
  onAlasan,
}: {
  idp: string;
  kategori: KategoriIzin;
  onKategori: (k: KategoriIzin) => void;
  allowSesi: boolean;
  cakupan: Cakupan;
  onCakupan: (c: Cakupan) => void;
  mulai: string;
  sampai: string;
  onMulai: (v: string) => void;
  onSampai: (v: string) => void;
  minDate: string;
  alasan: string;
  onAlasan: (v: string) => void;
}) {
  const pkl = kategori === "pkl";
  const pakaiRentang = !allowSesi || pkl || cakupan === "tanggal";
  const maks = MAKS_HARI[kategori];
  const hari = mulai && sampai ? dayCount(mulai, sampai) : 0;
  const urut = hari >= 1;
  const kelebihan = hari > maks;

  return (
    <div className="space-y-5">
      <fieldset>
        <legend className="ipm-label">Jenis izin</legend>
        <div className="grid grid-cols-1 gap-2.5 min-[380px]:grid-cols-2">
          {KATEGORI_IZIN.map(({ v, label, note, icon: Icon }) => (
            <button
              key={v}
              type="button"
              aria-pressed={kategori === v}
              onClick={() => onKategori(v)}
              className="ipm-opt ipm-focus"
            >
              <span className="ipm-opt-ico">
                <Icon size={18} aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block text-[0.9375rem] font-bold leading-tight">{label}</span>
                <span className="ipm-muted mt-0.5 block text-xs leading-snug">{note}</span>
              </span>
            </button>
          ))}
        </div>
      </fieldset>

      {allowSesi && !pkl && (
        <fieldset>
          <legend className="ipm-label">Berlaku untuk</legend>
          <div className="flex flex-wrap gap-2">
            <button type="button" aria-pressed={cakupan === "sesi"} onClick={() => onCakupan("sesi")} className="ipm-chip ipm-focus">
              Rapat ini saja
            </button>
            <button type="button" aria-pressed={cakupan === "tanggal"} onClick={() => onCakupan("tanggal")} className="ipm-chip ipm-focus">
              Beberapa hari
            </button>
          </div>
        </fieldset>
      )}

      {pakaiRentang && (
        <div key="rentang" className="ipm-swap space-y-3">
          <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2">
            <div>
              <label htmlFor={`${idp}-mulai`} className="ipm-label">
                Mulai
              </label>
              <input
                id={`${idp}-mulai`}
                type="date"
                min={minDate}
                value={mulai}
                onChange={(e) => onMulai(e.target.value)}
                className="ipm-field ipm-num"
              />
            </div>
            <div>
              <label htmlFor={`${idp}-sampai`} className="ipm-label">
                Sampai
              </label>
              <input
                id={`${idp}-sampai`}
                type="date"
                min={mulai || minDate}
                value={sampai}
                onChange={(e) => onSampai(e.target.value)}
                className="ipm-field ipm-num"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2" role="group" aria-label="Pilihan cepat lama izin">
            {DURASI_CEPAT[kategori].map((d) => (
              <button
                key={d.hari}
                type="button"
                aria-pressed={!!mulai && sampai === addDays(mulai, d.hari - 1)}
                onClick={() => mulai && onSampai(addDays(mulai, d.hari - 1))}
                className="ipm-chip ipm-focus"
              >
                {d.label}
              </button>
            ))}
          </div>

          {!urut ? (
            <p className="text-sm font-semibold" style={{ color: "var(--red)" }} role="alert">
              Tanggal selesai harus sama dengan atau setelah tanggal mulai.
            </p>
          ) : kelebihan ? (
            <p className="text-sm font-semibold" style={{ color: "var(--red)" }} role="alert">
              Maksimal {maks} hari untuk jenis izin ini.
            </p>
          ) : (
            <p className="ipm-note">
              <CalendarClock size={16} className="mt-0.5 shrink-0" style={{ color: "var(--amber)" }} aria-hidden="true" />
              <span>
                Berlaku <strong>{fmtTgl(mulai)}</strong> sampai <strong>{fmtTgl(sampai)}</strong> ({hari} hari). Selama itu
                kamu tercatat izin dan tidak perlu absen lagi.
              </span>
            </p>
          )}
        </div>
      )}

      <div>
        <label htmlFor={`${idp}-alasan`} className="ipm-label">
          Alasan izin
        </label>
        <textarea
          id={`${idp}-alasan`}
          rows={3}
          required
          maxLength={250}
          placeholder={pkl ? "Contoh: PKL di PT Maju Jaya, Senin sampai Jumat" : "Tulis alasan izin kamu secara singkat"}
          value={alasan}
          onChange={(e) => onAlasan(e.target.value)}
          className="ipm-field resize-none leading-relaxed"
        />
        <p className="ipm-muted ipm-num mt-1.5 text-right text-xs">{alasan.length}/250</p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function PresensiClient() {
  const [anggotaList, setAnggotaList] = useState<Anggota[]>([]);
  const [sesiAktif, setSesiAktif] = useState<SesiAktif | null>(null);
  const [selectedAnggota, setSelectedAnggota] = useState("");
  const [kodeAkses, setKodeAkses] = useState("");
  const [status, setStatus] = useState<"hadir" | "izin" | "sakit">("hadir");
  const [keterangan, setKeterangan] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingInit, setLoadingInit] = useState(true);

  const [gpsReading, setGpsReading] = useState<GpsReading | null>(null);
  const [gpsAgeSeconds, setGpsAgeSeconds] = useState<number>(0);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [gettingLocation, setGettingLocation] = useState(false);

  const [lockedMemberName, setLockedMemberName] = useState<string | null>(null);

  // Izin: jenis, cakupan, rentang tanggal (WIB), dan form "izin lebih awal" saat belum ada sesi.
  const [todayStr] = useState(todayWIB);
  const [kategoriIzin, setKategoriIzin] = useState<KategoriIzin>("umum");
  const [cakupan, setCakupan] = useState<Cakupan>("sesi");
  const [tglMulai, setTglMulai] = useState(todayStr);
  const [tglSampai, setTglSampai] = useState(todayStr);
  const [izinMukaOpen, setIzinMukaOpen] = useState(false);
  const [izinMukaInfo, setIzinMukaInfo] = useState<string | null>(null);
  const [izinLookup, setIzinLookup] = useState<{ anggotaId: string; data: IzinAktif | null } | null>(null);

  const [toast, setToast] = useState<{
    show: boolean;
    type: "success" | "error";
    message: string;
    id: number;
  }>({
    show: false,
    type: "success",
    message: "",
    id: 0,
  });

  const submitRef = useRef<HTMLButtonElement>(null);

  const showToast = useCallback((type: "success" | "error", message: string) => {
    setToast({ show: true, type, message, id: Date.now() });

    if (type === "error") {
      const el = submitRef.current;
      if (el && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        el.animate(
          [
            { transform: "translateX(0)" },
            { transform: "translateX(-6px)" },
            { transform: "translateX(5px)" },
            { transform: "translateX(-3px)" },
            { transform: "translateX(0)" },
          ],
          { duration: 380, easing: "ease-out" }
        );
      }
    }
  }, []);

  useEffect(() => {
    if (!toast.show) return;
    const timer = setTimeout(() => {
      setToast((prev) => ({ ...prev, show: false }));
    }, 4500);
    return () => clearTimeout(timer);
  }, [toast.show, toast.id]);

  useEffect(() => {
    let isMounted = true;

    async function loadData() {
      const supabase = createClient();

      const sesiQuery = (cols: string) =>
        supabase
          .from("sesi_presensi")
          .select(cols)
          .eq("is_active", true)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

      const [{ data: dataAnggota }, sesiRes] = await Promise.all([
        supabase.from("anggota").select("id, nama, bidang").order("nama", { ascending: true }),
        sesiQuery(`id, nama_kegiatan, waktu_tutup, ${LOKASI_COLS}`),
      ]);

      // Kalau kolom lokasi belum bisa dibaca, jatuh ke query lama (dianggap sesi sekolah).
      let dataSesi = sesiRes.data as Record<string, unknown> | null;
      if (sesiRes.error) {
        const fallback = await sesiQuery("id, nama_kegiatan, waktu_tutup");
        dataSesi = fallback.data as Record<string, unknown> | null;
      }

      if (!isMounted) return;

      if (dataAnggota) setAnggotaList(dataAnggota);
      if (dataSesi) {
        const sesiTyped: SesiAktif = {
          id: String(dataSesi.id),
          nama_kegiatan: String(dataSesi.nama_kegiatan),
          waktu_tutup: String(dataSesi.waktu_tutup),
          ...normalizeLokasi(dataSesi),
        };
        setSesiAktif(sesiTyped);

        const existingLock = localStorage.getItem(`ipm_presensi_done_${sesiTyped.id}`);
        if (existingLock) {
          setLockedMemberName(existingLock);
        }
      }
      setLoadingInit(false);
    }

    loadData();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!gpsReading) return;
    const interval = setInterval(() => {
      const age = Math.floor((Date.now() - gpsReading.capturedAt) / 1000);
      setGpsAgeSeconds(age);
    }, 1000);
    return () => clearInterval(interval);
  }, [gpsReading]);

  // Cek ke server apakah nama yang dipilih sedang dalam masa izin.
  useEffect(() => {
    if (!selectedAnggota) return;
    const ctrl = new AbortController();
    fetch(`/api/presensi/izin?anggotaId=${encodeURIComponent(selectedAnggota)}`, { signal: ctrl.signal, cache: "no-store" })
      .then((r) => r.json())
      .then((j: { aktif?: boolean; kategori?: KategoriIzin; sampaiAt?: string }) => {
        setIzinLookup({
          anggotaId: selectedAnggota,
          data: j.aktif && j.kategori && j.sampaiAt ? { kategori: j.kategori, sampaiAt: j.sampaiAt } : null,
        });
      })
      .catch(() => {});
    return () => ctrl.abort();
  }, [selectedAnggota]);
  const izinAktif = izinLookup && izinLookup.anggotaId === selectedAnggota ? izinLookup.data : null;

  function pilihKategori(k: KategoriIzin) {
    setKategoriIzin(k);
    if (k === "pkl") {
      setCakupan("tanggal");
      if (tglSampai === tglMulai) setTglSampai(addDays(tglMulai, 29));
    } else if (dayCount(tglMulai, tglSampai) > MAKS_HARI.umum) {
      setTglSampai(tglMulai);
    }
  }

  function gantiMulai(v: string) {
    setTglMulai(v);
    if (v && tglSampai && tglSampai < v) setTglSampai(v);
  }

  const now = useNow(sesiAktif !== null);

  // Lokasi sesi: bawaan sekolah, titik kustom dari admin, atau tanpa cek lokasi.
  const mode: ModeLokasi = sesiAktif?.mode_lokasi ?? "sekolah";
  const radius = sesiAktif?.radius_m ?? SCHOOL_RADIUS_M;
  const target = useMemo(() => (sesiAktif ? resolveTarget(sesiAktif) : null), [sesiAktif]);
  const targetLat = target?.lat ?? null;
  const targetLng = target?.lng ?? null;
  const needsGps = mode !== "tanpa";
  const waitingMark = mode === "kustom" && target === null;
  const lokasiLabel =
    mode === "sekolah"
      ? SCHOOL.name
      : mode === "kustom"
      ? sesiAktif?.lokasi_nama ?? "Lokasi rapat"
      : "Tanpa cek lokasi";

  // Admin bisa menandai titik belakangan, jadi sesi diperiksa berkala sampai titiknya ada.
  const sesiId = sesiAktif?.id ?? null;
  useEffect(() => {
    if (!sesiId || !waitingMark) return;
    const supabase = createClient();
    const poll = async () => {
      const { data } = await supabase
        .from("sesi_presensi")
        .select(LOKASI_COLS)
        .eq("id", sesiId)
        .maybeSingle();
      if (data) {
        const next = normalizeLokasi(data as Record<string, unknown>);
        setSesiAktif((prev) => (prev && prev.id === sesiId ? { ...prev, ...next } : prev));
      }
    };
    const timer = setInterval(poll, 10000);
    const onVisible = () => {
      if (!document.hidden) poll();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [sesiId, waitingMark]);

  // Jarak dihitung ulang otomatis kalau titik rapat berubah (admin menandai ulang).
  const distance = useMemo(() => {
    if (!gpsReading || targetLat === null || targetLng === null) return null;
    return Math.round(getDistanceInMeters(gpsReading.lat, gpsReading.lng, targetLat, targetLng));
  }, [gpsReading, targetLat, targetLng]);

  const requestLocation = () => {
    if (!navigator.geolocation) {
      setGpsError("Browser ini tidak mendukung fitur lokasi GPS.");
      return;
    }

    setGettingLocation(true);
    setGpsError(null);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const accuracy = Math.round(pos.coords.accuracy);

        if (accuracy > MAX_GPS_ACCURACY_METERS) {
          setGettingLocation(false);
          setGpsReading(null);
          setGpsError(
            `Sinyal GPS kurang akurat (±${accuracy}m). Nyalakan lokasi presisi tinggi dan coba lagi.`
          );
          return;
        }

        setGpsReading({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy,
          capturedAt: Date.now(),
        });
        setGpsAgeSeconds(0);
        setGettingLocation(false);
      },
      (err) => {
        setGettingLocation(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGpsError("Izin lokasi ditolak. Aktifkan GPS dan izinkan akses lokasi di browser.");
        } else {
          setGpsError("Gagal mengambil koordinat GPS. Pastikan GPS HP dalam keadaan aktif.");
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const isGpsExpired = gpsReading !== null && gpsAgeSeconds > GPS_FRESHNESS_SECONDS;
  const isWithinRadius =
    gpsReading !== null && !isGpsExpired && distance !== null && distance <= radius;

  const zone: Zone = !gpsReading
    ? "idle"
    : isGpsExpired
    ? "expired"
    : isWithinRadius
    ? "in"
    : "out";

  // Position of the user's dot on the radar, relative to the meeting point.
  const radarScale = RADAR_R / (radius * RADAR_RANGE_FACTOR);
  const radarPoint = useMemo(() => {
    if (!gpsReading || targetLat === null || targetLng === null) return null;
    const latRad = (targetLat * Math.PI) / 180;
    const dx = (gpsReading.lng - targetLng) * Math.cos(latRad) * 111320;
    const dy = (gpsReading.lat - targetLat) * 110540;
    const px = dx * radarScale;
    const py = -dy * radarScale;
    const max = RADAR_R - 8;
    const mag = Math.hypot(px, py);
    const k = mag > max ? max / mag : 1;
    return { x: px * k, y: py * k };
  }, [gpsReading, targetLat, targetLng, radarScale]);

  const radarLabel = gettingLocation
    ? "Radar sedang mencari sinyal GPS"
    : gpsReading && distance !== null
    ? `Posisi kamu ${distance} meter dari titik rapat. Batas area ${radius} meter.`
    : "Radar lokasi belum dicek";

  // Session closing time (display only; the server stays the authority).
  const closeAt = sesiAktif ? Date.parse(sesiAktif.waktu_tutup) : NaN;
  const hasClose = Number.isFinite(closeAt);
  const closeLabel = hasClose
    ? `${new Intl.DateTimeFormat("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Jakarta",
      }).format(closeAt)} WIB`
    : null;
  const remainingMs = hasClose && now !== null ? closeAt - now : null;
  const isClosingSoon = remainingMs !== null && remainingMs > 0 && remainingMs < 5 * 60 * 1000;

  async function submitIzin(inSession: boolean) {
    if (!selectedAnggota) {
      showToast("error", "Pilih nama kamu terlebih dahulu.");
      return;
    }
    if (keterangan.trim().length < 3) {
      showToast("error", "Tuliskan alasan izin minimal 3 karakter.");
      return;
    }

    const hanyaSesi = inSession && kategoriIzin === "umum" && cakupan === "sesi";
    if (!hanyaSesi) {
      if (!tglMulai || !tglSampai) {
        showToast("error", "Isi tanggal mulai dan tanggal selesai izin.");
        return;
      }
      if (tglMulai < todayStr) {
        showToast("error", "Tanggal mulai tidak boleh sebelum hari ini.");
        return;
      }
      if (tglSampai < tglMulai) {
        showToast("error", "Tanggal selesai harus sama dengan atau setelah tanggal mulai.");
        return;
      }
      if (dayCount(tglMulai, tglSampai) > MAKS_HARI[kategoriIzin]) {
        showToast("error", `Maksimal ${MAKS_HARI[kategoriIzin]} hari untuk jenis izin ini.`);
        return;
      }
    }

    setLoading(true);
    try {
      const response = await fetch("/api/presensi/izin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          anggotaId: selectedAnggota,
          kategori: kategoriIzin,
          alasan: keterangan.trim(),
          hanyaSesi,
          tanggalMulai: hanyaSesi ? null : tglMulai,
          tanggalSampai: hanyaSesi ? null : tglSampai,
          deviceHash: getOrCreateDeviceHash(),
        }),
      });
      const result = (await response.json()) as { ok?: boolean; error?: string; tercatatDiSesi?: boolean };

      if (!response.ok || !result.ok) {
        setLoading(false);
        showToast("error", result.error || "Pengajuan izin gagal diproses.");
        return;
      }

      const member = anggotaList.find((a) => a.id === selectedAnggota);
      const memberLabel = member ? `${member.nama} (${member.bidang})` : "Pengurus";
      if (sesiAktif && result.tercatatDiSesi) {
        localStorage.setItem(`ipm_presensi_done_${sesiAktif.id}`, memberLabel);
        setLockedMemberName(memberLabel);
      }

      const pesan = hanyaSesi
        ? "Pengajuan izin berhasil dikirim."
        : `Izin tercatat sampai ${fmtTgl(tglSampai)}. Kamu tidak perlu absen lagi selama itu.`;
      showToast("success", pesan);
      if (!inSession) {
        setIzinMukaInfo(`${member ? member.nama : "Izin"}: ${pesan}`);
        setIzinMukaOpen(false);
      }

      setLoading(false);
      setSelectedAnggota("");
      setKeterangan("");
      setKategoriIzin("umum");
      setCakupan("sesi");
      setTglMulai(todayStr);
      setTglSampai(todayStr);
    } catch {
      setLoading(false);
      showToast("error", "Koneksi terputus. Periksa jaringan internet kamu.");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!sesiAktif) {
      showToast("error", "Belum ada sesi rapat yang dibuka oleh pengurus.");
      return;
    }

    if (lockedMemberName) {
      showToast("error", "Perangkat ini sudah digunakan untuk presensi pada sesi ini.");
      return;
    }

    if (!selectedAnggota) {
      showToast("error", "Pilih nama kamu terlebih dahulu.");
      return;
    }

    if (status === "izin") {
      await submitIzin(true);
      return;
    }

    if (status === "hadir" && izinAktif) {
      showToast("error", `Kamu tercatat izin sampai ${fmtTgl(izinAktif.sampaiAt)}. Tidak perlu absen.`);
      return;
    }

    if (status === "hadir") {
      if (!/^\d{6}$/.test(kodeAkses.trim())) {
        showToast("error", "Masukkan 6 digit kode akses sesi.");
        return;
      }

      if (needsGps) {
        if (!target) {
          showToast("error", "Lokasi rapat belum ditandai oleh admin. Tunggu sebentar.");
          return;
        }

        if (!gpsReading) {
          showToast("error", "Klik tombol Deteksi Lokasi Saya terlebih dahulu.");
          return;
        }

        if (isGpsExpired) {
          showToast("error", "Koordinat GPS sudah kedaluwarsa. Klik Cek Ulang lokasi.");
          return;
        }

        if (distance !== null && distance > radius) {
          showToast(
            "error",
            `Posisi di luar radius rapat (${distance} meter, maksimal ${radius}m).`
          );
          return;
        }
      }
    } else if (keterangan.trim().length < 3) {
      showToast("error", "Tuliskan alasan izin atau sakit minimal 3 karakter.");
      return;
    }

    setLoading(true);
    const deviceHash = getOrCreateDeviceHash();

    try {
      const response = await fetch("/api/presensi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sesiId: sesiAktif.id,
          anggotaId: selectedAnggota,
          status,
          kodeAkses: kodeAkses.trim(),
          keterangan: keterangan.trim(),
          latitude: gpsReading?.lat ?? null,
          longitude: gpsReading?.lng ?? null,
          accuracy: gpsReading?.accuracy ?? null,
          gpsTimestamp: gpsReading?.capturedAt ?? null,
          deviceHash,
        }),
      });

      const result = (await response.json()) as { ok?: boolean; error?: string };

      if (!response.ok || !result.ok) {
        setLoading(false);
        showToast("error", result.error || "Presensi gagal diproses.");
        return;
      }

      const member = anggotaList.find((a) => a.id === selectedAnggota);
      const memberLabel = member ? `${member.nama} (${member.bidang})` : "Pengurus";
      localStorage.setItem(`ipm_presensi_done_${sesiAktif.id}`, memberLabel);
      setLockedMemberName(memberLabel);

      setLoading(false);
      showToast(
        "success",
        status === "hadir"
          ? needsGps
            ? "Presensi berhasil tercatat di area rapat."
            : "Presensi berhasil tercatat."
          : "Pengajuan izin atau sakit berhasil dikirim."
      );

      setKodeAkses("");
      setSelectedAnggota("");
      setKeterangan("");
      setGpsReading(null);
    } catch {
      setLoading(false);
      showToast("error", "Koneksi terputus. Periksa jaringan internet kamu.");
    }
  }

  const codeBlock = (
    <div>
      <label htmlFor="input-kode-akses" className="ipm-label">
        Kode akses rapat
      </label>
      <CodeInput value={kodeAkses} onChange={setKodeAkses} />
      <p className="ipm-muted mt-2 text-sm">6 digit, dibagikan panitia di lokasi.</p>
    </div>
  );

  const statusIndex = status === "hadir" ? 0 : status === "izin" ? 1 : 2;
  const alasanLabel = status === "izin" ? "izin" : "sakit";

  const namaSelect = (id: string) => (
    <div>
      <label htmlFor={id} className="ipm-label">
        Nama pengurus
      </label>
      <div className="relative">
        <select id={id} value={selectedAnggota} onChange={(e) => setSelectedAnggota(e.target.value)} required className="ipm-field">
          <option value="">Pilih nama kamu</option>
          {anggotaList.map((a) => (
            <option key={a.id} value={a.id}>
              {a.nama} ({a.bidang})
            </option>
          ))}
        </select>
        <ChevronDown
          size={18}
          className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2"
          style={{ color: "var(--muted)" }}
        />
      </div>
    </div>
  );

  const izinBanner = izinAktif ? (
    <p className="ipm-note ipm-swap" role="status" style={{ background: "var(--amber-soft)", borderColor: "transparent" }}>
      {izinAktif.kategori === "pkl" ? (
        <Briefcase size={16} className="mt-0.5 shrink-0" style={{ color: "var(--amber)" }} />
      ) : (
        <CalendarX2 size={16} className="mt-0.5 shrink-0" style={{ color: "var(--amber)" }} />
      )}
      <span>
        <strong>
          Kamu tercatat izin{izinAktif.kategori === "pkl" ? " (sedang PKL)" : ""} sampai {fmtTgl(izinAktif.sampaiAt)}.
        </strong>{" "}
        Selama itu kamu tidak perlu absen. Kalau rencanamu berubah, hubungi admin.
      </span>
    </p>
  ) : null;

  const izinMukaCard = (
    <section
      className="ipm-rise mt-4 rounded-[28px] bg-white p-6 shadow-[0_18px_28px_-18px_rgba(13,42,32,0.25)]"
      style={{ animationDelay: "160ms" }}
      aria-labelledby="izin-muka-title"
    >
      <div className="flex items-start gap-3.5">
        <div className="ipm-tile shrink-0" style={{ background: "var(--amber-soft)", color: "var(--amber)" }}>
          <CalendarClock size={22} />
        </div>
        <div className="min-w-0">
          <h2 id="izin-muka-title" className="ipm-display text-lg font-bold leading-snug">
            Tidak bisa hadir nanti?
          </h2>
          <p className="ipm-muted mt-1 text-[0.9375rem] leading-relaxed">
            Ajukan izin sekarang, tanpa menunggu rapat dibuka. Selama izin berlaku, kamu tidak perlu absen lagi.
          </p>
        </div>
      </div>

      {izinMukaInfo && (
        <p className="ipm-note ipm-swap mt-4" role="status">
          <CheckCircle2 size={16} className="mt-0.5 shrink-0" style={{ color: "var(--pine)" }} />
          <span>{izinMukaInfo}</span>
        </p>
      )}

      {!izinMukaOpen ? (
        <button
          type="button"
          onClick={() => {
            setIzinMukaInfo(null);
            setIzinMukaOpen(true);
          }}
          className="ipm-btn ipm-btn-ghost ipm-focus mt-5"
        >
          <CalendarClock size={16} />
          <span>Ajukan izin lebih awal</span>
        </button>
      ) : (
        <form
          key="izin-muka"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void submitIzin(false);
          }}
          className="ipm-swap mt-5 space-y-5"
        >
          {namaSelect("muka-anggota")}
          {izinBanner}
          <IzinFields
            idp="muka"
            kategori={kategoriIzin}
            onKategori={pilihKategori}
            allowSesi={false}
            cakupan="tanggal"
            onCakupan={setCakupan}
            mulai={tglMulai}
            sampai={tglSampai}
            onMulai={gantiMulai}
            onSampai={setTglSampai}
            minDate={todayStr}
            alasan={keterangan}
            onAlasan={setKeterangan}
          />
          <div className="grid gap-2.5">
            <button type="submit" disabled={loading || !!izinAktif} className="ipm-btn ipm-btn-primary ipm-focus">
              {loading ? (
                <>
                  <Loader2 size={18} className="animate-spin motion-reduce:animate-none" />
                  <span>Mengirim...</span>
                </>
              ) : (
                <>
                  <ShieldCheck size={18} />
                  <span>Kirim pengajuan izin</span>
                </>
              )}
            </button>
            <button type="button" onClick={() => setIzinMukaOpen(false)} className="ipm-btn-text ipm-focus justify-center">
              Batal
            </button>
          </div>
        </form>
      )}
    </section>
  );

  return (
    <main
      className={`ipm-root ${displayFont.variable} ${bodyFont.variable} min-h-screen px-4 pb-16 pt-16 sm:px-6`}
    >
      <style>{styles}</style>

      {/* Toast */}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-4 z-50 flex justify-center px-4"
      >
        <div
          aria-hidden={!toast.show}
          className={`ipm-toast relative flex w-full max-w-md items-center gap-3 overflow-hidden rounded-2xl py-3.5 pl-4 pr-2 text-sm font-semibold transition-all duration-300 ${
            toast.show
              ? "pointer-events-auto visible translate-y-0 opacity-100"
              : "invisible -translate-y-4 opacity-0"
          }`}
        >
          {toast.type === "success" ? (
            <CheckCircle2 size={20} className="shrink-0" style={{ color: "var(--live)" }} />
          ) : (
            <AlertCircle size={20} className="shrink-0" style={{ color: "#FFB4A8" }} />
          )}
          <span className="flex-1 leading-snug">{toast.message}</span>
          <button
            type="button"
            tabIndex={toast.show ? 0 : -1}
            onClick={() => setToast((prev) => ({ ...prev, show: false }))}
            aria-label="Tutup notifikasi"
            className="ipm-focus inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-xl transition hover:bg-white/10"
          >
            <X size={16} />
          </button>
          {toast.show && <span key={toast.id} className="ipm-toast-bar" aria-hidden="true" />}
        </div>
      </div>

      <div className="mx-auto w-full max-w-md">
        <Link
          href="/"
          className="ipm-focus -ml-2 inline-flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm font-semibold transition hover:bg-black/5"
          style={{ color: "var(--ink-2)" }}
        >
          <ArrowLeft size={16} />
          <span>Kembali ke beranda</span>
        </Link>

        <header className="ipm-rise mb-6 mt-5">
          <p className="text-sm font-semibold" style={{ color: "var(--pine)" }}>
            PR IPM SMK Muda Cileungsi
          </p>
          <h1 className="ipm-display mt-1.5 text-[2.5rem] font-extrabold leading-[1.02] tracking-tight">
            Presensi rapat
          </h1>
          <p className="ipm-muted mt-3 max-w-[36ch] text-[0.9375rem] leading-relaxed">
            {mode === "tanpa"
              ? "Isi kehadiran dengan kode akses dari panitia."
              : "Isi kehadiran langsung di lokasi kegiatan. Posisimu dicek lewat GPS."}
          </p>
        </header>

        {loadingInit ? (
          <TicketSkeleton />
        ) : !sesiAktif ? (
          <>
          <section
            className="ipm-rise rounded-[28px] bg-white p-6 shadow-[0_18px_28px_-18px_rgba(13,42,32,0.25)]"
            style={{ animationDelay: "90ms" }}
          >
            <div className="ipm-tile">
              <CalendarCheck2 size={22} />
            </div>
            <h2 className="ipm-display mt-4 text-xl font-bold">Belum ada sesi rapat</h2>
            <p className="ipm-muted mt-2 text-[0.9375rem] leading-relaxed">
              Sekretaris atau admin akan membuka sesi saat rapat dimulai. Muat ulang halaman ini
              setelah sesi dibuka.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="ipm-btn ipm-btn-ghost ipm-focus mt-5"
            >
              <RefreshCw size={16} />
              <span>Muat ulang</span>
            </button>
          </section>
          {izinMukaCard}
          </>
        ) : (
          <article className="ipm-ticket ipm-rise" style={{ animationDelay: "90ms" }}>
            {/* Ticket stub: session info */}
            <div className="ipm-stub relative overflow-hidden rounded-t-[28px] border-b-2 border-dashed border-white/20 px-6 pb-6 pt-6">
              <svg
                aria-hidden="true"
                viewBox="0 0 200 200"
                className="pointer-events-none absolute -right-16 -top-16 size-52"
                fill="none"
                stroke="white"
                strokeOpacity="0.09"
                strokeWidth="2"
              >
                <circle cx="100" cy="100" r="96" />
                <circle cx="100" cy="100" r="64" />
                <circle cx="100" cy="100" r="32" />
              </svg>

              <div className="relative">
                <p className="flex items-center gap-2.5 text-sm font-semibold" style={{ color: "var(--live)" }}>
                  <span className="ipm-live" aria-hidden="true" />
                  Sesi aktif
                </p>
                <h2 className="ipm-display mt-3 text-[1.625rem] font-bold leading-tight">
                  {sesiAktif.nama_kegiatan}
                </h2>
                <dl className="mt-5 flex flex-wrap gap-x-7 gap-y-3 text-sm">
                  {closeLabel && (
                    <div>
                      <dt className="text-white/70">Ditutup</dt>
                      <dd className="ipm-num mt-0.5 font-bold">{closeLabel}</dd>
                    </div>
                  )}
                  {remainingMs !== null && (
                    <div>
                      <dt className="text-white/70">Sisa waktu</dt>
                      <dd
                        className="ipm-num mt-0.5 font-bold"
                        style={isClosingSoon ? { color: "#FFD58A" } : undefined}
                      >
                        {remainingMs <= 0 ? "Sudah lewat" : formatRemaining(remainingMs)}
                      </dd>
                    </div>
                  )}
                </dl>

                <div className="mt-5 rounded-2xl bg-white/10 p-3.5">
                  <div className="flex items-start gap-2.5">
                    <MapPin size={18} className="mt-0.5 shrink-0" style={{ color: "var(--live)" }} />
                    <div className="min-w-0">
                      <p className="text-xs text-white/70">Lokasi rapat</p>
                      <p className="mt-0.5 wrap-break-word font-bold leading-snug">{lokasiLabel}</p>
                      <p className="mt-0.5 text-sm text-white/70">
                        {mode === "tanpa"
                          ? "Hanya perlu kode akses."
                          : waitingMark
                          ? "Titik rapat belum ditandai admin."
                          : `Radius presensi ${radius} m`}
                      </p>
                    </div>
                  </div>
                  {target && (
                    <a
                      href={mapsUrl(target)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ipm-focus mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-white/25 text-sm font-bold transition hover:bg-white/10"
                    >
                      <span>Buka di Google Maps</span>
                      <ExternalLink size={14} />
                    </a>
                  )}
                </div>
              </div>
            </div>

            {/* Perforation notches */}
            <div className="relative h-0" aria-hidden="true">
              <span className="ipm-notch" style={{ left: -12 }} />
              <span className="ipm-notch" style={{ right: -12 }} />
            </div>

            {/* Ticket body */}
            <div className="ipm-body rounded-b-[28px] px-6 pb-6 pt-8">
              {lockedMemberName ? (
                <div className="ipm-swap text-center">
                  <Stamp />
                  <h3 className="ipm-display mt-5 text-2xl font-bold">Presensi tercatat</h3>
                  <p className="mt-2 text-[0.9375rem]" style={{ color: "var(--ink-2)" }}>
                    Atas nama <strong>{lockedMemberName}</strong>.
                  </p>
                  <p className="ipm-note mt-5 text-left">
                    <Lock size={16} className="mt-0.5 shrink-0" style={{ color: "var(--pine)" }} />
                    <span>Satu perangkat hanya bisa dipakai satu kali per sesi rapat.</span>
                  </p>
                </div>
              ) : (
                <form onSubmit={handleSubmit} noValidate className="space-y-6">
                  {namaSelect("select-anggota")}

                  {izinBanner}

                  <fieldset>
                    <legend className="ipm-label">Status kehadiran</legend>
                    <div className="ipm-seg">
                      <span
                        className="ipm-seg-thumb"
                        data-status={status}
                        style={{ transform: `translateX(${statusIndex * 100}%)` }}
                        aria-hidden="true"
                      />
                      {(["hadir", "izin", "sakit"] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setStatus(st)}
                          aria-pressed={status === st}
                          className="ipm-focus capitalize"
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </fieldset>

                  {status === "hadir" ? (
                    !needsGps ? (
                      <div key="hadir-tanpa" className="ipm-swap space-y-6">
                        <p className="ipm-note">
                          <Info size={16} className="mt-0.5 shrink-0" style={{ color: "var(--pine)" }} />
                          <span>
                            Sesi ini tidak memeriksa lokasi. Cukup masukkan kode akses dari panitia.
                          </span>
                        </p>
                        {codeBlock}
                      </div>
                    ) : waitingMark ? (
                      <div key="hadir-tunggu" className="ipm-swap space-y-6">
                        <section className="ipm-geo-panel text-center" aria-live="polite">
                          <div className="ipm-tile mx-auto">
                            <Hourglass size={22} />
                          </div>
                          <h3 className="ipm-display mt-4 text-lg font-bold">
                            Menunggu admin menandai lokasi
                          </h3>
                          <p className="ipm-muted mx-auto mt-2 max-w-[34ch] text-[0.9375rem] leading-relaxed">
                            Admin yang sudah tiba di {sesiAktif.lokasi_nama ?? "lokasi rapat"} akan menandai
                            titiknya. Halaman ini memeriksa sendiri tiap 10 detik, tidak perlu dimuat ulang.
                          </p>
                          <p className="mt-4 inline-flex items-center gap-2 text-sm font-bold" style={{ color: "var(--pine)" }}>
                            <span className="ipm-live" aria-hidden="true" style={{ background: "var(--pine)" }} />
                            Memeriksa...
                          </p>
                        </section>
                        {codeBlock}
                      </div>
                    ) : (
                    <div key="hadir" className="ipm-swap space-y-6">
                      <section className="ipm-geo" data-zone={zone} aria-labelledby="geo-title">
                        <div className="mb-3 flex items-center justify-between gap-3">
                          <div>
                            <h3 id="geo-title" className="text-sm font-bold">
                              Lokasi kamu
                            </h3>
                            <p className="ipm-muted text-sm">
                              Maksimal {radius} m dari titik rapat.
                            </p>
                          </div>
                          {gpsReading && !isGpsExpired && !gettingLocation && (
                            <button
                              type="button"
                              onClick={requestLocation}
                              className="ipm-btn-text ipm-focus"
                            >
                              <RefreshCw size={14} />
                              <span>Cek ulang</span>
                            </button>
                          )}
                        </div>

                        <div className="ipm-geo-panel">
                          <GpsRadar
                            point={radarPoint}
                            zone={zone}
                            detecting={gettingLocation}
                            ageSeconds={gpsAgeSeconds}
                            label={radarLabel}
                            radius={radius}
                            scale={radarScale}
                          />

                          <div aria-live="polite" className="mt-4 min-h-22 text-center">
                            {gettingLocation ? (
                              <>
                                <p className="flex items-center justify-center gap-2 font-bold">
                                  <Loader2
                                    size={16}
                                    className="animate-spin motion-reduce:animate-none"
                                    style={{ color: "var(--pine)" }}
                                  />
                                  Mencari sinyal GPS
                                </p>
                                <p className="ipm-muted mt-1 text-sm">
                                  Tunggu sebentar dan jangan tutup halaman ini.
                                </p>
                              </>
                            ) : gpsReading && distance !== null ? (
                              <>
                                <p className="ipm-display ipm-num ipm-zone-text text-[2rem] font-extrabold leading-none">
                                  {distance} m
                                </p>
                                <p className="ipm-zone-text mt-2 flex items-center justify-center gap-1.5 text-[0.9375rem] font-bold">
                                  {zone === "in" ? (
                                    <CheckCircle2 size={16} />
                                  ) : (
                                    <AlertCircle size={16} />
                                  )}
                                  {zone === "in"
                                    ? "Kamu di area rapat"
                                    : zone === "expired"
                                    ? "Koordinat kedaluwarsa"
                                    : "Di luar area rapat"}
                                </p>
                                <p className="ipm-muted ipm-num mt-1 text-sm">
                                  Akurasi ±{gpsReading.accuracy} m.{" "}
                                  {isGpsExpired
                                    ? "Masa berlaku 90 detik habis."
                                    : `Berlaku ${Math.max(
                                        0,
                                        GPS_FRESHNESS_SECONDS - gpsAgeSeconds
                                      )} detik lagi.`}
                                </p>
                                {zone === "out" && distance !== null && (
                                  <p className="mt-2 text-sm font-semibold" style={{ color: "var(--ink-2)" }}>
                                    Dekati titik rapat sekitar {Math.max(1, distance - radius)} m lagi, lalu
                                    cek ulang.
                                  </p>
                                )}
                                {zone === "out" && gpsReading.accuracy > 50 && (
                                  <p className="ipm-muted mt-1.5 text-sm">
                                    Akurasi GPS cukup lebar. Di dalam gedung hasilnya sering meleset, jadi
                                    coba dekat jendela atau area terbuka.
                                  </p>
                                )}
                              </>
                            ) : gpsError ? (
                              <p className="text-[0.9375rem] font-semibold leading-snug" style={{ color: "var(--red)" }}>
                                {gpsError}
                              </p>
                            ) : (
                              <>
                                <p className="font-bold">Lokasi belum dicek</p>
                                <p className="ipm-muted mt-1 text-sm">
                                  Ukur jarakmu ke titik rapat sebelum mengirim presensi.
                                </p>
                              </>
                            )}
                          </div>

                          <div className="ipm-legend mt-3" aria-hidden="true">
                            <span>
                              <i style={{ background: "var(--ink)" }} />
                              Titik rapat
                            </span>
                            <span>
                              <i style={{ background: "var(--zone)" }} />
                              Posisi kamu
                            </span>
                          </div>

                          {!gettingLocation && (!gpsReading || isGpsExpired) && (
                            <button
                              type="button"
                              onClick={requestLocation}
                              className="ipm-btn ipm-btn-ghost ipm-focus mt-4"
                            >
                              <Navigation size={16} />
                              <span>
                                {gpsError
                                  ? "Coba deteksi lagi"
                                  : isGpsExpired
                                  ? "Perbarui lokasi"
                                  : "Deteksi lokasi saya"}
                              </span>
                            </button>
                          )}
                        </div>
                      </section>

                      {codeBlock}
                    </div>
                    )
                  ) : status === "izin" ? (
                    <div key="izin" className="ipm-swap">
                      <IzinFields
                        idp="izin"
                        kategori={kategoriIzin}
                        onKategori={pilihKategori}
                        allowSesi
                        cakupan={cakupan}
                        onCakupan={setCakupan}
                        mulai={tglMulai}
                        sampai={tglSampai}
                        onMulai={gantiMulai}
                        onSampai={setTglSampai}
                        minDate={todayStr}
                        alasan={keterangan}
                        onAlasan={setKeterangan}
                      />
                    </div>
                  ) : (
                    <div key="alasan" className="ipm-swap">
                      <label htmlFor="input-keterangan" className="ipm-label">
                        Alasan sakit
                      </label>
                      <textarea
                        id="input-keterangan"
                        rows={4}
                        required
                        maxLength={250}
                        placeholder="Tulis alasan sakit kamu secara singkat"
                        value={keterangan}
                        onChange={(e) => setKeterangan(e.target.value)}
                        className="ipm-field resize-none leading-relaxed"
                      />
                      <p className="ipm-muted ipm-num mt-1.5 text-right text-xs">
                        {keterangan.length}/250
                      </p>
                    </div>
                  )}

                  <button
                    ref={submitRef}
                    type="submit"
                    disabled={loading || !sesiAktif || (status === "hadir" && (waitingMark || !!izinAktif))}
                    className="ipm-btn ipm-btn-primary ipm-focus"
                  >
                    {loading ? (
                      <>
                        <Loader2 size={18} className="animate-spin motion-reduce:animate-none" />
                        <span>Memverifikasi...</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck size={18} />
                        <span>
                          {status === "hadir"
                            ? izinAktif
                              ? "Kamu sedang izin"
                              : waitingMark
                              ? "Menunggu lokasi ditandai"
                              : "Kirim presensi"
                            : `Kirim pengajuan ${alasanLabel}`}
                        </span>
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>
          </article>
        )}
      </div>
    </main>
  );
}