"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowRight } from "lucide-react";

interface HeroBidangProps {
  nama: string;
  slogan: string;
  gambar?: string;
  /** Opsional: kirim `bidang.ketua` agar foto ketua tampil di kanan (desktop) */
  ketua?: { nama: string; foto: string; quote?: string };
}

const JOIN_URL = "https://forms.gle/5kLd5hHJN1vmwrXn7";

// Animasi masuk murni CSS, sama seperti hero beranda: jalan sebelum hydration.
const RISE = "[animation:ipm-rise_700ms_cubic-bezier(0.22,1,0.36,1)_backwards] motion-reduce:[animation:none]";

/**
 * Slogan diketik tanpa React state (lewat ref). Teks penuh dirender transparan
 * sebagai pengukur, jadi tinggi blok tidak melompat saat mengetik.
 */
function TypedSlogan({ text }: { text: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const full = `\u201C${text}\u201D`;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.textContent = full;
      return;
    }
    let i = 0;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      i += 1;
      el.textContent = full.slice(0, i);
      if (i < full.length) timer = setTimeout(tick, 32);
    };
    timer = setTimeout(tick, 700);
    return () => clearTimeout(timer);
  }, [full]);

  return (
    <p aria-label={full} className={`relative mt-6 max-w-xl text-base font-semibold italic leading-relaxed text-ipm-yellow [animation-delay:240ms] sm:text-lg ${RISE}`}>
      <span aria-hidden="true" className="invisible">{full}</span>
      <span aria-hidden="true" className="absolute inset-0">
        <span ref={ref} />
        <span className="animate-pulse text-white">|</span>
      </span>
    </p>
  );
}

export default function HeroBidang({ nama, slogan, gambar, ketua }: HeroBidangProps) {
  const link = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ipm-yellow";

  return (
    <section className="relative min-h-[88svh] overflow-hidden bg-ipm-blue text-white lg:min-h-svh">
      <style>{`@keyframes ipm-rise{from{opacity:0;transform:translateY(24px)}}`}</style>

      {/* Latar: foto banner bidang + lapisan warna IPM, tanpa blur/filter */}
      <div aria-hidden="true" className="absolute inset-0">
        <Image src={gambar || "/hero/hero.jpg"} alt="" fill priority sizes="100vw" quality={60} className="object-cover object-center" />
        <div className="absolute inset-0 bg-ipm-blue/60" />
        <div className="absolute inset-0 bg-linear-to-br from-[#005BAC]/70 via-[#005BAC]/25 to-[#00A651]/60" />
        <div className="absolute inset-0 opacity-[0.06] bg-[linear-gradient(to_right,#fff_1px,transparent_1px),linear-gradient(to_bottom,#fff_1px,transparent_1px)] bg-size-[45px_45px]" />
        <div className="pointer-events-none absolute -left-40 top-0 size-96 rounded-full bg-[radial-gradient(circle,rgba(0,91,172,0.45),transparent_70%)]" />
        <div className="pointer-events-none absolute -right-40 bottom-0 size-96 rounded-full bg-[radial-gradient(circle,rgba(0,166,81,0.45),transparent_70%)]" />
      </div>

      <div className="relative z-10 mx-auto flex min-h-[88svh] max-w-7xl px-6 sm:px-12 lg:min-h-svh lg:px-16">
        <div className={`flex w-full flex-col items-center justify-center pb-32 pt-28 text-center lg:pb-12 lg:pt-24 ${ketua ? "lg:w-[54%] lg:items-start lg:text-left" : "lg:mx-auto lg:max-w-3xl"}`}>
          <nav aria-label="Jejak halaman" className={`flex flex-wrap items-center justify-center gap-2 text-sm text-white/80 ${ketua ? "lg:justify-start" : ""} ${RISE}`}>
            <Link href="/" className={`rounded underline-offset-4 hover:text-white hover:underline ${link}`}>Beranda</Link>
            <span aria-hidden="true">/</span>
            <span>Struktur organisasi</span>
            <span aria-hidden="true">/</span>
            <span aria-current="page" className="font-semibold text-white">{nama}</span>
          </nav>

          <h1 className={`mt-5 text-balance text-4xl font-extrabold leading-[1.05] sm:text-5xl lg:text-6xl [animation-delay:120ms] ${RISE}`}>
            {nama}
          </h1>

          <TypedSlogan text={slogan} />

          <div className={`mt-8 flex flex-wrap items-center justify-center gap-3 [animation-delay:380ms] ${ketua ? "lg:justify-start" : ""} ${RISE}`}>
            <a href="#tentang" className={`inline-flex min-h-12 items-center gap-2.5 rounded-full bg-white px-7 text-sm font-bold text-ipm-blue shadow-2xl transition-colors hover:bg-ipm-yellow ${link}`}>
              Kenali bidang ini <ArrowDown size={17} aria-hidden="true" />
            </a>
            <a href={JOIN_URL} target="_blank" rel="noopener noreferrer" className={`inline-flex min-h-12 items-center gap-2.5 rounded-full border border-white/40 px-7 text-sm font-bold transition-colors hover:bg-white/10 ${link}`}>
              Join Us <ArrowRight size={17} aria-hidden="true" />
            </a>
          </div>
        </div>

        {/* Foto ketua bidang (desktop). Arahkan kursor atau fokus untuk melihat mottonya. */}
        {ketua && (
          <figure tabIndex={0} aria-label={`Ketua bidang: ${ketua.nama}`} className={`group absolute bottom-0 right-12 hidden aspect-3/4 h-[min(80svh,640px)] rounded-t-full outline-none lg:block xl:right-20 ${RISE} [animation-delay:300ms] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ipm-yellow`}>
            <span aria-hidden="true" className="absolute inset-x-5 -top-5 bottom-0 rounded-t-full bg-ipm-yellow" />
            <div className="relative h-full overflow-hidden rounded-t-full border-4 border-white/30 bg-ipm-blue shadow-2xl">
              <Image src={ketua.foto} alt={`Foto ${ketua.nama}, ketua bidang`} fill priority sizes="480px" quality={75} className="object-cover object-top" />
            </div>

            <figcaption className="absolute -left-8 bottom-44 z-10 rounded-2xl bg-white px-4 py-3 text-ink-primary shadow-xl">
              <span className="block text-xs font-semibold text-slate-500">Ketua bidang</span>
              <span className="block font-heading text-sm font-bold">{ketua.nama}</span>
            </figcaption>

            {ketua.quote && (
              <div role="tooltip" className="pointer-events-none absolute bottom-60 left-1/2 z-10 w-[88%] -translate-x-1/2 translate-y-2 rounded-2xl bg-white p-4 text-sm italic leading-snug text-ink-primary opacity-0 shadow-2xl transition duration-300 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100 motion-reduce:transition-none">
                &ldquo;{ketua.quote}&rdquo;
                <span aria-hidden="true" className="absolute -bottom-1.5 left-1/2 size-3 -translate-x-1/2 rotate-45 bg-white" />
              </div>
            )}
          </figure>
        )}
      </div>

      {/* Gelombang, sama seperti hero beranda */}
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-px left-0 z-30 w-full overflow-hidden leading-none">
        <svg className="block h-24 w-full sm:h-28 lg:h-32" viewBox="0 0 1440 180" preserveAspectRatio="none" fill="none">
          <path fill="white" d="M0 110 C180 125 300 155 480 150 C650 145 760 125 960 112 C1140 100 1270 88 1440 78 L1440 185 L0 185 Z" />
        </svg>
      </div>
    </section>
  );
}