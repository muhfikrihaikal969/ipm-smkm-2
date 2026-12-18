"use client";

import { useRef } from "react";
import { MotionConfig, motion, useScroll } from "framer-motion";

type Props = {
  title: string;
  items: string[];
};

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

/** Batang pohon organisasi: garis terisi mengikuti scroll, tiap fokus kerja jadi "cabang" yang menyala saat dilewati. */
export default function WhatWeDo({ title, items }: Props) {
  const ref = useRef<HTMLOListElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 70%", "end 60%"] });

  return (
    <MotionConfig reducedMotion="user">
      <section id="fokus" className="scroll-mt-16 bg-surface-muted py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, ease: EASE }}
            className="max-w-2xl"
          >
            <p className="inline-flex items-center gap-2.5 font-mono text-sm font-bold text-[#00843f]">
              <span aria-hidden="true" className="size-2.5 rounded-full bg-ipm-green ring-4 ring-ipm-green/15" />
              02 / Fokus kerja
            </p>
            <h2 className="mt-4 text-balance text-3xl font-extrabold tracking-tight text-ink-primary sm:text-4xl">
              Apa yang dilakukan {title}?
            </h2>
            <p className="mt-4 text-base leading-relaxed text-ink-secondary">
              Fokus utama yang menjadi tanggung jawab bidang ini selama satu periode kepengurusan.
            </p>
          </motion.div>

          <ol ref={ref} className="relative mx-auto mt-14 max-w-5xl space-y-5 md:space-y-8">
            <span aria-hidden="true" className="absolute bottom-2 left-4 top-2 w-0.5 -translate-x-1/2 bg-border-subtle md:left-1/2" />
            <motion.span
              aria-hidden="true"
              style={{ scaleY: scrollYProgress }}
              className="absolute bottom-2 left-4 top-2 w-0.5 origin-top -translate-x-1/2 bg-linear-to-b from-ipm-blue via-ipm-green to-ipm-yellow md:left-1/2"
            />

            {items.map((item, i) => (
              <motion.li
                key={i}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: 0.5, ease: EASE }}
                className="relative pl-12 md:grid md:grid-cols-2 md:gap-14 md:pl-0"
              >
                <motion.span
                  aria-hidden="true"
                  initial={{ scale: 0.4, backgroundColor: "#ffffff" }}
                  whileInView={{ scale: 1, backgroundColor: "#005bac" }}
                  viewport={{ once: true, margin: "-45% 0px -45% 0px" }}
                  transition={{ duration: 0.35 }}
                  className="absolute left-4 top-6 z-10 size-4 -translate-x-1/2 rounded-full border-[3px] border-ipm-blue md:left-1/2"
                />
                <div className={`relative rounded-xl border border-border-subtle bg-white p-5 shadow-xs transition-shadow hover:shadow-md sm:p-6 ${i % 2 === 0 ? "md:col-start-1" : "md:col-start-2"}`}>
                  <span aria-hidden="true" className="absolute -left-8 top-8 h-0.5 w-8 bg-ipm-blue/40 md:hidden" />
                  <span aria-hidden="true" className={`absolute top-8 hidden h-0.5 w-7 bg-ipm-blue/40 md:block ${i % 2 === 0 ? "-right-7" : "-left-7"}`} />
                  <p className="font-mono text-xs font-bold text-[#00843f]">Fokus {String(i + 1).padStart(2, "0")}</p>
                  <p className="mt-2 text-base leading-relaxed text-ink-primary">{item}</p>
                </div>
              </motion.li>
            ))}
          </ol>
        </div>
      </section>
    </MotionConfig>
  );
}
