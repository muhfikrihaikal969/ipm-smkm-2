"use client";

import { FormEvent, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Eye, EyeOff, LogIn, ArrowLeft, AlertCircle, CheckCircle2, Loader2, Info,
  QrCode, Newspaper, MessageSquareText,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ipm-blue";
const INPUT =
  "min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-[16px] text-ink-primary outline-none transition placeholder:text-slate-400 focus:border-ipm-blue focus:ring-4 focus:ring-ipm-blue/15 aria-invalid:border-rose-400 sm:text-sm";

const FITUR = [
  { icon: QrCode, t: "Presensi digital", d: "Buka sesi rapat dan pantau kehadiran langsung." },
  { icon: Newspaper, t: "Muazine & artikel", d: "Terbitkan berita dan opini kader." },
  { icon: MessageSquareText, t: "Kritik & saran", d: "Baca aspirasi dari pelajar." },
];

function friendly(msg: string) {
  const m = msg.toLowerCase();
  if (m.includes("invalid login credentials")) return "Email atau kata sandi tidak cocok.";
  if (m.includes("email not confirmed")) return "Email belum dikonfirmasi. Hubungi Sekretaris Umum.";
  if (m.includes("rate limit") || m.includes("too many")) return "Terlalu banyak percobaan. Coba lagi beberapa menit lagi.";
  return msg;
}

function Brand({ light = false }: { light?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <Image src="/logo/logoipmsmk2.png" alt="Logo IPM" width={44} height={44} priority className="size-11 object-contain" />
      <div className={light ? "text-white" : "text-ink-primary"}>
        <p className="font-heading text-base font-bold leading-tight">PR IPM SMK Muhammadiyah 2</p>
        <p className={`text-sm ${light ? "text-white/80" : "text-ink-secondary"}`}>Cileungsi</p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [caps, setCaps] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  async function handleLogin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading || done) return;
    setLoading(true);
    setError("");

    try {
      const { data, error: loginError } = await createClient().auth.signInWithPassword({ email: email.trim(), password });
      if (loginError) return setError(friendly(loginError.message));
      if (!data?.session) return setError("Sesi login tidak terbentuk. Coba lagi.");
      setDone(true);
      setTimeout(() => { window.location.href = "/admin"; }, 600);
    } catch {
      setError("Tidak bisa terhubung ke server. Periksa koneksi internetmu.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-svh bg-surface-muted lg:grid lg:grid-cols-[1.05fr_1fr]">
      {/* Panel merek (desktop) */}
      <aside className="relative isolate hidden flex-col justify-between overflow-hidden bg-ipm-blue p-12 text-white lg:flex">
        <div aria-hidden="true" className="absolute inset-0 -z-10 opacity-[0.07] bg-[radial-gradient(#fff_1px,transparent_1px)] bg-size-[20px_20px]" />
        <div aria-hidden="true" className="absolute -bottom-32 -right-24 -z-10 size-125 rounded-full bg-[radial-gradient(circle,rgba(0,166,81,0.55),transparent_70%)]" />
        <Brand light />

        <div>
          <h2 className="max-w-md text-balance text-4xl font-extrabold leading-tight tracking-tight">
            Satu pintu untuk mengelola website IPM
          </h2>
          <ul className="mt-8 space-y-5">
            {FITUR.map(({ icon: Icon, t, d }) => (
              <li key={t} className="flex items-start gap-4">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-white/12 text-ipm-yellow">
                  <Icon size={20} aria-hidden="true" />
                </span>
                <div>
                  <p className="font-semibold">{t}</p>
                  <p className="text-sm text-white/80">{d}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="text-sm text-white/70">Akses khusus pengurus. Data tersimpan aman di Supabase.</p>
      </aside>

      {/* Form */}
      <section className="flex min-h-svh items-center justify-center px-5 py-10 sm:px-8 lg:min-h-0">
        <div className="w-full max-w-md">
          <Link href="/" className={`mb-8 inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-medium text-ink-secondary transition-colors hover:text-ipm-blue ${FOCUS}`}>
            <ArrowLeft size={16} aria-hidden="true" />
            Kembali ke website utama
          </Link>

          <div className="mb-8 lg:hidden"><Brand /></div>

          <h1 className="text-3xl font-extrabold tracking-tight text-ink-primary">Masuk sebagai pengurus</h1>
          <p className="mt-2 text-base text-ink-secondary">Gunakan akun admin untuk membuka portal pengelolaan.</p>

          <form onSubmit={handleLogin} className="mt-8 space-y-5" noValidate={false}>
            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-ink-primary">Email</label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => { setEmail(e.target.value); if (error) setError(""); }}
                placeholder="admin@ipmsmkmuda.or.id"
                autoComplete="email"
                inputMode="email"
                required
                aria-invalid={!!error}
                aria-describedby={error ? "login-error" : undefined}
                className={INPUT}
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between gap-3">
                <label htmlFor="password" className="text-sm font-medium text-ink-primary">Kata sandi</label>
                <button
                  type="button"
                  onClick={() => setShowHelp((v) => !v)}
                  aria-expanded={showHelp}
                  aria-controls="bantuan-sandi"
                  className={`min-h-9 cursor-pointer rounded px-1 text-sm font-semibold text-ipm-blue hover:underline ${FOCUS}`}
                >
                  Lupa kata sandi?
                </button>
              </div>

              {showHelp && (
                <p id="bantuan-sandi" className="mb-3 flex items-start gap-2 rounded-xl border border-ipm-blue/20 bg-ipm-blue/5 p-3 text-sm text-ink-primary">
                  <Info size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-ipm-blue" />
                  Hubungi Sekretaris Umum untuk mereset kata sandi admin.
                </p>
              )}

              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); if (error) setError(""); }}
                  onKeyUp={(e) => setCaps(e.getModifierState("CapsLock"))}
                  onBlur={() => setCaps(false)}
                  placeholder="Masukkan kata sandi"
                  autoComplete="current-password"
                  required
                  aria-invalid={!!error}
                  aria-describedby={error ? "login-error" : undefined}
                  className={`${INPUT} pr-14`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                  aria-pressed={showPassword}
                  className={`absolute right-1 top-1/2 flex size-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-ink-primary ${FOCUS}`}
                >
                  {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                </button>
              </div>

              {caps && (
                <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-amber-700">
                  <AlertCircle size={14} aria-hidden="true" /> Caps Lock sedang aktif.
                </p>
              )}
            </div>

            {error && (
              <div id="login-error" role="alert" className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm font-medium text-rose-800">
                <AlertCircle size={18} aria-hidden="true" className="mt-0.5 shrink-0" />
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || done}
              className={`flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold text-white transition-colors disabled:cursor-not-allowed ${
                done ? "bg-[#00843f]" : "bg-ipm-blue hover:bg-ipm-blue/90 disabled:opacity-70"
              } ${FOCUS}`}
            >
              {done ? <><CheckCircle2 size={18} aria-hidden="true" /> Berhasil, mengalihkan…</>
                : loading ? <><Loader2 size={18} aria-hidden="true" className="animate-spin motion-reduce:animate-none" /> Memeriksa akun…</>
                : <><LogIn size={18} aria-hidden="true" /> Masuk ke portal admin</>}
            </button>
          </form>

          <p className="mt-8 text-center text-xs text-slate-500">PR IPM SMK Muhammadiyah 2 Cileungsi</p>
        </div>
      </section>
    </main>
  );
}