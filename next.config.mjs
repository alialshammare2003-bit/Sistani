/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // ملف البيانات يُقرأ من نظام الملفات على الخادم فقط (لا يُحمَّل إلى المتصفح).
  // لا توجد أي أسرار أو مفاتيح في كود الواجهة: GEMINI_API_KEY يُستخدم في app/api/rag فقط.
};

export default nextConfig;
