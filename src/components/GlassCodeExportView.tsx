import { useMemo, useState } from "react";
import {
  Check,
  Copy,
  Download,
  FileCode2,
  FileJson,
  FolderGit2,
  ShieldCheck,
} from "lucide-react";
import pluginIndexSource from "../../plugins/com.miroshiko.liquidglass/js/index.ts?raw";
import pluginManifestRaw from "../../plugins/com.miroshiko.liquidglass/manifest.json?raw";
import repoConfigRaw from "../../repo.config.json?raw";
import {
  LIQUIDGLASS_PLUGIN_ID,
  LIVE_REPO_INDEX_URL,
  type LiquidGlassSettings,
  generateLiquidGlassSettingsJson,
} from "../utils/liquidGlassCore";

type GlassFileKey = "manifest" | "index" | "repoconfig" | "json";

interface GlassCodeExportViewProps {
  settings: LiquidGlassSettings;
  onNotify: (msg: string) => void;
}

const ARCHITECTURE_GUARANTEES = [
  {
    title: "توافق حقيقي من Android 10 (API 29+)",
    detail:
      "لا يستخدم RenderEffect الخاص بأندرويد 12+ إطلاقاً؛ يعتمد على Image blurRadius من React Native (Fresco IterativeBoxBlurPostProcessor) الذي يعمل بسلاسة على أندرويد 10 و11 و12+.",
  },
  {
    title: "خلفية مدمجة بدون إنترنت (Pure-JS PNG)",
    detail:
      "يولّد صورة RGBA PNG مضبوطة بـ CRC32 وAdler32 محلياً داخل Hermes (بدون Buffer أو روابط خارجية) مع إمكانية اختيار خلفية من المعرض أو رابط.",
  },
  {
    title: "عزل كامل للـ Hooks ومنع الانهيارات",
    detail:
      "عنصر LiquidGlassGradientCanvas معزول كمكوّن React مستقل حتى لو تم تفعيل الإضافة أثناء التشغيل (startedLate) بدون أي تعارض في ترتيب الـ Hooks.",
  },
  {
    title: "أداء خفيف بدون لمس كل View",
    detail:
      "تعديل الـ JSX يركز فقط على حاويات Design الرئيسية (Card, TableRowGroup, ActionSheet, BottomSheet, TextInput, FloatingActionButton) لضمان نعومة التمرير.",
  },
];

export function GlassCodeExportView({ settings, onNotify }: GlassCodeExportViewProps) {
  const [activeFile, setActiveFile] = useState<GlassFileKey>("manifest");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const files = useMemo(
    () => ({
      manifest: {
        name: "manifest.json",
        path: `plugins/${LIQUIDGLASS_PLUGIN_ID}/manifest.json`,
        description: "ملف التعريف الرسمي لإضافة LiquidGlass (format: 1 + valenced.api).",
        content: pluginManifestRaw,
        mime: "application/json;charset=utf-8",
      },
      index: {
        name: "index.ts",
        path: `plugins/${LIQUIDGLASS_PLUGIN_ID}/js/index.ts`,
        description:
          "الكود الفعلي الكامل لإضافة LiquidGlass المدمج في المستودع (Android 10+ blur, tokens, rims, settings).",
        content: pluginIndexSource,
        mime: "text/typescript;charset=utf-8",
      },
      repoconfig: {
        name: "repo.config.json",
        path: "repo.config.json",
        description: "ملف فهرسة المستودع في الجذر الذي ينشر الإضافة عبر GitHub Actions إلى gh-pages.",
        content: repoConfigRaw,
        mime: "application/json;charset=utf-8",
      },
      json: {
        name: "liquidglass-preset.json",
        path: "liquidglass-preset.json",
        description: "لقطة لإعداداتك الحالية من المحاكي لتطبيقها أو حفظها.",
        content: generateLiquidGlassSettingsJson(settings),
        mime: "application/json;charset=utf-8",
      },
    }),
    [settings]
  );

  const current = files[activeFile];
  const lineCount = current.content.split("\n").length;

  const copyText = async (text: string, id: string, message: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(id);
      onNotify(message);
      setTimeout(() => setCopiedKey((prev) => (prev === id ? null : prev)), 2000);
    } catch {
      onNotify("تعذّر النسخ التلقائي — يمكنك التحديد والنسخ يدوياً.");
    }
  };

  const handleDownload = (key: GlassFileKey) => {
    const file = files[key];
    const blob = new Blob([file.content], { type: file.mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = file.name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    onNotify(`تم تحميل ${file.name}`);
  };

  return (
    <div className="fade-in-panel mx-auto max-w-5xl space-y-8 pb-12">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-white/8 pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            ملفات إضافة LiquidGlass ورابط المستودع
          </h1>
          <p className="mt-1.5 text-sm text-[#9ca8be]">
            جميع الملفات مبنية داخل <span dir="ltr" className="font-mono text-[#e8eef8]">plugins/{LIQUIDGLASS_PLUGIN_ID}/</span> وجاهزة للرفع على GitHub.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => copyText(current.content, activeFile, `تم نسخ ${current.name}`)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/12 bg-[#111726] px-3.5 py-2 text-xs font-medium text-white whitespace-nowrap transition-colors hover:border-white/25 hover:bg-[#182136]"
          >
            {copiedKey === activeFile ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#4ade80]" />
                تم النسخ
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                نسخ الملف
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => handleDownload(activeFile)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#58b8ff] px-3.5 py-2 text-xs font-semibold text-[#06101c] whitespace-nowrap transition-opacity hover:opacity-90"
          >
            <Download className="h-3.5 w-3.5" />
            تحميل {current.name}
          </button>
        </div>
      </div>

      {/* Live Repository URL Card */}
      <section className="space-y-3 rounded-2xl border border-white/8 bg-[#0f1523]/90 p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
              <FolderGit2 className="h-4 w-4 text-[#58b8ff]" />
              رابط فهرس المستودع لـ Valenced Mobile
            </h2>
            <p className="mt-1 text-xs text-[#92a0b8]">
              بعد عمل Push من زر GitHub وانتهاء workflow البناء، أضف هذا الرابط داخل التطبيق أو حدّث المستودع ليظهر LiquidGlass.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              copyText(
                LIVE_REPO_INDEX_URL,
                "repo-index",
                "تم نسخ رابط index.json لإضافته في Valenced"
              )
            }
            className="inline-flex cursor-pointer items-center gap-1.5 self-start rounded-lg border border-white/14 bg-white/[0.06] px-3.5 py-2 text-xs font-medium text-white whitespace-nowrap shrink-0 hover:bg-white/[0.12] sm:self-auto"
          >
            {copiedKey === "repo-index" ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#4ade80]" />
                تم نسخ الرابط
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                نسخ رابط المستودع
              </>
            )}
          </button>
        </div>

        <div
          dir="ltr"
          className="overflow-x-auto rounded-xl border border-white/8 bg-[#080b12] px-3.5 py-2.5 font-mono text-xs text-[#d6e4ff]"
        >
          {LIVE_REPO_INDEX_URL}
        </div>
      </section>

      {/* File Viewer */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="ملفات إضافة LiquidGlass"
            className="flex flex-wrap items-center gap-1 rounded-xl border border-white/8 bg-[#0f1523] p-1"
          >
            {(["manifest", "index", "repoconfig", "json"] as GlassFileKey[]).map((key) => {
              const active = activeFile === key;
              const Icon = key === "index" ? FileCode2 : FileJson;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveFile(key)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono text-xs font-medium whitespace-nowrap transition-colors ${
                    active ? "bg-white/12 text-white" : "text-[#8e9bb2] hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {files[key].name}
                </button>
              );
            })}
          </div>

          <span className="text-xs text-[#8a97b0] tabular-nums">
            <span dir="ltr" className="font-mono text-[#c5d2e8]">
              {current.path}
            </span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>{lineCount} سطر</span>
          </span>
        </div>

        <p className="text-xs text-[#9ca8be]">{current.description}</p>

        <div className="overflow-hidden rounded-2xl border border-white/8 bg-[#060910]">
          <div className="max-h-[500px] overflow-auto p-4" dir="ltr">
            <pre className="font-mono text-[12.5px] leading-relaxed text-[#d7e2f5]">
              <code>
                {current.content.split("\n").map((line, idx) => (
                  <div key={idx} className="grid grid-cols-[44px_1fr] gap-4 hover:bg-white/[0.03]">
                    <span className="select-none text-right text-[#495670] tabular-nums">
                      {idx + 1}
                    </span>
                    <span className="whitespace-pre">{line || " "}</span>
                  </div>
                ))}
              </code>
            </pre>
          </div>
        </div>
      </div>

      {/* Android 10+ Guarantees */}
      <section aria-labelledby="lg-arch-heading" className="space-y-4">
        <div className="border-b border-white/8 pb-2.5">
          <h2 id="lg-arch-heading" className="flex items-center gap-2 text-base font-semibold text-white">
            <ShieldCheck className="h-4.5 w-4.5 text-[#4ade80]" />
            لماذا يعمل LiquidGlass فعلاً من Android 10؟
          </h2>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {ARCHITECTURE_GUARANTEES.map((item) => (
            <div key={item.title} className="rounded-2xl border border-white/8 bg-[#0f1523]/90 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Check className="h-4 w-4 shrink-0 text-[#4ade80]" />
                {item.title}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#9ca8be]">{item.detail}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
