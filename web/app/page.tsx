import Link from "next/link";
import { ArrowRight, Clock3, ShieldCheck, Ticket } from "lucide-react";

export default function Home() {
  return (
    <main className="min-h-screen overflow-hidden bg-[#f5f7fb] text-slate-900">
      <section className="relative isolate">
        <div className="absolute inset-x-0 top-0 -z-10 h-[520px] bg-[radial-gradient(circle_at_top_right,_#dbeafe,_transparent_55%),linear-gradient(135deg,_#eff6ff,_#f8fafc_55%)]" />
        <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-6 lg:px-8">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[#1E3A8A] text-lg font-black text-white shadow-lg shadow-blue-900/20">JS</span>
            <div>
              <p className="font-bold text-slate-950">Jagat Satwa</p>
              <p className="text-xs font-medium text-slate-500">IT Helpdesk</p>
            </div>
          </div>
          <Link href="/login" className="rounded-xl bg-[#1E3A8A] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-blue-900">
            Masuk
          </Link>
        </nav>

        <div className="mx-auto grid max-w-7xl gap-14 px-6 pb-24 pt-16 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:px-8 lg:pb-32 lg:pt-24">
          <div>
            <p className="mb-5 inline-flex rounded-full border border-blue-200 bg-white/70 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.18em] text-blue-800">Layanan internal</p>
            <h1 className="max-w-3xl text-4xl font-black leading-tight tracking-tight text-slate-950 sm:text-6xl">Bantuan IT yang lebih cepat, terarah, dan mudah dipantau.</h1>
            <p className="mt-6 max-w-2xl text-base leading-8 text-slate-600 sm:text-lg">Sampaikan kendala teknologi, pantau progres tiket, dan temukan solusi untuk mendukung pekerjaan Anda di Jagat Satwa Nusantara.</p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link href="/login" className="inline-flex items-center gap-2 rounded-xl bg-[#1E3A8A] px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-900/20 transition hover:-translate-y-0.5 hover:bg-blue-900">
                Masuk ke Helpdesk <ArrowRight size={17} />
              </Link>
              <span className="text-sm text-slate-500">Akses khusus pengguna terdaftar</span>
            </div>
          </div>

          <div className="relative rounded-[2rem] border border-white/80 bg-white/80 p-6 shadow-2xl shadow-blue-900/10 backdrop-blur sm:p-8">
            <div className="rounded-3xl bg-[#1E3A8A] p-7 text-white sm:p-9">
              <p className="text-sm font-semibold text-blue-200">Pusat bantuan digital</p>
              <h2 className="mt-3 text-2xl font-bold leading-tight">Satu tempat untuk setiap kebutuhan IT.</h2>
              <div className="mt-8 space-y-4">
                <Feature icon={Ticket} title="Buat dan pantau tiket" description="Laporkan kendala dengan detail dan ikuti perkembangannya." />
                <Feature icon={Clock3} title="Prioritas dan SLA jelas" description="Tim dapat menentukan penanganan berdasarkan urgensi." />
                <Feature icon={ShieldCheck} title="Akses aman berbasis peran" description="Setiap pengguna melihat fitur sesuai tanggung jawabnya." />
              </div>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white px-6 py-6 text-center text-sm text-slate-500">
        © {new Date().getFullYear()} Jagat Satwa Nusantara · IT Helpdesk
      </footer>
    </main>
  );
}

function Feature({ icon: Icon, title, description }: { icon: typeof Ticket; title: string; description: string }) {
  return <div className="flex gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/15 text-blue-100"><Icon size={19} /></span><div><p className="text-sm font-bold">{title}</p><p className="mt-1 text-xs leading-5 text-blue-100">{description}</p></div></div>;
}
