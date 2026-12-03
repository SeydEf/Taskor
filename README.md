# تسکور (Taskor) — راهنمای اجرا و استقرار

سامانه یکپارچه مدیریت عملیات، پروژه‌ها، کانبان، تقویم شمسی، ظرفیت نیروها، تجهیزات و فاکتورها.

## اجرای محیط توسعه (محلی)

```bash
cp .env.example .env
# مقدار DATABASE_URL و AUTH_SECRET را در .env تنظیم کنید
npm install
npx prisma migrate dev
npm run db:seed
npm run dev
```

نام کاربری پیش‌فرض مدیر پس از Seed برابر `admin` و رمز عبور طبق `ADMIN_DEFAULT_PASSWORD` در `.env` است (پس از اولین ورود از مسیر `/settings` تغییر دهید).

## تست و بررسی کیفیت

```bash
npm test
npm run typecheck
npm run lint
npm run build
```

## استقرار پروداکشن با Docker Compose

> سرویس بر روی `127.0.0.1:${APP_PORT:-3000}` اجرا می‌شود تا Reverse Proxy یا تونل سرور شما بدون تداخل به آن متصل شود.

1. فایل تنظیمات تولید را بسازید:
   ```bash
   cp .env.production.example .env
   # مقادیر POSTGRES_PASSWORD، AUTH_SECRET و ADMIN_DEFAULT_PASSWORD را تغییر دهید
   ```
2. ساخت و اجرای سرویس‌ها (Migration و Seed اولیه به‌صورت خودکار در شروع اجرا می‌شوند):
   ```bash
   docker compose up -d --build
   ```
3. بررسی سلامت سرویس:
   ```bash
   curl -fsS http://127.0.0.1:3000/api/health
   ```

## پشتیبان‌گیری و بازیابی هماهنگ (دیتابیس + فایل‌ها)

- **تهیه بکاپ هماهنگ (مناسب برای Cron روزانه):**
  ```bash
  ./scripts/backup.sh
  ```
  خروجی شامل `db.sql.gz`، `uploads.tar.gz` و فایل کنترلی `SHA256SUMS` در `./backups/taskor-YYYYMMDD-HHMMSS` ذخیره می‌شود و بکاپ‌های قدیمی‌تر از `RETENTION_DAYS` (پیش‌فرض ۱۴ روز) پاک می‌شوند.

- **بازیابی هماهنگ:**
  ```bash
  ./scripts/restore.sh ./backups/taskor-YYYYMMDD-HHMMSS
  ```
