import { DrawRule, Rise, RiseHeading, ScrollWords } from "./Motion";

const pillars = ["Berilmu", "Berakhlak mulia", "Terampil"];

export default function Purpose() {
  return (
    <section
      id="tujuan"
      tabIndex={-1}
      aria-labelledby="judul-tujuan"
      className="scroll-mt-20 bg-[#004C91] py-24 outline-none sm:py-36"
    >
      <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-16">
        <RiseHeading
          id="judul-tujuan"
          lines={["Mengapa", "IPM hadir?"]}
          className="font-heading text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl lg:col-span-4"
        />

        <div className="lg:col-span-8">
          {/* Kata-kata menyala pelan-pelan saat dibaca sambil scroll */}
          <ScrollWords
            text="Terbentuknya pelajar muslim yang berilmu, berakhlak mulia, serta terampil dalam rangka menegakkan dan menjunjung tinggi nilai-nilai ajaran Islam sehingga terwujud masyarakat Islam yang sebenar-benarnya."
            highlight={["berilmu", "berakhlak", "mulia", "terampil"]}
            className="font-heading text-[1.75rem] font-semibold leading-[1.3] text-white sm:text-5xl sm:leading-[1.25]"
          />

          <ul className="mt-14 grid gap-8 sm:grid-cols-3 sm:gap-6">
            {pillars.map((label, i) => (
              <Rise as="li" key={label} delay={i * 2}>
                <DrawRule className="bg-white/40" delay={i * 2} />
                <p className="font-heading mt-4 flex items-center gap-3 text-xl font-bold text-white">
                  <span
                    aria-hidden="true"
                    className="size-2.5 shrink-0 rounded-full bg-[#F4C430]"
                  />
                  {label}
                </p>
              </Rise>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
