"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";
import { organisasi } from "@/data/organisasi";

type Props = {
  currentSlug: string;
};

export default function PreviewBidang({ currentSlug }: Props) {
  const trackRef = useRef<HTMLUListElement>(null);
  const [progress, setProgress] = useState(0);

  const items = [
    { slug: "bph", nama: organisasi.bph.title, slogan: organisasi.bph.slogan, banner: organisasi.bph.banner, href: "/organisasi/bph" },
    ...organisasi.bidang.map((b) => ({ slug: b.slug, nama: b.nama, slogan: b.slogan, banner: b.banner, href: `/organisasi/${b.slug}` })),
  ].filter((it) => it.slug !== currentSlug);

  if (items.length === 0) return null;

  const onScroll = () => {
    const el = trackRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setProgress(max > 0 ? Math.round((el.scrollLeft / max) * 100) / 100 : 0);
  };

  const step = (dir: 1 | -1) => {
    const el = trackRef.current;
    if (!el) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: calm ? "auto" : "smooth" });
  };

  const arrow = "flex size-11 cursor-pointer items-center justify-center rounded-full border border-white/25 text-white transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ipm-yellow";

  return (
    <section id="bidang-lain" className="scroll-mt-16 bg-surface-dark py-16 text-white sm:py-24">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-2.5 font-mono text-sm font-bold text-ipm-yellow">
              <span aria-hidden="true" className="size-2.5 rounded-full bg-ipm-yellow ring-4 ring-ipm-yellow/20" />
              05 / Jelajahi
            </p>
            <h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">Bidang lainnya</h2>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => step(-1)} disabled={progress <= 0.01} aria-label="Bidang sebelumnya" className={arrow}><ChevronLeft size={20} /></button>
            <button type="button" onClick={() => step(1)} disabled={progress >= 0.99} aria-label="Bidang berikutnya" className={arrow}><ChevronRight size={20} /></button>
          </div>
        </div>

        <ul ref={trackRef} onScroll={onScroll} className="-mx-5 mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-4 scrollbar-none sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
          {items.map((it, i) => (
            <li key={it.slug} className="w-[72%] shrink-0 snap-start sm:w-72 lg:w-80">
              <Link
                href={it.href}
                className="group relative block aspect-4/5 overflow-hidden rounded-2xl bg-slate-800 ring-1 ring-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ipm-yellow"
              >
                <Image
                  src={it.banner}
                  alt=""
                  fill
                  sizes="(max-width:640px) 72vw, 320px"
                  className="object-cover opacity-70 transition duration-500 group-hover:scale-105 group-hover:opacity-90 motion-reduce:transition-none"
                />
                <div className="absolute inset-0 bg-linear-to-t from-surface-dark via-surface-dark/35 to-transparent" />
                <span className="absolute left-4 top-4 font-mono text-sm font-bold text-white/80">{String(i + 1).padStart(2, "0")}</span>
                <div className="absolute inset-x-0 bottom-0 p-5">
                  <h3 className="text-xl font-bold leading-tight">{it.nama}</h3>
                  <p className="mt-2 line-clamp-2 text-sm italic leading-snug text-slate-300">&ldquo;{it.slogan}&rdquo;</p>
                  <span aria-hidden="true" className="mt-4 flex size-10 items-center justify-center rounded-full bg-white/15 transition-colors group-hover:bg-ipm-yellow group-hover:text-slate-900">
                    <ArrowUpRight size={18} />
                  </span>
                </div>
                <span className="sr-only">Buka {it.nama}</span>
              </Link>
            </li>
          ))}
        </ul>

        <div aria-hidden="true" className="mt-2 h-1 overflow-hidden rounded-full bg-white/10">
          <div className="h-full w-1/3 rounded-full bg-ipm-yellow transition-transform duration-200" style={{ transform: `translateX(${progress * 200}%)` }} />
        </div>
      </div>
    </section>
  );
}
