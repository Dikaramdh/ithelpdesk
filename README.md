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

Frontend tersedia di http://localhost:3000 dan API di http://localhost:4000. Next.js mem-proxy request `/api/*` ke Express menggunakan `API_URL`; browser tetap berkomunikasi dengan frontend origin sehingga cookie autentikasi dapat digunakan tanpa konfigurasi cross-origin.

Perintah terpisah: `npm run dev:web` dan `npm run dev:api`.

## Prisma migrations

`npm run db:migrate` menjalankan `prisma migrate dev` untuk development. Saat schema berubah, buat migration baru dengan nama yang menjelaskan perubahan:

```bash
npm run db:migrate --workspace @jagat-satwa/api -- --name add_ticket_field
```

Perintah tersebut membuat folder migration baru di `api/prisma/migrations` dan menerapkannya ke database pada `DATABASE_URL`. Commit perubahan schema dan folder migration tersebut bersama-sama.

Untuk production, gunakan `npm run db:deploy`. Perintah ini hanya menerapkan migration yang sudah tersimpan di repository; ia tidak membuat migration baru. Jalankan sekali dari CI/CD sebelum merilis backend, dengan `DATABASE_URL` environment production. Jangan menjalankan `migrate dev` atau `db push` ke database production, dan jangan menjalankan migration dari setiap serverless function.

## Deploy ke Vercel

Buat **dua Vercel Project** dari repository yang sama. Pastikan root lockfile `package-lock.json` tetap berada di repository root.

### Frontend

- **Root Directory:** `web`
- **Framework Preset:** Next.js
- **Build Command:** `npm run build` (atau default Next.js)
- **Environment Variable:** `API_URL` = URL publik project backend, tanpa trailing slash
- **Environment Variable:** `NEXT_PUBLIC_API_URL` tidak perlu diisi; request browser menggunakan path relatif dan rewrite Next.js

### Backend

- **Root Directory:** `api`
- **Framework Preset:** Express
- **Build Command:** `npm run build`
- Entrypoint serverless ada di `api/index.ts`; jangan menjalankan `app.listen()` di entrypoint Vercel. `src/server.ts` hanya untuk menjalankan server lokal.
- Environment variables wajib:
  - `DATABASE_URL`: URL PostgreSQL produksi
  - `JWT_ACCESS_SECRET`: secret acak minimal 32 karakter; jangan gunakan nilai development
  - `JWT_ISSUER`: issuer JWT yang konsisten, misalnya `jagat-satwa-helpdesk-api`
  - `FRONTEND_URL`: origin frontend yang diizinkan, misalnya `https://helpdesk.example.com`
- `FRONTEND_URL` dapat berisi beberapa origin dipisahkan koma jika preview frontend juga perlu akses langsung.

Set variabel untuk setiap environment Vercel yang digunakan (Production, Preview, dan Development). `API_URL` frontend harus menunjuk ke deployment API yang sesuai dengan environment tersebut. Jangan menaruh secret di `NEXT_PUBLIC_*`.

Migrasi database dijalankan sebagai langkah deployment terkontrol sebelum atau saat merilis backend, bukan dari setiap serverless function. Jalankan `npm run db:deploy` dari workflow yang memiliki akses database produksi.

## Pemeriksaan

```bash
npm run typecheck
npm run lint
npm run build
```

Schema Prisma dan migration berada di `api/prisma`. Seeder tersedia melalui `npm run db:seed`.
