# قراءة المخططات بالذكاء الاصطناعي

خدمة صغيرة على Cloudflare تستقبل صورة المخطط من صفحة «احسب من مخططك»، وتطلب من نموذج ذكاء اصطناعي قراءة أطوال الجدران والفتحات. حساب البلك والإسمنت يتم داخل الموقع بمعادلة ثابتة.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/voltstore/tatco-site/tree/source/planner)

1. أنشئ مفتاحًا من https://aistudio.google.com/apikey
2. اضغط زر النشر، وضع المفتاح في خانة `GEMINI_API_KEY`.
3. انسخ رابط الخدمة (ينتهي بـ workers.dev) إلى `src/content/planner.json` في خانة `url`.

- المفتاح يبقى سرًا في Cloudflare ولا يظهر في الموقع.
- الخدمة تقبل الطلبات من المواقع المذكورة في `ALLOWED_ORIGINS` فقط، وبحد 6 قراءات في الدقيقة لكل زائر.
- لاستخدام Claude بدل Gemini، احذف `GEMINI_API_KEY` وأضف `ANTHROPIC_API_KEY`.
