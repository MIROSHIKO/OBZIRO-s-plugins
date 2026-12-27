import { useMemo, useState } from "react";
import {
  Check,
  Copy,
  Download,
  FileCode2,
  FileJson,
  FileText,
  FolderGit2,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import {
  type PluginSettings,
  generatePluginIndexTsx,
  generatePluginMenuTsx,
  generateRepoManifestJson,
  generateRepoReadmeMd,
  generateSettingsJson,
  parseGithubRepoInput,
} from "../utils/pluginCore";

type ExportFileKey = "manifest" | "index" | "menu" | "readme" | "json";

interface CodeExportViewProps {
  settings: PluginSettings;
  repoInput: string;
  onRepoInputChange: (next: string) => void;
  onNotify: (msg: string) => void;
}

const SAFETY_CHECKS = [
  {
    title: "بدون اتصالات خارجية أو قراءة توكن",
    detail: "لا يوجد أي استدعاء fetch أو webhook أو وصول لتوكن الحساب — كل العمليات تتم محلياً عبر RestAPI الخاص بديسكورد.",
  },
  {
    title: "رسائلك العادية فقط",
    detail: "يتحقق الكود من author.id === me.id ومن نوع الرسالة (0 عادية أو 19 رد) فلا يمس رسائل النظام أو المثبتة.",
  },
  {
    title: "حماية تلقائية من Rate Limit (429)",
    detail: "يقرأ retry_after من رد ديسكورد وينتظر بأمان، ويوقف المسح الجماعي فوراً عند 429 المتكرر أو خطأ 403.",
  },
  {
    title: "حدود زمنية دنيا وإيقاف فوري",
    detail: "الحد الأدنى 250ms بين التعديل والحذف، و1000ms بين الرسائل الجماعية، بحد أقصى 10 رسائل، مع إلغاء فوري عند تعطيل الإضافة.",
  },
];

export function CodeExportView({
  settings,
  repoInput,
  onRepoInputChange,
  onNotify,
}: CodeExportViewProps) {
  const [activeFile, setActiveFile] = useState<ExportFileKey>("manifest");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const parsedRepo = useMemo(() => parseGithubRepoInput(repoInput), [repoInput]);

  const files = useMemo(
    () => ({
      manifest: {
        name: "plugins.json",
        path: "plugins.json",
        description:
          "فهرس المستودع القابل للتوسع — عند إضافة أي إضافة جديدة داخل مجلد plugins/ أضفها هنا لتظهر تلقائياً.",
        content: generateRepoManifestJson(settings, repoInput),
        mime: "application/json;charset=utf-8",
      },
      index: {
        name: "index.tsx",
        path: "plugins/SilentWipe/index.tsx",
        description:
          "الملف الرئيسي المُحصّن للإضافة (التعديل الصامت، حماية 429، التحقق من نوع الرسالة، وإلغاء المسح عند الإيقاف).",
        content: generatePluginIndexTsx(settings),
        mime: "text/typescript;charset=utf-8",
      },
      menu: {
        name: "SilentWipeMenu.tsx",
        path: "plugins/SilentWipe/SilentWipeMenu.tsx",
        description:
          "مكون القائمة المنبثقة الأنيقة داخل ديسكورد مع زر إيقاف فوري للمسح الجماعي.",
        content: generatePluginMenuTsx(settings),
        mime: "text/typescript;charset=utf-8",
      },
      readme: {
        name: "README.md",
        path: "README.md",
        description:
          "توثيق المستودع مع رابط التثبيت وتفاصيل إضافة إضافات مستقبلية وفحص الأمان.",
        content: generateRepoReadmeMd(settings, repoInput),
        mime: "text/markdown;charset=utf-8",
      },
      json: {
        name: "settings.json",
        path: "silentWipe-preset.json",
        description: "نسخة احتياطية لإعداداتك الحالية بصيغة JSON.",
        content: generateSettingsJson(settings),
        mime: "application/json;charset=utf-8",
      },
    }),
    [settings, repoInput]
  );

  const current = files[activeFile];
  const lineCount = current.content.split("\n").length;

  const copyText = async (text: string, id: string, successLabel: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(id);
      onNotify(successLabel);
      setTimeout(() => setCopiedKey((prev) => (prev === id ? null : prev)), 2000);
    } catch {
      onNotify("تعذّر النسخ التلقائي — يمكنك التحديد والنسخ يدوياً.");
    }
  };

  const handleDownload = (key: ExportFileKey) => {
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
            كود الإضافة وربط مستودع GitHub
          </h1>
          <p className="mt-1.5 text-sm text-[#9ca3b5]">
            جهّز رابط مستودعك لتظهر فيه SilentWipe وأي إضافات جديدة تضيفها مستقبلاً تلقائياً داخل <span className="font-mono text-[#e6e8ef]">plugins.json</span>.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => copyText(current.content, activeFile, `تم نسخ ${current.name}`)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/12 bg-[#161922] px-3.5 py-2 text-xs font-medium text-white whitespace-nowrap transition-colors hover:border-white/25 hover:bg-[#1c202b]"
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
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#5865f2] px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap transition-colors hover:bg-[#4752c4]"
          >
            <Download className="h-3.5 w-3.5" />
            تحميل {current.name}
          </button>
        </div>
      </div>

      {/* GitHub repo URL configurator */}
      <section
        aria-labelledby="repo-builder-heading"
        className="rounded-xl border border-white/8 bg-[#12151c] p-5 space-y-4"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 id="repo-builder-heading" className="flex items-center gap-2 text-sm font-semibold text-white">
              <FolderGit2 className="h-4 w-4 text-[#8b95ff]" />
              تخصيص روابط مستودع GitHub
            </h2>
            <p className="text-xs leading-relaxed text-[#8f96a8]">
              أدخل رابط المستودع الذي أنشأته (أو صيغة <span className="font-mono text-[#c5cad6]">username/repo</span>) لتحديث روابط <span className="font-mono text-[#c5cad6]">plugins.json</span> و <span className="font-mono text-[#c5cad6]">README.md</span> تلقائياً.
            </p>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-[1fr_auto]">
          <div>
            <label htmlFor="github-repo-input" className="sr-only">
              رابط مستودع GitHub
            </label>
            <input
              id="github-repo-input"
              type="text"
              dir="ltr"
              value={repoInput}
              onChange={(e) => onRepoInputChange(e.target.value)}
              placeholder="https://github.com/username/valanced-plugins"
              className="w-full rounded-lg border border-white/10 bg-[#0e1015] px-3.5 py-2.5 font-mono text-xs text-white placeholder-[#5c6375] focus:border-white/25 focus:outline-none"
            />
          </div>

          {parsedRepo.valid && parsedRepo.rawManifestUrl && (
            <button
              type="button"
              onClick={() =>
                copyText(
                  parsedRepo.rawManifestUrl!,
                  "raw-manifest-url",
                  "تم نسخ رابط plugins.json الخام"
                )
              }
              className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-white/12 bg-[#1a1f2c] px-4 py-2.5 text-xs font-medium text-white whitespace-nowrap transition-colors hover:border-white/25 hover:bg-[#222839]"
            >
              {copiedKey === "raw-manifest-url" ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#4ade80]" />
                  تم نسخ الرابط
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  نسخ رابط الفهرس
                </>
              )}
            </button>
          )}
        </div>

        {repoInput.trim().length > 0 && !parsedRepo.valid ? (
          <p className="text-xs text-[#f87171]" role="alert">
            {parsedRepo.error}
          </p>
        ) : parsedRepo.valid && parsedRepo.rawManifestUrl ? (
          <div className="rounded-lg bg-[#0e1015] px-3.5 py-2.5 text-xs">
            <div className="text-[#8f96a8]">رابط الفهرس المباشر (Manifest Raw URL):</div>
            <div dir="ltr" className="mt-1 truncate font-mono text-[#d6dae6]">
              {parsedRepo.rawManifestUrl}
            </div>
          </div>
        ) : null}
      </section>

      {/* Segmented file tabs */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            className="flex flex-wrap items-center gap-1 rounded-lg border border-white/8 bg-[#12151c] p-1"
            role="tablist"
            aria-label="ملفات الإضافة والمستودع"
          >
            {(["manifest", "index", "menu", "readme", "json"] as ExportFileKey[]).map((key) => {
              const active = activeFile === key;
              const Icon =
                key === "json" || key === "manifest"
                  ? FileJson
                  : key === "readme"
                    ? FileText
                    : FileCode2;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveFile(key)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 font-mono text-xs font-medium whitespace-nowrap transition-colors ${
                    active ? "bg-[#222736] text-white" : "text-[#8f96a8] hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {files[key].name}
                </button>
              );
            })}
          </div>

          <span className="text-xs text-[#8f96a8] tabular-nums">
            <span dir="ltr" className="font-mono text-[#c5cad6]">
              {current.path}
            </span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>{lineCount} سطر</span>
          </span>
        </div>

        <p className="text-xs text-[#9ca3b5]">{current.description}</p>

        {/* Code panel */}
        <div className="overflow-hidden rounded-xl border border-white/8 bg-[#0b0d12]">
          <div className="max-h-[520px] overflow-auto p-4" dir="ltr">
            <pre className="font-mono text-[12.5px] leading-relaxed text-[#d7dce8]">
              <code>
                {current.content.split("\n").map((line, idx) => (
                  <div key={idx} className="grid grid-cols-[40px_1fr] gap-4 hover:bg-white/[0.025]">
                    <span className="select-none text-right text-[#4d5568] tabular-nums">
                      {idx + 1}
                    </span>
                    <span className="whitespace-pre">{line || " "}</span>
                  </div>
                ))}
              </code>
            </pre>
          </div>
        </div>

        {/* Quick download helpers */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/8 pt-4 text-xs text-[#8f96a8]">
          <span>ملفات جاهزة للرفع داخل مستودعك (تحت المسار <span className="font-mono text-[#c5cad6]">plugins/SilentWipe/</span>).</span>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => handleDownload("manifest")}
              className="cursor-pointer font-mono text-[#c5cad6] underline-offset-4 hover:text-white hover:underline"
            >
              plugins.json
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => handleDownload("index")}
              className="cursor-pointer font-mono text-[#c5cad6] underline-offset-4 hover:text-white hover:underline"
            >
              index.tsx
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => handleDownload("menu")}
              className="cursor-pointer font-mono text-[#c5cad6] underline-offset-4 hover:text-white hover:underline"
            >
              SilentWipeMenu.tsx
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => handleDownload("readme")}
              className="cursor-pointer font-mono text-[#c5cad6] underline-offset-4 hover:text-white hover:underline"
            >
              README.md
            </button>
          </div>
        </div>
      </div>

      {/* Account Safety Audit Section */}
      <section aria-labelledby="safety-audit-heading" className="space-y-4">
        <div className="border-b border-white/8 pb-2.5">
          <h2 id="safety-audit-heading" className="flex items-center gap-2 text-base font-semibold text-white">
            <ShieldCheck className="h-4.5 w-4.5 text-[#4ade80]" />
            فحص أمان الحساب داخل الكود
          </h2>
          <p className="mt-1 text-xs text-[#8f96a8]">
            كل هذه الحمايات مدمجة فعلياً داخل <span className="font-mono text-[#c5cad6]">plugins/SilentWipe/index.tsx</span>.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {SAFETY_CHECKS.map((item) => (
            <div key={item.title} className="rounded-xl border border-white/8 bg-[#12151c] p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Check className="h-4 w-4 shrink-0 text-[#4ade80]" />
                {item.title}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#9ca3b5]">{item.detail}</p>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-amber-500/25 bg-amber-500/[0.06] p-4">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-4.5 w-4.5 shrink-0 text-amber-400" />
            <p className="text-xs leading-relaxed text-amber-100/85">
              تنويه صريح: لا توجد أي إضافة ديسكورد معدّلة تستطيع ضمان 0% مخاطر على الحساب لأن استخدام تطبيقات معدّلة أو تعديل وحذف الرسائل تلقائياً يخالف نظرياً شروط خدمة ديسكورد. الإضافة مُحصّنة لتجنب الأخطاء وRate Limits وأي تسريب بيانات، ويُنصح بالاعتماد على الحذف اليدوي برسالة-برسالة بدلاً من المسح الجماعي المتكرر.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
