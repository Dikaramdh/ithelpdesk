import bcrypt from "bcryptjs";
import { PrismaClient, TicketPriority, TicketStatus, UserStatus } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash("kudacukey221", 12);

  const departments = await Promise.all([
    prisma.department.upsert({ where: { code: "DAT" }, update: { name: "Dunia Air Tawar" }, create: { code: "DAT", name: "Dunia Air Tawar" } }),
    prisma.department.upsert({ where: { code: "MSI" }, update: { name: "Museum Serangga" }, create: { code: "MSI", name: "Museum Serangga" } }),
    prisma.department.upsert({ where: { code: "MSK" }, update: { name: "Museum Komodo" }, create: { code: "MSK", name: "Museum Komodo" } }),
    prisma.department.upsert({ where: { code: "TB" }, update: { name: "Taman Burung" }, create: { code: "TB", name: "Taman Burung" } }),
    prisma.department.upsert({ where: { code: "FH" }, update: { name: "Farm House" }, create: { code: "FH", name: "Farm House" } }),
  ]);
  const departmentByCode = Object.fromEntries(departments.map((department) => [department.code, department]));

  // Migrasi aman untuk data seed lama yang masih memakai IT/HR/OPS.
  for (const legacyCode of ["IT", "HR", "OPS"]) {
    const legacyDepartment = await prisma.department.findUnique({ where: { code: legacyCode } });
    if (!legacyDepartment) continue;
    await prisma.user.updateMany({ where: { departmentId: legacyDepartment.id }, data: { departmentId: departmentByCode.DAT.id } });
    await prisma.ticket.updateMany({ where: { departmentId: legacyDepartment.id }, data: { departmentId: departmentByCode.DAT.id } });
    await prisma.asset.updateMany({ where: { departmentId: legacyDepartment.id }, data: { departmentId: departmentByCode.DAT.id } });
    await prisma.department.delete({ where: { id: legacyDepartment.id } });
  }

  const roleData = [
    ["EMPLOYEE", "Karyawan"],
    ["IT_SUPPORT", "IT Support"],
    ["HEAD_IT", "Head IT"],
    ["SUPERADMIN", "Superadmin"],
  ] as const;
  const roles = await Promise.all(roleData.map(([code, name]) =>
    prisma.role.upsert({ where: { code }, update: { name }, create: { code, name } }),
  ));
  const roleByCode = Object.fromEntries(roles.map((role) => [role.code, role]));

  const users = [
    ["EMP-0001", "Budi Santoso", "budi.santoso@jagatsatwa.id", "EMPLOYEE", "DAT"],
    ["EMP-0002", "Siti Rahma", "siti.rahma@jagatsatwa.id", "EMPLOYEE", "MSI"],
    ["EMP-0003", "Andi Pratama", "andi.pratama@jagatsatwa.id", "EMPLOYEE", "MSK"],
    ["ITS-0001", "Rina Kurnia", "rina.kurnia@jagatsatwa.id", "IT_SUPPORT", "DAT"],
    ["ITS-0002", "Dewa Wijaya", "dewa.wijaya@jagatsatwa.id", "IT_SUPPORT", "DAT"],
    ["HIT-0001", "Maya Lestari", "maya.lestari@jagatsatwa.id", "HEAD_IT", "DAT"],
    ["ADM-0001", "Admin Sistem", "admin@jagatsatwa.id", "SUPERADMIN", "DAT"],
  ] as const;
  const createdUsers = [];
  for (const [employeeNumber, name, email, roleCode, departmentCode] of users) {
    createdUsers.push(await prisma.user.upsert({
      where: { email },
      update: { name, passwordHash, status: UserStatus.ACTIVE, roleId: roleByCode[roleCode].id, departmentId: departmentByCode[departmentCode].id },
      create: { employeeNumber, name, email, passwordHash, status: UserStatus.ACTIVE, roleId: roleByCode[roleCode].id, departmentId: departmentByCode[departmentCode].id },
    }));
  }
  const userByEmail = Object.fromEntries(createdUsers.map((user) => [user.email, user]));

  const categories = await Promise.all([
    ["HARDWARE", "Hardware"], ["SOFTWARE", "Software"], ["NETWORK", "Jaringan"], ["ACCESS", "Akses & Akun"], ["OTHER", "Lainnya"],
  ].map(([code, name]) => prisma.ticketCategory.upsert({ where: { code }, update: { name }, create: { code, name } })));
  const categoryByCode = Object.fromEntries(categories.map((category) => [category.code, category]));

  for (const [priority, name, responseMinutes, resolutionMinutes] of [
    [TicketPriority.LOW, "SLA Rendah", 480, 2880],
    [TicketPriority.MEDIUM, "SLA Sedang", 240, 1440],
    [TicketPriority.HIGH, "SLA Tinggi", 60, 480],
    [TicketPriority.CRITICAL, "SLA Kritis", 15, 120],
  ] as const) {
    const existingSla = await prisma.sLAConfiguration.findFirst({ where: { priority, categoryId: null } });
    if (existingSla) {
      await prisma.sLAConfiguration.update({
        where: { id: existingSla.id },
        data: { name, responseMinutes, resolutionMinutes, isActive: true },
      });
    } else {
      await prisma.sLAConfiguration.create({
        data: { name, priority, responseMinutes, resolutionMinutes },
      });
    }
  }

  await prisma.ticketNumberSequence.upsert({ where: { id: 1 }, update: {}, create: { id: 1, nextValue: 7 } });

  const ticketData = [
    ["JSN-2026-000001", "Laptop tidak dapat menyala", "Laptop kantor tidak merespons saat tombol power ditekan.", TicketPriority.HIGH, TicketStatus.OPEN, "budi.santoso@jagatsatwa.id", "rina.kurnia@jagatsatwa.id", "HARDWARE"],
    ["JSN-2026-000002", "Permintaan akses aplikasi absensi", "Mohon dibuatkan akses ke aplikasi absensi untuk anggota baru.", TicketPriority.MEDIUM, TicketStatus.IN_PROGRESS, "siti.rahma@jagatsatwa.id", "dewa.wijaya@jagatsatwa.id", "ACCESS"],
    ["JSN-2026-000003", "Internet kantor lambat", "Koneksi internet di area operasional sangat lambat sejak pagi.", TicketPriority.HIGH, TicketStatus.OPEN, "andi.pratama@jagatsatwa.id", null, "NETWORK"],
    ["JSN-2026-000004", "Instalasi aplikasi desain", "Membutuhkan instalasi aplikasi desain pada workstation tim komunikasi.", TicketPriority.LOW, TicketStatus.RESOLVED, "budi.santoso@jagatsatwa.id", "rina.kurnia@jagatsatwa.id", "SOFTWARE"],
    ["JSN-2026-000005", "Printer tidak mencetak", "Printer lantai dua menghasilkan kertas kosong.", TicketPriority.MEDIUM, TicketStatus.PENDING, "siti.rahma@jagatsatwa.id", "dewa.wijaya@jagatsatwa.id", "HARDWARE"],
    ["JSN-2026-000006", "Permintaan monitor tambahan", "Permintaan monitor tambahan untuk pekerjaan monitoring dashboard.", TicketPriority.LOW, TicketStatus.CLOSED, "andi.pratama@jagatsatwa.id", "maya.lestari@jagatsatwa.id", "OTHER"],
  ] as const;
  for (const [ticketNumber, title, description, priority, status, requesterEmail, assigneeEmail, categoryCode] of ticketData) {
    const ticket = await prisma.ticket.upsert({
      where: { ticketNumber },
      update: { title, description, priority, status, assigneeId: assigneeEmail ? userByEmail[assigneeEmail].id : null, categoryId: categoryByCode[categoryCode].id },
      create: { ticketNumber, title, description, priority, status, requesterId: userByEmail[requesterEmail].id, assigneeId: assigneeEmail ? userByEmail[assigneeEmail].id : undefined, departmentId: departmentByCode.DAT.id, categoryId: categoryByCode[categoryCode].id },
    });
    if (assigneeEmail) {
      await prisma.ticketAssignment.createMany({ data: [{ ticketId: ticket.id, assigneeId: userByEmail[assigneeEmail].id, assignedById: userByEmail["admin@jagatsatwa.id"].id }], skipDuplicates: true });
    }
  }

  const knowledgeCategories = [
    ["Panduan Dasar", "Panduan umum akun, email, dan aplikasi internal."],
    ["Jaringan & VPN", "Panduan koneksi Wi-Fi operasional dan VPN."],
    ["Perangkat Keras", "Troubleshooting laptop, printer, dan perangkat pendukung."],
  ] as const;
  const knowledgeCategory = await prisma.knowledgeCategory.upsert({ where: { name: knowledgeCategories[0][0] }, update: { description: knowledgeCategories[0][1] }, create: { name: knowledgeCategories[0][0], description: knowledgeCategories[0][1] } });
  for (const [name, description] of knowledgeCategories.slice(1)) {
    await prisma.knowledgeCategory.upsert({ where: { name }, update: { description }, create: { name, description } });
  }
  const article = await prisma.knowledgeArticle.upsert({
    where: { slug: "panduan-reset-password-akun" },
    update: { summary: "Langkah mandiri untuk memulihkan akses akun melalui menu Lupa Password atau pengajuan tiket akses." },
    create: {
      title: "Panduan Reset Password Akun",
      slug: "panduan-reset-password-akun",
      summary: "Langkah mandiri untuk memulihkan akses akun melalui menu Lupa Password atau pengajuan tiket akses.",
      content: "Gunakan menu Lupa Password. Jika tidak berhasil, buat tiket kategori Akses & Akun.",
      status: "PUBLISHED",
      publishedAt: new Date(),
      categoryId: knowledgeCategory.id,
      authorId: userByEmail["maya.lestari@jagatsatwa.id"].id,
    },
  });
  await prisma.knowledgeRevision.upsert({ where: { articleId_version: { articleId: article.id, version: 1 } }, update: {}, create: { articleId: article.id, editorId: userByEmail["maya.lestari@jagatsatwa.id"].id, version: 1, title: article.title, content: article.content } });

  await prisma.asset.upsert({ where: { assetTag: "AST-LAP-0001" }, update: { warrantyUntil: new Date("2027-08-15") }, create: { assetTag: "AST-LAP-0001", name: "Laptop Dell Latitude", type: "Laptop", serialNumber: "DL-JSN-0001", status: "ASSIGNED", custodianId: userByEmail["budi.santoso@jagatsatwa.id"].id, departmentId: departmentByCode.DAT.id, location: "Dunia Air Tawar", warrantyUntil: new Date("2027-08-15") } });
  await prisma.asset.upsert({ where: { assetTag: "AST-NET-0001" }, update: { warrantyUntil: new Date("2028-02-01") }, create: { assetTag: "AST-NET-0001", name: "Router Operasional", type: "Network Device", serialNumber: "RT-JSN-0001", status: "AVAILABLE", departmentId: departmentByCode.DAT.id, location: "Dunia Air Tawar", warrantyUntil: new Date("2028-02-01") } });

  console.log(`Seed selesai: ${createdUsers.length} pengguna, ${ticketData.length} tiket, 1 artikel knowledge base, 4 SLA, dan 2 aset.`);
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(async () => { await prisma.$disconnect(); });
