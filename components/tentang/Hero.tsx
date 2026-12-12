import Link from "next/link";
import { Rise, RiseHeading, RiseText } from "./Motion";
import SectionNav from "./SectionNav";


export default function HeroTentang() {
  return (
    <section
      id="atas"
      tabIndex={-1}
      aria-labelledby="judul-tentang"
      className="relative overflow-hidden bg-[#F3F7FB] pb-20 pt-28 outline-none sm:pb-28 sm:pt-36"
    >
      <SectionNav />

      <div className="mx-auto grid max-w-7xl items-center gap-14 px-4 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
        <div>
          <Rise>
            <nav aria-label="Breadcrumb">
              <ol className="flex items-center gap-2 text-sm text-[#3E5675]">
                <li>
                  <Link
                    href="/"
                    className="rounded underline-offset-4 hover:text-[#005BAC] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#005BAC] focus-visible:ring-offset-2"
                  >
                    Beranda
                  </Link>
                </li>
                <li aria-hidden="true">/</li>
                <li aria-current="page" className="font-semibold text-[#0A2A52]">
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
            className="font-heading mt-8 text-[2.5rem] font-extrabold leading-[1.04] tracking-tight text-[#0A2A52] sm:text-6xl"
          />

          <RiseText
            text="PR IPM SMK Muhammadiyah 2 Cileungsi adalah organisasi pelajar Muhammadiyah. Kami menjadi wadah kaderisasi, pengembangan potensi, dan kepemimpinan untuk membentuk pelajar Islami yang berilmu, berprestasi, dan berkemajuan."
            delay={8}
            className="mt-7 max-w-xl text-base leading-relaxed text-[#3E5675] sm:text-lg"
          />

          <Rise delay={14} className="mt-9 flex flex-wrap items-center gap-3">
            <Link
              href="/organisasi/bph"
              className="inline-flex min-h-12 items-center rounded-full bg-[#005BAC] px-7 text-sm font-semibold text-white transition-colors hover:bg-[#004a8c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#005BAC] focus-visible:ring-offset-2"
            >
              Lihat semua pengurus
            </Link>
            <Link
              href="/muazine"
              className="inline-flex min-h-12 items-center rounded-full border border-[#0A2A52]/25 bg-white px-7 text-sm font-semibold text-[#0A2A52] transition-colors hover:border-[#005BAC] hover:text-[#005BAC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#005BAC] focus-visible:ring-offset-2"
            >
              Baca Muazine
            </Link>
          </Rise>
        </div>
      </div>
    </section>
  );
}
