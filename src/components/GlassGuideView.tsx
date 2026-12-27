import { ArrowLeft, Check, Layers } from "lucide-react";
import {
  LIQUIDGLASS_PLUGIN_ID,
  LIVE_REPO_INDEX_URL,
  type LiquidGlassSettings,
  GLASS_PRESETS,
} from "../utils/liquidGlassCore";

interface GlassGuideViewProps {
  settings: LiquidGlassSettings;
  onGoToCode: () => void;
}

const INSTALL_STEPS = [
  {
    number: "01",
    title: "ارفع التحديثات إلى مستودع GitHub",
    body: "اضغط زر Push to GitHub ليتم رفع مجلد plugins/com.miroshiko.liquidglass وتحديث repo.config.json على مستودعك.",
    code: `repo.config.json\nplugins/${LIQUIDGLASS_PLUGIN_ID}/manifest.json\nplugins/${LIQUIDGLASS_PLUGIN_ID}/js/index.ts`,
  },
  {
    number: "02",
    title: "انتظر اكتمال البناء في GitHub Actions",
    body: "خلال ثوانٍ يبني القالب حزمة index.js وملف ZIP وينشر فهرس index.json على فرع gh-pages تلقائياً.",
    code: "https://github.com/MIROSHIKO/OBZIRO-s-plugins/actions",
  },
  {
    number: "03",
    title: "أضف رابط المستودع داخل Valenced Mobile",
    body: "افتح Valenced على موبايلك (Android 10 فأحدث)، ادخل Settings ← General ← Plugins ← Add repository والصق الرابط التالي ثم حدّث القائمة:",
    code: LIVE_REPO_INDEX_URL,
  },
  {
    number: "04",
    title: "فعّل LiquidGlass وخصّص الزجاج",
    body: "ثبّت إضافة LiquidGlass وفعّلها (واعمل Reload سريع أول مرة إذا طلب ذلك)، ثم افتح إعداداتها لاختيار الـ Preset والـ Blur أو صورة من معرض هاتفك.",
    code: "Settings → Plugins → LiquidGlass → Gear Icon",
  },
];

const ENGINE_MATRIX = [
  {
    layer: "ضبابية الخلفية الحقيقية (Android 10+)",
    mechanism: "React Native <Image blurRadius> عبر Fresco",
    benefit: "يعمل بسلاسة من Android 10 (API 29) بدون الحاجة لـ RenderEffect (API 31+).",
  },
  {
    layer: "عمق الزجاج والشفافية (3-Depth Tokens)",
    mechanism: "تخصيص resolveSemanticColor لـ CHAT / BASE / FLOATING / RIM",
    benefit: "يعطي تدرج زجاجي متماسك بين الخلفية والرسائل والكروت مع وضوح تام للنص.",
  },
  {
    layer: "الحواف الثلجية والبطاقات (Specular Rims)",
    mechanism: "حقن مستهدف على Card و TableRowGroup و BottomSheet و TextInput",
    benefit: "إطار 1px لامع وانحناء ناعم وتوهج borderGradient للقوائم المنبثقة بدون تهنيج.",
  },
  {
    layer: "خلفيات مدمجة + اختيار من المعرض",
    mechanism: "توليد PNG محلي بالـ CRC32 أو RNCImageCropPicker",
    benefit: "يعمل فوراً بدون إنترنت مع حرية تركيب أي خلفية من هاتفك أو من رابط مباشر.",
  },
];

export function GlassGuideView({ settings, onGoToCode }: GlassGuideViewProps) {
  const preset = GLASS_PRESETS[settings.preset];

  return (
    <div className="fade-in-panel mx-auto max-w-4xl space-y-10 pb-12">
      {/* Intro */}
      <div className="flex flex-col justify-between gap-4 border-b border-white/8 pb-6 sm:flex-row sm:items-end">
        <div className="max-w-2xl">
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            دليل تثبيت LiquidGlass على Android 10+
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#9ca8be]">
            الإعدادات الحالية في المحاكي: نمط <span className="font-semibold text-white">{preset.arName}</span> مع{" "}
            <span dir="ltr" className="font-mono text-[#e8eef8] tabular-nums">
              Blur {settings.blurRadius}px
            </span>{" "}
            وشفافية{" "}
            <span dir="ltr" className="font-mono text-[#e8eef8] tabular-nums">
              {Math.round(settings.glassOpacity * 100)}%
            </span>
            .
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToCode}
          style={{ backgroundColor: preset.accentHex }}
          className="inline-flex cursor-pointer items-center gap-2 self-start rounded-lg px-4 py-2 text-xs font-semibold text-[#06101c] whitespace-nowrap shrink-0 transition-opacity hover:opacity-90 sm:self-auto"
        >
          عرض الكود ورابط المستودع
          <ArrowLeft className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Numbered Steps */}
      <section aria-labelledby="lg-steps-heading">
        <h2 id="lg-steps-heading" className="mb-5 text-base font-semibold text-white">
          خطوات التشغيل السريعة
        </h2>
        <div className="divide-y divide-white/8 border-y border-white/8">
          {INSTALL_STEPS.map((step) => (
            <div
              key={step.number}
              className="grid gap-3 py-5 sm:grid-cols-[52px_1fr] sm:gap-5"
            >
              <span
                dir="ltr"
                className="text-right font-mono text-sm font-semibold text-[#7992b8] tabular-nums"
              >
                {step.number}.
              </span>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-white">{step.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#9ca8be]">{step.body}</p>
                <pre
                  dir="ltr"
                  className="mt-3 overflow-x-auto rounded-xl border border-white/8 bg-[#0f1523] px-3.5 py-2.5 font-mono text-xs text-[#d6e4ff]"
                >
                  {step.code}
                </pre>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Android 10 Compatibility Matrix */}
      <section aria-labelledby="lg-matrix-heading" className="space-y-4">
        <h2
          id="lg-matrix-heading"
          className="flex items-center gap-2 text-base font-semibold text-white"
        >
          <Layers className="h-4.5 w-4.5" style={{ color: preset.accentHex }} />
          معمارية الزجاج السائل داخل ديسكورد الموبايل
        </h2>

        <div className="overflow-x-auto rounded-2xl border border-white/8 bg-[#0f1523]">
          <table className="w-full min-w-[640px] text-right text-sm">
            <thead>
              <tr className="border-b border-white/8 text-xs font-medium text-[#8a97b0]">
                <th className="px-4 py-3 font-medium">الطبقة البصرية</th>
                <th className="px-4 py-3 font-medium">الآلية التقنية في Valenced</th>
                <th className="px-4 py-3 font-medium">الأثر على Android 10+</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8 text-xs leading-relaxed">
              {ENGINE_MATRIX.map((row) => (
                <tr key={row.layer} className="transition-colors hover:bg-white/[0.02]">
                  <td className="px-4 py-3.5 font-semibold text-white">{row.layer}</td>
                  <td className="px-4 py-3.5 font-mono text-[11.5px] text-[#b9c8e2]">
                    {row.mechanism}
                  </td>
                  <td className="px-4 py-3.5 text-[#d6e2f5]">
                    <span className="inline-flex items-start gap-1.5">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#4ade80]" />
                      <span>{row.benefit}</span>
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
