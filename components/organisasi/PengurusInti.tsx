"use client";

import { MotionConfig, motion } from "framer-motion";
import PengurusCard from "./PengurusCard";

type Pengurus = {
  nama: string;
  jabatan: string;
  foto: string;
  angkatan: string;
  quote: string;
  onClick: () => void;
};

type Props = {
  ketua: Pengurus;
  sekretaris: Pengurus;
};

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const LINE = "bg-ipm-blue/40";

/** Bagan dua cabang: "Pimpinan bidang" di atas, garis turun lalu bercabang ke ketua dan sekretaris. */
export default function PengurusInti({ ketua, sekretaris }: Props) {
  const once = { once: true, margin: "-60px" };
  return (
    <MotionConfig reducedMotion="user">
      <section id="pengurus" className="scroll-mt-16 bg-white py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="inline-flex items-center gap-2.5 font-mono text-sm font-bold text-ipm-blue">
              <span aria-hidden="true" className="size-2.5 rounded-full bg-ipm-blue ring-4 ring-ipm-blue/15" />
              03 / Pimpinan bidang
            </p>
            <h2 className="mt-4 text-balance text-3xl font-extrabold tracking-tight text-ink-primary sm:text-4xl">Ketua &amp; sekretaris</h2>
            <p className="mt-4 text-base leading-relaxed text-ink-secondary">
              Dua penggerak yang merancang program, mengoordinasikan anggota, dan menjalankan amanah bidang.
            </p>
          </div>

          <div className="mx-auto mt-12 max-w-4xl">
            <div className="flex flex-col items-center">
              <motion.span
                initial={{ opacity: 0, scale: 0.9 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={once}
                transition={{ duration: 0.4, ease: EASE }}
                className="rounded-full border-2 border-ipm-blue bg-white px-5 py-2 text-sm font-bold text-ipm-blue"
              >
                Pimpinan bidang
              </motion.span>
              <motion.span aria-hidden="true" initial={{ scaleY: 0 }} whileInView={{ scaleY: 1 }} viewport={once} transition={{ duration: 0.4, delay: 0.2 }} className={`h-8 w-0.5 origin-top ${LINE}`} />
              <motion.span aria-hidden="true" initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={once} transition={{ duration: 0.5, delay: 0.5, ease: EASE }} className={`hidden h-0.5 w-[calc(50%+0.75rem)] origin-center md:block ${LINE}`} />
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              {[ketua, sekretaris].map((p, i) => (
                <motion.div
                  key={`${p.jabatan}-${p.nama}`}
                  initial={{ opacity: 0, y: 28 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={once}
                  transition={{ duration: 0.55, delay: 0.55 + i * 0.12, ease: EASE }}
                  className="relative md:pt-8"
                >
                  <span aria-hidden="true" className={`absolute left-1/2 top-0 hidden h-8 w-0.5 -translate-x-1/2 md:block ${LINE}`} />
                  <PengurusCard {...p} />
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </MotionConfig>
  );
}
