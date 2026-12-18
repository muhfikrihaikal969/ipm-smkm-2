"use client";

import { useState, useEffect, useMemo, useRef, useCallback, type ReactNode } from "react";
import { getProgramKerja, ProgramKerja } from "@/lib/supabase/program-kerja";
import { programKerja as staticProgramKerja } from "@/data/program-kerja";
import PageHero from "@/components/ui/PageHero";
import {
  Search,
  Calendar,
  CheckCircle2,
  Clock,
  AlertCircle,
  Bookmark,
  X,
  ChevronRight,
  RotateCcw,
  SlidersHorizontal,
  List,
  CalendarRange,
  Download,
  Copy,
  Check,
  Info,
  ArrowUpDown,
} from "lucide-react";

/* ───────────────────────── Konstanta & helper ───────────────────────── */

const BULAN_NAMES: Record<number, string> = {
  1: "Januari",
  2: "Februari",
  3: "Maret",
  4: "April",
  5: "Mei",
  6: "Juni",
  7: "Juli",
  8: "Agustus",
  9: "September",
  10: "Oktober",
  11: "November",
  12: "Desember",
};

const BULAN_PENDEK = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

type StatusMeta = {
  label: string;
  Icon: typeof Clock;
  badge: string; // badge di kartu & dialog
  bar: string; // rail kartu + strip bulan
  heroBar: string; // warna segmen di hero (latar biru)
};

const STATUS_META: Record<string, StatusMeta> = {
  selesai: {
    label: "Selesai",
    Icon: CheckCircle2,
    badge: "bg-emerald-50 text-emerald-800 border-emerald-200",
    bar: "bg-emerald-500",
    heroBar: "bg-emerald-300",
  },
  terjadwal: {
    label: "Terjadwal",
    Icon: Clock,
    badge: "bg-blue-50 text-blue-800 border-blue-200",
    bar: "bg-blue-500",
    heroBar: "bg-yellow-300",
  },
  tentatif: {
    label: "Tentatif",
    Icon: AlertCircle,
    badge: "bg-amber-50 text-amber-800 border-amber-200",
    bar: "bg-amber-500",
    heroBar: "bg-white/60",
  },
  insidental: {
    label: "Insidental",
    Icon: Bookmark,
    badge: "bg-violet-50 text-violet-800 border-violet-200",
    bar: "bg-violet-500",
    heroBar: "bg-sky-200",
  },
};

const STATUS_ORDER = ["selesai", "terjadwal", "tentatif", "insidental"];

function getStatusKey(status?: string | null): string {
  return (status ?? "tentatif").toLowerCase().trim();
}

function getMeta(key: string): StatusMeta {
  return (
    STATUS_META[key] ?? {
      label: key.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase()),
      Icon: Clock,
      badge: "bg-slate-100 text-slate-700 border-slate-200",
      bar: "bg-slate-400",
      heroBar: "bg-white/40",
    }
  );
}

function monthsOf(item: ProgramKerja): number[] {
  if (!Array.isArray(item.bulan)) return [];
  return Array.from(new Set(item.bulan as number[]))
    .filter((m) => m >= 1 && m <= 12)
    .sort((a, b) => a - b);
}

function formatMonthsShort(months: number[]): string {
  if (months.length === 0) return "Bulan belum ditentukan";
  return months.map((m) => BULAN_PENDEK[m - 1]).join(", ");
}

function formatMonthsLong(months: number[]): string {
  if (months.length === 0) return "Belum ditentukan";
  return months.map((m) => BULAN_NAMES[m]).join(", ");
}

function downloadCsv(rows: ProgramKerja[]) {
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const header = ["Bidang", "Program Kerja", "Status", "Bulan"].map(esc).join(",");
  const lines = rows.map((r) =>
    [r.bidang, r.nama, getMeta(getStatusKey(r.status)).label, monthsOf(r).map((m) => BULAN_NAMES[m]).join("; ")]
      .map(esc)
      .join(",")
  );
  const blob = new Blob(["\uFEFF" + [header, ...lines].join("\r\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "program-kerja-pr-ipm.csv";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

type SortKey = "terdekat" | "kronologis" | "nama" | "status";
type ViewKey = "daftar" | "matriks";

const FOCUS_RING =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600";

/* ───────────────────────── Komponen kecil ───────────────────────── */

function Chip({
  active,
  onClick,
  count,
  children,
  marker,
}: {
  active: boolean;
  onClick: () => void;
  count?: number;
  children: ReactNode;
  marker?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition ${FOCUS_RING} ${
        active ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
      }`}
    >
      {children}
      {marker && <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-yellow-400" />}
      {typeof count === "number" && (
        <span className={`tabular-nums ${active ? "text-white/70" : "text-slate-400"}`}>{count}</span>
      )}
    </button>
  );
}

function ChipRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
      <span className="w-14 shrink-0 text-[11px] font-bold uppercase tracking-wider text-slate-400">{label}</span>
      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 scrollbar-none [&::-webkit-scrollbar]:hidden">
        {children}
      </div>
    </div>
  );
}

function StatusBadge({ statusKey }: { statusKey: string }) {
  const meta = getMeta(statusKey);
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold ${meta.badge}`}
    >
      <meta.Icon size={12} aria-hidden="true" />
      {meta.label}
    </span>
  );
}

/** 12 batang kecil: bulan yang terisi diwarnai sesuai status, bulan berjalan diberi garis bawah. */
function MonthStrip({
  months,
  barClass,
  nowMonth,
  labeled = false,
}: {
  months: number[];
  barClass: string;
  nowMonth: number;
  labeled?: boolean;
}) {
  return (
    <div
      role="img"
      aria-label={months.length ? `Dilaksanakan pada ${formatMonthsLong(months)}` : "Belum ada jadwal bulan"}
      className="grid grid-cols-12 gap-0.5 sm:gap-1"
    >
      {BULAN_PENDEK.map((name, i) => {
        const m = i + 1;
        const on = months.includes(m);
        return (
          <div key={name} className="flex flex-col items-center gap-1">
            <span
              className={`block w-full rounded-sm ${labeled ? "h-2.5" : "h-1.5"} ${
                on ? barClass : "bg-slate-200"
              } ${m === nowMonth ? "ring-1 ring-offset-1 ring-slate-900/60" : ""}`}
            />
            {labeled && (
              <span
                className={`text-[10px] leading-none sm:text-[11px] ${
                  on ? "font-bold text-slate-800" : "text-slate-400"
                }`}
              >
                {name}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

function SkeletonCards() {
  return (
    <div className="grid gap-3 sm:gap-4 md:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 motion-safe:animate-pulse">
          <div className="flex justify-between gap-3">
            <div className="h-3 w-24 rounded bg-slate-200" />
            <div className="h-5 w-16 rounded-full bg-slate-200" />
          </div>
          <div className="space-y-2">
            <div className="h-4 w-11/12 rounded bg-slate-200" />
            <div className="h-4 w-2/3 rounded bg-slate-200" />
          </div>
          <div className="h-1.5 w-full rounded bg-slate-100" />
        </div>
      ))}
    </div>
  );
}

/* ───────────────────────── Dialog detail ───────────────────────── */

function ProkerDialog({
  item,
  all,
  nowMonth,
  onClose,
  onSelect,
}: {
  item: ProgramKerja;
  all: ProgramKerja[];
  nowMonth: number;
  onClose: () => void;
  onSelect: (p: ProgramKerja) => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [copied, setCopied] = useState(false);

  const statusKey = getStatusKey(item.status);
  const meta = getMeta(statusKey);
  const months = monthsOf(item);

  const related = useMemo(
    () =>
      all
        .filter((p) => p.bidang === item.bidang && p.id !== item.id)
        .sort((a, b) => (monthsOf(a)[0] ?? 99) - (monthsOf(b)[0] ?? 99))
        .slice(0, 4),
    [all, item]
  );

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key === "Tab" && panelRef.current) {
        const focusables = panelRef.current.querySelectorAll<HTMLElement>("button:not([disabled]), a[href]");
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      previouslyFocused?.focus?.();
    };
  }, [onClose]);

  // Saat pindah ke proker lain di dalam dialog, kembali ke atas
  useEffect(() => {
    panelRef.current?.scrollTo({ top: 0 });
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCopied(false);
  }, [item.id]);

  const handleCopy = async () => {
    const text = `${item.nama}\nBidang: ${item.bidang}\nStatus: ${meta.label}\nBulan: ${formatMonthsLong(months)}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard bisa diblokir; abaikan */
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/60 sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="proker-dialog-title"
        className="relative max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-6"
        style={{ paddingBottom: "max(1.25rem, env(safe-area-inset-bottom))" }}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-blue-700">
                {item.bidang}
              </span>
              <StatusBadge statusKey={statusKey} />
            </div>
            <h2 id="proker-dialog-title" className="text-lg font-black leading-snug text-slate-900 sm:text-xl">
              {item.nama}
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Tutup detail"
            className={`flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-slate-100 text-slate-600 transition hover:bg-slate-200 ${FOCUS_RING}`}
          >
            <X size={18} />
          </button>
        </div>

        <div className="mt-5 space-y-5 border-y border-slate-100 py-5">
          <div>
            <p className="mb-2.5 flex items-center gap-2 text-xs font-bold text-slate-700">
              <Calendar size={15} className="text-blue-600" aria-hidden="true" />
              Lini masa pelaksanaan
            </p>
            <MonthStrip months={months} barClass={meta.bar} nowMonth={nowMonth} labeled />
            <p className="mt-2.5 text-sm font-semibold text-slate-900">{formatMonthsLong(months)}</p>
          </div>

          <div className="flex items-start gap-3">
            <Info size={15} className="mt-0.5 shrink-0 text-blue-600" aria-hidden="true" />
            <div className="text-sm">
              <p className="text-xs font-bold text-slate-700">Bidang pelaksana</p>
              <p className="font-semibold text-slate-900">{item.bidang}</p>
            </div>
          </div>
        </div>

        {related.length > 0 && (
          <div className="mt-5">
            <p className="mb-2 text-xs font-bold text-slate-700">Program lain di {item.bidang}</p>
            <ul className="space-y-1.5">
              {related.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => onSelect(p)}
                    className={`flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-xl bg-slate-50 px-3.5 py-2 text-left transition hover:bg-slate-100 ${FOCUS_RING}`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] font-semibold text-slate-900">{p.nama}</span>
                      <span className="block text-[11px] text-slate-500">{formatMonthsShort(monthsOf(p))}</span>
                    </span>
                    <ChevronRight size={16} className="shrink-0 text-slate-400" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={handleCopy}
            className={`inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 ${FOCUS_RING}`}
          >
            {copied ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
            {copied ? "Tersalin" : "Salin ringkasan"}
          </button>
          <button
            type="button"
            onClick={onClose}
            className={`inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl bg-slate-900 px-6 text-xs font-bold text-white transition hover:bg-slate-800 ${FOCUS_RING}`}
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────── Halaman utama ───────────────────────── */

export default function ProgramKerjaClient() {
  const [prokers, setProkers] = useState<ProgramKerja[]>(staticProgramKerja);
  const [loading, setLoading] = useState<boolean>(true);
  const [nowMonth, setNowMonth] = useState<number>(0); // 0 = belum diketahui (hindari mismatch SSR)

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedBidang, setSelectedBidang] = useState("Semua");
  const [selectedStatus, setSelectedStatus] = useState("semua");
  const [selectedMonth, setSelectedMonth] = useState(0); // 0 = semua bulan
  const [sortBy, setSortBy] = useState<SortKey>("terdekat");
  const [view, setView] = useState<ViewKey>("daftar");
  const [showFilters, setShowFilters] = useState(false);

  const [activeProker, setActiveProker] = useState<ProgramKerja | null>(null);
  const listRef = useRef<HTMLElement>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNowMonth(new Date().getMonth() + 1);
  }, []);

  useEffect(() => {
    async function fetchProkerData() {
      try {
        const data = await getProgramKerja();
        if (data && data.length > 0) {
          const combinedMap = new Map<string | number, ProgramKerja>();
          data.forEach((item) => combinedMap.set(item.id, item));
          staticProgramKerja.forEach((item) => {
            if (!combinedMap.has(item.id)) combinedMap.set(item.id, item);
          });
          setProkers(Array.from(combinedMap.values()));
        }
      } catch (err) {
        console.warn("Menggunakan data program kerja fallback statis.", err);
      } finally {
        setLoading(false);
      }
    }
    fetchProkerData();
  }, []);

  const closeDialog = useCallback(() => setActiveProker(null), []);

  /* Turunan data */
  const listBidang = useMemo(() => Array.from(new Set(prokers.map((p) => p.bidang))), [prokers]);

  const statusCounts = useMemo(() => {
    const c: Record<string, number> = {};
    prokers.forEach((p) => {
      const k = getStatusKey(p.status);
      c[k] = (c[k] ?? 0) + 1;
    });
    return c;
  }, [prokers]);

  const statusKeys = useMemo(() => {
    const present = Object.keys(statusCounts);
    return [
      ...STATUS_ORDER.filter((k) => present.includes(k)),
      ...present.filter((k) => !STATUS_ORDER.includes(k)),
    ];
  }, [statusCounts]);

  const bidangCounts = useMemo(() => {
    const c: Record<string, number> = {};
    prokers.forEach((p) => (c[p.bidang] = (c[p.bidang] ?? 0) + 1));
    return c;
  }, [prokers]);

  const monthCounts = useMemo(() => {
    const c = Array(13).fill(0) as number[];
    prokers.forEach((p) => monthsOf(p).forEach((m) => c[m]++));
    return c;
  }, [prokers]);

  const total = prokers.length;
  const selesai = statusCounts["selesai"] ?? 0;
  const persenSelesai = total > 0 ? Math.round((selesai / total) * 100) : 0;
  const thisMonthCount = nowMonth > 0 ? monthCounts[nowMonth] : 0;

  /* Filter: pencarian + status dipakai juga oleh matriks; bidang + bulan hanya untuk daftar */
  const baseFiltered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return prokers.filter((item) => {
      const matchesSearch =
        !q || item.nama.toLowerCase().includes(q) || item.bidang.toLowerCase().includes(q);
      const matchesStatus = selectedStatus === "semua" || getStatusKey(item.status) === selectedStatus;
      return matchesSearch && matchesStatus;
    });
  }, [prokers, searchQuery, selectedStatus]);

  const filtered = useMemo(
    () =>
      baseFiltered.filter((item) => {
        const matchesBidang = selectedBidang === "Semua" || item.bidang === selectedBidang;
        const matchesMonth = selectedMonth === 0 || monthsOf(item).includes(selectedMonth);
        return matchesBidang && matchesMonth;
      }),
    [baseFiltered, selectedBidang, selectedMonth]
  );

  /* Pengelompokan per bulan (terdekat / kronologis) atau daftar datar (nama / status) */
  const groups = useMemo(() => {
    type Group = { key: number; label: string; items: ProgramKerja[] };
    const byName = (a: ProgramKerja, b: ProgramKerja) => a.nama.localeCompare(b.nama, "id");

    if (sortBy === "nama") {
      return [{ key: -1, label: "", items: [...filtered].sort(byName) }] as Group[];
    }
    if (sortBy === "status") {
      const rank = (p: ProgramKerja) => {
        const i = STATUS_ORDER.indexOf(getStatusKey(p.status));
        return i === -1 ? 99 : i;
      };
      return [
        { key: -1, label: "", items: [...filtered].sort((a, b) => rank(a) - rank(b) || byName(a, b)) },
      ] as Group[];
    }

    const cm = nowMonth || 1;
    const dist = (m: number) => (m - cm + 12) % 12;
    const map = new Map<number, ProgramKerja[]>();

    filtered.forEach((item) => {
      const ms = monthsOf(item);
      let key = 0;
      if (selectedMonth > 0) key = selectedMonth;
      else if (ms.length) {
        key = sortBy === "terdekat" ? ms.reduce((best, m) => (dist(m) < dist(best) ? m : best), ms[0]) : ms[0];
      }
      map.set(key, [...(map.get(key) ?? []), item]);
    });

    return Array.from(map.keys())
      .sort((a, b) => {
        if (a === 0) return 1;
        if (b === 0) return -1;
        return sortBy === "terdekat" ? dist(a) - dist(b) : a - b;
      })
      .map((key) => ({
        key,
        label: key === 0 ? "Belum dijadwalkan" : BULAN_NAMES[key],
        items: (map.get(key) ?? []).sort(byName),
      })) as Group[];
  }, [filtered, sortBy, nowMonth, selectedMonth]);

  /* Matriks bidang × bulan */
  const matrix = useMemo(() => {
    const counts = new Map<string, number[]>();
    const totals = new Map<string, number>();
    listBidang.forEach((b) => {
      counts.set(b, Array(13).fill(0));
      totals.set(b, 0);
    });
    let unscheduled = 0;
    baseFiltered.forEach((item) => {
      const row = counts.get(item.bidang);
      if (row) totals.set(item.bidang, (totals.get(item.bidang) ?? 0) + 1);
      const ms = monthsOf(item);
      if (ms.length === 0) unscheduled++;
      else if (row) ms.forEach((m) => row[m]++);
    });
    return {
      rows: listBidang.map((b) => ({ bidang: b, counts: counts.get(b)!, total: totals.get(b) ?? 0 })),
      unscheduled,
    };
  }, [baseFiltered, listBidang]);

  const activeFilterCount =
    (selectedStatus !== "semua" ? 1 : 0) + (selectedBidang !== "Semua" ? 1 : 0) + (selectedMonth !== 0 ? 1 : 0);
  const hasActiveFilters = searchQuery !== "" || activeFilterCount > 0;

  const resetFilters = () => {
    setSearchQuery("");
    setSelectedBidang("Semua");
    setSelectedStatus("semua");
    setSelectedMonth(0);
  };

  const jumpToList = (bidang: string, month: number) => {
    setSelectedBidang(bidang);
    setSelectedMonth(month);
    setView("daftar");
    requestAnimationFrame(() => listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  return (
    <main className="min-h-screen w-full bg-surface-muted pb-24 font-sans text-slate-900">
      <PageHero
        badge="Periode 2026–2027"
        title="Program Kerja"
        highlightTitle="PR IPM SMK Muda"
        description="Agenda resmi, status pelaksanaan, dan jadwal kegiatan PR IPM SMK Muhammadiyah 2 Cileungsi."
        breadcrumb={[{ label: "Beranda", href: "/" }, { label: "Program Kerja" }]}
        waveClassName="text-[#F8FAFC]"
      >
        {/* Ringkasan keterlaksanaan, semua angka dihitung dari data proker */}
        <div className="mx-auto mt-8 max-w-xl rounded-2xl border border-white/15 bg-black/15 p-4 text-left sm:p-5">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-blue-100/80">Keterlaksanaan</p>
              <p className="mt-1 text-white">
                <span className="text-4xl font-black tabular-nums sm:text-5xl">{persenSelesai}%</span>
              </p>
            </div>
            <p className="pb-1 text-right text-sm text-blue-50/90">
              <span className="font-bold text-white tabular-nums">{selesai}</span> dari{" "}
              <span className="font-bold text-white tabular-nums">{total}</span> proker selesai
            </p>
          </div>

          <div
            role="img"
            aria-label={statusKeys.map((k) => `${getMeta(k).label} ${statusCounts[k]}`).join(", ")}
            className="mt-4 flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-white/15"
          >
            {statusKeys.map((k) => (
              <span
                key={k}
                className={`block ${getMeta(k).heroBar}`}
                style={{ flex: `${statusCounts[k]} 1 0%` }}
              />
            ))}
          </div>

          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-blue-50/90">
            {statusKeys.map((k) => (
              <li key={k} className="flex items-center gap-1.5">
                <span aria-hidden="true" className={`h-2 w-2 rounded-full ${getMeta(k).heroBar}`} />
                {getMeta(k).label}
                <span className="font-bold text-white tabular-nums">{statusCounts[k]}</span>
              </li>
            ))}
          </ul>

          {nowMonth > 0 && (
            <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/15 pt-3">
              <p className="text-xs text-blue-50/90 sm:text-sm">
                Bulan {BULAN_NAMES[nowMonth]}:{" "}
                <span className="font-bold text-white">
                  {thisMonthCount > 0 ? `${thisMonthCount} kegiatan` : "belum ada kegiatan terjadwal"}
                </span>
              </p>
              {thisMonthCount > 0 && (
                <button
                  type="button"
                  onClick={() => jumpToList("Semua", nowMonth)}
                  className="inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-yellow-300 px-3 text-xs font-bold text-slate-900 transition hover:bg-yellow-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  Lihat <ChevronRight size={14} aria-hidden="true" />
                </button>
              )}
            </div>
          )}
        </div>
      </PageHero>

      <div className="mx-auto mt-2 max-w-7xl space-y-5 px-4 sm:px-6 lg:px-8">
        {/* PANEL KONTROL */}
        <section
          ref={listRef}
          aria-label="Pencarian dan filter program kerja"
          className="scroll-mt-24 space-y-4 rounded-3xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5"
        >
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <label htmlFor="cari-proker" className="sr-only">
                Cari program kerja atau bidang
              </label>
              <Search
                size={16}
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                id="cari-proker"
                type="search"
                inputMode="search"
                placeholder="Cari program kerja atau bidang…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="min-h-11 w-full rounded-2xl border border-slate-200 bg-slate-50 pl-10 pr-10 text-sm font-medium text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-600 focus:bg-white [&::-webkit-search-cancel-button]:hidden"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Hapus pencarian"
                  className={`absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-slate-400 hover:text-slate-700 ${FOCUS_RING}`}
                >
                  <X size={15} />
                </button>
              )}
            </div>

            <div className="flex items-stretch gap-2">
              <button
                type="button"
                onClick={() => setShowFilters((v) => !v)}
                aria-expanded={showFilters}
                aria-controls="panel-filter"
                className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 text-xs font-bold text-slate-800 transition hover:bg-slate-100 md:hidden ${FOCUS_RING}`}
              >
                <SlidersHorizontal size={15} aria-hidden="true" />
                Filter
                {activeFilterCount > 0 && (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-blue-600 px-1 text-[11px] text-white">
                    {activeFilterCount}
                  </span>
                )}
              </button>

              {view === "daftar" && (
                <label className="relative flex min-h-11 flex-1 items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 text-xs lg:flex-none">
                  <ArrowUpDown size={14} aria-hidden="true" className="shrink-0 text-slate-400" />
                  <span className="sr-only">Urutkan</span>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortKey)}
                    className="w-full cursor-pointer bg-transparent py-2 font-bold text-slate-800 outline-none"
                  >
                    <option value="terdekat">Bulan terdekat</option>
                    <option value="kronologis">Jan → Des</option>
                    <option value="nama">Nama A–Z</option>
                    <option value="status">Status</option>
                  </select>
                </label>
              )}

              <div role="group" aria-label="Tampilan" className="flex rounded-2xl border border-slate-200 bg-slate-50 p-1">
                {(
                  [
                    { key: "daftar", label: "Daftar", Icon: List },
                    { key: "matriks", label: "Matriks", Icon: CalendarRange },
                  ] as const
                ).map(({ key, label, Icon }) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setView(key)}
                    aria-pressed={view === key}
                    className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-xs font-bold transition ${FOCUS_RING} ${
                      view === key ? "bg-slate-900 text-white" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <Icon size={14} aria-hidden="true" />
                    <span className="hidden sm:inline">{label}</span>
                    <span className="sr-only sm:hidden">{label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div id="panel-filter" className={`${showFilters ? "block" : "hidden"} space-y-3 border-t border-slate-100 pt-4 md:block`}>
            <ChipRow label="Status">
              <Chip active={selectedStatus === "semua"} onClick={() => setSelectedStatus("semua")}>
                Semua
              </Chip>
              {statusKeys.map((k) => (
                <Chip key={k} active={selectedStatus === k} onClick={() => setSelectedStatus(k)} count={statusCounts[k]}>
                  {getMeta(k).label}
                </Chip>
              ))}
            </ChipRow>

            <ChipRow label="Bidang">
              <Chip active={selectedBidang === "Semua"} onClick={() => setSelectedBidang("Semua")}>
                Semua
              </Chip>
              {listBidang.map((b) => (
                <Chip key={b} active={selectedBidang === b} onClick={() => setSelectedBidang(b)} count={bidangCounts[b]}>
                  {b}
                </Chip>
              ))}
            </ChipRow>

            <ChipRow label="Bulan">
              <Chip active={selectedMonth === 0} onClick={() => setSelectedMonth(0)}>
                Semua
              </Chip>
              {BULAN_PENDEK.map((name, i) => (
                <Chip
                  key={name}
                  active={selectedMonth === i + 1}
                  onClick={() => setSelectedMonth(i + 1)}
                  count={monthCounts[i + 1]}
                  marker={nowMonth === i + 1}
                >
                  {name}
                </Chip>
              ))}
            </ChipRow>
          </div>
        </section>

        {/* BAR HASIL */}
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-1">
          <p aria-live="polite" className="text-xs text-slate-500 sm:text-sm">
            {view === "daftar" ? (
              <>
                Menampilkan <span className="font-bold text-slate-900">{filtered.length}</span> dari {total} program kerja
              </>
            ) : (
              <>Jumlah kegiatan per bidang dan bulan. Ketuk sel untuk melihat daftarnya.</>
            )}
          </p>
          <div className="flex items-center gap-2">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className={`inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-xs font-bold text-slate-700 transition hover:bg-slate-200/70 ${FOCUS_RING}`}
              >
                <RotateCcw size={13} aria-hidden="true" />
                Reset filter
              </button>
            )}
            {view === "daftar" && filtered.length > 0 && (
              <button
                type="button"
                onClick={() => downloadCsv(groups.flatMap((g) => g.items))}
                className={`inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 transition hover:bg-slate-50 ${FOCUS_RING}`}
              >
                <Download size={13} aria-hidden="true" />
                Unduh CSV
              </button>
            )}
          </div>
        </div>

        {/* TAMPILAN MATRIKS */}
        {view === "matriks" && (
          <div className="space-y-3">
            <div className="overflow-x-auto rounded-3xl border border-slate-200 bg-white shadow-2xs">
              <table className="w-full min-w-190 border-separate border-spacing-0 text-xs">
                <caption className="sr-only">Jumlah program kerja per bidang untuk setiap bulan</caption>
                <thead>
                  <tr>
                    <th
                      scope="col"
                      className="sticky left-0 z-10 min-w-36 border-b border-slate-200 bg-white px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500"
                    >
                      Bidang
                    </th>
                    {BULAN_PENDEK.map((name, i) => (
                      <th
                        key={name}
                        scope="col"
                        className={`border-b border-slate-200 px-0.5 py-1 text-center ${
                          nowMonth === i + 1 ? "bg-yellow-50" : ""
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => jumpToList("Semua", i + 1)}
                          aria-label={`Lihat kegiatan bulan ${BULAN_NAMES[i + 1]}`}
                          className={`min-h-10 w-full cursor-pointer rounded-lg px-1 text-[11px] font-bold hover:bg-slate-100 ${FOCUS_RING} ${
                            nowMonth === i + 1 ? "text-slate-900" : "text-slate-500"
                          }`}
                        >
                          {name}
                        </button>
                      </th>
                    ))}
                    <th
                      scope="col"
                      className="border-b border-slate-200 px-3 py-3 text-center text-[11px] font-bold uppercase tracking-wider text-slate-500"
                    >
                      Total
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {matrix.rows.map((row) => (
                    <tr key={row.bidang}>
                      <th
                        scope="row"
                        className="sticky left-0 z-10 border-b border-slate-100 bg-white p-0 text-left font-semibold text-slate-800"
                      >
                        <button
                          type="button"
                          onClick={() => jumpToList(row.bidang, 0)}
                          className={`min-h-11 w-full cursor-pointer px-4 text-left hover:text-blue-700 ${FOCUS_RING}`}
                        >
                          {row.bidang}
                        </button>
                      </th>
                      {Array.from({ length: 12 }).map((_, i) => {
                        const n = row.counts[i + 1];
                        const shade =
                          n === 0
                            ? "text-slate-300 hover:bg-slate-100"
                            : n === 1
                            ? "bg-blue-100 text-blue-800 hover:bg-blue-200"
                            : n === 2
                            ? "bg-blue-300 text-blue-950 hover:bg-blue-400"
                            : "bg-blue-600 text-white hover:bg-blue-700";
                        return (
                          <td
                            key={i}
                            className={`border-b border-slate-100 p-0.5 ${nowMonth === i + 1 ? "bg-yellow-50" : ""}`}
                          >
                            <button
                              type="button"
                              disabled={n === 0}
                              onClick={() => jumpToList(row.bidang, i + 1)}
                              aria-label={`${row.bidang}, ${BULAN_NAMES[i + 1]}: ${n} kegiatan`}
                              className={`h-10 w-full min-w-10 cursor-pointer rounded-lg text-xs font-bold tabular-nums transition disabled:cursor-default ${FOCUS_RING} ${shade}`}
                            >
                              {n === 0 ? "·" : n}
                            </button>
                          </td>
                        );
                      })}
                      <td className="border-b border-slate-100 px-3 text-center font-bold tabular-nums text-slate-900">
                        {row.total}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {matrix.unscheduled > 0 && (
              <p className="px-1 text-xs text-slate-500">
                {matrix.unscheduled} program kerja belum punya jadwal bulan, jadi tidak muncul di matriks. Kegiatan yang
                berjalan lebih dari satu bulan dihitung di tiap bulannya.
              </p>
            )}
          </div>
        )}

        {/* TAMPILAN DAFTAR */}
        {view === "daftar" &&
          (loading ? (
            <SkeletonCards />
          ) : filtered.length === 0 ? (
            <div className="space-y-3 rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
              <Bookmark size={36} className="mx-auto text-slate-300" aria-hidden="true" />
              <p className="text-sm font-bold text-slate-800">Tidak ada program kerja yang cocok</p>
              <p className="mx-auto max-w-sm text-sm text-slate-500">
                Coba kata kunci lain, atau longgarkan filter status, bidang, dan bulan.
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className={`inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl bg-blue-600 px-5 text-xs font-bold text-white transition hover:bg-blue-700 ${FOCUS_RING}`}
                >
                  <RotateCcw size={13} aria-hidden="true" />
                  Tampilkan semua proker
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-8">
              {groups.map((group) => (
                <section key={group.key} aria-label={group.label || "Daftar program kerja"}>
                  {group.label && (
                    <div className="mb-3 flex items-center gap-3">
                      <h2 className="text-sm font-black uppercase tracking-wide text-slate-900">{group.label}</h2>
                      {group.key === nowMonth && sortBy !== "nama" && (
                        <span className="rounded-full bg-yellow-300 px-2.5 py-0.5 text-[11px] font-bold text-slate-900">
                          Bulan ini
                        </span>
                      )}
                      <span className="text-xs font-semibold text-slate-400 tabular-nums">{group.items.length}</span>
                      <span aria-hidden="true" className="h-px flex-1 bg-slate-200" />
                    </div>
                  )}

                  <ul className="grid gap-3 sm:gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {group.items.map((item) => {
                      const statusKey = getStatusKey(item.status);
                      const meta = getMeta(statusKey);
                      const months = monthsOf(item);
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => setActiveProker(item)}
                            className={`group relative flex h-full w-full cursor-pointer flex-col justify-between gap-4 overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 pl-5 text-left shadow-2xs transition hover:border-slate-300 hover:shadow-md motion-safe:hover:-translate-y-0.5 sm:p-5 sm:pl-6 ${FOCUS_RING}`}
                          >
                            <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-1.5 ${meta.bar}`} />

                            <span className="space-y-2.5">
                              <span className="flex items-start justify-between gap-3">
                                <span className="min-w-0 truncate text-[11px] font-bold uppercase tracking-wide text-slate-500">
                                  {item.bidang}
                                </span>
                                <StatusBadge statusKey={statusKey} />
                              </span>
                              <span className="block text-[15px] font-bold leading-snug text-slate-900 transition group-hover:text-blue-700">
                                {item.nama}
                              </span>
                            </span>

                            <span className="space-y-2">
                              <MonthStrip months={months} barClass={meta.bar} nowMonth={nowMonth} />
                              <span className="flex items-center justify-between gap-2 text-xs text-slate-600">
                                <span className="flex min-w-0 items-center gap-1.5">
                                  <Calendar size={13} aria-hidden="true" className="shrink-0 text-slate-400" />
                                  <span className="truncate">{formatMonthsShort(months)}</span>
                                </span>
                                <ChevronRight
                                  size={15}
                                  aria-hidden="true"
                                  className="shrink-0 text-slate-300 transition group-hover:text-blue-600"
                                />
                              </span>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>
          ))}
      </div>

      {activeProker && (
        <ProkerDialog
          item={activeProker}
          all={prokers}
          nowMonth={nowMonth}
          onClose={closeDialog}
          onSelect={setActiveProker}
        />
      )}
    </main>
  );
}