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
  VALENCED_PLUGIN_ID,
  generatePluginIndexTsx,
  generateRepoConfigJson,
  generateRepoReadmeMd,
  generateSettingsJson,
  generateValencedManifestJson,
  parseGithubRepoInput,
} from "../utils/pluginCore";

type ExportFileKey = "manifest" | "index" | "repoconfig" | "readme" | "json";

interface CodeExportViewProps {
  settings: PluginSettings;
  repoInput: string;
  onRepoInputChange: (next: string) => void;
  onNotify: (msg: string) => void;
}

const SAFETY_CHECKS = [
  {
    title: "بدون اتصالات خارجية أو قراءة توكن",
    detail:
      "لا يوجد أي استدعاء fetch أو webhook أو وصول لتوكن الحساب — تعمل الإضافة فقط عبر جسر ValencedHostBridge المحلي داخل تطبيق الموبايل.",
  },
  {
    title: "رسائلك العادية فقط",
    detail:
      "يتحقق الكود من author.id === meId ومن نوع الرسالة (0 عادية أو 19 رد) فلا يمس رسائل النظام أو المثبتة.",
  },
  {
    title: "حماية تلقائية من Rate Limit (429)",
    detail:
      "يقرأ retry_after من رد ديسكورد وينتظر بأمان، ويوقف المسح الجماعي فوراً عند 429 المتكرر أو أخطاء 401/403/404.",
  },
  {
    title: "حدود زمنية دنيا وإيقاف فوري",
    detail:
      "الحد الأدنى 250ms بين التعديل والحذف، و1000ms بين الرسائل الجماعية، بحد أقصى 10 رسائل، مع إلغاء فوري في onUnload().",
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
        name: "manifest.json",
        path: `plugins/${VALENCED_PLUGIN_ID}/manifest.json`,
        description:
          "ملف التعريف الرسمي لإضافة Valenced Mobile (بصيغة format: 1 واعتمادية valenced.api و dist.script).",
        content: generateValencedManifestJson(settings, repoInput),
        mime: "application/json;charset=utf-8",
      },
      index: {
        name: "index.ts",
        path: `plugins/${VALENCED_PLUGIN_ID}/js/index.ts`,
        description:
          "نقطة دخول JS-only التي تدمج نظام التعديل السري من dev.loki-vtx.SilentEdit (اعتراض editMessage، حفظ الردود وflags، ودعم .filename) مع الحذف التلقائي، ويجمعها القالب إلى index.js.",
        content: generatePluginIndexTsx(settings),
        mime: "text/typescript;charset=utf-8",
      },
      repoconfig: {
        name: "repo.config.json",
        path: "repo.config.json",
        description:
          "إعدادات المستودع في جذر قالب valenced-plugin-template لربط القنوات والإصدارات.",
        content: generateRepoConfigJson(repoInput),
        mime: "application/json;charset=utf-8",
      },
      readme: {
        name: "README.md",
        path: "README.md",
        description: "توثيق المستودع مع خطوات تفعيل GitHub Pages وإضافة الإضافات المستقبلية.",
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
            ملفات Valenced Mobile ومستودع GitHub
          </h1>
          <p className="mt-1.5 text-sm text-[#9ca3b5]">
            مُجهّزة وفق قالب <span className="font-mono text-[#e6e8ef]">valenced-plugin-template</span> الرسمي لإضافات ديسكورد الموبايل (Android / iOS).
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
        className="space-y-4 rounded-xl border border-white/8 bg-[#12151c] p-5"
      >
        <div className="space-y-1">
          <h2
            id="repo-builder-heading"
            className="flex items-center gap-2 text-sm font-semibold text-white"
          >
            <FolderGit2 className="h-4 w-4 text-[#8b95ff]" />
            رابط مستودع Valenced للموبايل
          </h2>
          <p className="text-xs leading-relaxed text-[#8f96a8]">
            Valenced للموبايل يأخذ رابط <span className="font-mono text-[#c5cad6]">GitHub Pages</span> بعد بناء المستودع بقالب{" "}
            <span className="font-mono text-[#c5cad6]">Valenced/valenced-plugin-template</span> وجعله عاماً (Public).
          </p>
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
              placeholder="https://github.com/MIROSHIKO/OBZIRO-s-plugins"
              className="w-full rounded-lg border border-white/10 bg-[#0e1015] px-3.5 py-2.5 font-mono text-xs text-white placeholder-[#5c6375] focus:border-white/25 focus:outline-none"
            />
          </div>

          {parsedRepo.valid && parsedRepo.githubPagesUrl && (
            <button
              type="button"
              onClick={() =>
                copyText(
                  parsedRepo.githubPagesUrl!,
                  "pages-url",
                  "تم نسخ رابط GitHub Pages لإضافته في Valenced"
                )
              }
              className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-white/12 bg-[#1a1f2c] px-4 py-2.5 text-xs font-medium text-white whitespace-nowrap transition-colors hover:border-white/25 hover:bg-[#222839]"
            >
              {copiedKey === "pages-url" ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#4ade80]" />
                  تم نسخ الرابط
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  نسخ رابط Pages
                </>
              )}
            </button>
          )}
        </div>

        {repoInput.trim().length > 0 && !parsedRepo.valid ? (
          <p className="text-xs text-[#f87171]" role="alert">
            {parsedRepo.error}
          </p>
        ) : parsedRepo.valid && parsedRepo.githubPagesUrl ? (
          <div className="space-y-2 rounded-lg bg-[#0e1015] px-3.5 py-3 text-xs">
            <div>
              <span className="text-[#8f96a8]">
                رابط الإضافة في Valenced (بعد تفعيل GitHub Pages وبناء القالب):
              </span>
              <div dir="ltr" className="mt-1 truncate font-mono text-[#e6e8ef]">
                {parsedRepo.githubPagesUrl}
              </div>
            </div>
            <div className="border-t border-white/6 pt-2 text-[11px] text-[#8f96a8]">
              المسار داخل تطبيق الموبايل: Settings → General → Plugins → Add repository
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
            aria-label="ملفات إضافة Valenced Mobile"
          >
            {(["manifest", "index", "repoconfig", "readme", "json"] as ExportFileKey[]).map(
              (key) => {
                const active = activeFile === key;
                const Icon =
                  key === "index"
                    ? FileCode2
                    : key === "readme"
                      ? FileText
                      : FileJson;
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
              }
            )}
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
      </div>

      {/* Account Safety Audit Section */}
      <section aria-labelledby="safety-audit-heading" className="space-y-4">
        <div className="border-b border-white/8 pb-2.5">
          <h2
            id="safety-audit-heading"
            className="flex items-center gap-2 text-base font-semibold text-white"
          >
            <ShieldCheck className="h-4.5 w-4.5 text-[#4ade80]" />
            فحص أمان الحساب داخل الكود
          </h2>
          <p className="mt-1 text-xs text-[#8f96a8]">
            كل هذه الحمايات مدمجة فعلياً داخل{" "}
            <span className="font-mono text-[#c5cad6]">
              plugins/{VALENCED_PLUGIN_ID}/js/index.ts
            </span>
            .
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
              ملاحظة تقنية صريحة: بما أن ربط Valenced الداخلي يعتمد على تعريفات{" "}
              <span className="font-mono">valenced-types</span> داخل القالب الرسمي، يأتي ملف{" "}
              <span className="font-mono">js/index.ts</span> بواجهة ربط نظيفة (
              <span className="font-mono">ValencedHostBridge</span>) حتى لا يحتوي على أي دوال وهمية
              قد تُعطل التطبيق عند التشغيل. وتنويه: أي عميل ديسكورد معدّل أو حذف جماعي متسارع يحمل
              نظرياً مخاطرة بموجب شروط ديسكورد.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
