# مجلد البيانات

## الملف المطلوب

```
data/sistani_rag_dataset.json
```

يُقرأ هذا الملف **على الخادم فقط** (Node.js runtime) ويُبنى منه فهرس بحث BM25 داخل الذاكرة مرة واحدة
لكل عملية تشغيل، ويُعاد بناؤه تلقائياً إذا تغيّر وقت تعديل الملف.

## الصيغة المقبولة

مصفوفة مباشرة من السجلات، أو غلاف مثل `{ "items": [ ... ] }` / `{ "data": [ ... ] }`.

### سجل استفتاء (`source_type: "qa"`)

```json
{
  "id": "qa-0001",
  "source_type": "qa",
  "topic": "الطهارة / التيمّم",
  "question": "…نص السؤال…",
  "answer": "…نص الجواب…",
  "raw_text": "…النص الكامل كما نُشر…",
  "url": "https://www.sistani.org/arabic/qa/…"
}
```

### سجل كتاب فتوائي (`source_type: "fatwa_book"`)

```json
{
  "id": "book-0001",
  "source_type": "fatwa_book",
  "book_id": "manhaj",
  "book_title": "منهاج الصالحين",
  "chapter_title": "كتاب الطهارة — أحكام التيمّم",
  "raw_text": "…النص الحرفي للفقرة…",
  "url": "https://www.sistani.org/arabic/book/…"
}
```

## ملاحظات

- الحقول `raw_text` / `question` / `answer` تُعرض للمستخدم **حرفياً دون أي تلخيص أو تعديل**.
- التطبيع العربي (أ/إ/آ/ا، ة/ه، ى/ي، إزالة التشكيل، ضغط الحروف المكررة) يُستخدم في **الفهرسة والمطابقة فقط**.
- إذا لم يوجد الملف الحقيقي، يستخدم التطبيق `data/sistani_rag_dataset.sample.json` (بيانات توضيحية
  موسومة بوضوح بأنها ليست فتاوى) وتظهر لافتة تحذيرية في الواجهة.
- ملف `sistani_rag_dataset.sample.json` مُولَّد من `scripts/make_sample_dataset.mjs`.
