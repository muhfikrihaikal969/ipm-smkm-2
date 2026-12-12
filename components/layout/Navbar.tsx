'use client';

import { useState, useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import {
  ChevronDown,
  ShieldCheck,
  LogOut,
  Home,
  Info,
  BookOpen,
  Users,
  Grid,
  CalendarDays,
  Images,
  Phone,
  LogIn,
  ClipboardList,
  ClipboardCheck,
  RefreshCw,
  type LucideIcon,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { createClient } from "@/lib/supabase/client";

const EASE = [0.22, 0.9, 0.3, 1] as const;

type MenuEntry = {
  name: string;
  href: string;
  code?: string;
  icon?: LucideIcon;
};

// Daftar bidang organisasi
const bidangList: MenuEntry[] = [
  { name: "Badan Pengurus Harian", code: "BPH", href: "/organisasi/bph" },
  { name: "Perkaderan", href: "/organisasi/perkaderan" },
  { name: "Kajian Dakwah Islam", code: "KDI", href: "/organisasi/kdi" },
  { name: "Pengkajian Ilmu Pengetahuan", code: "PIP", href: "/organisasi/pip" },
  { name: "Apresiasi Seni Budaya & Olahraga", code: "ASBO", href: "/organisasi/asbo" },
  { name: "Pengembangan Kreativitas & Kewirausahaan", code: "PKK", href: "/organisasi/pkk" },
  { name: "Advokasi", href: "/organisasi/advokasi" },
  { name: "Ke-IPMAWATIAN", href: "/organisasi/ipmawati" },
];

// Daftar menu lainnya
const lainnyaList: MenuEntry[] = [
  { name: "Daftar Program Kerja", href: "/program-kerja", icon: CalendarDays },
  { name: "Media & Dokumentasi", href: "/media", icon: Images },
  { name: "Hubungi Kontak", href: "/kontak", icon: Phone },
];

type MenuId = "bidang" | "lainnya";

const menus: Record<MenuId, { entries: MenuEntry[]; width: string; align: "left" | "right" }> = {
  bidang: { entries: bidangList, width: "w-80", align: "left" },
  lainnya: { entries: lainnyaList, width: "w-64", align: "right" },
};

type NavItem =
  | { type: "link"; name: string; href: string }
  | { type: "menu"; name: string; id: MenuId };

const navItems: NavItem[] = [
  { type: "link", name: "Beranda", href: "/" },
  { type: "link", name: "Tentang kami", href: "/tentang" },
  { type: "menu", name: "Bidang", id: "bidang" },
  { type: "link", name: "Muazine", href: "/muazine" },
  { type: "menu", name: "Lainnya", id: "lainnya" },
];

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2";

/* ------------------------------------------------------------------ */
/* Komponen kecil                                                      */
/* ------------------------------------------------------------------ */

function HamburgerIcon({ open }: { open: boolean }) {
  const bar = "block h-0.5 w-5 rounded-full bg-slate-900";
  return (
    <span className="flex flex-col gap-1" aria-hidden="true">
      <motion.span
        className={bar}
        animate={open ? { rotate: 45, y: 6 } : { rotate: 0, y: 0 }}
        transition={{ duration: 0.25, ease: EASE }}
      />
      <motion.span
        className={bar}
        animate={open ? { opacity: 0, scaleX: 0.4 } : { opacity: 1, scaleX: 1 }}
        transition={{ duration: 0.18 }}
      />
      <motion.span
        className={bar}
        animate={open ? { rotate: -45, y: -6 } : { rotate: 0, y: 0 }}
        transition={{ duration: 0.25, ease: EASE }}
      />
    </span>
  );
}

function MobileAccordion({
  icon: Icon,
  label,
  open,
  active,
  onToggle,
  children,
}: {
  icon: LucideIcon;
  label: string;
  open: boolean;
  active: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <div>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-xl px-3 text-base font-medium transition-colors hover:bg-slate-50 ${focusRing} ${
          active ? "text-emerald-800" : "text-slate-700"
        }`}
      >
        <span className="flex items-center gap-3">
          <Icon size={18} className={active ? "text-emerald-700" : "text-slate-400"} />
          {label}
        </span>
        <ChevronDown
          size={18}
          className={`text-slate-400 transition-transform duration-300 ${open ? "rotate-180" : ""}`}
        />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.28, ease: EASE }}
            className="overflow-hidden"
          >
            <div className="ml-[1.375rem] border-l border-slate-200 py-1 pl-3">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Navbar                                                              */
/* ------------------------------------------------------------------ */

export default function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const [openBidangMobile, setOpenBidangMobile] = useState(false);
  const [openLainnyaMobile, setOpenLainnyaMobile] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);

  // Scroll: isScrolled -> bar menjadi melayang, hidden -> bar naik saat scroll ke bawah
  const [isScrolled, setIsScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const lastY = useRef(0);

  // Penanda ada sesi presensi yang sedang dibuka
  const [presensiLive, setPresensiLive] = useState(false);
  const lastLiveCheck = useRef(0);

  // Auth State
  const [user, setUser] = useState<SupabaseUser | null>(null);
  const pathname = usePathname();
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const supabase = createClient();

    async function checkUser() {
      const { data: { user } } = await supabase.auth.getUser();
      setUser(user);
    }
    checkUser();

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, []);

  // Cek apakah ada sesi presensi aktif (maksimal sekali per 60 detik)
  useEffect(() => {
    const ts = Date.now();
    if (ts - lastLiveCheck.current < 60000) return;
    lastLiveCheck.current = ts;

    createClient()
      .from("sesi_presensi")
      .select("id")
      .eq("is_active", true)
      .limit(1)
      .maybeSingle()
      .then(({ data }) => setPresensiLive(Boolean(data)));
  }, [pathname]);

  // Scroll dengan requestAnimationFrame agar tidak spam re-render di HP
  useEffect(() => {
    let ticking = false;

    const update = () => {
      const y = window.scrollY;
      const scrolled = y > 20;
      setIsScrolled((prev) => (prev !== scrolled ? scrolled : prev));

      const dy = y - lastY.current;
      if (y <= 160) {
        setHidden(false);
        lastY.current = y;
      } else if (Math.abs(dy) > 8) {
        setHidden(dy > 0);
        lastY.current = y;
      }
      ticking = false;
    };

    const handleScroll = () => {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(update);
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Kunci scroll layar saat menu mobile terbuka
  useEffect(() => {
    document.body.style.overflow = isOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  // Tutup semua menu saat pindah halaman, dan munculkan lagi bar yang tersembunyi
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsOpen(false);
    setActiveDropdown(null);
    setHidden(false);
  }, [pathname]);

  // Tutup dropdown jika klik di luar header, dan semua menu dengan tombol Escape
  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setActiveDropdown(null);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setActiveDropdown(null);
        setIsOpen(false);
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKey);
    };
  }, []);

  const handleLogout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    setUser(null);
    setActiveDropdown(null);
    setIsOpen(false);
  };

  // Sembunyikan navbar di area admin & login
  if (pathname.startsWith("/admin") || pathname === "/login") return null;

  const isCurrent = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

  const isItemActive = (item: NavItem) => {
    if (item.type === "link") return isCurrent(item.href);
    if (item.id === "bidang") return pathname.startsWith("/organisasi");
    return lainnyaList.some((entry) => isCurrent(entry.href));
  };

  const shouldHide = hidden && !isOpen && activeDropdown === null;
  const initial = user?.email?.[0]?.toUpperCase() ?? "P";
  const closeAll = () => {
    setIsOpen(false);
    setActiveDropdown(null);
  };

  const mobileRow = (active: boolean) =>
    `flex min-h-12 items-center gap-3 rounded-xl px-3 text-base transition-colors ${focusRing} ${
      active
        ? "bg-emerald-50 font-semibold text-emerald-800"
        : "font-medium text-slate-700 hover:bg-slate-50 active:bg-slate-100"
    }`;
  const mobileSubRow = (active: boolean) =>
    `flex min-h-11 items-center justify-between gap-3 rounded-lg px-3 text-[0.9375rem] transition-colors ${focusRing} ${
      active
        ? "bg-emerald-50 font-semibold text-emerald-800"
        : "text-slate-600 hover:bg-slate-50 active:bg-slate-100"
    }`;

  return (
    <motion.div
      initial={false}
      animate={{ y: shouldHide ? "-125%" : "0%" }}
      transition={{ duration: 0.32, ease: EASE }}
      className={`fixed inset-x-0 top-0 z-50 transition-[padding] duration-300 ease-out ${
        isScrolled
          ? "px-2 pt-2 sm:px-[max(0.5rem,calc((100%_-_72rem)/2))]"
          : "px-0 pt-0"
      }`}
    >
      <div className="relative">
        <header
          ref={headerRef}
          onFocusCapture={() => setHidden(false)}
          className={`border bg-white/95 transition-[border-radius,box-shadow,border-color] duration-300 sm:backdrop-blur-md ${
            isScrolled
              ? "rounded-2xl border-slate-200 shadow-[0_12px_32px_-14px_rgba(15,23,42,0.3)]"
              : "rounded-none border-transparent border-b-slate-200"
          }`}
        >
          <div
            className={`mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 transition-[height] duration-300 sm:px-6 ${
              isScrolled ? "h-14" : "h-16"
            }`}
          >
            {/* Logo & nama organisasi */}
            <Link
              href="/"
              onClick={closeAll}
              className={`flex min-w-0 items-center gap-2.5 rounded-xl transition-transform active:scale-[0.97] ${focusRing}`}
            >
              <Image
                src="/logo/logoipmsmk2.png"
                alt="Logo IPM SMK Muda"
                width={36}
                height={36}
                priority
                className={`shrink-0 object-contain transition-[width,height] duration-300 ${
                  isScrolled ? "size-8" : "size-9"
                }`}
              />
              <span className="flex min-w-0 flex-col">
                <span className="font-heading truncate text-[1.0625rem] font-bold leading-none tracking-tight text-slate-900">
                  IPM SMK Muda
                </span>
                <span className="mt-1 hidden text-xs leading-none text-slate-500 sm:block">
                  SMK Muhammadiyah 2 Cileungsi
                </span>
              </span>
            </Link>

            {/* Navigasi desktop */}
            <nav aria-label="Navigasi utama" className="hidden h-full items-center lg:flex">
              {navItems.map((item) => {
                const active = isItemActive(item);
                const indicator = active && (
                  <motion.span
                    layoutId="nav-indicator"
                    transition={{ type: "spring", stiffness: 520, damping: 42 }}
                    className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-emerald-700"
                  />
                );
                const textClass = active
                  ? "font-semibold text-slate-900"
                  : "font-medium text-slate-600 hover:text-slate-900";

                if (item.type === "link") {
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      onClick={() => setActiveDropdown(null)}
                      className={`relative flex h-full items-center px-3 text-[0.9375rem] transition-colors ${textClass} ${focusRing}`}
                    >
                      {item.name}
                      {indicator}
                    </Link>
                  );
                }

                const menu = menus[item.id];
                const open = activeDropdown === item.id;

                return (
                  <div
                    key={item.id}
                    className="relative h-full"
                    onPointerEnter={(e) => e.pointerType === "mouse" && setActiveDropdown(item.id)}
                    onPointerLeave={(e) => e.pointerType === "mouse" && setActiveDropdown(null)}
                  >
                    <button
                      type="button"
                      aria-expanded={open}
                      aria-haspopup="true"
                      aria-controls={`menu-${item.id}`}
                      onClick={() => setActiveDropdown(open ? null : item.id)}
                      className={`relative flex h-full cursor-pointer items-center gap-1 px-3 text-[0.9375rem] transition-colors ${textClass} ${focusRing}`}
                    >
                      {item.name}
                      <ChevronDown
                        size={15}
                        className={`transition-transform duration-300 ${
                          open ? "rotate-180 text-emerald-700" : "text-slate-400"
                        }`}
                      />
                      {indicator}
                    </button>

                    <AnimatePresence>
                      {open && (
                        <div
                          className={`absolute top-full z-50 pt-2 ${
                            menu.align === "right" ? "right-0" : "left-0"
                          }`}
                        >
                          <motion.div
                            id={`menu-${item.id}`}
                            initial={{ opacity: 0, y: -6, scale: 0.98 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: -4, scale: 0.98 }}
                            transition={{ duration: 0.16, ease: EASE }}
                            style={{ transformOrigin: menu.align === "right" ? "top right" : "top left" }}
                            className={`${menu.width} rounded-2xl border border-slate-200 bg-white p-1.5 shadow-[0_18px_40px_-16px_rgba(15,23,42,0.32)]`}
                          >
                            {menu.entries.map((entry) => {
                              const current = isCurrent(entry.href);
                              const Icon = entry.icon;
                              return (
                                <Link
                                  key={entry.href}
                                  href={entry.href}
                                  aria-current={current ? "page" : undefined}
                                  onClick={() => setActiveDropdown(null)}
                                  className={`flex items-center justify-between gap-4 rounded-xl px-3 py-2.5 text-sm transition-colors ${focusRing} ${
                                    current
                                      ? "bg-emerald-50 font-semibold text-emerald-800"
                                      : "text-slate-700 hover:bg-slate-50"
                                  }`}
                                >
                                  <span className="flex items-center gap-2.5">
                                    {Icon && <Icon size={16} className="shrink-0 text-slate-400" />}
                                    {entry.name}
                                  </span>
                                  {entry.code && (
                                    <span className="shrink-0 text-xs font-medium text-slate-400">
                                      {entry.code}
                                    </span>
                                  )}
                                </Link>
                              );
                            })}
                          </motion.div>
                        </div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </nav>

            {/* Aksi kanan */}
            <div className="flex shrink-0 items-center gap-2">
              {/* Presensi: fitur utama, selalu terlihat */}
              <Link
                href="/presensi"
                aria-current={pathname === "/presensi" ? "page" : undefined}
                className={`inline-flex h-10 items-center gap-2 rounded-full bg-emerald-700 px-3.5 text-sm font-semibold text-white transition hover:bg-emerald-800 active:scale-[0.97] sm:px-4 ${focusRing}`}
              >
                <ClipboardCheck size={16} className="hidden min-[380px]:block" />
                <span>Presensi</span>
                {presensiLive && (
                  <>
                    <span className="relative flex size-2" aria-hidden="true">
                      <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-300 opacity-75 motion-reduce:animate-none" />
                      <span className="relative inline-flex size-2 rounded-full bg-emerald-300" />
                    </span>
                    <span className="sr-only">(sesi sedang dibuka)</span>
                  </>
                )}
              </Link>

              {/* Akun (desktop) */}
              {user ? (
                <div className="relative hidden lg:block">
                  <button
                    type="button"
                    aria-expanded={activeDropdown === "account"}
                    aria-haspopup="true"
                    aria-label="Menu akun"
                    onClick={() => setActiveDropdown(activeDropdown === "account" ? null : "account")}
                    className={`grid size-10 cursor-pointer place-items-center rounded-full bg-slate-900 text-sm font-semibold text-white transition hover:bg-slate-700 active:scale-95 ${focusRing}`}
                  >
                    {initial}
                  </button>

                  <AnimatePresence>
                    {activeDropdown === "account" && (
                      <motion.div
                        initial={{ opacity: 0, y: -6, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -4, scale: 0.98 }}
                        transition={{ duration: 0.16, ease: EASE }}
                        style={{ transformOrigin: "top right" }}
                        className="absolute right-0 top-full z-50 mt-2 w-64 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-[0_18px_40px_-16px_rgba(15,23,42,0.32)]"
                      >
                        <div className="mb-1 rounded-xl bg-slate-50 px-3 py-2.5">
                          <p className="text-xs text-slate-500">Masuk sebagai</p>
                          <p className="truncate text-sm font-semibold text-slate-900">{user.email}</p>
                        </div>

                        {[
                          { href: "/admin", label: "Dashboard", icon: ShieldCheck },
                          { href: "/admin/presensi", label: "Kelola presensi", icon: ClipboardList },
                          { href: "/login", label: "Beralih akun", icon: RefreshCw },
                        ].map(({ href, label, icon: Icon }) => (
                          <Link
                            key={href}
                            href={href}
                            onClick={() => setActiveDropdown(null)}
                            className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 ${focusRing}`}
                          >
                            <Icon size={16} className="text-slate-400" />
                            {label}
                          </Link>
                        ))}

                        <hr className="my-1 border-slate-100" />

                        <button
                          type="button"
                          onClick={handleLogout}
                          className={`flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-rose-700 transition-colors hover:bg-rose-50 ${focusRing}`}
                        >
                          <LogOut size={16} />
                          Keluar
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ) : (
                <Link
                  href="/login"
                  className={`hidden h-10 items-center rounded-full px-3.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 lg:inline-flex ${focusRing}`}
                >
                  Login admin
                </Link>
              )}

              {/* Hamburger (mobile & tablet) */}
              <button
                type="button"
                onClick={() => setIsOpen((v) => !v)}
                aria-expanded={isOpen}
                aria-controls="mobile-menu"
                aria-label={isOpen ? "Tutup menu" : "Buka menu"}
                className={`grid size-10 cursor-pointer place-items-center rounded-full transition-colors hover:bg-slate-100 active:scale-95 lg:hidden ${focusRing}`}
              >
                <HamburgerIcon open={isOpen} />
              </button>
            </div>
          </div>
        </header>

        {/* Drawer menu mobile */}
        <AnimatePresence>
          {isOpen && (
            <div className="absolute inset-x-0 top-full mt-2 drop-shadow-[0_18px_28px_rgba(15,23,42,0.2)] lg:hidden">
              <motion.div
                id="mobile-menu"
                initial={{ clipPath: "inset(0 0 100% 0 round 24px)" }}
                animate={{ clipPath: "inset(0 0 0% 0 round 24px)" }}
                exit={{ clipPath: "inset(0 0 100% 0 round 24px)" }}
                transition={{ duration: 0.36, ease: EASE }}
                className="max-h-[calc(100dvh-5.5rem)] overflow-y-auto overscroll-contain rounded-3xl border border-slate-200 bg-white p-2"
              >
                <nav aria-label="Navigasi utama mobile" className="flex flex-col gap-0.5">
                  <Link href="/" onClick={closeAll} className={mobileRow(isCurrent("/"))}>
                    <Home size={18} className={isCurrent("/") ? "text-emerald-700" : "text-slate-400"} />
                    Beranda
                  </Link>

                  <Link href="/tentang" onClick={closeAll} className={mobileRow(isCurrent("/tentang"))}>
                    <Info size={18} className={isCurrent("/tentang") ? "text-emerald-700" : "text-slate-400"} />
                    Tentang kami
                  </Link>

                  <MobileAccordion
                    icon={Users}
                    label="Struktur bidang"
                    open={openBidangMobile}
                    active={pathname.startsWith("/organisasi")}
                    onToggle={() => setOpenBidangMobile((v) => !v)}
                  >
                    {bidangList.map((entry) => (
                      <Link
                        key={entry.href}
                        href={entry.href}
                        onClick={closeAll}
                        className={mobileSubRow(isCurrent(entry.href))}
                      >
                        <span>{entry.name}</span>
                        {entry.code && (
                          <span className="shrink-0 text-xs font-medium text-slate-400">{entry.code}</span>
                        )}
                      </Link>
                    ))}
                  </MobileAccordion>

                  <Link href="/muazine" onClick={closeAll} className={mobileRow(isCurrent("/muazine"))}>
                    <BookOpen size={18} className={isCurrent("/muazine") ? "text-emerald-700" : "text-slate-400"} />
                    Muazine (buletin)
                  </Link>

                  <MobileAccordion
                    icon={Grid}
                    label="Menu lainnya"
                    open={openLainnyaMobile}
                    active={lainnyaList.some((entry) => isCurrent(entry.href))}
                    onToggle={() => setOpenLainnyaMobile((v) => !v)}
                  >
                    {lainnyaList.map((entry) => {
                      const Icon = entry.icon;
                      return (
                        <Link
                          key={entry.href}
                          href={entry.href}
                          onClick={closeAll}
                          className={mobileSubRow(isCurrent(entry.href))}
                        >
                          <span className="flex items-center gap-2.5">
                            {Icon && <Icon size={16} className="shrink-0 text-slate-400" />}
                            {entry.name}
                          </span>
                        </Link>
                      );
                    })}
                  </MobileAccordion>
                </nav>

                {/* Akun */}
                <div className="mt-2 border-t border-slate-100 pt-2">
                  {user ? (
                    <div className="flex flex-col gap-0.5">
                      <div className="flex items-center gap-3 px-3 py-2">
                        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-slate-900 text-sm font-semibold text-white">
                          {initial}
                        </span>
                        <span className="min-w-0">
                          <span className="block text-xs text-slate-500">Masuk sebagai</span>
                          <span className="block truncate text-sm font-semibold text-slate-900">
                            {user.email}
                          </span>
                        </span>
                      </div>

                      <Link href="/admin" onClick={closeAll} className={mobileRow(false)}>
                        <ShieldCheck size={18} className="text-slate-400" />
                        Dashboard
                      </Link>
                      <Link href="/admin/presensi" onClick={closeAll} className={mobileRow(false)}>
                        <ClipboardList size={18} className="text-slate-400" />
                        Kelola presensi
                      </Link>
                      <Link href="/login" onClick={closeAll} className={mobileRow(false)}>
                        <RefreshCw size={18} className="text-slate-400" />
                        Beralih akun
                      </Link>
                      <button
                        type="button"
                        onClick={handleLogout}
                        className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl px-3 text-left text-base font-medium text-rose-700 transition-colors hover:bg-rose-50 ${focusRing}`}
                      >
                        <LogOut size={18} />
                        Keluar
                      </button>
                    </div>
                  ) : (
                    <Link href="/login" onClick={closeAll} className={mobileRow(false)}>
                      <LogIn size={18} className="text-slate-400" />
                      Login admin
                    </Link>
                  )}
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}