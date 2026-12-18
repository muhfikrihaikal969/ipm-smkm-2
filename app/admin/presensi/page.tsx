"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft, Plus, KeyRound, CheckCircle2, AlertCircle, X, Loader2, UserPlus, BellRing,
  Timer, Hourglass, AlertTriangle, Search, Trash2, Copy, Download, Share2, Printer,
  MessageCircle, Maximize2, ChevronDown, ClipboardList, Radio, Users, Pencil, MapPin, Crosshair, ExternalLink, Briefcase, CalendarClock,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

/* ---------- Tipe ---------- */
type KategoriIzin = "umum" | "pkl";
type Status = "hadir" | "izin" | "sakit";
type ModeLokasi = "sekolah" | "kustom" | "tanpa";
type Sesi = {
  id: string; nama_kegiatan: string; kode_akses: string; waktu_buka: string; waktu_tutup: string; is_active: boolean;
  mode_lokasi?: ModeLokasi; lokasi_nama?: string | null; lokasi_lat?: number | null; lokasi_lng?: number | null; radius_m?: number | null;
  lokasi_akurasi?: number | null; lokasi_ditandai_at?: string | null;
};
type Titik = { lat: number; lng: number; acc: number };
type Anggota = { id: string; nama: string; bidang: string };
type RekapRow = { anggota_id: string; nama: string; bidang: string; total_hadir: number; total_izin: number; total_sakit: number };
type LogDetail = { id: string; sesi_id: string; anggota_id: string; status: Status; keterangan: string | null; waktu_absen: string; created_at?: string; kategori_izin?: KategoriIzin | null; izin_id?: string | null; anggota?: { nama: string; bidang: string } };
type IzinBerlaku = { id: string; anggota_id: string; kategori: KategoriIzin; alasan: string; mulai_at: string; sampai_at: string };
type Row = { key: string; anggotaId: string; nama: string; bidang: string; status: Status | "belum"; waktu?: string; ket?: string | null; kategori?: KategoriIzin | null; izinId?: string | null };
type Filter = "semua" | Status | "belum";
type Toast = { type: "success" | "error" | "masuk"; message: string; sub?: string };

/* ---------- Konstanta & helper ---------- */
const STATUS: Record<Status | "belum", { label: string; chip: string; bar: string; text: string }> = {
  hadir: { label: "Hadir", chip: "bg-ipm-green/15 text-[#007a3b]", bar: "bg-ipm-green", text: "text-[#00843f]" },
  izin: { label: "Izin", chip: "bg-ipm-blue/10 text-ipm-blue", bar: "bg-ipm-blue", text: "text-ipm-blue" },
  sakit: { label: "Sakit", chip: "bg-ipm-yellow/30 text-[#7a5a00]", bar: "bg-ipm-yellow", text: "text-[#8a6500]" },
  belum: { label: "Belum absen", chip: "bg-slate-100 text-ink-secondary", bar: "bg-slate-200", text: "text-ink-secondary" },
};
const KATEGORI: { v: KategoriIzin; label: string }[] = [{ v: "umum", label: "Izin biasa" }, { v: "pkl", label: "Sedang PKL" }];
const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ipm-blue";
const BTN = `inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS}`;
const BTN_PRIMARY = `${BTN} bg-ipm-blue text-white hover:bg-ipm-blue/90`;
const BTN_LINE = `${BTN} border border-slate-300 bg-white text-slate-700 hover:bg-slate-50`;
const INPUT = "min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm outline-none transition placeholder:text-slate-400 focus:border-ipm-blue focus:ring-4 focus:ring-ipm-blue/15";
const CARD = "rounded-2xl border border-border-subtle bg-white";
const TZ = "Asia/Jakarta";

const fmtTime = (iso?: string) => {
  const d = iso ? new Date(iso) : null;
  return d && !isNaN(d.getTime()) ? d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: TZ }).replace(".", ":") : "–";
};
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: TZ });
const fmtSisa = (s: number) => (s <= 0 ? "Waktu habis" : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`);
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const csvCell = (v: string | number) => {
  let s = String(v ?? "");
  if (/^[=+\-@]/.test(s)) s = "'" + s; // cegah formula injection di Excel
  return `"${s.replace(/"/g, '""')}"`;
};
function download(name: string, text: string, mime: string) {
  const url = URL.createObjectURL(new Blob(["\ufeff" + text], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/* ---------- Lokasi presensi ---------- */
const SCHOOL_NAME = "SMK Muhammadiyah 2 Cileungsi";
const LOKASI_MODE: { v: ModeLokasi; label: string; note: string }[] = [
  { v: "sekolah", label: "Di sekolah", note: "Radius 100 m" },
  { v: "kustom", label: "Di luar sekolah", note: "Titik ditandai admin" },
  { v: "tanpa", label: "Tanpa lokasi", note: "Hanya kode akses" },
];
const RADIUS_PILIHAN = [200, 300, 500];
const MAX_MARK_ACCURACY_M = 50; // titik dengan akurasi lebih lebar dari ini ditolak
const mapsUrl = (lat: number, lng: number) => `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;

function getFix(): Promise<Titik> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("Browser ini tidak mendukung GPS."));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, acc: Math.round(p.coords.accuracy) }),
      (e) => reject(new Error(e.code === e.PERMISSION_DENIED ? "Izin lokasi ditolak. Aktifkan GPS dan izinkan akses lokasi di browser." : "Gagal mengambil lokasi. Pastikan GPS aktif dan coba lagi.")),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  });
}

/* ---------- Komponen kecil ---------- */
function LokasiBar({ s, busy, onMark, dark }: { s: Sesi; busy: boolean; onMark: () => void; dark: boolean }) {
  const mode: ModeLokasi = s.mode_lokasi ?? "sekolah";
  const hasPoint = s.lokasi_lat != null && s.lokasi_lng != null;
  const muted = dark ? "text-slate-300" : "text-ink-secondary";
  const strong = dark ? "text-white" : "text-ink-primary";
  if (mode === "tanpa") {
    return <p className={`flex items-center gap-1.5 text-sm ${muted}`}><MapPin size={15} aria-hidden="true" className="shrink-0" /> Tanpa cek lokasi, hanya kode akses.</p>;
  }
  const unmarked = mode === "kustom" && !hasPoint;
  const outline = dark ? "border border-white/25 text-white hover:bg-white/10" : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50";
  return (
    <div className="space-y-2">
      <p className={`flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm ${muted}`}>
        <MapPin size={15} aria-hidden="true" className="shrink-0" />
        <span className={`font-semibold ${strong}`}>{mode === "sekolah" ? SCHOOL_NAME : s.lokasi_nama || "Lokasi rapat"}</span>
        <span>radius {s.radius_m ?? 100} m</span>
        {mode === "kustom" && hasPoint && <span className="tabular-nums">ditandai {fmtTime(s.lokasi_ditandai_at ?? undefined)}{s.lokasi_akurasi ? `, akurasi ±${s.lokasi_akurasi} m` : ""}</span>}
      </p>
      {unmarked && (
        <div className={`flex flex-wrap items-center gap-3 rounded-xl p-3 ${dark ? "bg-ipm-yellow/15" : "border border-amber-200 bg-amber-50"}`}>
          <p className={`min-w-0 flex-1 text-sm font-medium ${dark ? "text-ipm-yellow" : "text-amber-900"}`}>Lokasi belum ditandai. Anggota belum bisa presensi hadir sampai ada admin yang menandainya.</p>
          {s.is_active && (
            <button type="button" onClick={onMark} disabled={busy} className={`${BTN} ${dark ? "bg-ipm-yellow text-slate-900 hover:bg-ipm-yellow/90" : "bg-ipm-blue text-white hover:bg-ipm-blue/90"}`}>
              {busy ? <Loader2 size={16} className="animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Crosshair size={16} aria-hidden="true" />} Pakai lokasi saya sekarang
            </button>
          )}
        </div>
      )}
      {mode === "kustom" && hasPoint && (
        <div className="flex flex-wrap gap-2">
          <a href={mapsUrl(s.lokasi_lat as number, s.lokasi_lng as number)} target="_blank" rel="noopener noreferrer" className={`${BTN} min-h-10 px-3 ${outline}`}>Lihat di Google Maps <ExternalLink size={14} aria-hidden="true" /></a>
          {s.is_active && (
            <button type="button" onClick={onMark} disabled={busy} className={`${BTN} min-h-10 px-3 ${outline}`}>
              {busy ? <Loader2 size={15} className="animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Crosshair size={15} aria-hidden="true" />} Tandai ulang
            </button>
          )}
        </div>
      )}
    </div>
  );
}
function Modal({ labelId, children }: { labelId: string; children: React.ReactNode }) {
  return (
    <div role="dialog" aria-modal="true" aria-labelledby={labelId} className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-4 sm:items-center">
      <div className="w-full max-w-md space-y-5 rounded-2xl bg-white p-5 shadow-xl sm:p-6">{children}</div>
    </div>
  );
}

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-slate-800">{label}</label>
      {children}
    </div>
  );
}

function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { v: T; label: string }[]; label: string }) {
  return (
    <div role="group" aria-label={label} className="grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-slate-100 p-1">
      {options.map((o) => (
        <button key={o.v} type="button" aria-pressed={value === o.v} onClick={() => onChange(o.v)}
          className={`min-h-10 cursor-pointer rounded-lg px-3 text-sm font-semibold transition-colors ${FOCUS} ${value === o.v ? "bg-white text-ipm-blue shadow-sm" : "text-ink-secondary hover:text-ink-primary"}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ---------- Halaman ---------- */
export default function AdminPresensiPage() {
  const router = useRouter();
  const [authChecked, setAuthChecked] = useState(false);
  const [activeTab, setActiveTab] = useState<"rekap" | "sesi" | "manual">("rekap");
  const [subTab, setSubTab] = useState<"per_sesi" | "keseluruhan">("per_sesi");
  const [sesiList, setSesiList] = useState<Sesi[]>([]);
  const [anggotaList, setAnggotaList] = useState<Anggota[]>([]);
  const [rekapList, setRekapList] = useState<RekapRow[]>([]);
  const [logSesiList, setLogSesiList] = useState<LogDetail[]>([]);
  const [selectedSesi, setSelectedSesi] = useState("");
  const [statusFilter, setStatusFilter] = useState<Filter>("semua");
  const [sortRekap, setSortRekap] = useState<"nama" | "terbanyak" | "tersedikit">("terbanyak");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const [namaKegiatan, setNamaKegiatan] = useState("");
  const [durasi, setDurasi] = useState(15);
  const [modeLokasi, setModeLokasi] = useState<ModeLokasi>("sekolah");
  const [lokasiNama, setLokasiNama] = useState("");
  const [radiusM, setRadiusM] = useState(300);
  const [titik, setTitik] = useState<Titik | null>(null);
  const [marking, setMarking] = useState<string | null>(null); // "form" atau id sesi
  const [submitting, setSubmitting] = useState(false);
  const [manualSesi, setManualSesi] = useState("");
  const [manualAnggota, setManualAnggota] = useState("");
  const [manualStatus, setManualStatus] = useState<Status>("hadir");
  const [manualKategori, setManualKategori] = useState<KategoriIzin>("umum");
  const [izinList, setIzinList] = useState<IzinBerlaku[]>([]);
  const [izinOpen, setIzinOpen] = useState(false);

  const [deleting, setDeleting] = useState<Sesi | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [editing, setEditing] = useState<Row | null>(null);
  const [editStatus, setEditStatus] = useState<Status>("hadir");
  const [editKet, setEditKet] = useState("");
  const [editKategori, setEditKategori] = useState<KategoriIzin>("umum");
  const [saving, setSaving] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [manualPromptId, setManualPromptId] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const [tambah, setTambah] = useState(5);
  const [projector, setProjector] = useState(false);
  const [unread, setUnread] = useState(0);
  const [toast, setToast] = useState<Toast | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const showToast = useCallback((type: Toast["type"], message: string, sub?: string) => setToast({ type, message, sub }), []);

  const anggotaMap = new Map(anggotaList.map((a) => [a.id, a]));

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.type === "masuk" ? 5000 : 3500);
    return () => clearTimeout(t);
  }, [toast]);

  /* Prompt perpanjangan: dibuka manual lewat tombol, atau otomatis saat sisa waktu <= 60 detik */
  const leftOf = (s: Sesi) => Math.floor((new Date(s.waktu_tutup).getTime() - now) / 1000);
  const sisaOf = (s: Sesi) => Math.max(0, leftOf(s));
  const promptSesi =
    (manualPromptId ? sesiList.find((s) => s.id === manualPromptId) : undefined) ??
    sesiList.find((s) => s.is_active && leftOf(s) > 0 && leftOf(s) <= 60 && !dismissed.has(s.id));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setProjector(false);
      if (deleting && !isDeleting) setDeleting(null);
      if (editing && !saving) setEditing(null);
      if (promptSesi) {
        if (!manualPromptId) setDismissed((p) => new Set(p).add(promptSesi.id));
        setManualPromptId(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [deleting, isDeleting, editing, saving, promptSesi, manualPromptId]);

  /* ---------- Data ---------- */
  const fetchLog = useCallback(async (sesiId: string) => {
    if (!sesiId) return setLogSesiList([]);
    const { data, error } = await createClient().from("log_presensi").select("*").eq("sesi_id", sesiId);
    if (error) { showToast("error", `Gagal memuat log: ${error.message}`); return setLogSesiList([]); }
    const t = (l: LogDetail) => new Date(l.waktu_absen || l.created_at || 0).getTime();
    setLogSesiList(((data ?? []) as LogDetail[]).sort((a, b) => t(b) - t(a)));
  }, [showToast]);

  const loadData = useCallback(async (preferredId: string = "") => {
    const sb = createClient();
    const [{ data: sesiData }, { data: rekapData }, { data: anggotaData }, { data: izinData }] = await Promise.all([
      sb.from("sesi_presensi").select("*").order("created_at", { ascending: false }),
      sb.from("vw_rekap_presensi").select("*"),
      sb.from("anggota").select("id, nama, bidang").order("nama", { ascending: true }),
      sb.from("izin_berlaku").select("id, anggota_id, kategori, alasan, mulai_at, sampai_at").is("dibatalkan_at", null).gte("sampai_at", new Date().toISOString()).order("mulai_at", { ascending: true }),
    ]);
    if (sesiData) {
      setSesiList(sesiData as Sesi[]);
      const target = sesiData.some((s) => s.id === preferredId) ? preferredId : (sesiData[0]?.id ?? "");
      setSelectedSesi(target);
      fetchLog(target);
    }
    if (rekapData) setRekapList(rekapData as RekapRow[]);
    if (anggotaData) setAnggotaList(anggotaData as Anggota[]);
    setIzinList((izinData ?? []) as IzinBerlaku[]);
    setNow(Date.now());
    setLoading(false);
  }, [fetchLog]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const { data: { user } } = await createClient().auth.getUser();
      if (!mounted) return;
      if (!user) return router.replace("/login");
      setAuthChecked(true);
      await loadData("");
    })();
    return () => { mounted = false; };
  }, [loadData, router]);

  /* Detik berjalan hanya saat ada sesi aktif */
  const hasActive = sesiList.some((s) => s.is_active);
  useEffect(() => {
    if (!hasActive) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [hasActive]);

  /* Realtime: presensi masuk */
  useEffect(() => {
    if (!authChecked) return;
    const sb = createClient();
    const ch = sb.channel("admin_realtime_presensi")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "log_presensi" }, (payload) => {
        const r = payload.new as { anggota_id: string; status: Status; keterangan: string | null; izin_id?: string | null };
        if (r.izin_id) { loadData(selectedSesi); return; } // dicatat otomatis dari izin berjangka
        setUnread((n) => n + 1);
        showToast("masuk", anggotaList.find((a) => a.id === r.anggota_id)?.nama ?? "Anggota", `${STATUS[r.status]?.label ?? r.status}${r.keterangan ? `. ${r.keterangan}` : ""}`);
        loadData(selectedSesi);
      })
      .subscribe();
    return () => { sb.removeChannel(ch); };
  }, [authChecked, loadData, showToast, anggotaList, selectedSesi]);

  const pickSesi = (id: string) => { setSelectedSesi(id); setStatusFilter("semua"); fetchLog(id); };

  /* ---------- Aksi ---------- */
  async function ambilTitikForm() {
    setMarking("form");
    try {
      const f = await getFix();
      if (f.acc > MAX_MARK_ACCURACY_M) {
        setTitik(null);
        showToast("error", `Akurasi GPS ±${f.acc} m terlalu lebar.`, "Keluar ke area terbuka lalu coba lagi, atau tandai titik setelah sesi dibuka.");
      } else {
        setTitik(f);
        showToast("success", `Titik ditandai, akurasi ±${f.acc} m.`);
      }
    } catch (e) {
      showToast("error", e instanceof Error ? e.message : "Gagal mengambil lokasi.");
    } finally {
      setMarking(null);
    }
  }

  async function tandaiLokasi(sesi: Sesi) {
    setMarking(sesi.id);
    try {
      const f = await getFix();
      if (f.acc > MAX_MARK_ACCURACY_M) {
        showToast("error", `Akurasi GPS ±${f.acc} m terlalu lebar.`, "Keluar ke area terbuka lalu coba lagi.");
        return;
      }
      const sb = createClient();
      const { data: { user } } = await sb.auth.getUser();
      const { error } = await sb.from("sesi_presensi").update({
        lokasi_lat: f.lat, lokasi_lng: f.lng, lokasi_akurasi: f.acc,
        lokasi_ditandai_oleh: user?.id ?? null, lokasi_ditandai_at: new Date().toISOString(),
      }).eq("id", sesi.id);
      if (error) return showToast("error", `Gagal menandai lokasi: ${error.message}`);
      showToast("success", "Lokasi rapat ditandai.", `Akurasi ±${f.acc} m. Anggota bisa langsung presensi.`);
      loadData(selectedSesi);
    } catch (e) {
      showToast("error", e instanceof Error ? e.message : "Gagal mengambil lokasi.");
    } finally {
      setMarking(null);
    }
  }

  async function handleBuat(e: React.FormEvent) {
    e.preventDefault();
    if (durasi <= 0) return showToast("error", "Durasi sesi minimal 1 menit.");
    const lokasiMode: ModeLokasi = modeLokasi;
    if (lokasiMode === "kustom" && lokasiNama.trim().length < 3) return showToast("error", "Isi nama lokasi rapat, minimal 3 karakter.");
    setSubmitting(true);
    const sb = createClient();
    await sb.from("sesi_presensi").update({ is_active: false }).eq("is_active", true);
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    const kode = String(100000 + (arr[0] % 900000));
    const { data: { user } } = await sb.auth.getUser();
    const lokasi = lokasiMode === "kustom"
      ? {
          mode_lokasi: "kustom", lokasi_nama: lokasiNama.trim(), radius_m: radiusM,
          ...(titik ? { lokasi_lat: titik.lat, lokasi_lng: titik.lng, lokasi_akurasi: titik.acc, lokasi_ditandai_oleh: user?.id ?? null, lokasi_ditandai_at: new Date().toISOString() } : {}),
        }
      : { mode_lokasi: lokasiMode, radius_m: 100 };
    const buka = new Date();
    const { data, error } = await sb.from("sesi_presensi").insert([{
      nama_kegiatan: namaKegiatan.trim(), kode_akses: kode, waktu_buka: buka.toISOString(),
      waktu_tutup: new Date(buka.getTime() + durasi * 60000).toISOString(), is_active: true, metode: "gps", ...lokasi,
    }]).select("id").single();
    setSubmitting(false);
    if (error) return showToast("error", `Gagal membuka sesi: ${error.message}`);
    const newSessionId = data?.id ?? selectedSesi;
    setSelectedSesi(newSessionId);
    setNamaKegiatan("");
    setModeLokasi("sekolah"); setLokasiNama(""); setTitik(null); setRadiusM(300);
    setActiveTab("rekap");
    setSubTab("per_sesi");
    showToast("success", `Sesi dibuka. Kode akses: ${kode}`, lokasiMode === "kustom" && !titik ? "Jangan lupa tandai lokasi rapat dari tab Presensi." : undefined);
    loadData(newSessionId);
  }

  async function handlePerpanjang() {
    const s = promptSesi;
    if (!s || tambah <= 0) return;
    // eslint-disable-next-line react-hooks/purity
    const baru = new Date(Math.max(Date.now(), new Date(s.waktu_tutup).getTime()) + tambah * 60000);
    const { error } = await createClient().from("sesi_presensi").update({ waktu_tutup: baru.toISOString(), is_active: true }).eq("id", s.id);
    if (error) return showToast("error", "Gagal memperpanjang waktu sesi.");
    showToast("success", `Sesi diperpanjang ${tambah} menit.`);
    setManualPromptId(null);
    await loadData(selectedSesi);
  }

  function handleTolak() {
    if (promptSesi && !manualPromptId) setDismissed((p) => new Set(p).add(promptSesi.id));
    setManualPromptId(null);
  }

  async function insertLog(sesiId: string, anggotaId: string, status: Status, kategori: KategoriIzin = "umum") {
    const { error } = await createClient().from("log_presensi").insert([{ sesi_id: sesiId, anggota_id: anggotaId, status, keterangan: "Input Manual oleh Admin (Susulan)", kategori_izin: status === "izin" ? kategori : null }]);
    if (error) { showToast("error", error.code === "23505" ? "Anggota ini sudah terdata pada sesi tersebut." : `Gagal menyimpan: ${error.message}`); return false; }
    return true;
  }

  async function handleManual(e: React.FormEvent) {
    e.preventDefault();
    if (!manualSesi || !manualAnggota) return showToast("error", "Pilih sesi kegiatan dan nama anggota.");
    setSubmitting(true);
    const ok = await insertLog(manualSesi, manualAnggota, manualStatus, manualKategori);
    setSubmitting(false);
    if (ok) { showToast("success", "Presensi susulan berhasil disimpan."); setManualAnggota(""); loadData(selectedSesi); }
  }

  async function quickMark(anggotaId: string, status: Status) {
    if (selectedSesi && (await insertLog(selectedSesi, anggotaId, status))) { showToast("success", `Dicatat ${STATUS[status].label.toLowerCase()}.`); loadData(selectedSesi); }
  }

  function openEdit(r: Row) {
    setEditing(r);
    setEditStatus(r.status === "belum" ? "hadir" : r.status);
    setEditKet(r.ket && !r.ket.startsWith("Input Manual") ? r.ket : "");
    setEditKategori(r.kategori ?? "umum");
  }

  async function handleEditSave() {
    if (!editing) return;
    setSaving(true);
    const { data, error } = await createClient().from("log_presensi")
      .update({ status: editStatus, keterangan: editKet.trim() || null, kategori_izin: editStatus === "izin" ? editKategori : null }).eq("id", editing.key).select("id");
    setSaving(false);
    if (error) return showToast("error", `Gagal mengubah: ${error.message}`);
    if (!data?.length) return showToast("error", "Tidak ada yang berubah. Cek izin (RLS) tabel log_presensi.");
    setEditing(null);
    showToast("success", "Presensi diperbarui.");
    loadData(selectedSesi);
  }

  async function handleEditDelete() {
    if (!editing) return;
    setSaving(true);
    const { data, error } = await createClient().from("log_presensi").delete().eq("id", editing.key).select("id");
    setSaving(false);
    if (error) return showToast("error", `Gagal menghapus: ${error.message}`);
    if (!data?.length) return showToast("error", "Tidak ada yang terhapus. Cek izin (RLS) tabel log_presensi.");
    setEditing(null);
    showToast("success", "Catatan dihapus. Anggota kembali ke belum absen.");
    loadData(selectedSesi);
  }

  async function batalkanIzin(iz: IzinBerlaku) {
    const sb = createClient();
    const { data, error } = await sb.from("izin_berlaku").update({ dibatalkan_at: new Date().toISOString() }).eq("id", iz.id).select("id");
    if (error) return showToast("error", `Gagal membatalkan izin: ${error.message}`);
    if (!data?.length) return showToast("error", "Tidak ada yang berubah. Cek izin (RLS) tabel izin_berlaku.");
    // Catatan di sesi yang sedang aktif ikut dilepas; sesi yang sudah selesai dibiarkan sebagai riwayat.
    const aktif = sesiList.filter((x) => x.is_active).map((x) => x.id);
    if (aktif.length) await sb.from("log_presensi").delete().eq("izin_id", iz.id).in("sesi_id", aktif);
    showToast("success", "Izin dibatalkan.", "Anggota kembali wajib absen di sesi berikutnya.");
    loadData(selectedSesi);
  }

  async function handleTutup(id: string) {
    await createClient().from("sesi_presensi").update({ is_active: false }).eq("id", id);
    showToast("success", "Sesi presensi ditutup.");
    loadData(selectedSesi);
  }

  async function handleHapus() {
    if (!deleting) return;
    setIsDeleting(true);
    const sb = createClient();
    const id = deleting.id;
    const { error: e1 } = await sb.from("log_presensi").delete().eq("sesi_id", id);
    if (e1) { showToast("error", `Gagal menghapus log presensi: ${e1.message}`); return setIsDeleting(false); }
    const { error: e2 } = await sb.from("sesi_presensi").delete().eq("id", id);
    if (e2) { showToast("error", `Gagal menghapus rapat: ${e2.message}`); return setIsDeleting(false); }
    const nextSelectedId = selectedSesi === id ? "" : selectedSesi;
    if (selectedSesi === id) { setSelectedSesi(""); setLogSesiList([]); }
    setIsDeleting(false); setDeleting(null);
    showToast("success", "Rapat dan seluruh data kehadirannya dihapus.");
    await loadData(nextSelectedId);
  }

  /* ---------- Turunan data ---------- */
  const allRows: Row[] = (() => {
    const ids = new Set(logSesiList.map((l) => l.anggota_id));
    const logs = logSesiList.map((l): Row => {
      const m = l.anggota || anggotaMap.get(l.anggota_id);
      return { key: l.id, anggotaId: l.anggota_id, nama: m?.nama ?? "–", bidang: m?.bidang ?? "–", status: l.status, waktu: l.waktu_absen || l.created_at, ket: l.keterangan, kategori: l.kategori_izin ?? null, izinId: l.izin_id ?? null };
    });
    const missing = anggotaList.filter((a) => !ids.has(a.id)).map((a): Row => ({ key: a.id, anggotaId: a.id, nama: a.nama, bidang: a.bidang, status: "belum" }));
    return [...logs, ...missing];
  })();

  const counts = { hadir: 0, izin: 0, sakit: 0, belum: 0 };
  allRows.forEach((r) => { counts[r.status] += 1; });
  const jumlahPkl = allRows.filter((r) => r.status === "izin" && r.kategori === "pkl").length;
  const izinSampai = new Map(izinList.map((i) => [i.id, i.sampai_at]));

  const q = search.trim().toLowerCase();
  const rows = allRows.filter((r) => (statusFilter === "semua" || r.status === statusFilter) && (!q || r.nama.toLowerCase().includes(q) || r.bidang.toLowerCase().includes(q)));

  const totalSesi = Math.max(sesiList.length, 1);
  const pct = (r: RekapRow) => Math.min(100, Math.round((r.total_hadir / totalSesi) * 100));
  const rekapRows = rekapList
    .filter((r) => !q || r.nama.toLowerCase().includes(q) || r.bidang.toLowerCase().includes(q))
    .sort((a, b) => sortRekap === "nama" ? a.nama.localeCompare(b.nama) : sortRekap === "terbanyak" ? b.total_hadir - a.total_hadir || a.nama.localeCompare(b.nama) : a.total_hadir - b.total_hadir || a.nama.localeCompare(b.nama));

  const activeSesi = sesiList.find((s) => s.is_active);
  const currentSesi = sesiList.find((s) => s.id === selectedSesi);
  const sudahAbsen = counts.hadir + counts.izin + counts.sakit;
  const activeIsSelected = !!activeSesi && activeSesi.id === selectedSesi;

  /* ---------- Unduh & bagikan ---------- */
  function exportData() {
    const tgl = new Date().toISOString().slice(0, 10);
    if (subTab === "keseluruhan") {
      const body = rekapRows.map((r, i) => [i + 1, r.nama, r.bidang, r.total_hadir, r.total_izin, r.total_sakit, `${pct(r)}%`]);
      const wa = [`*Rekap kehadiran keseluruhan*`, `PR IPM SMK Muhammadiyah 2 Cileungsi`, `Dari ${sesiList.length} rapat`, "", ...rekapRows.map((r, i) => `${i + 1}. ${r.nama}: hadir ${r.total_hadir} (${pct(r)}%), izin ${r.total_izin}, sakit ${r.total_sakit}`)].join("\n");
      return { title: "Rekap kehadiran keseluruhan", file: `rekap-keseluruhan-${tgl}`, head: ["No", "Nama", "Bidang", "Hadir", "Izin", "Sakit", "Persentase hadir"], body, wa };
    }
    const nama = currentSesi?.nama_kegiatan ?? "Rapat";
    const body = allRows.map((r, i) => [i + 1, r.nama, r.bidang, r.status === "izin" && r.kategori === "pkl" ? "Izin (Sedang PKL)" : STATUS[r.status].label, r.ket ?? "", r.waktu ? fmtTime(r.waktu) : ""]);
    const lines = [`*Rekap presensi: ${nama}*`, "PR IPM SMK Muhammadiyah 2 Cileungsi", `Hadir ${counts.hadir}, izin ${counts.izin}, sakit ${counts.sakit}, belum absen ${counts.belum}`];
    (["hadir", "izin", "sakit", "belum"] as const).forEach((st) => {
      const list = allRows.filter((r) => r.status === st);
      if (list.length) lines.push("", `*${STATUS[st].label} (${list.length})*`, ...list.map((r, i) => `${i + 1}. ${r.nama}${r.kategori === "pkl" ? " [PKL]" : ""}${st !== "hadir" && st !== "belum" && r.ket && !r.ket.startsWith("Input Manual") ? ` (${r.ket})` : ""}`));
    });
    return { title: `Rekap presensi: ${nama}`, file: `presensi-${nama.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${tgl}`, head: ["No", "Nama", "Bidang", "Status", "Keterangan", "Waktu absen"], body, wa: lines.join("\n") };
  }

  const closeMenu = () => setMenuOpen(false);
  async function copyWa() {
    closeMenu();
    try { await navigator.clipboard.writeText(exportData().wa); showToast("success", "Rekap disalin. Tinggal tempel di WhatsApp."); }
    catch { showToast("error", "Gagal menyalin. Coba unduh CSV."); }
  }
  async function shareWa() {
    closeMenu();
    const d = exportData();
    try { await navigator.share({ title: d.title, text: d.wa }); } catch { /* dibatalkan */ }
  }
  function exportCsv() {
    closeMenu();
    const d = exportData();
    download(`${d.file}.csv`, [d.head, ...d.body].map((r) => r.map(csvCell).join(",")).join("\r\n"), "text/csv;charset=utf-8");
    showToast("success", "File CSV diunduh. Buka dengan Excel atau Google Sheets.");
  }
  function printPdf() {
    closeMenu();
    const d = exportData();
    const w = window.open("", "_blank");
    if (!w) return showToast("error", "Pop-up diblokir. Pakai Salin untuk WhatsApp atau Unduh CSV.");
    const th = d.head.map((h) => `<th>${esc(h)}</th>`).join("");
    const tr = d.body.map((r) => `<tr>${r.map((c) => `<td>${esc(String(c))}</td>`).join("")}</tr>`).join("");
    w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(d.title)}</title><style>body{font-family:Arial,sans-serif;padding:20px;color:#0f172a}h2{margin:0}p{margin:4px 0 16px;color:#475569;font-size:13px}table{width:100%;border-collapse:collapse;font-size:12px}th,td{border:1px solid #cbd5e1;padding:7px 9px;text-align:left}th{background:#f1f5f9}tr:nth-child(even){background:#f8fafc}@page{margin:15mm}</style></head><body><h2>${esc(d.title)}</h2><p>PR IPM SMK Muhammadiyah 2 Cileungsi</p><table><thead><tr>${th}</tr></thead><tbody>${tr}</tbody></table><script>window.onload=function(){window.print()}</script></body></html>`);
    w.document.close();
  }

  /* ---------- Render ---------- */
  if (!authChecked) {
    return (
      <main className="min-h-svh bg-surface-muted px-4 pt-24" aria-busy="true">
        <div className="mx-auto max-w-6xl animate-pulse space-y-4 motion-reduce:animate-none">
          <div className="h-9 w-56 rounded-lg bg-slate-200" />
          <div className="h-40 rounded-2xl bg-slate-200" />
          <div className="h-72 rounded-2xl bg-slate-200" />
        </div>
        <span className="sr-only">Memverifikasi akses pengurus…</span>
      </main>
    );
  }

  const tabs = [
    { id: "rekap" as const, label: "Rekap", icon: ClipboardList },
    { id: "sesi" as const, label: "Sesi rapat", icon: Radio },
    { id: "manual" as const, label: "Input susulan", icon: UserPlus },
  ];

  return (
    <main className="min-h-svh overflow-x-clip bg-surface-muted px-4 pb-24 pt-24 text-ink-primary sm:px-6">
      {/* Layar penuh untuk proyektor */}
      {projector && activeSesi && (
        <div role="dialog" aria-modal="true" aria-label="Kode presensi layar penuh" className="fixed inset-0 z-60 flex flex-col items-center justify-center gap-5 bg-ipm-blue p-6 text-center text-white">
          <button type="button" onClick={() => setProjector(false)} aria-label="Tutup layar penuh" className={`absolute right-4 top-4 flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 ${FOCUS}`}><X size={20} /></button>
          <p className="max-w-3xl text-lg text-slate-300 sm:text-2xl">{activeSesi.nama_kegiatan}</p>
          <p className="font-mono text-[clamp(3.5rem,19vw,13rem)] font-black leading-none tracking-[0.12em] tabular-nums">{activeSesi.kode_akses}</p>
          <p className="text-slate-300 sm:text-lg">Masukkan kode ini di halaman presensi</p>
          <p className="text-3xl font-bold tabular-nums sm:text-5xl">{fmtSisa(sisaOf(activeSesi))}</p>
          {activeIsSelected && <p className="text-slate-300 sm:text-lg">{sudahAbsen} dari {anggotaList.length} anggota sudah absen</p>}
        </div>
      )}

      {deleting && (
        <Modal labelId="m-hapus">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-700"><Trash2 size={20} /></span>
            <div>
              <h2 id="m-hapus" className="text-base font-bold">Hapus sesi rapat?</h2>
              <p className="text-sm text-rose-700">Data yang dihapus tidak bisa dikembalikan.</p>
            </div>
          </div>
          <p className="rounded-xl bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-700">
            Rapat <strong className="text-ink-primary">&quot;{deleting.nama_kegiatan}&quot;</strong> dan seluruh catatan kehadirannya akan dihapus.
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            <button type="button" disabled={isDeleting} onClick={() => setDeleting(null)} className={BTN_LINE}>Batal</button>
            <button type="button" disabled={isDeleting} onClick={handleHapus} className={`${BTN} bg-rose-700 text-white hover:bg-rose-800`}>
              {isDeleting ? <Loader2 size={16} className="animate-spin motion-reduce:animate-none" /> : "Ya, hapus"}
            </button>
          </div>
        </Modal>
      )}

      {promptSesi && (
        <Modal labelId="m-extend">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><AlertTriangle size={20} /></span>
            <div>
              <h2 id="m-extend" className="text-base font-bold">{manualPromptId ? "Tambah waktu sesi" : "Waktu sesi hampir habis"}</h2>
              <p className="text-sm text-ink-secondary">Sisa waktu: {fmtSisa(sisaOf(promptSesi))}</p>
            </div>
          </div>
          <p className="rounded-xl bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-700">
            Sesi <strong className="text-ink-primary">&quot;{promptSesi.nama_kegiatan}&quot;</strong> {manualPromptId ? "" : "segera ditutup. "}Tambah durasi sekarang?
          </p>
          <Field id="tambah-menit" label="Tambah durasi (menit)">
            <div className="mb-2 flex gap-2">
              {[5, 10, 15].map((m) => (
                <button key={m} type="button" onClick={() => setTambah(m)} aria-pressed={tambah === m}
                  className={`min-h-10 flex-1 cursor-pointer rounded-lg border text-sm font-semibold ${FOCUS} ${tambah === m ? "border-ipm-blue bg-ipm-blue/10 text-ipm-blue" : "border-slate-300 text-slate-700 hover:bg-slate-50"}`}>+{m}</button>
              ))}
            </div>
            <input id="tambah-menit" type="number" min={1} max={120} value={tambah} onChange={(e) => setTambah(parseInt(e.target.value) || 1)} className={INPUT} />
          </Field>
          <div className="grid grid-cols-2 gap-2.5">
            <button type="button" onClick={handleTolak} className={BTN_LINE}>{manualPromptId ? "Batal" : "Biarkan tutup"}</button>
            <button type="button" onClick={handlePerpanjang} className={BTN_PRIMARY}>Tambah waktu</button>
          </div>
        </Modal>
      )}

      {editing && (
        <Modal labelId="m-edit">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-ipm-blue/10 text-ipm-blue"><Pencil size={20} /></span>
            <div className="min-w-0">
              <h2 id="m-edit" className="text-base font-bold">Ubah presensi</h2>
              <p className="wrap-break-word text-sm text-ink-secondary">{editing.nama}, {editing.bidang}</p>
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-sm font-medium text-slate-800">Status kehadiran</p>
            <Segmented value={editStatus} onChange={setEditStatus} label="Status kehadiran" options={(["hadir", "izin", "sakit"] as const).map((v) => ({ v, label: STATUS[v].label }))} />
          </div>
          {editStatus === "izin" && (
            <div>
              <p className="mb-1.5 text-sm font-medium text-slate-800">Jenis izin</p>
              <Segmented value={editKategori} onChange={setEditKategori} label="Jenis izin" options={KATEGORI} />
            </div>
          )}
          <Field id="edit-ket" label="Keterangan (opsional)">
            <input id="edit-ket" value={editKet} onChange={(e) => setEditKet(e.target.value)} placeholder="Contoh: izin acara keluarga" className={INPUT} />
          </Field>
          <div className="space-y-2.5">
            <button type="button" disabled={saving} onClick={handleEditSave} className={`${BTN_PRIMARY} w-full`}>
              {saving ? <Loader2 size={16} className="animate-spin motion-reduce:animate-none" /> : "Simpan perubahan"}
            </button>
            <div className="grid grid-cols-2 gap-2.5">
              <button type="button" disabled={saving} onClick={() => setEditing(null)} className={BTN_LINE}>Batal</button>
              <button type="button" disabled={saving} onClick={handleEditDelete} className={`${BTN} border border-rose-200 text-rose-700 hover:bg-rose-50`}>Hapus catatan</button>
            </div>
            <p className="text-xs text-slate-500">Hapus catatan mengembalikan anggota ke “Belum absen”.</p>
          </div>
        </Modal>
      )}

      {toast && (
        <div role="status" aria-live="polite" className="fixed inset-x-0 top-4 z-50 mx-auto w-full max-w-md px-4">
          <div className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-lg ${
            toast.type === "success" ? "border-ipm-green/30 bg-ipm-green/10 text-ink-primary"
            : toast.type === "error" ? "border-rose-200 bg-rose-50 text-rose-950"
            : "border-white/10 bg-surface-dark text-white"}`}>
            {toast.type === "success" && <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-[#00843f]" />}
            {toast.type === "error" && <AlertCircle size={18} className="mt-0.5 shrink-0 text-rose-700" />}
            {toast.type === "masuk" && <BellRing size={18} className="mt-0.5 shrink-0 text-ipm-green" />}
            <div className="min-w-0 flex-1">
              {toast.type === "masuk" && <p className="text-xs text-slate-300">Presensi masuk</p>}
              <p className="wrap-break-word font-semibold leading-snug">{toast.message}</p>
              {toast.sub && <p className="mt-0.5 line-clamp-2 text-xs text-slate-300">{toast.sub}</p>}
            </div>
            <button type="button" aria-label="Tutup notifikasi" onClick={() => setToast(null)} className={`-mr-1 -mt-1 flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg hover:bg-black/10 ${FOCUS}`}><X size={15} /></button>
          </div>
        </div>
      )}

      <div className="mx-auto max-w-6xl space-y-5">
        {/* Header */}
        <header>
          <Link href="/admin" className={`inline-flex min-h-10 items-center gap-2 rounded-lg text-sm font-medium text-ink-secondary hover:text-ipm-blue ${FOCUS}`}>
            <ArrowLeft size={16} aria-hidden="true" /> Dashboard admin
          </Link>
          <div className="mt-1 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Presensi</h1>
              <p className="mt-1 text-sm text-ink-secondary">Buka sesi rapat, pantau siapa yang hadir, lalu bagikan rekapnya.</p>
            </div>
            {unread > 0 && (
              <button type="button" onClick={() => setUnread(0)} className={`inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full bg-ipm-green px-4 text-sm font-semibold text-white hover:bg-ipm-green/90 ${FOCUS}`}>
                <span className="h-2 w-2 rounded-full bg-white" aria-hidden="true" /> {unread} presensi baru. Tandai dibaca
              </button>
            )}
          </div>
        </header>

        {/* Sesi aktif */}
        {activeSesi && (() => {
          const sisa = sisaOf(activeSesi);
          const total = Math.max(1, (new Date(activeSesi.waktu_tutup).getTime() - new Date(activeSesi.waktu_buka).getTime()) / 1000);
          const urgent = sisa <= 60;
          return (
            <section aria-label="Sesi aktif" className="relative overflow-hidden rounded-2xl bg-linear-to-br from-ipm-blue via-ipm-blue to-ipm-green/75 text-white shadow-lg shadow-ipm-blue/25">
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-[0.07] bg-[radial-gradient(#fff_1px,transparent_1px)] bg-size-[18px_18px]" />
              <div className="relative grid gap-5 p-5 sm:p-6 lg:grid-cols-[1fr_auto] lg:items-center">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-sm text-slate-300">
                    <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-ipm-yellow opacity-60 motion-reduce:animate-none" /><span className="relative h-2 w-2 rounded-full bg-ipm-yellow" /></span>
                    Sesi berlangsung
                  </p>
                  <h2 className="mt-1 wrap-break-word text-xl font-bold sm:text-2xl">{activeSesi.nama_kegiatan}</h2>
                  <div className="mt-3"><LokasiBar s={activeSesi} dark busy={marking === activeSesi.id} onMark={() => tandaiLokasi(activeSesi)} /></div>
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-2 rounded-xl bg-white/10 py-1.5 pl-3.5 pr-1.5">
                      <KeyRound size={18} className="text-ipm-yellow" aria-hidden="true" />
                      <span className="font-mono text-2xl font-bold tabular-nums tracking-[0.18em] sm:text-3xl">{activeSesi.kode_akses}</span>
                      <button type="button" aria-label="Salin kode akses" onClick={() => { navigator.clipboard.writeText(activeSesi.kode_akses).then(() => showToast("success", "Kode akses disalin.")).catch(() => showToast("error", "Gagal menyalin kode.")); }} className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg hover:bg-white/15 ${FOCUS}`}><Copy size={16} /></button>
                    </div>
                    <button type="button" onClick={() => setProjector(true)} className={`${BTN} border border-white/25 text-white hover:bg-white/10`}><Maximize2 size={16} aria-hidden="true" /> Tampilkan di layar</button>
                  </div>
                </div>

                <div className="lg:w-72">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="flex items-center gap-1.5 text-sm text-slate-300"><Timer size={15} aria-hidden="true" /> Sisa waktu</span>
                    <span className={`font-heading text-3xl font-extrabold tabular-nums ${urgent ? "text-rose-300" : ""}`}>{fmtSisa(sisa)}</span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/15" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((sisa / total) * 100)} aria-label="Sisa waktu sesi">
                    <div className={`h-full rounded-full transition-[width] duration-1000 ease-linear ${urgent ? "bg-rose-400" : "bg-ipm-yellow"}`} style={{ width: `${(sisa / total) * 100}%` }} />
                  </div>
                  <p className="mt-3 flex items-center gap-1.5 text-sm text-slate-300">
                    <Users size={15} aria-hidden="true" />
                    {activeIsSelected ? <span><strong className="text-white">{sudahAbsen}</strong> dari {anggotaList.length} anggota sudah absen</span> : <button type="button" onClick={() => { pickSesi(activeSesi.id); setActiveTab("rekap"); setSubTab("per_sesi"); }} className="cursor-pointer underline underline-offset-2 hover:text-white">Lihat siapa yang sudah absen</button>}
                  </p>
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => setManualPromptId(activeSesi.id)} className={`${BTN} bg-white/10 text-white hover:bg-white/20`}><Hourglass size={15} aria-hidden="true" /> Tambah waktu</button>
                    <button type="button" onClick={() => handleTutup(activeSesi.id)} className={`${BTN} bg-white text-ipm-blue hover:bg-ipm-yellow`}>Tutup sesi</button>
                  </div>
                </div>
              </div>
            </section>
          );
        })()}

        {/* Tab */}
        <nav aria-label="Menu presensi" className="grid grid-cols-3 gap-1 rounded-xl border border-border-subtle bg-white p-1 sm:inline-grid sm:w-auto">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" onClick={() => setActiveTab(id)} aria-current={activeTab === id ? "page" : undefined}
              className={`flex min-h-12 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-lg px-3 text-xs font-semibold transition-colors sm:flex-row sm:gap-2 sm:px-5 sm:text-sm ${FOCUS} ${activeTab === id ? "bg-ipm-blue text-white" : "text-ink-secondary hover:bg-slate-50"}`}>
              <Icon size={17} aria-hidden="true" /> {label}
            </button>
          ))}
        </nav>

        {/* ===== Rekap ===== */}
        {activeTab === "rekap" && (
          <section className={`${CARD} space-y-5 p-4 sm:p-6`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Segmented value={subTab} onChange={(v) => { setSubTab(v); setSearch(""); }} label="Jenis rekap" options={[{ v: "per_sesi", label: "Per rapat" }, { v: "keseluruhan", label: "Keseluruhan" }]} />

              <div className="relative">
                <button type="button" onClick={() => setMenuOpen((o) => !o)} aria-expanded={menuOpen} aria-haspopup="true" className={BTN_PRIMARY}>
                  <Download size={16} aria-hidden="true" /> Unduh & bagikan <ChevronDown size={15} aria-hidden="true" className={`transition-transform ${menuOpen ? "rotate-180" : ""}`} />
                </button>
                {menuOpen && (<>
                <button type="button" aria-label="Tutup menu" tabIndex={-1} onClick={() => setMenuOpen(false)} className="fixed inset-0 z-10 cursor-default" />
                <div className="absolute right-0 z-20 mt-2 w-72 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-border-subtle bg-white p-1.5 shadow-xl">
                  {[
                    { icon: MessageCircle, t: "Salin untuk WhatsApp", d: "Teks siap tempel di grup", fn: copyWa, show: true },
                    { icon: Share2, t: "Bagikan lewat aplikasi", d: "Kirim langsung dari HP", fn: shareWa, show: typeof navigator !== "undefined" && "share" in navigator },
                    { icon: Download, t: "Unduh CSV", d: "Buka di Excel atau Google Sheets", fn: exportCsv, show: true },
                    { icon: Printer, t: "Cetak atau simpan PDF", d: "Butuh pop-up diizinkan", fn: printPdf, show: true },
                  ].filter((m) => m.show).map(({ icon: Icon, t, d, fn }) => (
                    <button key={t} type="button" onClick={fn} className={`flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-slate-50 ${FOCUS}`}>
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-ipm-blue/10 text-ipm-blue"><Icon size={17} aria-hidden="true" /></span>
                      <span><span className="block text-sm font-semibold">{t}</span><span className="block text-xs text-slate-500">{d}</span></span>
                    </button>
                  ))}
                </div>
                </>)}
              </div>
            </div>

            {subTab === "per_sesi" ? (
              sesiList.length === 0 && !loading ? (
                <div className="rounded-xl border border-dashed border-slate-300 py-12 text-center">
                  <p className="text-sm font-semibold">Belum ada sesi rapat</p>
                  <p className="mt-1 text-sm text-ink-secondary">Buka sesi pertama untuk mulai mencatat kehadiran.</p>
                  <button type="button" onClick={() => setActiveTab("sesi")} className={`${BTN_PRIMARY} mt-4`}><Plus size={16} aria-hidden="true" /> Buka sesi rapat</button>
                </div>
              ) : (
                <>
                  <Field id="pilih-sesi" label="Rapat">
                    <select id="pilih-sesi" value={selectedSesi} onChange={(e) => pickSesi(e.target.value)} className={INPUT}>
                      {sesiList.map((s) => <option key={s.id} value={s.id}>{s.nama_kegiatan} ({fmtDate(s.waktu_buka)}){s.is_active ? " – aktif" : ""}</option>)}
                    </select>
                  </Field>

                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {(["hadir", "izin", "sakit", "belum"] as const).map((k) => (
                      <button key={k} type="button" aria-pressed={statusFilter === k} onClick={() => setStatusFilter(statusFilter === k ? "semua" : k)}
                        className={`cursor-pointer rounded-xl border p-3.5 text-left transition ${FOCUS} ${statusFilter === k ? "border-ipm-blue bg-ipm-blue/5 ring-2 ring-ipm-blue/20" : "border-border-subtle hover:border-slate-300"}`}>
                        <span className={`block font-heading text-3xl font-extrabold tabular-nums leading-none ${STATUS[k].text}`}>{counts[k]}</span>
                        <span className="mt-1.5 block text-sm text-ink-secondary">{STATUS[k].label}{k === "izin" && jumlahPkl > 0 ? <span className="text-xs text-slate-500"> · {jumlahPkl} PKL</span> : null}</span>
                      </button>
                    ))}
                  </div>

                  <div className="flex h-2.5 overflow-hidden rounded-full bg-slate-100" role="img" aria-label={`${counts.hadir} hadir, ${counts.izin} izin, ${counts.sakit} sakit, ${counts.belum} belum absen`}>
                    {(["hadir", "izin", "sakit"] as const).map((k) => <span key={k} className={`${STATUS[k].bar} transition-[width] duration-500`} style={{ width: `${(counts[k] / Math.max(allRows.length, 1)) * 100}%` }} />)}
                  </div>

                  {izinList.length > 0 && (
                    <div className="rounded-xl border border-border-subtle">
                      <button type="button" onClick={() => setIzinOpen((o) => !o)} aria-expanded={izinOpen} className={`flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-xl px-3.5 text-left ${FOCUS}`}>
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-ipm-yellow/30 text-[#7a5a00]"><CalendarClock size={17} aria-hidden="true" /></span>
                        <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">Izin berjangka aktif ({izinList.length})</span><span className="block text-xs text-slate-500">Anggota di sini tercatat izin otomatis saat sesi dibuka.</span></span>
                        <ChevronDown size={16} aria-hidden="true" className={`shrink-0 text-slate-400 transition-transform ${izinOpen ? "rotate-180" : ""}`} />
                      </button>
                      {izinOpen && (
                        <ul className="divide-y divide-slate-100 border-t border-slate-100">
                          {izinList.map((iz) => (
                            <li key={iz.id} className="px-3.5 py-3 sm:flex sm:items-center sm:gap-3">
                              <div className="min-w-0 flex-1">
                                <p className="wrap-break-word text-sm font-semibold leading-snug">{anggotaMap.get(iz.anggota_id)?.nama ?? "–"}</p>
                                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                                  <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-semibold ${STATUS.izin.chip}`}>{iz.kategori === "pkl" ? <><Briefcase size={12} aria-hidden="true" /> Sedang PKL</> : "Izin biasa"}</span>
                                  <span className="tabular-nums">{fmtDate(iz.mulai_at)} – {fmtDate(iz.sampai_at)}</span>
                                </p>
                                <p className="mt-0.5 wrap-break-word text-xs text-ink-secondary">{iz.alasan}</p>
                              </div>
                              <button type="button" onClick={() => batalkanIzin(iz)} className={`${BTN} mt-2.5 w-full border border-rose-200 px-3 text-rose-700 hover:bg-rose-50 sm:mt-0 sm:w-auto`}>Batalkan izin</button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}

                  <SearchBox value={search} onChange={setSearch} placeholder="Cari nama atau bidang…" />

                  {loading ? <Skeleton /> : rows.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-slate-300 py-10 text-center text-sm text-ink-secondary">
                      {q || statusFilter !== "semua" ? "Tidak ada anggota yang cocok dengan filter ini." : "Belum ada data kehadiran."}
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-border-subtle">
                      {rows.map((r) => (
                        <li key={r.key} className="px-3.5 py-3 sm:flex sm:items-center sm:gap-3">
                          <div className="flex min-w-0 flex-1 items-start gap-3">
                            <span aria-hidden="true" className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold ${STATUS[r.status].chip}`}>{r.nama.charAt(0).toUpperCase()}</span>
                            <div className="min-w-0 flex-1">
                              <p className="wrap-break-word text-sm font-semibold leading-snug">{r.nama}</p>
                              <p className="wrap-break-word text-xs text-slate-500">{r.bidang}</p>
                              {r.ket && !r.ket.startsWith("Input Manual") && <p className="mt-0.5 wrap-break-word text-xs text-ink-secondary">{r.ket}</p>}
                              {r.status === "izin" && r.izinId && izinSampai.get(r.izinId) && <p className="mt-0.5 text-xs text-slate-500">Izin berjangka sampai {fmtDate(izinSampai.get(r.izinId)!)}</p>}
                            </div>
                          </div>
                          {r.status === "belum" ? (
                            <div className="mt-2.5 grid grid-cols-3 gap-2 ps-13 sm:mt-0 sm:flex sm:shrink-0 sm:gap-1 sm:ps-0" role="group" aria-label={`Catat ${r.nama}`}>
                              {(["hadir", "izin", "sakit"] as const).map((st) => (
                                <button key={st} type="button" onClick={() => quickMark(r.anggotaId, st)} aria-label={`Tandai ${r.nama} ${STATUS[st].label.toLowerCase()}`}
                                  className={`min-h-11 cursor-pointer rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:border-ipm-blue hover:bg-ipm-blue hover:text-white sm:min-h-10 ${FOCUS}`}>
                                  {STATUS[st].label}
                                </button>
                              ))}
                            </div>
                          ) : (
                            <div className="mt-2 flex items-center justify-between gap-2 ps-13 sm:mt-0 sm:shrink-0 sm:justify-end sm:ps-0">
                              <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 sm:flex-col sm:items-end sm:gap-y-0">
                                <span className={`inline-block rounded-md px-2 py-0.5 text-xs font-semibold ${STATUS[r.status].chip}`}>{STATUS[r.status].label}{r.status === "izin" && r.kategori === "pkl" ? " · PKL" : ""}</span>
                                <p className="text-xs tabular-nums text-slate-500 sm:mt-1">{fmtTime(r.waktu)} WIB</p>
                              </div>
                              <button type="button" onClick={() => openEdit(r)} aria-label={`Ubah presensi ${r.nama}`} title="Ubah atau hapus catatan"
                                className={`flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-ipm-blue sm:h-10 sm:w-10 ${FOCUS}`}><Pencil size={16} aria-hidden="true" /></button>
                            </div>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              )
            ) : (
              <>
                <div className="flex flex-col gap-2.5 sm:flex-row">
                  <div className="flex-1"><SearchBox value={search} onChange={setSearch} placeholder="Cari nama atau bidang…" /></div>
                  <select aria-label="Urutkan" value={sortRekap} onChange={(e) => setSortRekap(e.target.value as typeof sortRekap)} className={`${INPUT} sm:w-52`}>
                    <option value="terbanyak">Paling sering hadir</option>
                    <option value="tersedikit">Paling jarang hadir</option>
                    <option value="nama">Nama A–Z</option>
                  </select>
                </div>
                <p className="text-sm text-ink-secondary">Persentase dihitung dari {sesiList.length} rapat yang tercatat.</p>

                {loading ? <Skeleton /> : rekapRows.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-300 py-10 text-center text-sm text-ink-secondary">{q ? "Nama anggota atau bidang tidak ditemukan." : "Belum ada data rekapitulasi."}</p>
                ) : (
                  <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-border-subtle">
                    {rekapRows.map((r, i) => (
                      <li key={r.anggota_id} className="grid grid-cols-[2rem_1fr] gap-x-3 gap-y-2 px-3.5 py-3 sm:grid-cols-[2rem_1fr_14rem_auto] sm:items-center">
                        <span className="pt-0.5 text-sm tabular-nums text-slate-400 sm:pt-0">{i + 1}</span>
                        <div className="min-w-0"><p className="wrap-break-word text-sm font-semibold leading-snug">{r.nama}</p><p className="wrap-break-word text-xs text-slate-500">{r.bidang}</p></div>
                        <div className="col-start-2 flex items-center gap-2.5 sm:col-start-auto">
                          <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${pct(r) >= 75 ? "bg-ipm-green" : pct(r) >= 50 ? "bg-ipm-yellow" : "bg-rose-500"}`} style={{ width: `${pct(r)}%` }} /></div>
                          <span className="w-10 text-right text-sm font-bold tabular-nums">{pct(r)}%</span>
                        </div>
                        <div className="col-start-2 flex gap-1.5 text-xs font-semibold sm:col-start-auto">
                          <span className={`rounded-md px-2 py-0.5 ${STATUS.hadir.chip}`}>H {r.total_hadir}</span>
                          <span className={`rounded-md px-2 py-0.5 ${STATUS.izin.chip}`}>I {r.total_izin}</span>
                          <span className={`rounded-md px-2 py-0.5 ${STATUS.sakit.chip}`}>S {r.total_sakit}</span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </section>
        )}

        {/* ===== Sesi rapat ===== */}
        {activeTab === "sesi" && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[360px_minmax(0,1fr)]">
            <section className={`${CARD} h-fit p-4 sm:p-6`}>
              <h2 className="text-lg font-bold">Buka sesi rapat</h2>
              <p className="mt-1 text-sm text-ink-secondary">Membuka sesi baru akan menutup sesi yang sedang aktif.</p>
              <form onSubmit={handleBuat} className="mt-5 space-y-4">
                <Field id="nama-kegiatan" label="Nama kegiatan">
                  <input id="nama-kegiatan" required placeholder="Contoh: Rapat evaluasi bidang" value={namaKegiatan} onChange={(e) => setNamaKegiatan(e.target.value)} className={INPUT} />
                </Field>
                  <fieldset>
                    <legend className="mb-1.5 text-sm font-medium text-slate-800">Lokasi presensi</legend>
                    <div className="grid gap-2">
                      {LOKASI_MODE.map((m) => (
                        <label key={m.v} className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border px-3.5 py-2 has-focus-visible:outline-2 has-focus-visible:outline-ipm-blue ${modeLokasi === m.v ? "border-ipm-blue bg-ipm-blue/5" : "border-slate-300 hover:bg-slate-50"}`}>
                          <input type="radio" name="mode-lokasi" value={m.v} checked={modeLokasi === m.v} onChange={() => setModeLokasi(m.v)} className="accent-ipm-blue" />
                          <span className="text-sm font-semibold">{m.label}</span>
                          <span className="ml-auto text-xs text-slate-500">{m.note}</span>
                        </label>
                      ))}
                    </div>
                    {modeLokasi === "kustom" && (
                      <div className="mt-3 space-y-3 rounded-xl border border-border-subtle bg-slate-50 p-3.5">
                        <Field id="lokasi-nama" label="Nama lokasi">
                          <input id="lokasi-nama" maxLength={80} placeholder="Contoh: Aula Kecamatan Cileungsi" value={lokasiNama} onChange={(e) => setLokasiNama(e.target.value)} className={INPUT} />
                        </Field>
                        <div>
                          <p className="mb-1.5 text-sm font-medium text-slate-800">Radius presensi</p>
                          <div className="grid grid-cols-3 gap-2">
                            {RADIUS_PILIHAN.map((r) => (
                              <button key={r} type="button" aria-pressed={radiusM === r} onClick={() => setRadiusM(r)} className={`min-h-10 cursor-pointer rounded-lg border text-sm font-semibold ${FOCUS} ${radiusM === r ? "border-ipm-blue bg-ipm-blue/10 text-ipm-blue" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`}>{r} m</button>
                            ))}
                          </div>
                        </div>
                        <div>
                          <p className="mb-1.5 text-sm font-medium text-slate-800">Titik lokasi</p>
                          <button type="button" onClick={ambilTitikForm} disabled={marking === "form"} className={`${BTN_LINE} w-full`}>
                            {marking === "form" ? <><Loader2 size={16} className="animate-spin motion-reduce:animate-none" aria-hidden="true" /> Mengambil lokasi…</> : <><Crosshair size={16} aria-hidden="true" /> {titik ? "Ambil ulang lokasi saya" : "Pakai lokasi saya sekarang"}</>}
                          </button>
                          {titik ? (
                            <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-[#00843f]"><CheckCircle2 size={15} aria-hidden="true" /> Titik tersimpan, akurasi ±{titik.acc} m.</p>
                          ) : (
                            <p className="mt-2 text-sm text-ink-secondary">Belum di lokasi? Lewati saja. Admin mana pun yang sudah tiba bisa menandai titiknya setelah sesi dibuka. Sebelum itu, anggota belum bisa presensi hadir.</p>
                          )}
                        </div>
                      </div>
                    )}
                  </fieldset>
                <Field id="durasi" label="Durasi sesi (menit)">
                  <div className="mb-2 grid grid-cols-4 gap-2">
                    {[15, 30, 60, 90].map((m) => (
                      <button key={m} type="button" aria-pressed={durasi === m} onClick={() => setDurasi(m)} className={`min-h-10 cursor-pointer rounded-lg border text-sm font-semibold ${FOCUS} ${durasi === m ? "border-ipm-blue bg-ipm-blue/10 text-ipm-blue" : "border-slate-300 text-slate-700 hover:bg-slate-50"}`}>{m}</button>
                    ))}
                  </div>
                  <input id="durasi" type="number" min={1} max={1440} required value={durasi || ""} onChange={(e) => setDurasi(parseInt(e.target.value) || 0)} className={INPUT} />
                </Field>
                <button type="submit" disabled={submitting} className={`${BTN_PRIMARY} w-full`}>
                  {submitting ? <><Loader2 size={16} className="animate-spin motion-reduce:animate-none" /> Membuka sesi…</> : <><Plus size={16} aria-hidden="true" /> Buka sesi rapat</>}
                </button>
              </form>
            </section>

            <section className={`${CARD} min-w-0 p-4 sm:p-6`}>
              <h2 className="text-lg font-bold">Riwayat sesi</h2>
              {sesiList.length === 0 ? (
                <p className="mt-4 rounded-xl border border-dashed border-slate-300 py-10 text-center text-sm text-ink-secondary">Belum ada sesi rapat yang dibuat.</p>
              ) : (
                <ul className="mt-4 space-y-2.5">
                  {sesiList.map((s) => (
                    <li key={s.id} className={`rounded-xl border p-3.5 ${s.is_active ? "border-ipm-green/40 bg-ipm-green/5" : "border-border-subtle"}`}>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${s.is_active ? "bg-[#00843f] text-white" : "bg-slate-100 text-ink-secondary"}`}>{s.is_active ? "Aktif" : "Selesai"}</span>
                        <span className="text-xs tabular-nums text-slate-500">{fmtDate(s.waktu_buka)}, {fmtTime(s.waktu_buka)}–{fmtTime(s.waktu_tutup)}</span>
                      </div>
                      <h3 className="mt-1.5 wrap-break-word text-[15px] font-semibold">{s.nama_kegiatan}</h3>
                      <div className="mt-2"><LokasiBar s={s} dark={false} busy={marking === s.id} onMark={() => tandaiLokasi(s)} /></div>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <button type="button" onClick={() => { pickSesi(s.id); setActiveTab("rekap"); setSubTab("per_sesi"); }} className={`${BTN_LINE} min-h-10 px-3`}><ClipboardList size={15} aria-hidden="true" /> Lihat kehadiran</button>
                        {s.is_active && <button type="button" onClick={() => handleTutup(s.id)} className={`${BTN_LINE} min-h-10 px-3`}>Tutup</button>}
                        <button type="button" onClick={() => setDeleting(s)} aria-label={`Hapus sesi ${s.nama_kegiatan}`} className={`${BTN} ml-auto min-h-10 border border-rose-200 px-3 text-rose-700 hover:bg-rose-50`}><Trash2 size={15} aria-hidden="true" /> Hapus</button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}

        {/* ===== Input susulan ===== */}
        {activeTab === "manual" && (
          <section className={`${CARD} mx-auto max-w-xl p-5 sm:p-8`}>
            <h2 className="text-lg font-bold">Presensi susulan</h2>
            <p className="mt-1 text-sm text-ink-secondary">Catat anggota yang terlambat atau punya kendala perangkat. Untuk banyak anggota sekaligus, lebih cepat lewat tab Rekap.</p>
            <form onSubmit={handleManual} className="mt-5 space-y-4">
              <Field id="m-sesi" label="Sesi kegiatan">
                <select id="m-sesi" required value={manualSesi} onChange={(e) => setManualSesi(e.target.value)} className={INPUT}>
                  <option value="">Pilih sesi kegiatan…</option>
                  {sesiList.map((s) => <option key={s.id} value={s.id}>{s.nama_kegiatan} {s.is_active ? "(aktif)" : "(selesai)"}</option>)}
                </select>
              </Field>
              <Field id="m-anggota" label="Nama anggota">
                <select id="m-anggota" required value={manualAnggota} onChange={(e) => setManualAnggota(e.target.value)} className={INPUT}>
                  <option value="">Pilih nama anggota…</option>
                  {anggotaList.map((a) => <option key={a.id} value={a.id}>{a.nama} ({a.bidang})</option>)}
                </select>
              </Field>
              <div>
                <p className="mb-1.5 text-sm font-medium text-slate-800">Status kehadiran</p>
                <Segmented value={manualStatus} onChange={setManualStatus} label="Status kehadiran" options={(["hadir", "izin", "sakit"] as const).map((v) => ({ v, label: STATUS[v].label }))} />
              </div>
              {manualStatus === "izin" && (
                <div>
                  <p className="mb-1.5 text-sm font-medium text-slate-800">Jenis izin</p>
                  <Segmented value={manualKategori} onChange={setManualKategori} label="Jenis izin" options={KATEGORI} />
                </div>
              )}
              <button type="submit" disabled={submitting} className={`${BTN_PRIMARY} w-full`}>{submitting ? "Menyimpan…" : "Simpan presensi susulan"}</button>
            </form>
          </section>
        )}
      </div>
    </main>
  );
}

function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="relative">
      <Search size={17} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
      <input type="search" aria-label={placeholder} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={`${INPUT} pl-10 [&::-webkit-search-cancel-button]:hidden`} />
    </div>
  );
}

function Skeleton() {
  return (
    <div className="animate-pulse space-y-2 motion-reduce:animate-none" aria-busy="true">
      {[0, 1, 2, 3].map((i) => <div key={i} className="h-16 rounded-xl bg-slate-100" />)}
      <span className="sr-only">Memuat data…</span>
    </div>
  );
}