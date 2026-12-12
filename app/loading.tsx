"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";

const EASE = [0.16, 1, 0.3, 1] as const;

// Warna identitas IPM: biru, hijau, kuning.
const RIBBON = ["#005BAC", "#00A651", "#F4C430"];

export default function Loading() {
  const reduceMotion = useReducedMotion();
  const [slow, setSlow] = useState(false);

  // Kalau koneksi lambat, kasih tahu pengguna bahwa halaman masih diproses.
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <main className="fixed inset-0 z-50 flex items-center justify-center bg-slate-50 px-4">
      <div role="status" aria-live="polite">
        <span className="sr-only">Memuat halaman</span>

        {/* Jeda 150ms: navigasi yang cepat tidak memunculkan kedipan layar loading. */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3, delay: 0.15 }}
          className="flex flex-col items-center"
        >
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.15, ease: EASE }}
          >
            <Image
              src="/logo/logo-ipm.png"
              alt="Logo IPM"
              width={88}
              height={88}
              priority
              className="object-contain"
            />
          </motion.div>

          {/* Pita tiga warna yang bergeser tanpa putus */}
          <div
            aria-hidden="true"
            className="mt-8 h-1 w-24 overflow-hidden rounded-full bg-slate-200"
          >
            <motion.div
              className="flex h-full w-[200%]"
              animate={reduceMotion ? undefined : { x: ["0%", "-50%"] }}
              transition={{ repeat: Infinity, duration: 1.5, ease: "linear" }}
            >
              {[...RIBBON, ...RIBBON].map((color, i) => (
                <span
                  key={i}
                  className="h-full flex-1"
                  style={{ backgroundColor: color }}
                />
              ))}
            </motion.div>
          </div>

          {/* Tinggi tetap supaya layout tidak bergeser saat teks muncul */}
          <div className="mt-4 h-5">
            <motion.p
              initial={false}
              animate={{ opacity: slow ? 1 : 0, y: slow ? 0 : 4 }}
              transition={{ duration: 0.4, ease: EASE }}
              className="text-center text-sm text-slate-600"
            >
              Masih memuat, koneksi sedang lambat.
            </motion.p>
          </div>
        </motion.div>
      </div>
    </main>
  );
}