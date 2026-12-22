# موقع تاتكو (مؤسسة الطبيعة العربية)

موقع ثابت بالعربية والإنجليزية مبني بـ Astro وthree.js.

- `source`: ملفات الموقع. كل تعديل عليه يبني الموقع وينشره تلقائيًا.
- `master`: الموقع المبني الذي تعرضه GitHub Pages. لا تعدّل فيه يدويًا.

## المحتوى
كل النصوص والمنتجات والمشاريع والأسئلة في `src/content/site.json`، والصور في `public/uploads`. لوحة التحكم في مجلد `admin` وخطوات تشغيلها في `admin/README.md`.

## التشغيل
```
npm install
npm run dev
npm run build
```
`node scripts/media.mjs` يعيد إنشاء صور الواجهة وملف الكتالوج PDF بعد تغيير المنتجات (يحتاج puppeteer-core وChrome).

## قبل التسليم للعميل
- غيّر `site` في `astro.config.mjs` إلى الدومين الرسمي.
- غيّر `demo` في `site.json` إلى `false` حتى يظهر الموقع في محركات البحث.
