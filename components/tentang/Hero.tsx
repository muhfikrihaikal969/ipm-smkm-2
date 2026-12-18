import Image from "next/image";
import Link from "next/link";
import { HeartHandshake, Sparkles, Trophy } from "lucide-react";
import { Rise, RiseHeading, RiseText } from "./Motion";
import SectionNav from "./SectionNav";

const NILAI = [
  { icon: HeartHandshake, t: "Berjiwa Islami" },
  { icon: Sparkles, t: "Berkembang bersama" },
  { icon: Trophy, t: "Berorientasi prestasi" },
];

const RING = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ipm-yellow focus-visible:ring-offset-2 focus-visible:ring-offset-ipm-blue";

export default function HeroTentang() {
  return (
    <section
      id="atas"
      tabIndex={-1}
      aria-labelledby="judul-tentang"
      className="relative isolate overflow-hidden bg-ipm-blue pb-44 pt-28 text-white outline-none sm:pb-52 sm:pt-36"
    >
      {/* Latar: sama dengan hero beranda (foto + lapisan warna IPM, tanpa blur) */}
      <div aria-hidden="true" className="absolute inset-0 -z-10">
        <Image src="/hero/hero.jpg" alt="" fill priority sizes="100vw" quality={60} className="object-cover object-center" />
        <div className="absolute inset-0 bg-ipm-blue/60" />
        <div className="absolute inset-0 bg-linear-to-br from-[#005BAC]/70 via-[#005BAC]/25 to-[#00A651]/60" />
        <div className="absolute inset-0 opacity-[0.06] bg-[linear-gradient(to_right,#fff_1px,transparent_1px),linear-gradient(to_bottom,#fff_1px,transparent_1px)] bg-size-[45px_45px]" />
        <div className="pointer-events-none absolute -left-40 top-0 size-96 rounded-full bg-[radial-gradient(circle,rgba(0,91,172,0.45),transparent_70%)]" />
        <div className="pointer-events-none absolute -right-40 bottom-0 size-96 rounded-full bg-[radial-gradient(circle,rgba(0,166,81,0.45),transparent_70%)]" />
      </div>

      <SectionNav />

      <div className="relative mx-auto max-w-4xl px-4 text-center sm:px-6">
        <Rise>
          <nav aria-label="Breadcrumb">
            <ol className="flex items-center justify-center gap-2 text-sm text-white/80">
              <li>
                <Link href="/" className={`rounded underline-offset-4 hover:text-white hover:underline ${RING}`}>
                  Beranda
                </Link>
              </li>
              <li aria-hidden="true">/</li>
              <li aria-current="page" className="font-semibold text-white">
                Tentang kami
              </li>
            </ol>
          </nav>
        </Rise>

        <RiseHeading
          as="h1"
          id="judul-tentang"
          lines={["PR IPM", "SMK Muhammadiyah 2", "Cileungsi"]}
          delay={2}
          className="font-heading mt-8 text-[2.5rem] font-extrabold leading-[1.04] tracking-tight text-white sm:text-6xl lg:text-7xl"
        />

        <RiseText
          text="PR IPM SMK Muhammadiyah 2 Cileungsi adalah organisasi pelajar Muhammadiyah. Kami menjadi wadah kaderisasi, pengembangan potensi, dan kepemimpinan untuk membentuk pelajar Islami yang berilmu, berprestasi, dan berkemajuan."
          delay={8}
          className="mx-auto mt-7 max-w-2xl text-base leading-relaxed text-white/90 sm:text-lg"
        />

        <Rise delay={14} className="mt-9 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/organisasi/bph"
            className={`inline-flex min-h-12 items-center rounded-full bg-white px-7 text-sm font-bold text-ipm-blue shadow-2xl transition-colors hover:bg-ipm-yellow ${RING}`}
          >
            Lihat semua pengurus
          </Link>
          <Link
            href="/muazine"
            className={`inline-flex min-h-12 items-center rounded-full border border-white/40 px-7 text-sm font-bold text-white transition-colors hover:bg-white/10 ${RING}`}
          >
            Baca Muazine
          </Link>
        </Rise>

        <Rise delay={20}>
          <ul className="mx-auto mt-12 grid max-w-3xl gap-3 sm:grid-cols-3">
            {NILAI.map(({ icon: Icon, t }) => (
              <li key={t} className="flex items-center justify-center gap-3 rounded-2xl border border-white/15 bg-white/10 px-4 py-3.5 text-sm font-semibold">
                <Icon size={18} aria-hidden="true" className="shrink-0 text-ipm-yellow" />
                {t}
              </li>
            ))}
          </ul>
        </Rise>
      </div>

      {/* Gelombang: ganti fill-white jika section berikutnya bukan putih */}
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-px left-0 z-30 w-full overflow-hidden leading-none">
        <svg className="block h-24 w-full fill-white sm:h-28 lg:h-32" viewBox="0 0 1440 180" preserveAspectRatio="none">
          <path d="M0 110 C180 125 300 155 480 150 C650 145 760 125 960 112 C1140 100 1270 88 1440 78 L1440 185 L0 185 Z" />
        </svg>
      </div>
    </section>
  );
}