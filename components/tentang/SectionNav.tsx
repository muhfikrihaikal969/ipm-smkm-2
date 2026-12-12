"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "./Motion";

const SECTIONS = [
  { id: "atas", label: "Awal" },
  { id: "mengenal", label: "Mengenal IPM" },
  { id: "tujuan", label: "Tujuan" },
  { id: "nilai", label: "Nilai" },
  { id: "landasan", label: "Landasan Al-Qur’an" },
  { id: "kegiatan", label: "Kegiatan" },
];

/**
 * - Garis progres baca tipis di paling atas layar.
 * - Titik navigasi di sisi kanan (layar lebar): tahu sedang di bagian mana,
 *   bisa lompat antar bagian, bisa dipakai keyboard dan pembaca layar.
 */
export default function SectionNav() {
  const [active, setActive] = useState(SECTIONS[0].id);
  const barRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const els = SECTIONS.map((s) => document.getElementById(s.id)).filter(
      (el): el is HTMLElement => el !== null
    );
    if (els.length === 0) return;
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) setActive(e.target.id);
        });
      },
      { rootMargin: "-45% 0px -50% 0px" }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const h = document.documentElement;
      const max = h.scrollHeight - h.clientHeight;
      const p = max > 0 ? Math.min(1, Math.max(0, h.scrollTop / max)) : 0;
      if (barRef.current) barRef.current.style.transform = `scaleX(${p})`;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  const go = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    e.preventDefault();
    el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
    el.focus({ preventScroll: true });
    history.replaceState(null, "", `#${id}`);
  };

  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[3px]"
      >
        <div
          ref={barRef}
          className="h-full origin-left bg-[#005BAC]"
          style={{ transform: "scaleX(0)" }}
        />
      </div>

      <nav
        aria-label="Di halaman ini"
        className="fixed right-4 top-1/2 z-40 hidden -translate-y-1/2 xl:block"
      >
        <ol className="flex flex-col items-end">
          {SECTIONS.map(({ id, label }) => {
            const isActive = active === id;
            return (
              <li key={id}>
                <a
                  href={`#${id}`}
                  onClick={(e) => go(e, id)}
                  aria-current={isActive ? "location" : undefined}
                  className="group flex min-h-7 items-center justify-end gap-3 rounded-full py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#005BAC] focus-visible:ring-offset-2"
                >
                  <span
                    className={`pointer-events-none whitespace-nowrap rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#0A2A52] shadow-sm ring-1 ring-[#0A2A52]/10 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100 ${
                      isActive ? "opacity-100" : "opacity-0"
                    }`}
                  >
                    {label}
                  </span>
                  <span
                    aria-hidden="true"
                    className={`block rounded-full ring-1 transition-all duration-300 ${
                      isActive
                        ? "h-6 w-2 bg-[#005BAC] ring-white"
                        : "h-2 w-2 bg-white ring-[#0A2A52]/40 group-hover:bg-[#F4C430]"
                    }`}
                  />
                </a>
              </li>
            );
          })}
        </ol>
      </nav>
    </>
  );
}
