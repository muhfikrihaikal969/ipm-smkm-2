"use client";

/**
 * Primitif animasi halaman Tentang.
 *
 * Semua gaya dipasang langsung (inline) lewat transition, jadi TIDAK butuh
 * motion.css dan tidak ada yang perlu di-import di layout. Nama export lama
 * (Rise, RiseHeading, RiseText) tetap ada supaya halaman lain tidak rusak.
 *
 * Reduced motion: gerakan ruang (naik/turun) dimatikan, tetapi fade halus
 * tetap jalan, jadi halaman tidak terasa "mati" dan tetap ramah vestibular.
 */

import {
  Fragment,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ElementType,
  type ReactNode,
} from "react";

export const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

export function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return reduced;
}

/** Menandai elemen "masuk layar" sekali saja, lalu observer dilepas. */
export function useInViewOnce<T extends Element>(
  rootMargin = "0px 0px -10% 0px"
) {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setSeen(true);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { rootMargin }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [rootMargin]);

  return [ref, seen] as const;
}

const splitWords = (s: string) => s.trim().split(/\s+/).filter(Boolean);

/* ------------------------------------------------------------------ */
/* Judul: tiap kata naik dari balik garis (mask)                       */
/* ------------------------------------------------------------------ */
export function RiseHeading({
  lines,
  as = "h2",
  className = "",
  delay = 0,
  id,
}: {
  lines: string[];
  as?: ElementType;
  className?: string;
  delay?: number;
  id?: string;
}) {
  const [ref, seen] = useInViewOnce<HTMLElement>();
  const reduced = useReducedMotion();
  const Comp = as as ElementType<any>;
  let n = 0;

  return (
    <Comp ref={ref} id={id} className={className}>
      <span className="sr-only">{lines.join(" ")}</span>
      <span aria-hidden="true">
        {lines.map((line, li) => {
          const ws = splitWords(line);
          return (
            <span key={li} className="block">
              {ws.map((w, wi) => {
                const i = n++;
                const wait = delay * 0.1 + (reduced ? 0 : i * 0.075);
                return (
                  <Fragment key={wi}>
                    <span
                      className="inline-block overflow-hidden align-bottom"
                      style={{
                        paddingTop: "0.1em",
                        marginTop: "-0.1em",
                        paddingBottom: "0.16em",
                        marginBottom: "-0.16em",
                      }}
                    >
                      <span
                        className="inline-block"
                        style={{
                          transform:
                            seen || reduced ? "translateY(0)" : "translateY(112%)",
                          opacity: reduced && !seen ? 0 : 1,
                          transition: reduced
                            ? `opacity 0.5s ease-out ${wait}s`
                            : `transform 0.95s ${EASE} ${wait}s`,
                        }}
                      >
                        {w}
                      </span>
                    </span>
                    {wi < ws.length - 1 && " "}
                  </Fragment>
                );
              })}
            </span>
          );
        })}
      </span>
    </Comp>
  );
}

/* ------------------------------------------------------------------ */
/* Paragraf: tiap kata muncul bergantian (fade + naik tipis)           */
/* ------------------------------------------------------------------ */
export function RiseText({
  text,
  parts,
  as = "p",
  className = "",
  delay = 0,
  id,
}: {
  text?: string;
  parts?: string[];
  as?: ElementType;
  className?: string;
  delay?: number;
  id?: string;
}) {
  const [ref, seen] = useInViewOnce<HTMLElement>();
  const reduced = useReducedMotion();
  const Comp = as as ElementType<any>;
  const full = parts ? parts.join(" ") : text ?? "";
  const ws = splitWords(full);
  // Total animasi dibatasi ~1.2 detik, sepanjang apa pun paragrafnya.
  const step = Math.min(0.03, 1.2 / Math.max(ws.length, 1));

  return (
    <Comp ref={ref} id={id} className={className}>
      <span className="sr-only">{full}</span>
      <span aria-hidden="true">
        {ws.map((w, i) => (
          <Fragment key={i}>
            <span
              className="inline-block"
              style={{
                opacity: seen ? 1 : 0,
                transform: seen || reduced ? "none" : "translateY(0.55em)",
                transition: reduced
                  ? `opacity 0.5s ease-out ${delay * 0.1}s`
                  : `opacity 0.6s ease-out, transform 0.8s ${EASE}`,
                transitionDelay: reduced ? undefined : `${delay * 0.1 + i * step}s`,
              }}
            >
              {w}
            </span>
            {i < ws.length - 1 && " "}
          </Fragment>
        ))}
      </span>
    </Comp>
  );
}

/* ------------------------------------------------------------------ */
/* Blok apa pun: muncul halus (fade). Sengaja tanpa geser.             */
/* ------------------------------------------------------------------ */
export function Rise({
  as = "div",
  className = "",
  delay = 0,
  children,
}: {
  as?: ElementType;
  className?: string;
  delay?: number;
  children: ReactNode;
}) {
  const [ref, seen] = useInViewOnce<HTMLElement>();
  const Comp = as as ElementType<any>;
  return (
    <Comp
      ref={ref}
      className={className}
      style={{
        opacity: seen ? 1 : 0,
        transition: `opacity 0.9s ease-out ${delay * 0.1}s`,
      }}
    >
      {children}
    </Comp>
  );
}

/* Garis tipis yang "ditarik" dari kiri saat masuk layar */
export function DrawRule({
  className = "bg-[#0A2A52]/20",
  delay = 0,
}: {
  className?: string;
  delay?: number;
}) {
  const [ref, seen] = useInViewOnce<HTMLSpanElement>();
  const reduced = useReducedMotion();
  return (
    <span
      ref={ref}
      aria-hidden="true"
      className={`block h-px origin-left ${className}`}
      style={{
        transform: seen || reduced ? "scaleX(1)" : "scaleX(0)",
        opacity: reduced && !seen ? 0 : 1,
        transition: reduced
          ? `opacity 0.5s ease-out ${delay * 0.1}s`
          : `transform 1.1s ${EASE} ${delay * 0.1}s`,
      }}
    />
  );
}

/* Konten yang berganti (tab, panel): fade singkat setiap kali key berubah */
export function Swap({ children }: { children: ReactNode }) {
  const [on, setOn] = useState(false);
  const reduced = useReducedMotion();
  useEffect(() => {
    const id = requestAnimationFrame(() => setOn(true));
    return () => cancelAnimationFrame(id);
  }, []);
  return (
    <div
      style={{
        opacity: on ? 1 : 0,
        transform: on || reduced ? "none" : "translateY(6px)",
        transition: `opacity 0.3s ease-out, transform 0.4s ${EASE}`,
      }}
    >
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Angka yang menghitung naik. Pembaca layar langsung dapat nilai akhir */
/* ------------------------------------------------------------------ */
export function Counter({
  value,
  duration = 1800,
  className = "",
}: {
  value: number;
  duration?: number;
  className?: string;
}) {
  const [ref, seen] = useInViewOnce<HTMLSpanElement>();
  const reduced = useReducedMotion();
  const [n, setN] = useState(0);

  useEffect(() => {
    if (!seen) return;
    if (reduced) {
      setN(value);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / duration);
      setN(Math.round(value * (1 - Math.pow(1 - p, 4))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [seen, value, duration, reduced]);

  return (
    <span ref={ref} className={`inline-block tabular-nums ${className}`}>
      <span className="sr-only">{value}</span>
      <span aria-hidden="true">{n}</span>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Teks yang "menyala" kata demi kata mengikuti scroll                 */
/* Hanya satu CSS variable (--p) yang diubah, tanpa re-render React.   */
/* ------------------------------------------------------------------ */
export function ScrollWords({
  text,
  highlight = [],
  highlightClass = "text-[#F4C430]",
  as = "p",
  className = "",
  id,
}: {
  text: string;
  highlight?: string[];
  highlightClass?: string;
  as?: ElementType;
  className?: string;
  id?: string;
}) {
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const Comp = as as ElementType<any>;
  const ws = splitWords(text);
  const hl = new Set(highlight.map((h) => h.toLowerCase()));

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduced) {
      el.style.setProperty("--p", "1");
      return;
    }
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const start = vh * 0.85;
      const end = vh * 0.45;
      const p = (start - r.top) / (start - end + r.height);
      el.style.setProperty("--p", String(Math.min(1, Math.max(0, p))));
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
  }, [reduced]);

  return (
    <Comp
      ref={ref}
      id={id}
      className={className}
      style={{ "--p": 0 } as CSSProperties}
    >
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {ws.map((w, i) => {
          const clean = w.toLowerCase().replace(/[^\p{L}-]/gu, "");
          return (
            <Fragment key={i}>
              <span
                className={hl.has(clean) ? highlightClass : undefined}
                style={
                  {
                    "--s": ((i / ws.length) * 0.8).toFixed(3),
                    opacity:
                      "clamp(0.22, calc(0.22 + (var(--p) - var(--s)) * 3.9), 1)",
                  } as CSSProperties
                }
              >
                {w}
              </span>
              {i < ws.length - 1 && " "}
            </Fragment>
          );
        })}
      </span>
    </Comp>
  );
}
