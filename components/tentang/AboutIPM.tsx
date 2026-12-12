"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { Counter, Rise, RiseHeading, RiseText, Swap } from "./Motion";

const lambang = [
  {
    id: "pena",
    label: "Pena hijau",
    title: "Segi lima berbentuk pena berwarna hijau",
    text: "Melambangkan keabadian dan keilahian.",
    swatch: "#00A651",
  },
  {
    id: "matahari",
    label: "Matahari kuning",
    title: "Matahari kuning",
    text: "Melambangkan ortom Muhammadiyah dan keagungan.",
    swatch: "#F4C430",
  },
  {
    id: "buku",
    label: "Buku putih",
    title: "Buku putih di tengah",
    text: "Melambangkan pengetahuan dan kesucian.",
    swatch: "#FFFFFF",
  },
  {
    id: "tulisan",
    label: "Tulisan Arab",
    title: "Tulisan pada bulatan matahari",
    text: "Tertulis Nuu Wal Qalami Wamaa Yasthuruun, yang berarti demi pena dan apa yang dituliskannya. Inilah semboyan IPM.",
    swatch: "#005BAC",
  },
];

const timeline = [
  {
    when: "1919",
    text: "Siswo Projo berdiri di Madrasah Mu’allimin Muhammadiyah Yogyakarta sebagai wadah persatuan pelajar Muhammadiyah.",
  },
  {
    when: "1958",
    text: "Konferensi Pemuda Muhammadiyah di Garut menetapkan bahwa organisasi pelajar Muhammadiyah berada dalam pengawasan Pemuda Muhammadiyah.",
  },
  {
    when: "18 Juli 1961",
    text: "IPM resmi berdiri di Surakarta, bertepatan dengan 5 Shafar 1381 H. Tanggal ini diperingati sebagai hari lahir IPM.",
  },
];

function LambangTabs() {
  const [active, setActive] = useState(0);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const n = lambang.length;

  const onKeyDown = (e: React.KeyboardEvent, i: number) => {
    let next = i;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (i + 1) % n;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (i - 1 + n) % n;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = n - 1;
    else return;
    e.preventDefault();
    setActive(next);
    tabRefs.current[next]?.focus();
  };

  const current = lambang[active];

  return (
    <div className="mt-10">
      <h3
        id="judul-lambang"
        className="font-heading text-lg font-bold text-[#0A2A52]"
      >
        Makna lambang
      </h3>

      <div
        role="tablist"
        aria-labelledby="judul-lambang"
        className="mt-3 flex flex-wrap gap-2"
      >
        {lambang.map((item, i) => {
          const selected = i === active;
          return (
            <button
              key={item.id}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              id={`tab-${item.id}`}
              role="tab"
              type="button"
              aria-selected={selected}
              aria-controls="panel-lambang"
              tabIndex={selected ? 0 : -1}
              onClick={() => setActive(i)}
              onKeyDown={(e) => onKeyDown(e, i)}
              className={`inline-flex min-h-11 cursor-pointer items-center gap-2.5 rounded-full px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#005BAC] focus-visible:ring-offset-2 ${
                selected
                  ? "bg-[#0A2A52] text-white"
                  : "bg-white text-[#0A2A52] ring-1 ring-[#0A2A52]/20 hover:ring-[#005BAC]"
              }`}
            >
              <span
                aria-hidden="true"
                className="size-3 shrink-0 rounded-full"
                style={{
                  backgroundColor: item.swatch,
                  boxShadow: "inset 0 0 0 1px rgba(10,42,82,0.3)",
                }}
              />
              {item.label}
            </button>
          );
        })}
      </div>

      <div
        id="panel-lambang"
        role="tabpanel"
        aria-labelledby={`tab-${current.id}`}
        tabIndex={0}
        className="mt-4 min-h-36 rounded-2xl bg-[#F3F7FB] p-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#005BAC]"
      >
        <Swap key={current.id}>
          <p className="font-heading text-base font-bold text-[#0A2A52]">
            {current.title}
          </p>
          <p className="mt-2 text-base leading-7 text-[#3E5675]">
            {current.text}
          </p>
        </Swap>
      </div>
    </div>
  );
}

export default function AboutIPM() {
  return (
    <section
      id="mengenal"
      tabIndex={-1}
      aria-labelledby="judul-mengenal"
      className="scroll-mt-20 bg-white py-20 outline-none sm:py-28"
    >
      <div className="mx-auto grid max-w-7xl gap-14 px-4 sm:px-6 lg:grid-cols-12 lg:gap-16">
        {/* Kiri: logo + makna lambang */}
        <div className="lg:col-span-5">
          <div className="lg:sticky lg:top-28">
            <Rise>
              <Image
                src="/logo/logo-ipm.png"
                alt="Lambang Ikatan Pelajar Muhammadiyah"
                width={260}
                height={260}
                className="mx-auto h-44 w-44 object-contain sm:h-56 sm:w-56 lg:mx-0"
              />
            </Rise>
            <LambangTabs />
          </div>
        </div>

        {/* Kanan: uraian */}
        <div className="lg:col-span-7">
          <RiseHeading
            id="judul-mengenal"
            lines={["Mengenal Ikatan Pelajar Muhammadiyah"]}
            className="font-heading text-3xl font-extrabold leading-tight tracking-tight text-[#0A2A52] sm:text-5xl"
          />

          <RiseText
            delay={4}
            className="mt-8 max-w-prose text-base leading-8 text-[#3E5675] sm:text-lg"
            text="Ikatan Pelajar Muhammadiyah adalah organisasi otonom Muhammadiyah yang merupakan gerakan Islam, dakwah amar ma’ruf nahi mungkar di kalangan pelajar, berakidah Islam dan bersumber pada Al-Qur’an dan Al-Sunnah. IPM saat ini terdapat di 34 provinsi se-Indonesia."
          />

          {/* Statistik sebagai kalimat, bukan deretan kartu angka */}
          <Rise className="mt-12 border-y border-[#0A2A52]/15 py-8">
            <p className="font-heading text-2xl font-semibold leading-snug text-[#0A2A52] sm:text-3xl sm:leading-snug">
              Saat ini kami beranggotakan{" "}
              <Counter value={47} className="font-extrabold text-ipm-blue" />{" "}
              anggota aktif di{" "}
              <Counter value={8} className="font-extrabold text-ipm-blue" />{" "}
              bidang, dengan{" "}
              <Counter value={57} className="font-extrabold text-ipm-blue" />{" "}
              program kerja.
            </p>
          </Rise>

          {/* Sejarah: urutan waktu yang nyata, jadi memang linimasa */}
          <div className="mt-12">
            <h3 className="font-heading text-xl font-bold text-[#0A2A52]">
              Sejarah singkat
            </h3>
            <RiseText
              delay={2}
              className="mt-3 max-w-prose text-base leading-8 text-[#3E5675] sm:text-lg"
              text="Latar belakang berdirinya IPM tidak terlepas dari berdirinya Muhammadiyah. IPM diperlukan untuk mendukung misi Muhammadiyah di tengah situasi politik Indonesia masa Orde Lama yang sedemikian berat dan sulit."
            />

            <ol className="mt-8 space-y-8 border-l-2 border-[#0A2A52]/15 pl-8">
              {timeline.map((item, i) => (
                <Rise as="li" key={item.when} delay={i * 2} className="relative">
                  <span
                    aria-hidden="true"
                    className="absolute left-[-2.45rem] top-2 size-3 rounded-full bg-ipm-blue ring-4 ring-white"
                  />
                  <p className="font-heading text-xl font-bold text-ipm-blue">
                    {item.when}
                  </p>
                  <p className="mt-1 max-w-prose text-base leading-7 text-[#3E5675]">
                    {item.text}
                  </p>
                </Rise>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}
