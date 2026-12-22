# لوحة تحكم تاتكو (TATCO)

موقع مستقل لإدارة محتوى الموقع: النصوص، والصور، والمشاريع، والخدمات، والمكاتب، والأرقام، والبريد، والروابط، وحسابات التواصل.
يعمل على **Cloudflare Workers** (مجاني)، ويحفظ التعديلات مباشرة في مستودع GitHub، ثم يعيد GitHub Actions بناء الموقع تلقائياً خلال دقيقتين تقريباً.

- الدخول المبدئي: الرمز **333**.
- من «الدخول والأمان» يمكن تغيير الرمز وعدد أرقامه (3–8)، أو التحويل إلى البريد وكلمة المرور.
- الحماية: 5 محاولات خاطئة توقف الدخول من الجهاز نفسه 15 دقيقة، و40 محاولة خاطئة في الساعة من كل الأجهزة توقف الدخول ساعة.
- الصور تُصغَّر وتُضغط تلقائياً قبل الرفع، والصورة المحذوفة تُمسح من المستودع إذا لم تعد مستخدمة.

## التشغيل لأول مرة (من لوحة Cloudflare بدون برمجة)

1. **مفتاح GitHub**: GitHub ← Settings ← Developer settings ← Fine-grained tokens ← Generate.
   - Repository access: **Only select repositories** ← `voltstore/tatco-site`.
   - Permissions: **Contents: Read and write**، و**Actions: Read** (لإظهار حالة النشر).
2. **Cloudflare**: Workers & Pages ← Create ← Worker ← سمّه `tatco-admin` ← Deploy ← Edit code.
   احذف الكود الموجود، والصق محتوى `admin/dist/worker.js` كاملاً ← Deploy.
3. **مخزن KV**: Storage & Databases ← KV ← Create ← `tatco-admin`.
   ثم Worker ← Settings ← Bindings ← Add ← KV namespace: الاسم `ADMIN_KV` واختر المخزن.
4. **المتغيرات**: Worker ← Settings ← Variables and Secrets:
   | الاسم | النوع | القيمة |
   |---|---|---|
   | `GITHUB_TOKEN` | Secret | المفتاح من الخطوة 1 |
   | `SESSION_SECRET` | Secret | نص عشوائي طويل (40 حرفاً أو أكثر) |
   | `REPO` | Text | `voltstore/tatco-site` |
   | `BRANCH` | Text | `source` |
   | `SITE_URL` | Text | `https://voltstore.github.io/tatco-site/` |
   | `DEFAULT_PIN` | Text | `333` |
5. **GitHub Actions**: المستودع ← Settings ← Actions ← General ← Workflow permissions ← **Read and write** ← Save.
6. افتح رابط الـ Worker (مثل `https://tatco-admin.اسمك.workers.dev`) وادخل بالرمز 333، ثم غيّره من «الدخول والأمان».

> لربط اللوحة بدومين خاص (مثل `admin.tatco1.com`): Worker ← Settings ← Domains & Routes.

## بعد تعديل حقول الموقع
إذا أضفت حقولاً جديدة في `.pages.yml`، شغّل `node admin/build.mjs` ثم الصق `admin/dist/worker.js` الجديد في Cloudflare.
