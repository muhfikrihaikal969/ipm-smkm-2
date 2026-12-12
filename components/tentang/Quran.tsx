"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import {
  EASE,
  Rise,
  RiseHeading,
  RiseText,
  useInViewOnce,
  useReducedMotion,
} from "./Motion";

const AYAT_TOKENS = ["ن ۚ", "وَالْقَلَمِ", "وَمَا", "يَسْطُرُونَ"];
const AYAT_FULL = AYAT_TOKENS.join(" ");
const TERJEMAH = "Nun. Demi pena dan apa yang mereka tuliskan.";
const LATIN = "Nūn, wal-qalami wa mā yasṭurūn.";

const SCALES = [0.8, 1, 1.25, 1.5];
const STORAGE_KEY = "ipm_arab_skala";

const toolButton =
  "inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-2 rounded-full border border-white/30 px-4 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4C430] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A2A52] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent";

export default function Quran() {
  const [level, setLevel] = useState(1);
  const [showLatin, setShowLatin] = useState(false);
  const [copyState, setCopyState] = useState<"idle" | "ok" | "fail">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [ayatRef, seen] = useInViewOnce<HTMLDivElement>();
  const reduced = useReducedMotion();

  // Ingat ukuran huruf pilihan pengunjung
  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem(STORAGE_KEY));
      if (Number.isInteger(saved) && saved >= 0 && saved < SCALES.length) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setLevel(saved);
      }
    } catch {
      /* penyimpanan tidak tersedia, abaikan */
    }
  }, []);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  const changeLevel = (next: number) => {
    setLevel(next);
    try {
      localStorage.setItem(STORAGE_KEY, String(next));
    } catch {
      /* abaikan */
    }
  };

  const copyAyat = async () => {
    const text = `${AYAT_FULL}\n“${TERJEMAH}”\n(QS. Al-Qalam ayat 1)`;
    try {
      await navigator.clipboard.writeText(text);
      setCopyState("ok");
    } catch {
      setCopyState("fail");
    }
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopyState("idle"), 2500);
  };

  return (
    <section
      id="landasan"
      tabIndex={-1}
      aria-labelledby="judul-landasan"
      className="scroll-mt-20 bg-[#0A2A52] py-20 text-white outline-none sm:py-28"
    >
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <RiseHeading
          id="judul-landasan"
          lines={["Landasan Al-Qur’an"]}
          className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl"
        />

        {/* Ayat: tiap kata ditulis dari kanan ke kiri */}
        <figure className="mt-14 text-center sm:mt-20">
          <blockquote>
            <div
              ref={ayatRef}
              lang="ar"
              dir="rtl"
              className="font-arabic flex flex-wrap justify-center gap-x-[0.35em] leading-[1.7]"
              style={{
                fontSize: `calc(clamp(2.75rem, 9vw, 5.5rem) * ${SCALES[level]})`,
                transition: "font-size 0.3s ease-out",
              }}
            >
              {AYAT_TOKENS.map((token, i) => (
                <span
                  key={token}
                  className="inline-block"
                  style={{
                    opacity: seen ? 1 : 0,
                    transform: seen || reduced ? "none" : "translateY(0.25em)",
                    transition: reduced
                      ? "opacity 0.5s ease-out"
                      : `opacity 0.7s ease-out, transform 0.9s ${EASE}`,
                    transitionDelay: reduced ? "0s" : `${0.15 + i * 0.3}s`,
                  }}
                >
                  {token}
                </span>
              ))}
            </div>

            <p className="mx-auto mt-6 max-w-xl text-lg italic leading-relaxed text-blue-100 sm:text-xl">
              &ldquo;{TERJEMAH}&rdquo;
            </p>

            {showLatin && (
              <p className="mx-auto mt-3 max-w-xl text-base text-blue-200">
                {LATIN}
              </p>
            )}
          </blockquote>

          <figcaption className="mt-8 inline-flex items-center gap-3 text-sm font-semibold text-white/90">
            <span aria-hidden="true" className="h-px w-8 bg-[#F4C430]" />
            QS. Al-Qalam ayat 1
          </figcaption>
        </figure>

        {/* Kontrol pembaca */}
        <div
          role="group"
          aria-label="Pengaturan tampilan ayat"
          className="mt-10 flex flex-wrap items-center justify-center gap-2"
        >
          <button
            type="button"
            className={toolButton}
            onClick={() => changeLevel(level - 1)}
            disabled={level === 0}
            aria-label="Perkecil huruf Arab"
          >
            A−
          </button>
          <button
            type="button"
            className={toolButton}
            onClick={() => changeLevel(level + 1)}
            disabled={level === SCALES.length - 1}
            aria-label="Perbesar huruf Arab"
          >
            A+
          </button>
          <button
            type="button"
            className={`${toolButton} ${showLatin ? "bg-white/15" : ""}`}
            aria-pressed={showLatin}
            onClick={() => setShowLatin((v) => !v)}
          >
            Tampilkan Latin
          </button>
          <button type="button" className={toolButton} onClick={copyAyat}>
            {copyState === "ok" ? <Check size={16} /> : <Copy size={16} />}
            Salin ayat
          </button>
        </div>
        <p role="status" aria-live="polite" className="mt-3 h-5 text-center text-sm text-blue-100">
          {copyState === "ok" && "Ayat dan terjemahan tersalin."}
          {copyState === "fail" && "Gagal menyalin. Pilih teks ayat secara manual."}
        </p>

        {/* Makna */}
        <div className="mt-14 grid gap-10 lg:grid-cols-5 lg:gap-14">
          <div className="lg:col-span-3">
            <RiseHeading
              as="h3"
              lines={["Makna ayat"]}
              className="font-heading text-2xl font-bold"
            />
            <div className="mt-4 max-w-prose space-y-4 text-base leading-8 text-blue-100">
              <RiseText text="Ayat ini menunjukkan betapa pentingnya ilmu pengetahuan, pendidikan, serta budaya membaca dan menulis dalam kehidupan seorang muslim. Pena menjadi simbol lahirnya ilmu yang bermanfaat, sedangkan tulisan menjadi sarana menyebarkan kebaikan kepada sesama." />
              <RiseText text="Sebagai organisasi pelajar Muhammadiyah, PR IPM SMK Muhammadiyah 2 Cileungsi menjadikan semangat tersebut sebagai dasar dalam membangun pelajar yang gemar belajar, berpikir kritis, berakhlak mulia, serta mampu memberikan manfaat bagi sekolah maupun masyarakat." />
            </div>
          </div>

          <Rise
            as="aside"
            delay={2}
            className="self-start rounded-r-2xl border-l-4 border-[#F4C430] bg-white/5 p-6 lg:col-span-2"
          >
            <h3 className="font-heading text-lg font-bold">
              Nilai yang dapat dipetik
            </h3>
            <p className="mt-2 text-base leading-7 text-blue-100">
              Ilmu merupakan cahaya kehidupan, dan setiap pelajar memiliki
              tanggung jawab untuk terus belajar, berkarya, serta menyebarkan
              manfaat melalui ilmu yang dimilikinya.
            </p>
          </Rise>
        </div>
      </div>
    </section>
  );
}
