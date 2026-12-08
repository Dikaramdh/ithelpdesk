# IT Helpdesk Jagat Satwa Nusantara

Monorepo dengan dua aplikasi yang dapat dikembangkan dan di-deploy secara terpisah:

- `web/`: Next.js App Router, TypeScript, Tailwind CSS.
- `api/`: Express.js, TypeScript, Prisma, PostgreSQL.

## Prasyarat

- Node.js 20.9 atau lebih baru
- npm 10 atau lebih baru
- PostgreSQL

## Pengembangan lokal

1. Salin `.env.example` menjadi `.env` di root repository dan isi `DATABASE_URL`, `JWT_ACCESS_SECRET`, serta tiga kredensial Cloudinary jika menggunakan upload lampiran.
2. Instal dependensi dari root:

   ```bash
   npm install
   ```

3. Generate Prisma Client dan terapkan migration yang tersedia:

   ```bash
   npm run db:generate
   npm run db:migrate
   ```

4. Jalankan aplikasi:

   ```bash
   npm run dev
   ```

Frontend tersedia di http://localhost:3000 dan API di http://localhost:4000. Saat menjalankan `npm run dev`, Next.js mem-proxy request `/api/*` ke Express memakai `API_URL` dari `.env` (default lokal `http://localhost:4000`). Pada deploy Vercel, routing ditangani oleh Vercel Services, bukan oleh rewrite Next.js.

Perintah terpisah: `npm run dev:web` dan `npm run dev:api`.
Untuk menguji konfigurasi service dan routing seperti di Vercel, jalankan `npx vercel dev --local` dari root repository.

## Prisma migrations

`npm run db:migrate` menjalankan `prisma migrate dev` untuk development. Saat schema berubah, buat migration baru dengan nama yang menjelaskan perubahan:

```bash
npm run db:migrate --workspace @jagat-satwa/api -- --name add_ticket_field
```

Perintah tersebut membuat folder migration baru di `api/prisma/migrations` dan menerapkannya ke database pada `DATABASE_URL`. Commit perubahan schema dan folder migration tersebut bersama-sama.

Untuk production, gunakan `npm run db:deploy`. Perintah ini hanya menerapkan migration yang sudah tersimpan di repository; ia tidak membuat migration baru. Jalankan sekali dari CI/CD sebelum merilis backend, dengan `DATABASE_URL` environment production. Jangan menjalankan `migrate dev` atau `db push` ke database production, dan jangan menjalankan migration dari setiap serverless function.

## Deploy ke Vercel Services

Buat **satu Vercel Project** dengan root directory repository (folder yang berisi `vercel.json`). File tersebut mendefinisikan dua service yang dibangun terpisah:

- `api`: framework Express, source di `api/`.
- `web`: framework Next.js, source di `web/`.

Public rewrites mengarahkan `/api/baru` beserta seluruh subpath-nya, dan `/health`, ke Express; semua path frontend lainnya diarahkan ke Next.js di `/`. API Express menggunakan `/api/baru` sebagai base path. Entrypoint serverless ada di `api/index.ts`; `src/server.ts` hanya untuk server lokal.

Gunakan `/health` untuk memeriksa apakah API hidup dan `/api/baru/health` untuk memeriksa kesiapan API sekaligus koneksi database. Endpoint readiness mengembalikan HTTP 200 jika query database berhasil dan HTTP 503 jika database tidak dapat dijangkau.

Frontend tetap berjalan di `/` dan memanggil API melalui URL relatif seperti `/api/baru/auth/me`. Semua pemanggilan antar aplikasi yang ditemukan berasal dari browser dan melewati public rewrite; tidak ada pemanggilan server-to-server, sehingga tidak diperlukan service binding. Jangan isi `NEXT_PUBLIC_API_URL` atau `API_URL` di Vercel. `API_URL` hanya untuk proxy development biasa, bukan binding.

Atur environment variable di Vercel Project untuk environment yang digunakan:

- `DATABASE_URL`: URL PostgreSQL untuk environment tersebut
- `JWT_ACCESS_SECRET`: secret acak minimal 32 karakter
- `JWT_ISSUER`: issuer JWT, misalnya `jagat-satwa-helpdesk-api`
- `FRONTEND_URL`: origin deployment frontend yang diizinkan
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`: kredensial Cloudinary; tambahkan di environment service `api` dan jangan gunakan prefix `NEXT_PUBLIC_`

Migrasi database dijalankan sebagai langkah deployment terkontrol sebelum merilis backend, bukan dari serverless function. Jalankan `npm run db:deploy` dengan `DATABASE_URL` production. Dokumentasi fitur multi-service Vercel: https://vercel.com/docs/services.

## Upload lampiran Cloudinary

Isi `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, dan `CLOUDINARY_API_SECRET` dari Cloudinary Console di `.env` lokal dan environment service `api` pada Vercel. Jangan commit nilai kredensial atau mengekspos API secret ke frontend. Ketiga variabel boleh kosong saat pengembangan fitur lain, tetapi upload akan mengembalikan error konfigurasi sampai nilainya diisi.

Lampiran memakai delivery type `authenticated`; API hanya menerbitkan signed download URL setelah memeriksa autentikasi dan akses ke tiket. URL berlaku 5 menit. File maksimum 10 MB per file, dengan format JPG/JPEG, PNG, WebP, PDF, TXT, CSV, DOC/DOCX, dan XLS/XLSX. Browser mengunggah langsung ke Cloudinary agar file tidak melewati batas ukuran request Vercel Functions; API hanya menandatangani upload dan menyimpan metadata.

Schema `TicketAttachment` memiliki migration tambahan untuk metadata resource type dan format Cloudinary. Terapkan migration ke database development yang aktif dengan `npm run db:migrate`, atau deploy migration tersimpan ke production dengan `npm run db:deploy`.

## Pemeriksaan

```bash
npm run typecheck
npm run lint
npm run build
```

Schema Prisma dan migration berada di `api/prisma`. Seeder tersedia melalui `npm run db:seed`.
