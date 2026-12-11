-- Seed data IT Helpdesk Jagat Satwa Nusantara.
-- Jalankan setelah migration selesai. File ini aman dijalankan ulang.
-- Password seluruh akun: kudacukey221

BEGIN;

-- IDs dibuat tetap supaya relasi dapat dipakai tanpa lookup manual.
INSERT INTO "Role" ("id", "code", "name", "updatedAt") VALUES
  ('00000000-0000-0000-0000-000000000001', 'EMPLOYEE', 'Karyawan', now()),
  ('00000000-0000-0000-0000-000000000002', 'IT_SUPPORT', 'IT Support', now()),
  ('00000000-0000-0000-0000-000000000003', 'HEAD_IT', 'Head IT', now()),
  ('00000000-0000-0000-0000-000000000004', 'SUPERADMIN', 'Superadmin', now())
ON CONFLICT ("code") DO UPDATE SET "name" = EXCLUDED."name", "updatedAt" = now();

INSERT INTO "Department" ("id", "code", "name", "updatedAt") VALUES
  ('10000000-0000-0000-0000-000000000001', 'DAT', 'Dunia Air Tawar', now()),
  ('10000000-0000-0000-0000-000000000002', 'MSI', 'Museum Serangga', now()),
  ('10000000-0000-0000-0000-000000000003', 'MSK', 'Museum Komodo', now()),
  ('10000000-0000-0000-0000-000000000004', 'TB', 'Taman Burung', now()),
  ('10000000-0000-0000-0000-000000000005', 'FH', 'Farm House', now())
ON CONFLICT ("code") DO UPDATE SET "name" = EXCLUDED."name", "updatedAt" = now();

-- Pembersihan data departemen lama dari seed sebelumnya.
UPDATE "User" SET "departmentId" = '10000000-0000-0000-0000-000000000001'
WHERE "departmentId" IN (SELECT "id" FROM "Department" WHERE "code" IN ('IT', 'HR', 'OPS'));
UPDATE "Ticket" SET "departmentId" = '10000000-0000-0000-0000-000000000001'
WHERE "departmentId" IN (SELECT "id" FROM "Department" WHERE "code" IN ('IT', 'HR', 'OPS'));
UPDATE "Asset" SET "departmentId" = '10000000-0000-0000-0000-000000000001'
WHERE "departmentId" IN (SELECT "id" FROM "Department" WHERE "code" IN ('IT', 'HR', 'OPS'));
DELETE FROM "Department" WHERE "code" IN ('IT', 'HR', 'OPS');

INSERT INTO "User" ("id", "employeeNumber", "name", "email", "passwordHash", "status", "roleId", "departmentId", "updatedAt") VALUES
  ('20000000-0000-0000-0000-000000000001', 'EMP-0001', 'Budi Santoso', 'budi.santoso@jagatsatwa.id', '$2a$12$mXDBonpT3jgiDRmG6vRTHe8shmTAG9YaUKwR8jY0PTe3BsQrwgdci', 'ACTIVE', '00000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', now()),
  ('20000000-0000-0000-0000-000000000002', 'EMP-0002', 'Siti Rahma', 'siti.rahma@jagatsatwa.id', '$2a$12$mXDBonpT3jgiDRmG6vRTHe8shmTAG9YaUKwR8jY0PTe3BsQrwgdci', 'ACTIVE', '00000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002', now()),
  ('20000000-0000-0000-0000-000000000003', 'EMP-0003', 'Andi Pratama', 'andi.pratama@jagatsatwa.id', '$2a$12$mXDBonpT3jgiDRmG6vRTHe8shmTAG9YaUKwR8jY0PTe3BsQrwgdci', 'ACTIVE', '00000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000003', now()),
  ('20000000-0000-0000-0000-000000000004', 'ITS-0001', 'Rina Kurnia', 'rina.kurnia@jagatsatwa.id', '$2a$12$mXDBonpT3jgiDRmG6vRTHe8shmTAG9YaUKwR8jY0PTe3BsQrwgdci', 'ACTIVE', '00000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', now()),
  ('20000000-0000-0000-0000-000000000005', 'ITS-0002', 'Dewa Wijaya', 'dewa.wijaya@jagatsatwa.id', '$2a$12$mXDBonpT3jgiDRmG6vRTHe8shmTAG9YaUKwR8jY0PTe3BsQrwgdci', 'ACTIVE', '00000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', now()),
  ('20000000-0000-0000-0000-000000000006', 'HIT-0001', 'Maya Lestari', 'maya.lestari@jagatsatwa.id', '$2a$12$mXDBonpT3jgiDRmG6vRTHe8shmTAG9YaUKwR8jY0PTe3BsQrwgdci', 'ACTIVE', '00000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000001', now()),
  ('20000000-0000-0000-0000-000000000007', 'ADM-0001', 'Admin Sistem', 'admin@jagatsatwa.id', '$2a$12$mXDBonpT3jgiDRmG6vRTHe8shmTAG9YaUKwR8jY0PTe3BsQrwgdci', 'ACTIVE', '00000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000001', now())
ON CONFLICT ("email") DO UPDATE SET
  "name" = EXCLUDED."name", "passwordHash" = EXCLUDED."passwordHash", "status" = EXCLUDED."status",
  "roleId" = EXCLUDED."roleId", "departmentId" = EXCLUDED."departmentId", "updatedAt" = now();

INSERT INTO "TicketCategory" ("id", "code", "name", "updatedAt") VALUES
  ('30000000-0000-0000-0000-000000000001', 'HARDWARE', 'Hardware', now()),
  ('30000000-0000-0000-0000-000000000002', 'SOFTWARE', 'Software', now()),
  ('30000000-0000-0000-0000-000000000003', 'NETWORK', 'Jaringan', now()),
  ('30000000-0000-0000-0000-000000000004', 'ACCESS', 'Akses & Akun', now()),
  ('30000000-0000-0000-0000-000000000005', 'OTHER', 'Lainnya', now())
ON CONFLICT ("code") DO UPDATE SET "name" = EXCLUDED."name", "updatedAt" = now();

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "SLAConfiguration" WHERE "priority" = 'LOW' AND "categoryId" IS NULL) THEN
    UPDATE "SLAConfiguration" SET "name" = 'SLA Rendah', "responseMinutes" = 480, "resolutionMinutes" = 2880, "isActive" = true, "updatedAt" = now() WHERE "priority" = 'LOW' AND "categoryId" IS NULL;
  ELSE
    INSERT INTO "SLAConfiguration" ("id", "name", "priority", "responseMinutes", "resolutionMinutes", "updatedAt") VALUES ('40000000-0000-0000-0000-000000000001', 'SLA Rendah', 'LOW', 480, 2880, now());
  END IF;
  IF EXISTS (SELECT 1 FROM "SLAConfiguration" WHERE "priority" = 'MEDIUM' AND "categoryId" IS NULL) THEN
    UPDATE "SLAConfiguration" SET "name" = 'SLA Sedang', "responseMinutes" = 240, "resolutionMinutes" = 1440, "isActive" = true, "updatedAt" = now() WHERE "priority" = 'MEDIUM' AND "categoryId" IS NULL;
  ELSE
    INSERT INTO "SLAConfiguration" ("id", "name", "priority", "responseMinutes", "resolutionMinutes", "updatedAt") VALUES ('40000000-0000-0000-0000-000000000002', 'SLA Sedang', 'MEDIUM', 240, 1440, now());
  END IF;
  IF EXISTS (SELECT 1 FROM "SLAConfiguration" WHERE "priority" = 'HIGH' AND "categoryId" IS NULL) THEN
    UPDATE "SLAConfiguration" SET "name" = 'SLA Tinggi', "responseMinutes" = 60, "resolutionMinutes" = 480, "isActive" = true, "updatedAt" = now() WHERE "priority" = 'HIGH' AND "categoryId" IS NULL;
  ELSE
    INSERT INTO "SLAConfiguration" ("id", "name", "priority", "responseMinutes", "resolutionMinutes", "updatedAt") VALUES ('40000000-0000-0000-0000-000000000003', 'SLA Tinggi', 'HIGH', 60, 480, now());
  END IF;
  IF EXISTS (SELECT 1 FROM "SLAConfiguration" WHERE "priority" = 'CRITICAL' AND "categoryId" IS NULL) THEN
    UPDATE "SLAConfiguration" SET "name" = 'SLA Kritis', "responseMinutes" = 15, "resolutionMinutes" = 120, "isActive" = true, "updatedAt" = now() WHERE "priority" = 'CRITICAL' AND "categoryId" IS NULL;
  ELSE
    INSERT INTO "SLAConfiguration" ("id", "name", "priority", "responseMinutes", "resolutionMinutes", "updatedAt") VALUES ('40000000-0000-0000-0000-000000000004', 'SLA Kritis', 'CRITICAL', 15, 120, now());
  END IF;
END $$;

INSERT INTO "TicketNumberSequence" ("id", "nextValue", "updatedAt") VALUES (1, 7, now())
ON CONFLICT ("id") DO UPDATE SET "nextValue" = GREATEST("TicketNumberSequence"."nextValue", 7), "updatedAt" = now();

INSERT INTO "Ticket" ("id", "ticketNumber", "title", "description", "status", "priority", "requesterId", "assigneeId", "departmentId", "categoryId", "updatedAt") VALUES
  ('50000000-0000-0000-0000-000000000001', 'JSN-2026-000001', 'Laptop tidak dapat menyala', 'Laptop kantor tidak merespons saat tombol power ditekan.', 'OPEN', 'HIGH', '20000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', now()),
  ('50000000-0000-0000-0000-000000000002', 'JSN-2026-000002', 'Permintaan akses aplikasi absensi', 'Mohon dibuatkan akses ke aplikasi absensi untuk anggota baru.', 'IN_PROGRESS', 'MEDIUM', '20000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000004', now()),
  ('50000000-0000-0000-0000-000000000003', 'JSN-2026-000003', 'Internet kantor lambat', 'Koneksi internet di area operasional sangat lambat sejak pagi.', 'OPEN', 'HIGH', '20000000-0000-0000-0000-000000000003', NULL, '10000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000003', now()),
  ('50000000-0000-0000-0000-000000000004', 'JSN-2026-000004', 'Instalasi aplikasi desain', 'Membutuhkan instalasi aplikasi desain pada workstation tim komunikasi.', 'RESOLVED', 'LOW', '20000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000002', now()),
  ('50000000-0000-0000-0000-000000000005', 'JSN-2026-000005', 'Printer tidak mencetak', 'Printer lantai dua menghasilkan kertas kosong.', 'PENDING', 'MEDIUM', '20000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', now()),
  ('50000000-0000-0000-0000-000000000006', 'JSN-2026-000006', 'Permintaan monitor tambahan', 'Permintaan monitor tambahan untuk pekerjaan monitoring dashboard.', 'CLOSED', 'LOW', '20000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000006', '10000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000005', now())
ON CONFLICT ("ticketNumber") DO UPDATE SET
  "title" = EXCLUDED."title", "description" = EXCLUDED."description", "status" = EXCLUDED."status", "priority" = EXCLUDED."priority",
  "assigneeId" = EXCLUDED."assigneeId", "categoryId" = EXCLUDED."categoryId", "updatedAt" = now();

INSERT INTO "TicketAssignment" ("id", "ticketId", "assigneeId", "assignedById")
SELECT v.id::uuid, v.ticket_id::uuid, v.assignee_id::uuid, '20000000-0000-0000-0000-000000000007'::uuid
FROM (VALUES
  ('60000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000004'),
  ('60000000-0000-0000-0000-000000000002', '50000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000005'),
  ('60000000-0000-0000-0000-000000000004', '50000000-0000-0000-0000-000000000004', '20000000-0000-0000-0000-000000000004'),
  ('60000000-0000-0000-0000-000000000005', '50000000-0000-0000-0000-000000000005', '20000000-0000-0000-0000-000000000005'),
  ('60000000-0000-0000-0000-000000000006', '50000000-0000-0000-0000-000000000006', '20000000-0000-0000-0000-000000000006')
) AS v(id, ticket_id, assignee_id)
WHERE NOT EXISTS (SELECT 1 FROM "TicketAssignment" a WHERE a."ticketId" = v.ticket_id::uuid AND a."assigneeId" = v.assignee_id::uuid);

INSERT INTO "KnowledgeCategory" ("id", "name", "description") VALUES
  ('70000000-0000-0000-0000-000000000001', 'Panduan Dasar', 'Panduan umum untuk pengguna layanan IT.'),
  ('70000000-0000-0000-0000-000000000004', 'Jaringan & VPN', 'Panduan koneksi Wi-Fi operasional dan VPN.'),
  ('70000000-0000-0000-0000-000000000005', 'Perangkat Keras', 'Troubleshooting laptop, printer, dan perangkat pendukung.')
ON CONFLICT ("name") DO UPDATE SET "description" = EXCLUDED."description";

INSERT INTO "KnowledgeArticle" ("id", "title", "slug", "content", "status", "categoryId", "authorId", "publishedAt", "updatedAt") VALUES
  ('70000000-0000-0000-0000-000000000002', 'Panduan Reset Password Akun', 'panduan-reset-password-akun', 'Gunakan menu Lupa Password. Jika tidak berhasil, buat tiket kategori Akses & Akun.', 'PUBLISHED', '70000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000006', now(), now())
ON CONFLICT ("slug") DO UPDATE SET "title" = EXCLUDED."title", "content" = EXCLUDED."content", "status" = EXCLUDED."status", "categoryId" = EXCLUDED."categoryId", "authorId" = EXCLUDED."authorId", "publishedAt" = EXCLUDED."publishedAt", "updatedAt" = now();

INSERT INTO "KnowledgeRevision" ("id", "articleId", "editorId", "version", "title", "content") VALUES
  ('70000000-0000-0000-0000-000000000003', '70000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000006', 1, 'Panduan Reset Password Akun', 'Gunakan menu Lupa Password. Jika tidak berhasil, buat tiket kategori Akses & Akun.')
ON CONFLICT ("articleId", "version") DO NOTHING;

INSERT INTO "Asset" ("id", "assetTag", "name", "type", "serialNumber", "status", "custodianId", "departmentId", "location", "updatedAt") VALUES
  ('80000000-0000-0000-0000-000000000001', 'AST-LAP-0001', 'Laptop Dell Latitude', 'Laptop', 'DL-JSN-0001', 'ASSIGNED', '20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Dunia Air Tawar', now()),
  ('80000000-0000-0000-0000-000000000002', 'AST-NET-0001', 'Router Operasional', 'Network Device', 'RT-JSN-0001', 'AVAILABLE', NULL, '10000000-0000-0000-0000-000000000001', 'Dunia Air Tawar', now())
ON CONFLICT ("assetTag") DO UPDATE SET
  "name" = EXCLUDED."name", "type" = EXCLUDED."type", "serialNumber" = EXCLUDED."serialNumber", "status" = EXCLUDED."status",
  "custodianId" = EXCLUDED."custodianId", "departmentId" = EXCLUDED."departmentId", "location" = EXCLUDED."location", "updatedAt" = now();

COMMIT;
