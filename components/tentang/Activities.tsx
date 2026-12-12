import {
  GraduationCap,
  BookOpen,
  Megaphone,
  HeartHandshake,
  Trophy,
  Users,
} from "lucide-react";
import { DrawRule, Rise, RiseHeading, RiseText } from "./Motion";

const activities = [
  {
    icon: GraduationCap,
    title: "Perkaderan",
    desc: "Membentuk karakter dan kepemimpinan pelajar melalui berbagai kegiatan kaderisasi.",
  },
  {
    icon: BookOpen,
    title: "Keilmuan",
    desc: "Mendorong budaya literasi, diskusi, kajian, dan pengembangan wawasan.",
  },
  {
    icon: Megaphone,
    title: "Media & Informasi",
    desc: "Menyebarkan informasi kegiatan melalui media sosial dan platform digital.",
  },
  {
    icon: HeartHandshake,
    title: "Dakwah & Sosial",
    desc: "Menanamkan nilai Islami melalui kajian, aksi sosial, dan kepedulian sesama.",
  },
  {
    icon: Trophy,
    title: "Prestasi",
    desc: "Mengembangkan potensi pelajar melalui lomba, olahraga, seni, dan kreativitas.",
  },
  {
    icon: Users,
    title: "Kolaborasi",
    desc: "Membangun kerja sama dengan sekolah, ortom Muhammadiyah, dan masyarakat.",
  },
];

export default function Activities() {
  return (
    <section
      id="kegiatan"
      tabIndex={-1}
      aria-labelledby="judul-kegiatan"
      className="scroll-mt-20 bg-white py-20 outline-none sm:py-28"
    >
      <div className="mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-4">
          <div className="lg:sticky lg:top-28">
            <RiseHeading
              id="judul-kegiatan"
              lines={["Apa yang", "dilakukan IPM?"]}
              className="font-heading text-3xl font-extrabold leading-tight tracking-tight text-[#0A2A52] sm:text-5xl"
            />
            <RiseText
              delay={3}
              className="mt-5 max-w-md text-base leading-relaxed text-[#3E5675] sm:text-lg"
              text="PR IPM SMK Muhammadiyah 2 Cileungsi menjalankan enam fokus kegiatan untuk membentuk pelajar yang Islami, berprestasi, kreatif, dan berjiwa pemimpin."
            />
          </div>
        </div>

        {/* Kolom kanan turun sedikit supaya ritmenya tidak kaku seperti tabel */}
        <ul className="grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:col-span-8 lg:pb-12">
          {activities.map(({ icon: Icon, title, desc }, i) => (
            <Rise
              as="li"
              key={title}
              delay={(i % 2) * 2}
              className={i % 2 === 1 ? "lg:mt-12" : undefined}
            >
              <DrawRule delay={(i % 2) * 2} />
              <Icon
                size={28}
                strokeWidth={1.75}
                aria-hidden="true"
                className="mt-6 text-[#005BAC]"
              />
              <h3 className="font-heading mt-4 text-2xl font-bold text-[#0A2A52]">
                {title}
              </h3>
              <p className="mt-2 text-base leading-7 text-[#3E5675]">{desc}</p>
            </Rise>
          ))}
        </ul>
      </div>
    </section>
  );
}
