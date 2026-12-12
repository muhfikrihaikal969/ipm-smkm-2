"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Newspaper,
  CalendarDays,
  CalendarClock,
  MessageSquareText,
  Images,
  QrCode,
  Megaphone,
  Cake,
  Vote,
  FileText,
  LogOut,
  Globe,
  Search,
  Plus,
  ChevronRight,
  Clock,
  type LucideIcon,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

/* ---------- Data modul ---------- */

type Module = {
  title: string;
  desc: string;
  icon: LucideIcon;
  href: string;
  /** false = halaman belum dibuat: tampil redup, "Segera hadir", tidak bisa diklik */
  ready: boolean;
  quick?: { label: string; href: string };
};

type Group = {
  id: string;
  title: string;
  hint: string;
  /** Satu warna per grup: garis atas panel + ikon modul yang sudah siap */
  bar: string;
  icon: string;
  modules: Module[];
};

const GROUPS: Group[] = [
  {
    id: "info",
    title: "Info untuk anggota",
    hint: "Tampil di bagian “Hari ini di IPM” pada beranda",
    bar: "border-t-ipm-blue",
    icon: "bg-ipm-blue text-white",
    modules: [
      { title: "Agenda & rapat", desc: "Jadwal rapat dan kegiatan. Rapat terdekat jadi countdown di beranda.", icon: CalendarClock, href: "/admin/agenda", ready: false, quick: { label: "Tambah agenda", href: "/admin/agenda?baru=1" } },
      { title: "Pengumuman", desc: "Pengumuman yang disematkan di beranda sampai tanggal berakhirnya.", icon: Megaphone, href: "/admin/pengumuman", ready: false, quick: { label: "Buat pengumuman", href: "/admin/pengumuman?baru=1" } },
      { title: "Ulang tahun kader", desc: "Hanya tanggal dan bulan lahir. Foto tampil jika kader setuju.", icon: Cake, href: "/admin/ulang-tahun", ready: false },
    ],
  },
  {
    id: "konten",
    title: "Konten & publikasi",
    hint: "Tulisan, dokumentasi, dan arsip organisasi",
    bar: "border-t-ipm-green",
    icon: "bg-ipm-green text-white",
    modules: [
      { title: "Muazine & artikel", desc: "Tulis dan terbitkan buletin, opini kader, dan berita kegiatan.", icon: Newspaper, href: "/admin/muazine", ready: true, quick: { label: "Tulis artikel", href: "/admin/muazine" } },
      { title: "Galeri media", desc: "Album foto kegiatan dan tautan arsip Google Drive.", icon: Images, href: "/admin/media", ready: true, quick: { label: "Tambah album", href: "/admin/media" } },
      { title: "Dokumen & template", desc: "Template proposal, LPJ, dan surat yang bisa diunduh anggota.", icon: FileText, href: "/admin/dokumen", ready: false },
    ],
  },
  {
    id: "organisasi",
    title: "Organisasi & anggota",
    hint: "Program kerja, kehadiran, dan suara pelajar",
    bar: "border-t-amber-500",
    icon: "bg-amber-500 text-white",
    modules: [
      { title: "Program kerja", desc: "Jadwal bulanan, penanggung jawab bidang, dan status pelaksanaan.", icon: CalendarDays, href: "/admin/program-kerja", ready: true, quick: { label: "Kelola proker", href: "/admin/program-kerja" } },
      { title: "Presensi digital", desc: "Buka sesi presensi dengan kode 6 digit dan lihat rekap keaktifan.", icon: QrCode, href: "/admin/presensi", ready: true, quick: { label: "Buka sesi", href: "/admin/presensi" } },
      { title: "Kritik & saran", desc: "Aspirasi anonim dan pesan dari formulir kontak.", icon: MessageSquareText, href: "/admin/masukan", ready: true, quick: { label: "Baca pesan", href: "/admin/masukan" } },
      { title: "Poll mingguan", desc: "Buat pertanyaan singkat, misalnya tema kajian, dan lihat hasilnya.", icon: Vote, href: "/admin/poll", ready: false },
    ],
  },
];

const ALL_MODULES = GROUPS.flatMap((g) => g.modules);
const READY_COUNT = ALL_MODULES.filter((m) => m.ready).length;

/* ---------- Util ---------- */

const greeting = (h: number) =>
  h < 11 ? "Selamat pagi" : h < 15 ? "Selamat siang" : h < 18 ? "Selamat sore" : "Selamat malam";

const fmt = (opt: Intl.DateTimeFormatOptions, d: Date) =>
  new Intl.DateTimeFormat("id-ID", { ...opt, timeZone: "Asia/Jakarta" }).format(d);

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ipm-blue";

/* ---------- Halaman ---------- */

export default function PortalAdminPage() {
  const [email, setEmail] = useState("");
  const [checking, setChecking] = useState(true);
  const [query, setQuery] = useState("");
  const [now, setNow] = useState(() => new Date());
  const [stats, setStats] = useState<{ artikel: number | null; masukan: number | null }>({
    artikel: null,
    masukan: null,
  });
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const supabase = createClient();

    async function init() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) {
        window.location.href = "/login";
        return;
      }
      setEmail(session.user.email ?? "");
      setChecking(false);

      const count = async (table: string, status?: string) => {
        try {
          let q = supabase.from(table).select("*", { count: "exact", head: true });
          if (status) q = q.eq("status", status);
          const { count: c, error } = await q;
          return error ? null : c;
        } catch {
          return null;
        }
      };
      const [artikel, masukan] = await Promise.all([count("muazine", "terbit"), count("masukan")]);
      setStats({ artikel, masukan });
    }
    init();
  }, []);

  /* Jam WIB, diperbarui tiap 30 detik */
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  /* "/" atau Ctrl/Cmd+K untuk fokus ke pencarian */
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      const typing = !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable);
      if ((e.key === "k" && (e.ctrlKey || e.metaKey)) || (e.key === "/" && !typing)) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function handleLogout() {
    await createClient().auth.signOut();
    window.location.href = "/login";
  }

  const q = query.trim().toLowerCase();
  const groups = useMemo(
    () =>
      GROUPS.map((g) => ({
        ...g,
        modules: g.modules.filter((m) => !q || m.title.toLowerCase().includes(q) || m.desc.toLowerCase().includes(q)),
      })).filter((g) => g.modules.length > 0),
    [q]
  );

  const badgeFor = (href: string) => {
    if (href === "/admin/muazine" && stats.artikel !== null) return `${stats.artikel} terbit`;
    if (href === "/admin/masukan" && stats.masukan !== null) return `${stats.masukan} pesan`;
    return null;
  };

  function openFirst() {
    const first = groups.flatMap((g) => g.modules).find((m) => m.ready);
    if (first) window.location.href = first.href;
  }

  if (checking) {
    return (
      <main className="min-h-svh bg-[#F4F6FB] pb-16 pt-24" aria-busy="true">
        <div className="mx-auto max-w-6xl animate-pulse px-4 sm:px-6">
          <div className="h-52 rounded-2xl bg-slate-200" />
          <div className="mt-6 h-12 rounded-xl bg-slate-200" />
          <div className="mt-6 space-y-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-20 rounded-xl bg-slate-200" />
            ))}
          </div>
        </div>
        <span className="sr-only">Memeriksa sesi login…</span>
      </main>
    );
  }

  const hour = Number(fmt({ hour: "numeric", hour12: false }, now)) % 24;
  const initial = (email[0] ?? "A").toUpperCase();
  const pct = Math.round((READY_COUNT / ALL_MODULES.length) * 100);

  return (
    <main className="min-h-svh overflow-x-clip bg-[#F4F6FB] pb-20 pt-24 text-slate-900">
      <style>{`@keyframes ipm-grow{from{transform:scaleX(0)}}`}</style>

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        {/* ===== Hero ===== */}
        <header className="relative overflow-hidden rounded-2xl bg-[#20245C] text-white shadow-lg shadow-[#20245C]/20">
          {/* Garis tiga warna IPM */}
          <div aria-hidden="true" className="flex h-1.5 w-full">
            <span className="flex-1 bg-ipm-blue" />
            <span className="flex-1 bg-ipm-green" />
            <span className="flex-1 bg-ipm-yellow" />
          </div>
          {/* Pola titik halus */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:radial-gradient(#fff_1px,transparent_1px)] [background-size:18px_18px]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(0,166,81,0.35),transparent_70%)]"
          />

          <div className="relative p-5 sm:p-8">
            {/* Baris atas: identitas + akun */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2 text-xs text-slate-300 sm:text-sm">
                <span className="relative flex h-2 w-2 shrink-0">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60 motion-reduce:animate-none" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                </span>
                <span className="truncate">Terhubung · Panel admin</span>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <Link
                  href="/"
                  aria-label="Lihat website"
                  title="Lihat website"
                  className={`inline-flex h-10 items-center gap-2 rounded-lg bg-white/10 px-3 text-sm font-medium transition-colors hover:bg-white/20 ${FOCUS}`}
                >
                  <Globe size={16} aria-hidden="true" />
                  <span className="hidden sm:inline">Lihat website</span>
                </Link>
                <div
                  title={email}
                  className="flex h-10 items-center gap-2 rounded-lg bg-white/10 pl-1.5 pr-1.5 sm:pr-3"
                >
                  <span aria-hidden="true" className="flex h-7 w-7 items-center justify-center rounded-md bg-ipm-yellow text-xs font-bold text-slate-900">
                    {initial}
                  </span>
                  <span className="hidden max-w-40 truncate text-sm md:block">{email}</span>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Keluar"
                  title="Keluar"
                  className={`inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg bg-white/10 transition-colors hover:bg-rose-500 ${FOCUS}`}
                >
                  <LogOut size={16} aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Sapaan */}
            <div className="mt-8 sm:mt-10">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-300">
                <span>{fmt({ weekday: "long", day: "numeric", month: "long", year: "numeric" }, now)}</span>
                <span className="inline-flex items-center gap-1.5 rounded-md bg-white/10 px-2 py-0.5 font-medium tabular-nums text-white">
                  <Clock size={13} aria-hidden="true" />
                  {fmt({ hour: "2-digit", minute: "2-digit", hour12: false }, now).replace(".", ":")} WIB
                </span>
              </div>
              <h1 className="mt-2 text-balance text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">
                {greeting(hour)}, pengurus
              </h1>
              <p className="mt-2 max-w-lg text-sm text-slate-300 sm:text-base">
                Atur isi website PR IPM SMK Muhammadiyah 2 Cileungsi dari satu tempat.
              </p>

              <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
                <Link
                  href="/admin/presensi"
                  className={`inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-white px-5 text-sm font-bold text-[#20245C] transition-colors hover:bg-ipm-yellow ${FOCUS}`}
                >
                  <QrCode size={17} aria-hidden="true" />
                  Buka sesi presensi
                </Link>
                <Link
                  href="/admin/muazine"
                  className={`inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-white/25 px-5 text-sm font-semibold transition-colors hover:bg-white/10 ${FOCUS}`}
                >
                  <Newspaper size={17} aria-hidden="true" />
                  Tulis artikel
                </Link>
              </div>
            </div>
          </div>
        </header>

        {/* ===== Pencarian ===== */}
        <div className="relative mt-6">
          <Search size={18} aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") openFirst();
              if (e.key === "Escape") {
                setQuery("");
                e.currentTarget.blur();
              }
            }}
            placeholder="Cari modul…"
            aria-label="Cari modul"
            className="h-12 w-full rounded-xl border border-slate-300 bg-white pl-11 pr-4 text-sm shadow-xs outline-none transition placeholder:text-slate-400 focus:border-ipm-blue focus:ring-4 focus:ring-ipm-blue/15 sm:pr-20 [&::-webkit-search-cancel-button]:hidden"
          />
          <kbd className="pointer-events-none absolute right-3.5 top-1/2 hidden -translate-y-1/2 rounded-md border border-slate-300 bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-500 sm:block">
            Ctrl K
          </kbd>
        </div>

        {/* ===== Isi ===== */}
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-10">
          {/* Aside: di mobile tampil lebih dulu */}
          <aside className="order-first min-w-0 space-y-4 lg:order-last lg:sticky lg:top-28 lg:self-start">
            <h2 className="text-sm font-semibold text-slate-900">Ringkasan</h2>

            <div className="grid grid-cols-2 gap-3">
              <StatTile icon={Newspaper} tone="bg-ipm-green/10 text-ipm-green" label="Artikel terbit" value={stats.artikel} href="/admin/muazine" />
              <StatTile icon={MessageSquareText} tone="bg-amber-100 text-amber-700" label="Kritik & saran" value={stats.masukan} href="/admin/masukan" />
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-sm font-semibold text-slate-900">Kesiapan modul</p>
                <p className="text-sm tabular-nums text-slate-600">
                  <span className="font-bold text-slate-900">{READY_COUNT}</span> / {ALL_MODULES.length}
                </p>
              </div>
              <div
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={ALL_MODULES.length}
                aria-valuenow={READY_COUNT}
                aria-label="Modul yang sudah siap dipakai"
                className="mt-3 h-2.5 overflow-hidden rounded-full bg-slate-100"
              >
                <div
                  className="h-full origin-left rounded-full bg-linear-to-r from-ipm-blue via-ipm-green to-ipm-yellow [animation:ipm-grow_900ms_cubic-bezier(0.22,1,0.36,1)_backwards] motion-reduce:[animation:none]"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <p className="mt-2.5 text-xs text-slate-500">
                {ALL_MODULES.length - READY_COUNT} modul lagi untuk melengkapi bagian “Hari ini di IPM”.
              </p>
            </div>
          </aside>

          {/* Daftar modul */}
          <div className="min-w-0 space-y-9">
            {groups.length === 0 && (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
                <p className="text-sm font-semibold">Tidak ada modul untuk “{query}”</p>
                <p className="mt-1 text-sm text-slate-600">Coba kata lain, atau hapus pencarian untuk melihat semua modul.</p>
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className={`mt-4 cursor-pointer rounded-lg bg-ipm-blue px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-ipm-blue/90 ${FOCUS}`}
                >
                  Hapus pencarian
                </button>
              </div>
            )}

            {groups.map((g) => {
              const ready = g.modules.filter((m) => m.ready).length;
              return (
                <section key={g.id} aria-labelledby={`g-${g.id}`} className="min-w-0">
                  <div className="flex items-end justify-between gap-3">
                    <div className="min-w-0">
                      <h2 id={`g-${g.id}`} className="text-lg font-bold">
                        {g.title}
                      </h2>
                      <p className="mt-0.5 text-sm text-slate-500">{g.hint}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-white px-2.5 py-1 text-xs font-medium tabular-nums text-slate-600 ring-1 ring-slate-200">
                      {ready}/{g.modules.length} siap
                    </span>
                  </div>

                  <ul className={`mt-3 divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 border-t-[3px] bg-white shadow-xs ${g.bar}`}>
                    {g.modules.map((m) => (
                      <ModuleRow key={m.href} m={m} iconClass={g.icon} badge={badgeFor(m.href)} />
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        </div>
      </div>
    </main>
  );
}

/* ---------- Komponen kecil ---------- */

function StatTile({
  icon: Icon,
  tone,
  label,
  value,
  href,
}: {
  icon: LucideIcon;
  tone: string;
  label: string;
  value: number | null;
  href: string;
}) {
  return (
    <Link
      href={href}
      className={`group flex min-w-0 flex-col rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-ipm-blue/40 ${FOCUS}`}
    >
      <span className={`flex h-9 w-9 items-center justify-center rounded-lg ${tone}`}>
        <Icon size={18} aria-hidden="true" />
      </span>
      <span className="mt-3 text-3xl font-extrabold tabular-nums leading-none">{value ?? "–"}</span>
      <span className="mt-1.5 truncate text-xs text-slate-500">{label}</span>
    </Link>
  );
}

function ModuleRow({ m, iconClass, badge }: { m: Module; iconClass: string; badge: string | null }) {
  const Icon = m.icon;

  const body = (
    <>
      <span
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
          m.ready ? `${iconClass} shadow-sm` : "bg-slate-100 text-slate-400"
        }`}
      >
        <Icon size={21} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-[15px] font-semibold leading-tight">{m.title}</span>
          {badge && (
            <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-xs font-semibold tabular-nums text-slate-700">{badge}</span>
          )}
          {!m.ready && (
            <span className="rounded-md border border-dashed border-slate-300 px-1.5 py-0.5 text-xs font-medium text-slate-500">
              Segera hadir
            </span>
          )}
        </span>
        <span className="mt-1 line-clamp-2 block break-words text-sm leading-snug text-slate-600">{m.desc}</span>
      </span>
    </>
  );

  if (!m.ready) {
    return (
      <li>
        <div aria-disabled="true" className="flex items-center gap-3.5 bg-slate-50/60 px-4 py-4 opacity-70 sm:px-5">
          {body}
        </div>
      </li>
    );
  }

  return (
    <li className="group flex items-center transition-colors hover:bg-slate-50">
      <Link
        href={m.href}
        className={`flex min-w-0 flex-1 items-center gap-3.5 px-4 py-4 sm:px-5 ${FOCUS} focus-visible:-outline-offset-2`}
      >
        {body}
      </Link>
      {m.quick ? (
        <Link
          href={m.quick.href}
          aria-label={m.quick.label}
          title={m.quick.label}
          className={`mr-3 flex h-10 w-10 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-slate-200 text-slate-600 transition-colors hover:border-ipm-blue hover:bg-ipm-blue hover:text-white sm:mr-4 sm:w-auto sm:px-3 ${FOCUS}`}
        >
          <Plus size={16} aria-hidden="true" />
          <span className="hidden text-sm font-medium sm:inline">{m.quick.label}</span>
        </Link>
      ) : (
        <ChevronRight size={18} aria-hidden="true" className="mr-4 shrink-0 text-slate-400" />
      )}
    </li>
  );
}