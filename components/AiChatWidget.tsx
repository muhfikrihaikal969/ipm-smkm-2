"use client";

import { useState, useRef, useEffect } from "react";
import { MessageCircle, Send, X, ArrowLeft, Bot, Check, CheckCheck, Clock, AlertCircle, Info } from "lucide-react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";

type Delivery = "sending" | "sent" | "delivered" | "read" | "failed";
type Message = {
  id: number;
  role: "user" | "assistant";
  content: string;
  time: string;
  status?: Delivery;
  error?: string;
};

const SUGGESTIONS = ["Apa itu IPM?", "Cara bergabung", "Struktur organisasi", "Kegiatan terbaru"];
const RANK: Record<Delivery, number> = { failed: -1, sending: 0, sent: 1, delivered: 2, read: 3 };

const nowTime = () =>
  new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).replace(".", ":");

/** Tebal ala markdown (**teks**) sering muncul di jawaban AI */
function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*)/g).map((p, i) =>
        p.length > 4 && p.startsWith("**") && p.endsWith("**") ? <strong key={i}>{p.slice(2, -2)}</strong> : p
      )}
    </>
  );
}

/** Centang ala WhatsApp: 1 abu = terkirim, 2 abu = sampai, 2 biru = dibaca */
function Ticks({ status }: { status: Delivery }) {
  const label = { sending: "Mengirim", sent: "Terkirim", delivered: "Sampai", read: "Dibaca", failed: "Gagal" }[status];
  return (
    <span role="img" aria-label={label} className="inline-flex">
      {status === "failed" ? <AlertCircle size={14} className="text-rose-500" />
        : status === "sending" ? <Clock size={12} className="text-[#8696a0]" />
        : status === "sent" ? <Check size={16} className="text-[#8696a0]" />
        : <CheckCheck size={16} className={status === "read" ? "text-[#53bdeb]" : "text-[#8696a0]"} />}
    </span>
  );
}

export default function AiChatWidget() {
  const reduce = useReducedMotion();
  const [isOpen, setIsOpen] = useState(false);
  const [seen, setSeen] = useState(false);
  const [showGreeting, setShowGreeting] = useState(false);
  const [backToTop, setBackToTop] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [greetTime] = useState(nowTime);
  const [messages, setMessages] = useState<Message[]>(() => [
    {
      id: 0,
      role: "assistant",
      content: "Halo! Saya AI-IPM 👋 Ada yang bisa saya bantu soal program kerja, surat organisasi, atau materi rapat?",
      time: nowTime(),
    },
  ]);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const nextId = useRef(1);

  /* Sapaan muncul setelah jeda singkat, lalu hilang sendiri */
  useEffect(() => {
    const a = setTimeout(() => setShowGreeting(true), 2500);
    const b = setTimeout(() => setShowGreeting(false), 11000);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, []);

  /* Geser ke atas saat tombol "kembali ke atas" muncul */
  useEffect(() => {
    const onVis = (e: Event) => setBackToTop(!!(e as CustomEvent).detail?.isVisible);
    window.addEventListener("backToTopVisibility", onVis);
    return () => window.removeEventListener("backToTopVisibility", onVis);
  }, []);

  useEffect(() => {
    if (isOpen) endRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
  }, [isOpen, messages, loading, reduce]);

  /* Esc menutup chat. Di HP, kunci scroll halaman saat chat layar penuh. */
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setIsOpen(false);
    window.addEventListener("keydown", onKey);
    const mobile = window.matchMedia("(max-width: 639px)").matches;
    const prev = document.body.style.overflow;
    if (mobile) document.body.style.overflow = "hidden";
    else inputRef.current?.focus();
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [isOpen]);

  const openChat = () => { setIsOpen(true); setSeen(true); setShowGreeting(false); };

  const patch = (id: number, p: Partial<Message>) =>
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, ...p } : m)));
  /** Status hanya boleh naik (sent → delivered → read), tidak pernah turun */
  const upgrade = (id: number, to: Delivery) =>
    setMessages((prev) => prev.map((m) => (m.id === id && m.status && m.status !== "failed" && RANK[to] > RANK[m.status] ? { ...m, status: to } : m)));

  async function send(text: string, id: number) {
    setLoading(true);
    const t1 = setTimeout(() => upgrade(id, "delivered"), 600);
    const t2 = setTimeout(() => upgrade(id, "read"), 1500);
    try {
      const res = await fetch("/api/ai-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: text }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.reply) throw new Error("server");
      upgrade(id, "read");
      setMessages((prev) => [...prev, { id: nextId.current++, role: "assistant", content: data.reply, time: nowTime() }]);
    } catch {
      clearTimeout(t1);
      clearTimeout(t2);
      patch(id, { status: "failed", error: navigator.onLine ? "Server sedang gangguan." : "Tidak ada koneksi internet." });
    } finally {
      setLoading(false);
    }
  }

  function submit(raw: string) {
    const text = raw.trim();
    if (!text || loading) return;
    const id = nextId.current++;
    setMessages((prev) => [...prev, { id, role: "user", content: text, time: nowTime(), status: "sent" }]);
    setInput("");
    send(text, id);
  }

  function retry(m: Message) {
    if (loading) return;
    patch(m.id, { status: "sent", error: undefined });
    send(m.content, m.id);
  }

  const pop = { initial: { opacity: 0, y: reduce ? 0 : 16, scale: reduce ? 1 : 0.96 }, animate: { opacity: 1, y: 0, scale: 1 }, exit: { opacity: 0, y: reduce ? 0 : 12, scale: reduce ? 1 : 0.97 }, transition: { duration: 0.2, ease: "easeOut" as const } };

  return (
    <div className={`fixed right-4 z-50 transition-[bottom] duration-300 sm:right-6 ${isOpen ? "max-sm:z-70" : ""} ${backToTop ? "bottom-21 sm:bottom-22" : "bottom-6"}`}>
      {/* Sapaan: tampil seperti pesan masuk WhatsApp */}
      <AnimatePresence>
        {!isOpen && !seen && showGreeting && (
          <motion.div {...pop} className="absolute bottom-full right-0 mb-3 w-64 sm:w-72">
            <button type="button" onClick={openChat} className="relative block w-full cursor-pointer rounded-lg rounded-br-none bg-white px-3 pb-1.5 pt-2 text-left shadow-xl ring-1 ring-black/5">
              <span className="block text-[13px] font-bold text-[#00843f]">AI-IPM</span>
              <span className="mt-0.5 block text-sm leading-snug text-ink-primary">Banyak pertanyaan? Tanyakan ke AI-IPM yuk! 👋</span>
              <span className="mt-1 block text-right text-[11px] text-[#667781]">{greetTime}</span>
              <span aria-hidden="true" className="absolute -right-2 bottom-0 h-3 w-2 bg-white [clip-path:polygon(0_0,100%_0,0_100%)]" />
            </button>
            <button type="button" onClick={() => setShowGreeting(false)} aria-label="Tutup sapaan" className="absolute -left-2 -top-2 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-slate-800 text-white shadow-md hover:bg-slate-700">
              <X size={13} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Tombol pelayang */}
      {!isOpen && (
        <motion.button
          type="button"
          whileTap={reduce ? undefined : { scale: 0.94 }}
          onClick={openChat}
          aria-label="Buka chat AI-IPM"
          className="relative flex h-14 w-14 cursor-pointer items-center justify-center rounded-full bg-[#00843f] text-white shadow-xl transition-colors hover:bg-[#007537] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00843f]"
        >
          <MessageCircle size={28} fill="currentColor" aria-hidden="true" />
          {!seen && (
            <span aria-label="1 pesan belum dibaca" className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-ipm-yellow px-1 text-[11px] font-bold text-slate-900 ring-2 ring-white">
              1
            </span>
          )}
        </motion.button>
      )}

      {/* Jendela chat */}
      <AnimatePresence>
        {isOpen && (
          <motion.section
            {...pop}
            role="dialog"
            aria-label="Chat dengan AI-IPM"
            className="flex flex-col overflow-hidden bg-[#efeae2] shadow-2xl ring-1 ring-black/10 max-sm:fixed max-sm:inset-0 max-sm:h-dvh sm:h-136 sm:max-h-[calc(100svh-7rem)] sm:w-96 sm:rounded-2xl"
          >
            {/* Header */}
            <header className="flex items-center gap-2.5 bg-[#00843f] px-2 py-2.5 text-white sm:px-3 sm:py-3">
              <button type="button" onClick={() => setIsOpen(false)} aria-label="Tutup chat" className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full hover:bg-white/15 sm:hidden">
                <ArrowLeft size={22} />
              </button>
              <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-ipm-blue sm:ml-0">
                <Bot size={22} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold leading-tight">AI-IPM</p>
                <p className="text-xs text-white/85" aria-live="polite">{loading ? "sedang mengetik…" : "online"}</p>
              </div>
              <button type="button" onClick={() => setIsOpen(false)} aria-label="Tutup chat" className="hidden h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full hover:bg-white/15 sm:flex">
                <X size={20} />
              </button>
            </header>

            {/* Pesan */}
            <div role="log" aria-live="polite" className="flex-1 overflow-y-auto overscroll-contain bg-[#efeae2] px-3 py-3 bg-[radial-gradient(rgba(0,0,0,0.05)_1px,transparent_1px)] bg-size-[18px_18px]">
              <p className="mx-auto w-fit rounded-lg bg-white/90 px-3 py-1 text-xs font-medium text-[#54656f] shadow-sm">Hari ini</p>
              <p className="mx-auto mt-2 flex max-w-xs items-start gap-1.5 rounded-lg bg-[#fff5c4] px-3 py-2 text-center text-xs leading-snug text-[#54656f] shadow-sm">
                <Info size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
                <span>Jawaban AI bisa keliru. Untuk info resmi, tanyakan ke pengurus.</span>
              </p>

              {messages.map((m, i) => {
                const mine = m.role === "user";
                const tail = i === 0 || messages[i - 1].role !== m.role;
                return (
                  <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"} ${tail ? "mt-2.5" : "mt-0.5"}`}>
                    <div className="max-w-[84%]">
                      <div
                        className={`relative rounded-lg px-2.5 pb-1 pt-1.5 text-sm leading-snug shadow-[0_1px_0.5px_rgba(11,20,26,0.13)] ${mine ? "bg-[#d9fdd3]" : "bg-white"} ${
                          tail
                            ? mine
                              ? "rounded-tr-none before:absolute before:-right-2 before:top-0 before:h-3 before:w-2 before:bg-[#d9fdd3] before:[clip-path:polygon(0_0,100%_0,0_100%)]"
                              : "rounded-tl-none before:absolute before:-left-2 before:top-0 before:h-3 before:w-2 before:bg-white before:[clip-path:polygon(100%_0,0_0,100%_100%)]"
                            : ""
                        }`}
                      >
                        <span className="whitespace-pre-line wrap-break-word text-ink-primary"><Rich text={m.content} /></span>
                        <span className="float-right -mb-0.5 ml-3 mt-2 flex select-none items-center gap-0.5 text-[11px] text-[#667781]">
                          {m.time}
                          {mine && m.status && <Ticks status={m.status} />}
                        </span>
                        <span className="clear-both block" />
                      </div>
                      {m.status === "failed" && (
                        <button type="button" onClick={() => retry(m)} disabled={loading} className="mt-1 ml-auto flex cursor-pointer items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 shadow-sm hover:bg-rose-50 disabled:opacity-50">
                          {m.error} Kirim ulang
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Balasan cepat, hanya di awal percakapan */}
              {messages.length === 1 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {SUGGESTIONS.map((s) => (
                    <button key={s} type="button" onClick={() => submit(s)} className="min-h-10 cursor-pointer rounded-full border border-[#00843f]/25 bg-white px-3.5 text-sm font-semibold text-[#00843f] shadow-sm transition-colors hover:bg-[#00843f]/5">
                      {s}
                    </button>
                  ))}
                </div>
              )}

              {/* Sedang mengetik */}
              {loading && (
                <div className="mt-2.5 flex justify-start">
                  <div role="status" aria-label="AI-IPM sedang mengetik" className="relative flex items-center gap-1 rounded-lg rounded-tl-none bg-white px-3.5 py-3 shadow-[0_1px_0.5px_rgba(11,20,26,0.13)] before:absolute before:-left-2 before:top-0 before:h-3 before:w-2 before:bg-white before:[clip-path:polygon(100%_0,0_0,100%_100%)]">
                    {[0.3, 0.15, 0].map((d) => (
                      <span key={d} style={{ animationDelay: `-${d}s` }} className="h-2 w-2 animate-bounce rounded-full bg-[#8696a0] motion-reduce:animate-none" />
                    ))}
                  </div>
                </div>
              )}
              <div ref={endRef} />
            </div>

            {/* Kolom ketik */}
            <form
              onSubmit={(e) => { e.preventDefault(); submit(input); }}
              className="flex items-center gap-2 bg-[#f0f2f5] px-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] pt-2.5"
            >
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ketik pesan"
                aria-label="Ketik pesan"
                maxLength={500}
                autoComplete="off"
                enterKeyHint="send"
                className="min-h-11 flex-1 rounded-full bg-white px-4 text-[16px] text-ink-primary outline-none placeholder:text-[#667781] focus-visible:ring-2 focus-visible:ring-[#00843f]/40 sm:text-sm"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label="Kirim pesan"
                className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#00843f] text-white transition-colors hover:bg-[#007537] disabled:cursor-not-allowed disabled:bg-[#00843f]/40"
              >
                <Send size={18} aria-hidden="true" />
              </button>
            </form>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}