"use client";

import { useState } from "react";
import Image from "next/image";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { Search, X, UserX } from "lucide-react";
import type { Member } from "@/data/organisasi";

type Props = {
  anggota: Member[];
  onSelect: (anggota: Member) => void;
};

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export default function AnggotaGrid({ anggota, onSelect }: Props) {
  const [query, setQuery] = useState("");
  const [peran, setPeran] = useState("Semua");

  const daftarPeran = Array.from(new Set(anggota.map((a) => a.jabatan)));
  const q = query.trim().toLowerCase();
  const list = anggota.filter((a) => (peran === "Semua" || a.jabatan === peran) && (!q || a.nama.toLowerCase().includes(q)));
  const reset = () => { setQuery(""); setPeran("Semua"); };

  return (
    <MotionConfig reducedMotion="user">
      <section id="tim" className="scroll-mt-16 bg-surface-muted py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="inline-flex items-center gap-2.5 font-mono text-sm font-bold text-ipm-blue">
                <span aria-hidden="true" className="size-2.5 rounded-full bg-ipm-blue ring-4 ring-ipm-blue/15" />
                04 / Tim bidang
              </p>
              <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-ink-primary sm:text-4xl">Tim kami</h2>
            </div>
            <p className="font-mono text-sm text-slate-500">{anggota.length} anggota</p>
          </div>

          {/* Pencarian & filter peran */}
          {anggota.length > 4 && (
            <div className="mt-8 space-y-3">
              <div className="relative max-w-md">
                <Search size={18} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cari nama anggota…"
                  aria-label="Cari nama anggota"
                  className="min-h-11 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-10 text-[16px] outline-none transition placeholder:text-slate-400 focus:border-ipm-blue focus:ring-4 focus:ring-ipm-blue/15 sm:text-sm [&::-webkit-search-cancel-button]:hidden"
                />
                {query && (
                  <button type="button" onClick={() => setQuery("")} aria-label="Hapus pencarian" className="absolute right-1 top-1/2 flex size-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:text-ink-primary">
                    <X size={16} />
                  </button>
                )}
              </div>

              {daftarPeran.length > 1 && (
                <div role="group" aria-label="Filter peran" className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 scrollbar-none sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden">
                  {["Semua", ...daftarPeran].map((p) => (
                    <button
                      key={p}
                      type="button"
                      aria-pressed={peran === p}
                      onClick={() => setPeran(p)}
                      className={`min-h-10 shrink-0 cursor-pointer rounded-full border px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ipm-blue ${peran === p ? "border-ipm-blue bg-ipm-blue text-white" : "border-slate-300 bg-white text-ink-secondary hover:border-ipm-blue hover:text-ipm-blue"}`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <p className="sr-only" aria-live="polite">{list.length} anggota ditampilkan</p>

          <ul className="mt-8 grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
            <AnimatePresence mode="popLayout">
              {list.map((m, i) => (
                <motion.li
                  key={`${m.nama}-${m.jabatan}`}
                  layout
                  initial={{ opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.92 }}
                  transition={{ duration: 0.3, delay: Math.min(i, 7) * 0.04, ease: EASE }}
                  className="group relative overflow-hidden rounded-2xl border border-border-subtle bg-white shadow-xs transition-shadow hover:shadow-lg"
                >
                  <div className="relative aspect-4/5 w-full overflow-hidden bg-slate-100">
                    <Image
                      src={m.foto}
                      alt={`Foto ${m.nama}`}
                      fill
                      sizes="(max-width:768px) 50vw, (max-width:1024px) 33vw, 25vw"
                      className="object-cover object-top transition duration-500 group-hover:scale-105 motion-reduce:transition-none"
                    />
                    {/* Motto muncul saat hover/fokus. Di layar sentuh, motto ada di biodata. */}
                    <div className="absolute inset-0 flex items-end bg-linear-to-t from-surface-dark/90 via-surface-dark/40 to-transparent p-3 opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-within:opacity-100">
                      <p className="line-clamp-4 text-xs italic leading-relaxed text-white">&ldquo;{m.quote}&rdquo;</p>
                    </div>
                  </div>
                  <div className="p-3 sm:p-4">
                    <h3 className="truncate text-sm font-bold text-ink-primary transition-colors group-hover:text-ipm-blue sm:text-base">
                      <button
                        type="button"
                        onClick={() => onSelect(m)}
                        aria-label={`Lihat biodata ${m.nama}`}
                        className="block w-full cursor-pointer truncate text-left after:absolute after:inset-0 after:rounded-2xl focus-visible:after:-outline-offset-2 focus-visible:after:outline-2 focus-visible:after:outline-ipm-blue"
                      >
                        {m.nama}
                      </button>
                    </h3>
                    <p className="mt-0.5 truncate text-xs text-ink-secondary sm:text-sm">{m.jabatan}</p>
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>

          {list.length === 0 && (
            <div className="mt-8 flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
              <UserX size={32} className="text-slate-400" aria-hidden="true" />
              <p className="mt-3 font-semibold text-ink-primary">Tidak ada anggota yang cocok</p>
              <p className="mt-1 text-sm text-ink-secondary">Coba nama lain atau ganti filter peran.</p>
              <button type="button" onClick={reset} className="mt-4 min-h-11 cursor-pointer rounded-lg bg-ipm-blue px-5 text-sm font-semibold text-white hover:bg-ipm-blue/90">
                Tampilkan semua
              </button>
            </div>
          )}
        </div>
      </section>
    </MotionConfig>
  );
}
