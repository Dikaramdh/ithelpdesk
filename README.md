# IT Helpdesk Jagat Satwa Nusantara

Monorepo dengan dua aplikasi yang dapat dikembangkan dan di-deploy secara terpisah:

- `web/`: Next.js App Router, TypeScript, Tailwind CSS.
- `api/`: Express.js, TypeScript, Prisma, PostgreSQL.

## Prasyarat

- Node.js 20.9 atau lebih baru
- npm 10 atau lebih baru
- PostgreSQL

## Pengembangan lokal

1. Salin `.env.example` menjadi `.env` di root repository dan isi `DATABASE_URL` serta `JWT_ACCESS_SECRET`.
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

Public rewrites mengarahkan `/api/*` dan `/health` ke Express; semua path lainnya diarahkan ke Next.js. Express mempertahankan prefix `/api/v1`, sesuai URL yang dipakai frontend. Entrypoint serverless ada di `api/index.ts`; `src/server.ts` hanya untuk server lokal.

Frontend memanggil API melalui URL relatif seperti `/api/v1/auth/me`. Semua pemanggilan antar aplikasi yang ditemukan berasal dari browser dan melewati public rewrite; tidak ada pemanggilan server-to-server, sehingga tidak diperlukan service binding. Jangan isi `NEXT_PUBLIC_API_URL` atau `API_URL` di Vercel. `API_URL` hanya untuk proxy development biasa, bukan binding.

Atur environment variable di Vercel Project untuk environment yang digunakan:

- `DATABASE_URL`: URL PostgreSQL untuk environment tersebut
- `JWT_ACCESS_SECRET`: secret acak minimal 32 karakter
- `JWT_ISSUER`: issuer JWT, misalnya `jagat-satwa-helpdesk-api`
- `FRONTEND_URL`: origin deployment frontend yang diizinkan

Migrasi database dijalankan sebagai langkah deployment terkontrol sebelum merilis backend, bukan dari serverless function. Jalankan `npm run db:deploy` dengan `DATABASE_URL` production. Dokumentasi fitur multi-service Vercel: https://vercel.com/docs/services.

## Pemeriksaan

```bash
npm run typecheck
npm run lint
npm run build
```

Schema Prisma dan migration berada di `api/prisma`. Seeder tersedia melalui `npm run db:seed`.
