"use client";

import Image from "next/image";
import { ArrowUpRight } from "lucide-react";

type Props = {
  nama: string;
  jabatan: string;
  foto: string;
  angkatan: string;
  quote: string;
  onClick: () => void;
};

/** Satu tombol "stretched": seluruh kartu bisa diklik dan bisa difokus keyboard, tanpa elemen blok di dalam <button>. */
export default function PengurusCard({ nama, jabatan, foto, angkatan, quote, onClick }: Props) {
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border-subtle bg-white shadow-xs transition duration-300 hover:-translate-y-1 hover:border-ipm-blue/40 hover:shadow-xl motion-reduce:hover:translate-y-0">
      <div className="relative aspect-4/5 w-full overflow-hidden bg-slate-100">
        <Image
          src={foto}
          alt={`Foto ${nama}`}
          fill
          sizes="(max-width:768px) 100vw, 400px"
          className="object-cover object-top transition duration-500 group-hover:scale-[1.04] motion-reduce:transition-none"
        />
        <span className="absolute left-3 top-3 rounded-md bg-ipm-yellow px-2.5 py-1 text-xs font-bold text-slate-900 shadow-sm">{jabatan}</span>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-xl font-bold text-ink-primary transition-colors group-hover:text-ipm-blue">
              <button
                type="button"
                onClick={onClick}
                aria-label={`Lihat biodata ${nama}, ${jabatan}`}
                className="block w-full cursor-pointer truncate text-left after:absolute after:inset-0 after:rounded-2xl focus-visible:after:-outline-offset-2 focus-visible:after:outline-2 focus-visible:after:outline-ipm-blue"
              >
                {nama}
              </button>
            </h3>
            <p className="mt-0.5 text-sm text-ink-secondary">Angkatan {angkatan}</p>
          </div>
          <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-ipm-blue/10 text-ipm-blue transition-colors group-hover:bg-ipm-blue group-hover:text-white">
            <ArrowUpRight size={18} />
          </span>
        </div>
        <p className="mt-4 line-clamp-3 border-l-2 border-ipm-green pl-3 text-sm italic leading-relaxed text-ink-secondary">
          &ldquo;{quote}&rdquo;
        </p>
      </div>
    </article>
  );
}
