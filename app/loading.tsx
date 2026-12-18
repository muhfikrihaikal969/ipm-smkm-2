"use client";

import { useEffect, useState } from "react";
import LoaderMark, { LOADER_BG } from "@/components/layout/LoaderMark";

// Loader saat pindah halaman. Tampilannya sama dengan BootLoader.
export default function Loading() {
  const [slow, setSlow] = useState(false);

  // Koneksi lambat: kasih tahu pengguna bahwa halaman masih diproses.
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 50,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: LOADER_BG,
        // Jeda 200ms: navigasi cepat tidak memunculkan kedipan layar loading.
        animation: "lm-fadein .3s ease .2s both",
      }}
    >
      <span
        style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}
      >
        Memuat halaman
      </span>

      <LoaderMark>
        {/* Tinggi tetap supaya layout tidak bergeser saat teks muncul */}
        <div style={{ marginTop: 24, height: 20 }}>
          <p
            style={{
              margin: 0,
              textAlign: "center",
              fontSize: 14,
              color: "rgba(255,255,255,.85)",
              opacity: slow ? 1 : 0,
              transform: slow ? "none" : "translateY(4px)",
              transition: "opacity .4s ease, transform .4s ease",
            }}
          >
            Masih memuat, koneksi sedang lambat.
          </p>
        </div>
      </LoaderMark>
    </div>
  );
}