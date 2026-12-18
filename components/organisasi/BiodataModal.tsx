"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import { X, Quote, Calendar, MapPin } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";

type Member = {
  nama: string;
  jabatan: string;
  foto: string;
  angkatan: string;
  ttl: string;
  alasan: string;
  motivasi: string;
  quote: string;
};

type Props = {
  open: boolean;
  onClose: () => void;
  data: Member | null;
};

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export default function BiodataModal({ open, onClose, data }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; });

  /* Esc menutup, scroll halaman dikunci, fokus pindah ke dialog lalu kembali ke tombol pemicu */
  useEffect(() => {
    if (!open) return;
    const trigger = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
      if (e.key === "Tab") {
        // Dialog hanya punya dua titik fokus: tombol tutup dan area gulir
        e.preventDefault();
        (document.activeElement === closeRef.current ? scrollRef.current : closeRef.current)?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      trigger?.focus?.();
    };
  }, [open]);

  return (
    <AnimatePresence>
      {open && data && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-100 flex items-end justify-center bg-surface-dark/80 backdrop-blur-sm sm:items-center sm:p-6"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="biodata-nama"
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ duration: 0.3, ease: EASE }}
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[92svh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:max-h-[88svh] sm:rounded-3xl"
          >
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              aria-label="Tutup biodata"
              className="absolute right-3 top-3 z-20 flex size-11 cursor-pointer items-center justify-center rounded-full bg-surface-dark/70 text-white backdrop-blur transition-colors hover:bg-rose-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ipm-yellow"
            >
              <X size={20} />
            </button>

            <div ref={scrollRef} tabIndex={0} aria-label="Isi biodata" className="grid flex-1 overflow-y-auto overscroll-contain focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ipm-blue lg:grid-cols-[5fr_7fr]">
              <div className="relative h-64 bg-slate-100 sm:h-80 lg:h-auto lg:min-h-full">
                <Image
                  src={data.foto || "/placeholder-user.jpg"}
                  alt={`Foto ${data.nama}`}
                  fill
                  sizes="(max-width:1024px) 100vw, 320px"
                  className="object-cover object-top"
                />
              </div>

              <div className="p-6 sm:p-8">
                <span className="inline-block rounded-md bg-ipm-yellow px-2.5 py-1 text-xs font-bold text-slate-900">{data.jabatan}</span>
                <h2 id="biodata-nama" className="mt-3 pr-8 text-2xl font-extrabold tracking-tight text-ink-primary sm:text-3xl">{data.nama}</h2>

                <dl className="mt-5 grid grid-cols-2 gap-3">
                  {[
                    { icon: Calendar, label: "Angkatan", value: data.angkatan },
                    { icon: MapPin, label: "Lahir", value: data.ttl },
                  ].map(({ icon: Icon, label, value }) => (
                    <div key={label} className="flex items-start gap-2.5 rounded-xl border border-border-subtle bg-surface-muted p-3">
                      <Icon size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-ipm-blue" />
                      <div className="min-w-0">
                        <dt className="text-xs text-slate-500">{label}</dt>
                        <dd className="wrap-break-word text-sm font-semibold text-ink-primary">{value || "-"}</dd>
                      </div>
                    </div>
                  ))}
                </dl>

                {[
                  { title: "Alasan bergabung", text: data.alasan },
                  { title: "Motivasi", text: data.motivasi },
                ].map((s) => (
                  <section key={s.title} className="mt-6">
                    <h3 className="text-sm font-bold text-ipm-blue">{s.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">{s.text || "-"}</p>
                  </section>
                ))}

                <figure className="relative mt-7 overflow-hidden rounded-2xl bg-ipm-blue p-5 text-white">
                  <Quote aria-hidden="true" size={64} className="absolute -bottom-3 -right-2 text-ipm-yellow/25" />
                  <figcaption className="relative text-xs font-semibold text-ipm-yellow">Motto hidup</figcaption>
                  <blockquote className="relative mt-1.5 text-base font-semibold italic leading-snug">&ldquo;{data.quote || "-"}&rdquo;</blockquote>
                </figure>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
