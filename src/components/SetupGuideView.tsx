import { ArrowLeft, Check, Info, ShieldAlert } from "lucide-react";
import type { PluginSettings } from "../utils/pluginCore";
import { VALENCED_PLUGIN_ID, formatPlaceholderDisplay } from "../utils/pluginCore";

interface SetupGuideViewProps {
  settings: PluginSettings;
  onGoToCode: () => void;
}

const STEPS = [
  {
    number: "01",
    title: "استخدم قالب Valenced الرسمي على GitHub",
    body: "أنشئ أو حوّل مستودعك (Public / عام) ليعتمد على قالب Valenced للموبايل الرسمي حتى يعمل البناء التلقائي عبر GitHub Actions ويبني حزمة index.js وZIP:",
    code: "https://github.com/Valenced/valenced-plugin-template",
  },
  {
    number: "02",
    title: "ضع مجلد الإضافة بهيكل Valenced Mobile الصحيح",
    body: "من تبويب «كود الإضافة» حمّل الملفات وضعها في المسار التالي داخل المستودع:",
    code: `repo.config.json\nplugins/${VALENCED_PLUGIN_ID}/manifest.json\nplugins/${VALENCED_PLUGIN_ID}/js/index.ts`,
  },
  {
    number: "03",
    title: "فعّل GitHub Pages للبناء والتوزيع",
    body: "بعد عمل Push، ادخل إعدادات المستودع على GitHub ← Pages وفعّل النشر من فرع gh-pages / GitHub Actions كما هو محدد في القالب الرسمي.",
    code: "https://miroshiko.github.io/OBZIRO-s-plugins/",
  },
  {
    number: "04",
    title: "أضف رابط المستودع داخل تطبيق Valenced على الموبايل",
    body: "افتح ديسكورد المعدّل (Valenced Mobile) وانتقل إلى الإعدادات وأضف رابط GitHub Pages — وأي إضافة جديدة تضيفها مستقبلاً تحت plugins/ ستظهر تلقائياً:",
    code: "Settings → General → Plugins → Add repository",
  },
];

const COMPARISON_ROWS = [
  {
    target: "إضافات اللوج البسيطة (Overwrite on edit)",
    normalDelete: "تحفظ النص الأصلي كاملاً",
    silentWipe: "تستبدل المحتوى بـ ** ** ثم تُحذف",
    outcome: "فعال جداً",
    positive: true,
  },
  {
    target: "إضافات تخزين اللوج داخل الكلاينت مع كاش للنسخ",
    normalDelete: "تعرض الرسالة المحذوفة بالأحمر",
    silentWipe: "تُسجل كتعديل ثم حذف — قد تظهر النسخة القديمة في سجل التعديلات",
    outcome: "حماية جزئية",
    positive: false,
  },
  {
    target: "بوتات السيرفرات التي تخزّن الرسائل عند الإرسال (Dyno / Carl / ProBot)",
    normalDelete: "ترسل النص الأصلي في قناة اللوج",
    silentWipe: "يبقى النص الأصلي في ذاكرة البوت لأنه التقطه وقت الإرسال",
    outcome: "غير مضمون 100%",
    positive: false,
  },
  {
    target: "حدود الطلبات في ديسكورد (Rate Limits)",
    normalDelete: "طلب DELETE واحد لكل رسالة",
    silentWipe: "طلب PATCH + طلب DELETE مع حماية 429 وتأخير آمن",
    outcome: "آمن مع التأخير",
    positive: true,
  },
];

export function SetupGuideView({ settings, onGoToCode }: SetupGuideViewProps) {
  return (
    <div className="fade-in-panel mx-auto max-w-4xl space-y-10 pb-12">
      {/* Intro heading */}
      <div className="flex flex-col justify-between gap-4 border-b border-white/8 pb-6 sm:flex-row sm:items-end">
        <div className="max-w-2xl">
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            دليل تثبيت SilentWipe على Valenced للموبايل
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#9ca3b5]">
            الهيكل محدّث ليتوافق مع قالب <span className="font-mono text-[#e6e8ef]">valenced-plugin-template</span> الرسمي
            على الموبايل (Android / iOS)، ويحمل إعداداتك الحالية مثل{" "}
            <span className="font-mono text-[#e6e8ef]">
              {formatPlaceholderDisplay(settings.placeholder)}
            </span>{" "}
            ومهلة <span className="font-mono tabular-nums text-[#e6e8ef]">{settings.delayMs}ms</span>.
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToCode}
          className="inline-flex cursor-pointer items-center gap-2 self-start rounded-lg bg-[#5865f2] px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-[#4752c4] sm:self-auto"
        >
          الانتقال لملفات Valenced
          <ArrowLeft className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Numbered steps */}
      <section aria-labelledby="install-steps-heading">
        <h2 id="install-steps-heading" className="mb-5 text-base font-semibold text-white">
          خطوات التشغيل على الموبايل
        </h2>
        <div className="divide-y divide-white/8 border-y border-white/8">
          {STEPS.map((step) => (
            <div
              key={step.number}
              className="grid gap-3 py-5 sm:grid-cols-[52px_1fr] sm:gap-5"
            >
              <span
                dir="ltr"
                className="text-right font-mono text-sm font-semibold text-[#7b849b] tabular-nums"
              >
                {step.number}.
              </span>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-white">{step.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#9ca3b5]">
                  {step.body}
                </p>
                <pre
                  dir="ltr"
                  className="mt-3 overflow-x-auto rounded-lg border border-white/8 bg-[#12151c] px-3.5 py-2.5 font-mono text-xs text-[#d6dae6]"
                >
                  {step.code}
                </pre>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Honest technical transparency note */}
      <section
        aria-labelledby="transparency-heading"
        className="rounded-xl border border-amber-500/25 bg-amber-500/[0.06] p-5"
      >
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
          <div className="space-y-1.5">
            <h2 id="transparency-heading" className="text-sm font-semibold text-amber-200">
              ملاحظة تقنية مهمة حول إضافات اللوج والبوتات
            </h2>
            <p className="text-sm leading-relaxed text-amber-100/80">
              تقنية «التعديل الصامت ثم الحذف» تخدع اللوجرات التي تستبدل محتوى الرسالة عند التعديل قبل
              حفظ الحذف، فتُسجل <span className="font-mono">** **</span> بدلاً من كلامك. لكن لا توجد أي
              إضافة خارجية تستطيع مسح البيانات من ذاكرة بوت سيرفر قام بحفظ رسالتك لحظة إرسالها عبر
              Gateway ديسكورد.
            </p>
          </div>
        </div>
      </section>

      {/* Comparison table */}
      <section aria-labelledby="comparison-heading">
        <h2 id="comparison-heading" className="mb-4 text-base font-semibold text-white">
          كيف تتعامل الأنظمة المختلفة مع الإضافة؟
        </h2>
        <div className="overflow-x-auto rounded-xl border border-white/8 bg-[#12151c]">
          <table className="w-full min-w-[640px] text-right text-sm">
            <thead>
              <tr className="border-b border-white/8 text-xs font-medium text-[#8f96a8]">
                <th className="px-4 py-3 font-medium">نوع النظام / اللوجر</th>
                <th className="px-4 py-3 font-medium">عند الحذف العادي</th>
                <th className="px-4 py-3 font-medium">مع SilentWipe</th>
                <th className="px-4 py-3 font-medium">النتيجة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8 text-xs leading-relaxed">
              {COMPARISON_ROWS.map((row) => (
                <tr key={row.target} className="transition-colors hover:bg-white/[0.02]">
                  <td className="px-4 py-3.5 font-medium text-white">{row.target}</td>
                  <td className="px-4 py-3.5 text-[#9ca3b5]">{row.normalDelete}</td>
                  <td className="px-4 py-3.5 text-[#d1d5e0]">{row.silentWipe}</td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center gap-1.5 font-medium ${
                        row.positive ? "text-[#4ade80]" : "text-[#fbbf24]"
                      }`}
                    >
                      {row.positive ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Info className="h-3.5 w-3.5" />
                      )}
                      {row.outcome}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
