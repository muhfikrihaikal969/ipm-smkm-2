"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { RiseHeading, RiseText, Rise } from "./Motion";

const values = [
  {
    title: "Islami",
    desc: "Menjadikan Al-Qur'an dan As-Sunnah sebagai pedoman dalam setiap aktivitas organisasi.",
  },
  {
    title: "Berilmu",
    desc: "Mendorong budaya belajar, berpikir kritis, dan terus mengembangkan wawasan.",
  },
  {
    title: "Kolaboratif",
    desc: "Mengutamakan kerja sama, saling menghargai, dan semangat gotong royong.",
  },
  {
    title: "Berkemajuan",
    desc: "Berani berinovasi serta mampu memberikan manfaat bagi sekolah maupun masyarakat.",
  },
];

export default function Values() {
  const [open, setOpen] = useState(0);

  return (
    <section
      id="nilai"
      tabIndex={-1}
      aria-labelledby="judul-nilai"
      className="scroll-mt-20 bg-[#F3F7FB] py-20 outline-none sm:py-28"
    >
      <div className="mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-5">
          <div className="lg:sticky lg:top-28">
            <RiseHeading
              id="judul-nilai"
              lines={["Nilai yang", "kami junjung"]}
              className="font-heading text-3xl font-extrabold leading-tight tracking-tight text-[#0A2A52] sm:text-5xl"
            />
            <RiseText
              delay={3}
              className="mt-5 max-w-md text-base leading-relaxed text-[#3E5675] sm:text-lg"
              text="Setiap kegiatan dan program kerja PR IPM SMK Muhammadiyah 2 Cileungsi berlandaskan nilai-nilai yang menjadi identitas pelajar Muhammadiyah."
            />
          </div>
        </div>

        <Rise className="lg:col-span-7">
          <ul className="border-b border-[#0A2A52]/15">
            {values.map((item, i) => {
              const isOpen = open === i;
              return (
                <li key={item.title} className="border-t border-[#0A2A52]/15">
                  <h3>
                    <button
                      type="button"
                      id={`nilai-tombol-${i}`}
                      aria-expanded={isOpen}
                      aria-controls={`nilai-isi-${i}`}
                      onClick={() => setOpen(i)}
                      className="group flex w-full cursor-pointer items-center justify-between gap-6 py-6 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#005BAC] focus-visible:ring-offset-2 sm:py-8"
                    >
                      <span
                        className={`font-heading text-4xl font-extrabold tracking-tight transition-colors duration-300 sm:text-6xl ${
                          isOpen
                            ? "text-[#005BAC]"
                            : "text-[#0A2A52]/70 group-hover:text-[#0A2A52]"
                        }`}
                      >
                        {item.title}
                      </span>
                      <span
                        aria-hidden="true"
                        className={`grid size-11 shrink-0 place-items-center rounded-full border transition-colors duration-300 ${
                          isOpen
                            ? "border-[#005BAC] bg-[#005BAC] text-white"
                            : "border-[#0A2A52]/30 text-[#0A2A52] group-hover:border-[#0A2A52]"
                        }`}
                      >
                        <Plus
                          size={20}
                          className={`transition-transform duration-300 motion-reduce:transition-none ${
                            isOpen ? "rotate-45" : ""
                          }`}
                        />
                      </span>
                    </button>
                  </h3>

                  <div
                    id={`nilai-isi-${i}`}
                    role="region"
                    aria-labelledby={`nilai-tombol-${i}`}
                    aria-hidden={!isOpen}
                    className={`grid transition-[grid-template-rows] duration-500 ease-out motion-reduce:transition-none ${
                      isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                    }`}
                  >
                    <div className="overflow-hidden">
                      <p className="max-w-md pb-8 text-lg leading-8 text-[#3E5675]">
                        {item.desc}
                      </p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </Rise>
      </div>
    </section>
  );
}
