"use client";

import { useEffect, useState } from "react";
import LoaderMark, { LOADER_BG } from "./LoaderMark";

/**
 * Loader untuk buka pertama (hard load).
 *
 * - Ikut dirender di HTML dari server, jadi tampil duluan dan menutup layout
 *   yang masih setengah jadi (navbar + footer tanpa isi).
 * - Hilang (memudar) setelah halaman selesai dimuat DAN sudah tampil minimal
 *   MIN_SHOW_MS, supaya tidak berkedip. Ada batas aman MAX_WAIT_MS.
 * - Hanya jalan sekali. Pindah halaman setelahnya memakai app/loading.tsx.
 */

const MIN_SHOW_MS = 700; // ubah kalau mau lebih singkat / lebih lama
const MAX_WAIT_MS = 12000; // batas aman: tidak pernah menutup layar lebih lama
const FADE_MS = 450;

export default function BootLoader() {
  const [phase, setPhase] = useState<"show" | "fade" | "gone">("show");

  useEffect(() => {
    const started = performance.now();
    let done = false;
    const timers: ReturnType<typeof setTimeout>[] = [];

    const finish = () => {
      if (done) return;
      done = true;
      setPhase("fade");
      timers.push(setTimeout(() => setPhase("gone"), FADE_MS));
    };

    const onReady = () => {
      // dua frame supaya konten sempat tergambar sebelum loader dibuka
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          const wait = Math.max(0, MIN_SHOW_MS - (performance.now() - started));
          timers.push(setTimeout(finish, wait));
        })
      );
    };

    if (document.readyState === "complete") onReady();
    else window.addEventListener("load", onReady, { once: true });

    timers.push(setTimeout(finish, MAX_WAIT_MS));

    return () => {
      window.removeEventListener("load", onReady);
      timers.forEach(clearTimeout);
    };
  }, []);

  if (phase === "gone") return null;

  return (
    <>
      <div
        id="boot-loader"
        role="status"
        aria-live="polite"
        style={{
          position: "fixed",
          inset: 0,
          zIndex: 99999,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: LOADER_BG,
          opacity: phase === "fade" ? 0 : 1,
          transition: `opacity ${FADE_MS}ms ease`,
          pointerEvents: phase === "fade" ? "none" : "auto",
        }}
      >
        <span
          style={{
            position: "absolute",
            width: 1,
            height: 1,
            overflow: "hidden",
            clip: "rect(0 0 0 0)",
          }}
        >
          Memuat halaman
        </span>
        <LoaderMark />
      </div>

      {/* Kalau JavaScript dimatikan, jangan menutup halaman selamanya */}
      <noscript>
        <style>{`#boot-loader{display:none!important}`}</style>
      </noscript>
    </>
  );
}
