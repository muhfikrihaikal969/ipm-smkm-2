"use client";

import { MotionConfig, motion } from "framer-motion";

type TentangBidangProps = {
  deskripsi: string;
  tugas: string[];
};

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export default function TentangBidang({ deskripsi, tugas }: TentangBidangProps) {
  return (
    <MotionConfig reducedMotion="user">
      <section id="tentang" className="scroll-mt-16 bg-white py-16 sm:py-24">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 sm:px-8 lg:grid-cols-12 lg:gap-16">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, ease: EASE }}
            className="lg:sticky lg:top-28 lg:col-span-5 lg:self-start"
          >
            <p className="inline-flex items-center gap-2.5 font-mono text-sm font-bold text-ipm-blue">
              <span aria-hidden="true" className="size-2.5 rounded-full bg-ipm-blue ring-4 ring-ipm-blue/15" />
              01 / Tentang bidang
            </p>
            <h2 className="mt-4 text-balance text-3xl font-extrabold tracking-tight text-ink-primary sm:text-4xl">
              Apa peran bidang ini?
            </h2>
            <p className="mt-5 text-base leading-relaxed text-ink-secondary sm:text-lg">{deskripsi}</p>
          </motion.div>

          <div className="lg:col-span-7">
            <div className="flex items-baseline justify-between border-b-2 border-ink-primary pb-3">
              <h3 className="text-xl font-bold text-ink-primary">Tugas utama</h3>
              <span className="font-mono text-sm text-slate-500">{tugas.length} tugas</span>
            </div>
            <ol>
              {tugas.map((item, i) => (
                <motion.li
                  key={i}
                  initial={{ opacity: 0, x: 24 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true, margin: "-40px" }}
                  transition={{ duration: 0.45, delay: Math.min(i, 5) * 0.05, ease: EASE }}
                  className="flex gap-4 border-b border-border-subtle py-5 transition-colors hover:bg-surface-muted sm:gap-6 sm:px-3"
                >
                  <span className="pt-0.5 font-mono text-sm font-bold text-ipm-blue">{String(i + 1).padStart(2, "0")}</span>
                  <p className="flex-1 text-base leading-relaxed text-ink-primary">{item}</p>
                </motion.li>
              ))}
            </ol>
          </div>
        </div>
      </section>
    </MotionConfig>
  );
}
