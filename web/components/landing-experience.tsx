"use client";

import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Headphones,
  Layers,
  Menu,
  ShieldCheck,
  Ticket,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

type RoleKey = "EMPLOYEE" | "IT_SUPPORT" | "HEAD_IT" | "SUPERADMIN";
type SectionPreset = "hero" | "metrics" | "roles" | "capabilities" | "workflow" | "sla" | "cta";

interface RoleProfile {
  key: RoleKey;
  label: string;
  title: string;
  summary: string;
  portalPath: string;
  primaryAction: string;
  highlights: string[];
  workflowSteps: { step: string; detail: string }[];
  quickStatLabel: string;
  quickStatValue: string;
  icon: typeof Ticket;
}

const roleProfiles: RoleProfile[] = [
  {
    key: "EMPLOYEE",
    label: "Karyawan",
    title: "Lapor kendala cepat tanpa bingung memilih alur teknis",
    summary:
      "Ajukan tiket dalam hitungan detik dengan rekomendasi panduan mandiri otomatis, pantau status pengerjaan, dan konfirmasi saat masalah selesai.",
    portalPath: "/dashboard",
    primaryAction: "Masuk sebagai Karyawan",
    highlights: [
      "Formulir pengajuan tiket ringkas dengan unggah lampiran foto/dokumen",
      "Rekomendasi artikel Knowledge Base otomatis sebelum mengirim tiket",
      "Notifikasi perkembangan & konfirmasi penyelesaian plus rating layanan",
    ],
    workflowSteps: [
      { step: "Pilih Kategori", detail: "Hardware, Software, Jaringan, atau Akses Akun." },
      { step: "Pantau Progres", detail: "Lihat teknisi penanggung jawab & target waktu SLA." },
      { step: "Verifikasi Solusi", detail: "Tutup tiket atau buka kembali jika kendala berlanjut." },
    ],
    quickStatLabel: "Akses Portal",
    quickStatValue: "Buat & Lacak Tiket",
    icon: Ticket,
  },
  {
    key: "IT_SUPPORT",
    label: "IT Support",
    title: "Antrean prioritas berbasis SLA untuk penanganan tepat waktu",
    summary:
      "Kelola antrean tiket masuk berdasarkan tenggat SLA terdekat, catat waktu kerja harian, ubah prioritas, dan eskalasikan kasus kompleks.",
    portalPath: "/support/dashboard",
    primaryAction: "Masuk sebagai IT Support",
    highlights: [
      "Antrean terurut otomatis berdasarkan batas waktu respons & penyelesaian SLA",
      "Catatan internal tim teknisi, pencatatan durasi kerja (work log), dan aset unit",
      "Eskalasi terstruktur ke Head IT lengkap dengan kronologi penanganan",
    ],
    workflowSteps: [
      { step: "Ambil Tiket", detail: "Klaim antrean baru dan mulai penghitungan respons pertama." },
      { step: "Catat Penanganan", detail: "Simpan log durasi kerja dan komunikasi publik/internal." },
      { step: "Selesaikan / Eskalasi", detail: "Tandai selesai dengan solusi atau teruskan ke Head IT." },
    ],
    quickStatLabel: "Fokus Harian",
    quickStatValue: "Antrean & Eskalasi",
    icon: Wrench,
  },
  {
    key: "HEAD_IT",
    label: "Head IT",
    title: "Kendali penuh beban tim, eskalasi, dan kepatuhan SLA",
    summary:
      "Awasi performa seluruh teknisi, putuskan permintaan persetujuan & eskalasi, distribusikan ulang tiket, serta ekspor laporan eksekutif.",
    portalPath: "/head/dashboard",
    primaryAction: "Masuk sebagai Head IT",
    highlights: [
      "Distribusi beban kerja real-time dan penugasan massal antar teknisi",
      "Persetujuan pengadaan, vendor eksternal, dan peninjauan usulan Knowledge Base",
      "Laporan kepatuhan SLA, tren insiden berulang, serta skor kepuasan (CSAT)",
    ],
    workflowSteps: [
      { step: "Tinjau Eskalasi", detail: "Berikan arahan teknis atau ambil alih tiket kritikal." },
      { step: "Seimbangkan Beban", detail: "Atur ulang penugasan teknisi sesuai kapasitas aktif." },
      { step: "Audit Kepatuhan", detail: "Pantau target SLA tiap prioritas dan unduh laporan." },
    ],
    quickStatLabel: "Fokus Strategis",
    quickStatValue: "SLA & Persetujuan",
    icon: BarChart3,
  },
  {
    key: "SUPERADMIN",
    label: "Superadmin",
    title: "Tata kelola akses, aturan otomasi, dan keandalan platform",
    summary:
      "Atur siklus hidup akun lintas 5 unit operasional, matriks hak akses RBAC, target SLA standar, integrasi penyimpanan, hingga audit sistem.",
    portalPath: "/admin/dashboard",
    primaryAction: "Masuk sebagai Superadmin",
    highlights: [
      "Manajemen pengguna lintas unit kerja, impor CSV, dan reset kata sandi",
      "Matriks hak akses berbasis peran (RBAC) dan aturan otomasi workflow",
      "Jejak audit terpusat, mode pemeliharaan sistem, dan riwayat backup",
    ],
    workflowSteps: [
      { step: "Kelola Akses", detail: "Tambah akun unit baru atau sesuaikan peran operasional." },
      { step: "Atur Kebijakan", detail: "Perbarui ambang SLA, template notifikasi, dan workflow." },
      { step: "Jaga Keandalan", detail: "Pantau log audit, integrasi media, dan status backup." },
    ],
    quickStatLabel: "Kontrol Penuh",
    quickStatValue: "Sistem & Keamanan",
    icon: ShieldCheck,
  },
];

const capabilities = [
  {
    number: "01",
    title: "Pelaporan Terstruktur & Otomatisasi SLA",
    description:
      "Setiap tiket langsung mendapatkan nomor pelacakan unik dan batas waktu respons serta penyelesaian berdasarkan tingkat urgensi.",
    icon: Layers,
  },
  {
    number: "02",
    title: "Portal Khusus untuk Setiap Peran Operasional",
    description:
      "Karyawan, IT Support, Head IT, dan Superadmin bekerja di ruang kerja terpisah dengan hak akses yang terjaga.",
    icon: Users,
  },
  {
    number: "03",
    title: "Knowledge Base & Solusi Mandiri",
    description:
      "Artikel panduan muncul otomatis saat pengguna mengetik judul kendala untuk mengurangi waktu tunggu penanganan berulang.",
    icon: BookOpen,
  },
  {
    number: "04",
    title: "Jejak Audit, Eskalasi, & Penilaian CSAT",
    description:
      "Setiap perubahan prioritas, waktu kerja teknisi, eskalasi ke Head IT, dan kepuasan pengguna tercatat secara kronologis.",
    icon: ClipboardList,
  },
];

const workflowSteps = [
  {
    num: "01",
    title: "Pengajuan",
    desc: "Karyawan melaporkan kendala dengan kategori, prioritas, dan lampiran pendukung.",
  },
  {
    num: "02",
    title: "Pengambilan",
    desc: "IT Support mengambil tiket dari antrean sesuai urgensi dan batas waktu SLA aktif.",
  },
  {
    num: "03",
    title: "Eskalasi Terarah",
    desc: "Kendala kompleks diteruskan ke Head IT untuk keputusan teknis atau penanganan vendor.",
  },
  {
    num: "04",
    title: "Konfirmasi & CSAT",
    desc: "Pelapor memverifikasi penyelesaian masalah dan memberi penilaian kualitas layanan.",
  },
];

const slaTargets = [
  {
    priority: "Kritis",
    response: "15 menit",
    resolution: "2 jam",
    scope: "Gangguan jaringan utama, server, atau sistem loket berhenti",
    tone: "text-red-700",
  },
  {
    priority: "Tinggi",
    response: "60 menit",
    resolution: "8 jam",
    scope: "Perangkat kerja utama tidak berfungsi di unit operasional",
    tone: "text-amber-700",
  },
  {
    priority: "Sedang",
    response: "4 jam",
    resolution: "24 jam",
    scope: "Akses aplikasi, printer unit, atau konfigurasi perangkat lunak",
    tone: "text-blue-700",
  },
  {
    priority: "Rendah",
    response: "8 jam",
    resolution: "48 jam",
    scope: "Permintaan perangkat tambahan dan konsultasi teknis umum",
    tone: "text-slate-600",
  },
];

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(media.matches);
    const handler = (event: MediaQueryListEvent) => setReduced(event.matches);
    media.addEventListener("change", handler);
    return () => media.removeEventListener("change", handler);
  }, []);

  return reduced;
}

function LandingLoadingScreen({ reducedMotion }: { reducedMotion: boolean }) {
  const [progress, setProgress] = useState(8);
  const [exiting, setExiting] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (reducedMotion) {
      setDismissed(true);
      return;
    }

    const startTime = performance.now();
    const duration = 600;

    const ticker = window.setInterval(() => {
      const elapsed = performance.now() - startTime;
      const ratio = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - ratio, 2.2);
      setProgress(Math.min(100, Math.round(8 + eased * 92)));
      if (ratio >= 1) {
        window.clearInterval(ticker);
      }
    }, 24);

    const tExit = window.setTimeout(() => {
      setProgress(100);
      setExiting(true);
    }, 660);
    const tDone = window.setTimeout(() => setDismissed(true), 1100);

    return () => {
      window.clearInterval(ticker);
      window.clearTimeout(tExit);
      window.clearTimeout(tDone);
    };
  }, [reducedMotion]);

  useEffect(() => {
    const hardStop = window.setTimeout(() => setDismissed(true), 1500);
    return () => window.clearTimeout(hardStop);
  }, []);

  if (dismissed) return null;

  const skipNow = () => {
    setProgress(100);
    setExiting(true);
    window.setTimeout(() => setDismissed(true), 380);
  };

  return (
    <div
      role="status"
      aria-label="Memuat portal layanan IT Helpdesk"
      onClick={skipNow}
      onTransitionEnd={(event) => {
        if (exiting && event.target === event.currentTarget && event.propertyName === "opacity") {
          setDismissed(true);
        }
      }}
      className={`animate-js-loader-failsafe fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center bg-[#0F172A] px-6 text-white transition-[transform,opacity] duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${
        exiting ? "pointer-events-none -translate-y-6 opacity-0" : "translate-y-0 opacity-100"
      }`}
    >
      <div className="flex w-full max-w-xs flex-col items-center text-center" onClick={(e) => e.stopPropagation()}>
        <div className="animate-js-cube flex h-12 w-12 items-center justify-center rounded-xl border border-blue-400/25 bg-[#1E3A8A]/70">
          <Headphones size={22} className="text-blue-200" />
        </div>

        <p className="mt-4 text-base font-bold tracking-tight text-white">Jagat Satwa</p>
        <p className="mt-0.5 text-xs text-slate-400">Portal Layanan IT Helpdesk</p>

        <div className="mt-5 w-full">
          <div className="h-[3px] w-full overflow-hidden rounded-full bg-slate-800">
            <div className="animate-js-progress h-full origin-left bg-blue-400 will-change-transform" />
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
            <span>Menyiapkan ruang kerja</span>
            <span className="font-mono tabular-nums text-slate-200">{progress}%</span>
          </div>
        </div>

        <button
          type="button"
          onClick={skipNow}
          className="mt-5 min-h-10 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-400 transition-colors hover:text-white"
        >
          Lewati
        </button>
      </div>
    </div>
  );
}

function ScrollRevealItem({
  delayMs = 0,
  direction = "up",
  reducedMotion = false,
  className = "",
  children,
}: {
  delayMs?: number;
  direction?: "up" | "left" | "right" | "flip";
  reducedMotion?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (reducedMotion) {
      setVisible(true);
      return;
    }

    const node = ref.current;
    if (!node) return;

    const checkPosition = () => {
      const rect = node.getBoundingClientRect();
      const viewportH = window.innerHeight || 900;
      if (rect.top < viewportH * 0.94 && rect.bottom > viewportH * 0.03) {
        setVisible(true);
      } else if (rect.top > viewportH * 1.02 || rect.bottom < -16) {
        setVisible(false);
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const viewportH = window.innerHeight || 900;
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
          } else if (entry.boundingClientRect.top > viewportH * 1.02 || entry.boundingClientRect.bottom < -16) {
            setVisible(false);
          }
        }
      },
      { threshold: 0.03, rootMargin: "0px 0px -16px 0px" },
    );

    observer.observe(node);

    let rafId = 0;
    const onScrollCheck = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(() => {
          rafId = 0;
          checkPosition();
        });
      }
    };

    checkPosition();
    window.addEventListener("scroll", onScrollCheck, { passive: true });
    document.addEventListener("scroll", onScrollCheck, { passive: true, capture: true });
    window.addEventListener("resize", onScrollCheck, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScrollCheck);
      document.removeEventListener("scroll", onScrollCheck, true);
      window.removeEventListener("resize", onScrollCheck);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [reducedMotion]);

  const hiddenTransform =
    direction === "left"
      ? "perspective(1200px) rotateY(-4deg) translate3d(-12px, 10px, -10px) scale(0.985)"
      : direction === "right"
        ? "perspective(1200px) rotateY(4deg) translate3d(12px, 10px, -10px) scale(0.985)"
        : direction === "flip"
          ? "perspective(1200px) rotateX(5deg) translate3d(0, 14px, -14px) scale(0.982)"
          : "perspective(1200px) rotateX(4deg) translate3d(0, 12px, -10px) scale(0.985)";

  return (
    <div
      ref={ref}
      className={`preserve-3d transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${className}`}
      style={{
        transitionDelay: reducedMotion || !visible ? "0ms" : `${delayMs}ms`,
        opacity: visible || reducedMotion ? 1 : 0,
        transform:
          visible || reducedMotion
            ? "perspective(1200px) rotateX(0deg) rotateY(0deg) translate3d(0, 0, 0) scale(1)"
            : hiddenTransform,
      }}
    >
      {children}
    </div>
  );
}

function Scroll3DSection({
  id,
  preset,
  reducedMotion = false,
  className = "",
  children,
}: {
  id?: string;
  preset: SectionPreset;
  reducedMotion?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const section = sectionRef.current;
    const frame = frameRef.current;
    if (!section || !frame) return;

    if (reducedMotion) {
      frame.style.transform = "none";
      return;
    }

    let rafId = 0;
    let current = 0;
    let target = 0;
    let initialized = false;

    const computeTarget = () => {
      const rect = section.getBoundingClientRect();
      const viewportH = window.innerHeight || 900;

      if (preset === "hero") {
        return Math.max(0, Math.min(1, -rect.top / Math.max(300, rect.height * 0.85)));
      }

      const sectionCenter = rect.top + rect.height / 2;
      const viewportCenter = viewportH / 2;
      const span = viewportH * 0.78 + rect.height * 0.35;
      const normalized = span > 0 ? (sectionCenter - viewportCenter) / span : 0;
      return Math.max(-1, Math.min(1, normalized));
    };

    const applyTransform = (d: number) => {
      let transform = "perspective(1600px) translate3d(0, 0, 0)";

      if (preset === "hero") {
        const rotateX = -(d * 3.8);
        const translateY = d * 12;
        const translateZ = -(d * 14);
        const scale = 1 - d * 0.015;
        transform = `perspective(1600px) rotateX(${rotateX.toFixed(2)}deg) translate3d(0, ${translateY.toFixed(1)}px, ${translateZ.toFixed(1)}px) scale(${scale.toFixed(4)})`;
      } else if (preset === "metrics") {
        const rx = d * 4.5;
        const ty = d * 10;
        const tz = -(Math.abs(d) * 14);
        const sc = 1 - Math.abs(d) * 0.014;
        transform = `perspective(1600px) rotateX(${rx.toFixed(2)}deg) translate3d(0, ${ty.toFixed(1)}px, ${tz.toFixed(1)}px) scale(${sc.toFixed(4)})`;
      } else if (preset === "roles") {
        const rx = d * 3.6;
        const ry = d * -2.2;
        const ty = d * 10;
        const tz = -(Math.abs(d) * 14);
        const sc = 1 - Math.abs(d) * 0.012;
        transform = `perspective(1600px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translate3d(0, ${ty.toFixed(1)}px, ${tz.toFixed(1)}px) scale(${sc.toFixed(4)})`;
      } else if (preset === "capabilities") {
        const rx = d * 3.4;
        const ry = d * 2.2;
        const ty = d * 10;
        const tz = -(Math.abs(d) * 12);
        const sc = 1 - Math.abs(d) * 0.012;
        transform = `perspective(1600px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translate3d(0, ${ty.toFixed(1)}px, ${tz.toFixed(1)}px) scale(${sc.toFixed(4)})`;
      } else if (preset === "workflow") {
        const rx = d * 4.0;
        const ry = d * -1.8;
        const ty = d * 10;
        const tz = -(Math.abs(d) * 14);
        const sc = 1 - Math.abs(d) * 0.012;
        transform = `perspective(1600px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translate3d(0, ${ty.toFixed(1)}px, ${tz.toFixed(1)}px) scale(${sc.toFixed(4)})`;
      } else if (preset === "sla") {
        const rx = d * 3.5;
        const ty = d * 10;
        const tz = -(Math.abs(d) * 12);
        const sc = 1 - Math.abs(d) * 0.012;
        transform = `perspective(1600px) rotateX(${rx.toFixed(2)}deg) translate3d(0, ${ty.toFixed(1)}px, ${tz.toFixed(1)}px) scale(${sc.toFixed(4)})`;
      } else {
        const rx = d * 4.0;
        const ty = d * 10;
        const tz = -(Math.abs(d) * 14);
        const sc = 1 - Math.abs(d) * 0.014;
        transform = `perspective(1600px) rotateX(${rx.toFixed(2)}deg) translate3d(0, ${ty.toFixed(1)}px, ${tz.toFixed(1)}px) scale(${sc.toFixed(4)})`;
      }

      frame.style.transform = transform;
    };

    const tick = () => {
      rafId = 0;
      const diff = target - current;
      if (!initialized || Math.abs(diff) < 0.001) {
        current = target;
        initialized = true;
        applyTransform(current);
        return;
      }
      current += diff * 0.16;
      applyTransform(current);
      rafId = window.requestAnimationFrame(tick);
    };

    const scheduleUpdate = () => {
      target = computeTarget();
      if (!rafId) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    target = computeTarget();
    current = target;
    initialized = true;
    applyTransform(current);

    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    document.addEventListener("scroll", scheduleUpdate, { passive: true, capture: true });
    window.addEventListener("resize", scheduleUpdate, { passive: true });

    return () => {
      window.removeEventListener("scroll", scheduleUpdate);
      document.removeEventListener("scroll", scheduleUpdate, true);
      window.removeEventListener("resize", scheduleUpdate);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [preset, reducedMotion]);

  return (
    <section id={id} ref={sectionRef} className={`perspective-scene ${className}`}>
      <div ref={frameRef} className="preserve-3d will-change-transform">
        {children}
      </div>
    </section>
  );
}

export function LandingExperience() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeRole, setActiveRole] = useState<RoleKey>("EMPLOYEE");
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const heroVisualRef = useRef<HTMLDivElement | null>(null);
  const reducedMotion = usePrefersReducedMotion();

  const selectedRole = roleProfiles.find((r) => r.key === activeRole) ?? roleProfiles[0];
  const SelectedRoleIcon = selectedRole.icon;

  useEffect(() => {
    let rafId = 0;

    const updateProgress = () => {
      rafId = 0;
      const doc = document.documentElement;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      const ratio = Math.max(0, Math.min(1, window.scrollY / maxScroll));

      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${ratio.toFixed(4)})`;
      }

      if (heroVisualRef.current) {
        if (reducedMotion) {
          heroVisualRef.current.style.transform = "none";
        } else {
          const heroFactor = Math.max(0, Math.min(1, window.scrollY / Math.max(360, window.innerHeight * 0.85)));
          const ty = heroFactor * -10;
          const ry = heroFactor * -2.2;
          const rx = heroFactor * 1.6;
          heroVisualRef.current.style.transform = `perspective(1400px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translate3d(0, ${ty.toFixed(1)}px, 0)`;
        }
      }
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateProgress);
      }
    };

    updateProgress();
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("scroll", onScroll, { passive: true, capture: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [reducedMotion]);

  return (
    <div className="min-h-screen overflow-x-clip bg-[#F8FAFC] text-slate-900">
      <LandingLoadingScreen reducedMotion={reducedMotion} />

      <header className="sticky top-0 z-40 border-b border-slate-200/90 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="whitespace-nowrap shrink-0 text-base font-bold tracking-tight text-slate-950">
            Jagat Satwa
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 lg:flex">
            <a href="#peran" className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-950">
              Peran Pengguna
            </a>
            <a href="#layanan" className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-950">
              Layanan
            </a>
            <a href="#alur-kerja" className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-950">
              Alur Kerja
            </a>
            <a href="#target-sla" className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-950">
              Target SLA
            </a>
            <a href="#bantuan" className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-950">
              Pusat Bantuan
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/login"
              className="inline-flex h-10 items-center justify-center whitespace-nowrap rounded-lg bg-[#1E3A8A] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#172E6E]"
            >
              Masuk
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 lg:hidden"
              aria-label={mobileMenuOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        <div
          ref={progressBarRef}
          aria-hidden="true"
          className="h-[2px] w-full origin-left bg-[#1E3A8A]/85 will-change-transform"
          style={{ transform: "scaleX(0)" }}
        />

        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-4 shadow-sm lg:hidden">
            <nav className="flex flex-col gap-1">
              {[
                { href: "#peran", label: "Peran Pengguna" },
                { href: "#layanan", label: "Layanan & Kapabilitas" },
                { href: "#alur-kerja", label: "Alur Kerja Tiket" },
                { href: "#target-sla", label: "Target SLA" },
                { href: "#bantuan", label: "Pusat Bantuan" },
              ].map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-950"
                >
                  {item.label}
                </a>
              ))}
            </nav>
            <div className="mt-3 border-t border-slate-100 pt-3">
              <Link
                href={`/login?role=${activeRole}`}
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#1E3A8A] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#172E6E]"
              >
                Masuk ke Portal {selectedRole.label}
                <ArrowRight size={16} />
              </Link>
            </div>
          </div>
        )}
      </header>

      <main>
        <Scroll3DSection preset="hero" reducedMotion={reducedMotion} className="mx-auto max-w-6xl px-4 pb-10 pt-10 sm:px-6 lg:pb-14 lg:pt-16">
          <div className="grid items-stretch gap-8 lg:grid-cols-[1.06fr_0.94fr] lg:gap-10">
            <div className="flex flex-col justify-center">
              <p className="text-xs font-semibold tracking-wide text-blue-700">
                Portal Layanan Teknologi Informasi · Jagat Satwa Nusantara
              </p>
              <h1
                className="mt-3 text-balance font-bold leading-[1.12] tracking-tight text-slate-950"
                style={{ fontSize: "clamp(2.1rem, 4vw, 3.35rem)" }}
              >
                Penanganan kendala IT yang terukur, cepat, dan transparan.
              </h1>
              <p className="mt-4 max-w-xl text-sm leading-7 text-slate-600 sm:text-base">
                Satu pintu pelaporan teknis untuk seluruh unit operasional — dari pengajuan tiket karyawan, prioritas SLA otomatis untuk IT Support, kendali eskalasi Head IT, hingga audit Superadmin.
              </p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                <Link
                  href="/login"
                  className="inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#1E3A8A] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#172E6E]"
                >
                  Masuk ke Helpdesk
                  <ArrowRight size={16} />
                </Link>
                <a
                  href="#peran"
                  className="inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-lg border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                >
                  Jelajahi Fitur per Peran
                </a>
              </div>
            </div>

            <div
              ref={heroVisualRef}
              className="group relative min-h-[240px] overflow-hidden rounded-xl border border-slate-200 bg-slate-900 will-change-transform sm:min-h-[300px] lg:min-h-[340px]"
            >
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-slate-900 via-[#1E3A8A] to-slate-900 p-8 text-white">
                <Headphones size={36} className="text-blue-200" />
                <p className="mt-3 text-center text-sm font-semibold">Pusat Operasi IT Jagat Satwa Nusantara</p>
              </div>
              <img
                src="/images/hero_helpdesk_operations_1796730211921.jpg"
                alt="Pusat operasi IT Helpdesk Jagat Satwa Nusantara"
                referrerPolicy="no-referrer"
                className="relative z-10 h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02]"
              />
            </div>
          </div>
        </Scroll3DSection>

        <Scroll3DSection preset="metrics" reducedMotion={reducedMotion} className="mx-auto max-w-6xl px-4 pb-14 sm:px-6 lg:pb-18">
          <div className="grid grid-cols-1 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
            {[
              { value: "5 Unit", desc: "Cakupan operasional terintegrasi", border: "sm:border-b sm:border-slate-200 lg:border-b-0" },
              { value: "15 Menit", desc: "Target respons insiden kritis", border: "sm:border-b sm:border-slate-200 lg:border-b-0" },
              { value: "4 Portal", desc: "Karyawan, Support, Head IT, Admin", border: "" },
              { value: "100%", desc: "Riwayat tiket & audit terekam", border: "" },
            ].map((stat, idx) => (
              <ScrollRevealItem key={stat.value} delayMs={idx * 65} direction="flip" reducedMotion={reducedMotion} className={`p-5 ${stat.border}`}>
                <p className="font-mono text-2xl font-bold text-slate-950 tabular-nums">{stat.value}</p>
                <p className="mt-1 text-xs text-slate-500">{stat.desc}</p>
              </ScrollRevealItem>
            ))}
          </div>
        </Scroll3DSection>

        <Scroll3DSection id="peran" preset="roles" reducedMotion={reducedMotion} className="border-t border-slate-200 bg-white py-14 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
              <ScrollRevealItem direction="left" reducedMotion={reducedMotion} className="max-w-2xl">
                <p className="text-xs font-semibold tracking-wide text-blue-700">Pengalaman Sesuai Peran</p>
                <h2 className="mt-2 text-balance text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
                  Ruang kerja yang relevan untuk setiap target pengguna
                </h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  Pilih peran Anda untuk melihat ringkasan alur kerja, fitur utama, dan masuk langsung ke portal yang tepat.
                </p>
              </ScrollRevealItem>

              <ScrollRevealItem direction="right" reducedMotion={reducedMotion}>
                <div
                  role="tablist"
                  aria-label="Pilih peran pengguna"
                  className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] p-1.5 sm:inline-flex sm:flex-wrap"
                >
                  {roleProfiles.map((role) => {
                    const isActive = role.key === activeRole;
                    return (
                      <button
                        key={role.key}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => setActiveRole(role.key)}
                        className={`min-h-10 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all sm:text-sm ${
                          isActive
                            ? "bg-[#1E3A8A] text-white shadow-sm"
                            : "text-slate-600 hover:bg-white hover:text-slate-950"
                        }`}
                      >
                        {role.label}
                      </button>
                    );
                  })}
                </div>
              </ScrollRevealItem>
            </div>

            <ScrollRevealItem delayMs={80} direction="flip" reducedMotion={reducedMotion} className="mt-8">
              <div
                key={selectedRole.key}
                className="animate-js-panel-enter grid gap-6 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-5 sm:p-8 lg:grid-cols-[1.15fr_0.85fr]"
              >
                <div className="flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-[#1E3A8A]">
                        <SelectedRoleIcon size={20} />
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-blue-700">Portal {selectedRole.label}</p>
                        <p className="font-mono text-xs text-slate-500">{selectedRole.portalPath}</p>
                      </div>
                    </div>

                    <h3 className="mt-5 text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">
                      {selectedRole.title}
                    </h3>
                    <p className="mt-3 text-sm leading-6 text-slate-600">{selectedRole.summary}</p>

                    <ul className="mt-6 space-y-3">
                      {selectedRole.highlights.map((item) => (
                        <li key={item} className="flex items-start gap-2.5 text-sm text-slate-700">
                          <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-blue-700" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-7 flex flex-wrap items-center gap-4 border-t border-slate-200 pt-5">
                    <Link
                      href={`/login?role=${selectedRole.key}`}
                      className="inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-lg bg-[#1E3A8A] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#172E6E]"
                    >
                      {selectedRole.primaryAction}
                      <ArrowRight size={16} />
                    </Link>
                    <span className="text-xs text-slate-500">
                      {selectedRole.quickStatLabel}: <strong className="text-slate-800">{selectedRole.quickStatValue}</strong>
                    </span>
                  </div>
                </div>

                <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5">
                  <p className="text-xs font-semibold tracking-wide text-slate-500">Alur Utama {selectedRole.label}</p>
                  <div className="space-y-3">
                    {selectedRole.workflowSteps.map((step, index) => (
                      <div
                        key={step.step}
                        className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-4 transition-transform duration-200 hover:-translate-y-0.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-slate-950">{step.step}</span>
                          <span className="font-mono text-xs font-semibold text-blue-700">0{index + 1}</span>
                        </div>
                        <p className="mt-1 text-xs leading-5 text-slate-600">{step.detail}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </ScrollRevealItem>
          </div>
        </Scroll3DSection>

        <Scroll3DSection id="layanan" preset="capabilities" reducedMotion={reducedMotion} className="border-t border-slate-200 bg-[#F8FAFC] py-14 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <ScrollRevealItem direction="left" reducedMotion={reducedMotion} className="max-w-2xl">
              <p className="text-xs font-semibold tracking-wide text-blue-700">Kapabilitas Sistem</p>
              <h2 className="mt-2 text-balance text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
                Dirancang untuk alur kerja dukungan teknis yang akuntabel
              </h2>
            </ScrollRevealItem>

            <div className="mt-8 grid gap-5 md:grid-cols-2 lg:gap-6">
              {capabilities.map((item, idx) => {
                const Icon = item.icon;
                const dir = idx === 0 ? "flip" : idx % 2 === 1 ? "left" : "right";
                return (
                  <ScrollRevealItem
                    key={item.number}
                    delayMs={idx * 85}
                    direction={dir}
                    reducedMotion={reducedMotion}
                    className={idx === 0 ? "md:col-span-2" : ""}
                  >
                    <div className="h-full rounded-xl border border-slate-200 bg-white p-6 transition-transform duration-300 ease-out hover:-translate-y-1">
                      <div className="flex items-center justify-between gap-3">
                        <p className="font-mono text-xs font-semibold text-blue-700">{item.number}</p>
                        <Icon size={18} className="text-slate-400" />
                      </div>
                      <h3 className="mt-3 text-lg font-bold text-slate-950">{item.title}</h3>
                      <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">{item.description}</p>
                    </div>
                  </ScrollRevealItem>
                );
              })}
            </div>
          </div>
        </Scroll3DSection>

        <Scroll3DSection id="alur-kerja" preset="workflow" reducedMotion={reducedMotion} className="border-t border-slate-200 bg-white py-14 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <ScrollRevealItem direction="left" reducedMotion={reducedMotion}>
              <p className="text-xs font-semibold tracking-wide text-blue-700">Alur Penanganan</p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
                Dari pelaporan hingga konfirmasi penyelesaian
              </h2>
            </ScrollRevealItem>

            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {workflowSteps.map((step, idx) => (
                <ScrollRevealItem key={step.num} delayMs={idx * 90} direction={idx % 2 === 0 ? "left" : "right"} reducedMotion={reducedMotion}>
                  <div className="h-full rounded-xl border border-slate-200 bg-[#F8FAFC] p-6 transition-transform duration-300 ease-out hover:-translate-y-1">
                    <p className="font-mono text-xs font-semibold text-blue-700">{step.num}</p>
                    <h3 className="mt-2 text-sm font-bold text-slate-950">{step.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-600">{step.desc}</p>
                  </div>
                </ScrollRevealItem>
              ))}
            </div>
          </div>
        </Scroll3DSection>

        <Scroll3DSection id="target-sla" preset="sla" reducedMotion={reducedMotion} className="border-t border-slate-200 bg-[#F8FAFC] py-14 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <ScrollRevealItem direction="up" reducedMotion={reducedMotion}>
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                <div>
                  <p className="text-xs font-semibold tracking-wide text-blue-700">Service Level Agreement</p>
                  <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-950">
                    Komitmen waktu respons dan penyelesaian
                  </h2>
                </div>
                <p className="text-xs text-slate-500">Berlaku otomatis saat tiket dibuat</p>
              </div>
            </ScrollRevealItem>

            <div className="mt-8 grid gap-3 md:hidden">
              {slaTargets.map((row, idx) => (
                <ScrollRevealItem key={row.priority} delayMs={idx * 75} direction="flip" reducedMotion={reducedMotion}>
                  <div className="rounded-xl border border-slate-200 bg-white p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-950">{row.priority}</span>
                      <span className={`font-mono text-xs font-semibold tabular-nums ${row.tone}`}>
                        Respons {row.response}
                      </span>
                    </div>
                    <p className="mt-2 font-mono text-xs text-slate-700 tabular-nums">
                      Target Penyelesaian: {row.resolution}
                    </p>
                    <p className="mt-1.5 text-xs leading-5 text-slate-600">{row.scope}</p>
                  </div>
                </ScrollRevealItem>
              ))}
            </div>

            <ScrollRevealItem delayMs={100} direction="flip" reducedMotion={reducedMotion} className="mt-8 hidden md:block">
              <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="px-5 py-3.5">Prioritas</th>
                      <th className="px-5 py-3.5">Target Respons</th>
                      <th className="px-5 py-3.5">Target Penyelesaian</th>
                      <th className="px-5 py-3.5">Cakupan Dampak</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {slaTargets.map((row) => (
                      <tr key={row.priority} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3.5 font-semibold text-slate-950">{row.priority}</td>
                        <td className="px-5 py-3.5 font-mono text-xs text-slate-700 tabular-nums">{row.response}</td>
                        <td className="px-5 py-3.5 font-mono text-xs text-slate-700 tabular-nums">{row.resolution}</td>
                        <td className="px-5 py-3.5 text-slate-600">{row.scope}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </ScrollRevealItem>
          </div>
        </Scroll3DSection>

        <Scroll3DSection id="bantuan" preset="cta" reducedMotion={reducedMotion} className="border-t border-slate-200 bg-white py-14">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <ScrollRevealItem direction="flip" reducedMotion={reducedMotion}>
              <div className="flex flex-col items-start justify-between gap-6 rounded-2xl bg-[#0F172A] p-6 text-white sm:p-10 md:flex-row md:items-center">
                <div className="max-w-xl">
                  <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
                    Butuh bantuan teknis atau lupa kata sandi?
                  </h2>
                  <p className="mt-2 text-sm leading-6 text-slate-300">
                    Masuk menggunakan akun terdaftar Anda atau gunakan pemulihan mandiri di halaman login.
                  </p>
                </div>
                <Link
                  href={`/login?role=${activeRole}`}
                  className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-white px-5 text-sm font-semibold text-slate-950 transition-colors hover:bg-slate-100"
                >
                  Buka Halaman Masuk
                  <ArrowRight size={16} />
                </Link>
              </div>
            </ScrollRevealItem>
          </div>
        </Scroll3DSection>
      </main>

      <footer className="border-t border-slate-200 bg-white py-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 text-center text-xs text-slate-500 sm:flex-row sm:px-6 sm:text-left">
          <span>© {new Date().getFullYear()} Jagat Satwa Nusantara · IT Helpdesk</span>
          <span>Portal Internal Karyawan &amp; Operasional IT</span>
        </div>
      </footer>
    </div>
  );
}
