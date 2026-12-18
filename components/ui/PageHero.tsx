import Link from "next/link";
import { ReactNode } from "react";

interface Crumb {
  label: string;
  href?: string;
}

interface PageHeroProps {
  badge?: string;
  title: string;
  highlightTitle?: string;
  description?: string;
  children?: ReactNode;
  /** Jejak halaman, mis. [{ label: "Beranda", href: "/" }, { label: "Program Kerja" }] */
  breadcrumb?: Crumb[];
  /**
   * Warna gelombang di dasar hero. Samakan dengan background halaman di bawahnya.
   * Default "text-white" (perilaku lama), halaman bg-slate-50 pakai "text-[#F8FAFC]".
   */
  waveClassName?: string;
}

export default function PageHero({
  badge,
  title,
  highlightTitle,
  description,
  children,
  breadcrumb,
  waveClassName = "text-white",
}: PageHeroProps) {
  return (
    <section className="relative w-full overflow-hidden bg-linear-to-r from-[#005BAC] via-[#0A74CF] to-[#00A651] pt-32 pb-24 sm:pt-44 sm:pb-36">
      {/* Grid tipis + satu cahaya hijau di pojok kanan atas */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.12]"
        style={{
          backgroundImage: `linear-gradient(to right, rgba(255,255,255,0.35) 1px, transparent 1px),
                            linear-gradient(to bottom, rgba(255,255,255,0.35) 1px, transparent 1px)`,
          backgroundSize: "40px 40px",
          maskImage: "linear-gradient(to bottom, black 40%, transparent 95%)",
          WebkitMaskImage: "linear-gradient(to bottom, black 40%, transparent 95%)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full opacity-40 sm:h-96 sm:w-96"
        style={{
          background:
            "radial-gradient(circle, rgba(0,166,81,0.85) 0%, rgba(0,166,81,0) 70%)",
        }}
      />

      <div className="relative z-10 mx-auto max-w-4xl px-5 text-center sm:px-6">
        {breadcrumb && breadcrumb.length > 0 && (
          <nav aria-label="Breadcrumb" className="mb-5">
            <ol className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs font-medium text-blue-100/85 sm:text-sm">
              {breadcrumb.map((crumb, i) => {
                const isLast = i === breadcrumb.length - 1;
                return (
                  <li key={`${crumb.label}-${i}`} className="flex items-center gap-2">
                    {crumb.href && !isLast ? (
                      <Link
                        href={crumb.href}
                        className="rounded underline-offset-4 transition hover:text-white hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow-300"
                      >
                        {crumb.label}
                      </Link>
                    ) : (
                      <span aria-current={isLast ? "page" : undefined} className={isLast ? "text-white" : ""}>
                        {crumb.label}
                      </span>
                    )}
                    {!isLast && (
                      <span aria-hidden="true" className="text-blue-100/50">
                        /
                      </span>
                    )}
                  </li>
                );
              })}
            </ol>
          </nav>
        )}

        {badge && (
          <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-yellow-300 sm:text-xs">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-yellow-300" />
            {badge}
          </p>
        )}

        <h1 className="text-balance text-3xl font-black leading-[1.1] tracking-tight text-white sm:text-5xl md:text-6xl">
          {title}{" "}
          {highlightTitle && (
            <span className="block text-yellow-300 sm:inline">{highlightTitle}</span>
          )}
        </h1>

        {description && (
          <p className="mx-auto mt-5 max-w-2xl text-pretty text-sm leading-relaxed text-blue-50/90 sm:text-base md:text-lg">
            {description}
          </p>
        )}

        {children}
      </div>

      {/* Gelombang dasar, warnanya mengikuti background halaman di bawahnya */}
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 z-20 overflow-hidden leading-none">
        <svg
          className={`relative block h-10 w-full fill-current sm:h-20 ${waveClassName}`}
          viewBox="0 0 1200 120"
          preserveAspectRatio="none"
        >
          <path d="M0,0 C150,90 350,-40 500,40 C650,120 900,20 1200,60 L1200,120 L0,120 Z" />
        </svg>
      </div>
    </section>
  );
}