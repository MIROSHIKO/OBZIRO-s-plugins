import { useEffect, useState } from "react";
import { ArrowLeft, RotateCcw, SlidersHorizontal } from "lucide-react";
import {
  ACCENT_TOKENS,
  PLACEHOLDER_PRESETS,
  type HotkeyOption,
  type MenuAccent,
  type PluginSettings,
  describeMarkdownAppearance,
  formatPlaceholderDisplay,
  validatePlaceholder,
} from "../utils/pluginCore";
import { ToggleSwitch } from "./ToggleSwitch";

interface SettingsViewProps {
  settings: PluginSettings;
  onUpdate: (patch: Partial<PluginSettings>) => void;
  onReset: () => void;
  onOpenMenuPreview: () => void;
}

const HOTKEY_OPTIONS: HotkeyOption[] = [
  "Shift+Backspace",
  "Alt+D",
  "Ctrl+Shift+X",
  "Alt+W",
];

export function SettingsView({
  settings,
  onUpdate,
  onReset,
  onOpenMenuPreview,
}: SettingsViewProps) {
  const [placeholderDraft, setPlaceholderDraft] = useState(settings.placeholder);
  const [secondaryDraft, setSecondaryDraft] = useState(settings.secondaryPlaceholder);

  useEffect(() => {
    setPlaceholderDraft(settings.placeholder);
  }, [settings.placeholder]);

  useEffect(() => {
    setSecondaryDraft(settings.secondaryPlaceholder);
  }, [settings.secondaryPlaceholder]);

  const accent = ACCENT_TOKENS[settings.menuAccent];
  const primaryValidation = validatePlaceholder(placeholderDraft);
  const secondaryValidation = validatePlaceholder(secondaryDraft);
  const appearance = describeMarkdownAppearance(settings.placeholder);

  const handlePrimaryChange = (value: string) => {
    setPlaceholderDraft(value);
    if (validatePlaceholder(value).valid) {
      onUpdate({ placeholder: value });
    }
  };

  const handleSecondaryChange = (value: string) => {
    setSecondaryDraft(value);
    if (validatePlaceholder(value).valid) {
      onUpdate({ secondaryPlaceholder: value });
    }
  };

  return (
    <div className="fade-in-panel mx-auto max-w-4xl space-y-8 pb-12">
      {/* Header row */}
      <div className="flex flex-col justify-between gap-4 border-b border-white/8 pb-6 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            قائمة إعدادات الإضافة
          </h1>
          <p className="mt-1.5 text-sm text-[#9ca3b5]">
            كل تعديل هنا يُطبّق مباشرة على المحاكي، القائمة المنبثقة، وملفات الكود الجاهزة للتحميل.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onReset}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 px-3.5 py-2 text-xs font-medium text-[#c5cad6] whitespace-nowrap transition-colors hover:border-white/20 hover:bg-white/5 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            استعادة الافتراضي
          </button>
          <button
            type="button"
            onClick={onOpenMenuPreview}
            style={{ backgroundColor: accent.hex }}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap transition-opacity hover:opacity-90"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            معاينة القائمة
          </button>
        </div>
      </div>

      {/* Live pipeline preview strip */}
      <div className="rounded-xl border border-white/8 bg-[#12151c] p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-xs font-medium text-[#9ca3b5]">
            مسار التحويل الحالي
          </h2>
          <span className="text-xs text-[#8f96a8] tabular-nums">
            {settings.editMethod === "nonce" ? "SilentEdit (Nonce)" : "تعديل PATCH"} ·{" "}
            {settings.doublePass ? "تعديل مزدوج" : "تعديل واحد"} ·{" "}
            <span className="font-mono">{settings.delayMs}ms</span>
            {settings.jitterEnabled ? ` + حتى ${settings.jitterMs}ms` : ""}
          </span>
        </div>

        <div className="grid gap-3 md:grid-cols-[1fr_auto_1fr_auto_1fr] md:items-center">
          <div className="rounded-lg bg-[#161922] px-4 py-3">
            <div className="text-[11px] text-[#8f96a8]">1. الرسالة الأصلية</div>
            <div className="mt-1 truncate text-sm text-white">
              هذا نص تجريبي حساس
            </div>
          </div>

          <ArrowLeft className="hidden h-4 w-4 text-[#6f778a] md:block" aria-hidden="true" />

          <div className="rounded-lg bg-[#161922] px-4 py-3">
            <div className="text-[11px] text-[#8f96a8]">
              {settings.editMethod === "nonce"
                ? "2. استبدال Nonce بدون (edited)"
                : `2. التعديل الصامت ${settings.doublePass ? "(الخطوة 1 و 2)" : ""}`}
            </div>
            <div className="mt-1 truncate font-mono text-sm text-[#e6e8ef]">
              {formatPlaceholderDisplay(settings.placeholder)}
              {settings.doublePass && (
                <span className="mx-1.5 text-[#6f778a]">
                  → {formatPlaceholderDisplay(settings.secondaryPlaceholder)}
                </span>
              )}
            </div>
          </div>

          <ArrowLeft className="hidden h-4 w-4 text-[#6f778a] md:block" aria-hidden="true" />

          <div className="rounded-lg bg-[#161922] px-4 py-3">
            <div className="text-[11px] text-[#8f96a8]">3. الحذف التلقائي</div>
            <div className="mt-1 text-sm text-[#4ade80]">
              تختفي الرسالة من القناة
            </div>
          </div>
        </div>
      </div>

      {/* Method: SilentEdit Nonce vs Classic PATCH */}
      <section aria-labelledby="method-section" className="space-y-3">
        <div className="border-b border-white/8 pb-2.5">
          <h2 id="method-section" className="text-base font-semibold text-white">
            طريقة الاستبدال (SilentEdit)
          </h2>
          <p className="mt-1 text-xs text-[#8f96a8]">
            الوضع الافتراضي يدمج خدعة <span className="font-mono text-[#c5cad6]">nonce = message.id</span> من SilentEdit مع الحذف التلقائي للأصل والبديل.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => onUpdate({ editMethod: "nonce" })}
            style={
              settings.editMethod === "nonce"
                ? { backgroundColor: accent.softBg, borderColor: accent.border }
                : undefined
            }
            className={`cursor-pointer rounded-xl border p-4 text-right transition-colors ${
              settings.editMethod === "nonce"
                ? "text-white"
                : "border-white/10 bg-[#12151c] text-[#aeb4c4] hover:border-white/20 hover:text-white"
            }`}
          >
            <div className="text-sm font-semibold">
              SilentEdit بالـ Nonce (الافتراضي)
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#9ca3b5]">
              يرسل النص البديل بنفس <span className="font-mono">nonce</span> الخاص بالرسالة الأصلية لتبديلها محلياً بدون علامة <span className="font-mono">(edited)</span> أو حدث <span className="font-mono">MESSAGE_UPDATE</span>، ثم يحذف الأصل والبديل.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onUpdate({ editMethod: "patch" })}
            style={
              settings.editMethod === "patch"
                ? { backgroundColor: accent.softBg, borderColor: accent.border }
                : undefined
            }
            className={`cursor-pointer rounded-xl border p-4 text-right transition-colors ${
              settings.editMethod === "patch"
                ? "text-white"
                : "border-white/10 bg-[#12151c] text-[#aeb4c4] hover:border-white/20 hover:text-white"
            }`}
          >
            <div className="text-sm font-semibold">تعديل تقليدي (PATCH)</div>
            <p className="mt-1 text-xs leading-relaxed text-[#9ca3b5]">
              يعدّل الرسالة مباشرةً إلى النص البديل ثم يحذفها. يُطلق حدث تعديل ويظهر <span className="font-mono">(edited)</span>، لكنه يغطي اللوجرات التي تستبدل النص فقط.
            </p>
          </button>
        </div>

        <div className="divide-y divide-white/8 rounded-xl border border-white/8 bg-[#12151c] px-4">
          <ToggleSwitch
            id="toggle-override-native-edit"
            checked={settings.overrideNativeEdit}
            onChange={(v) => onUpdate({ overrideNativeEdit: v })}
            label="استبدال التعديل الأصلي (Inject Original Edit)"
            description="يجعل زر التعديل الافتراضي في ديسكورد ينفذ SilentEdit تلقائياً (من نظام dev.loki-vtx.SilentEdit)."
            accentHex={accent.hex}
          />
          <ToggleSwitch
            id="toggle-silent-edit-button"
            checked={settings.showSilentEditButton}
            onChange={(v) => onUpdate({ showSilentEditButton: v })}
            label="إظهار زر Silent Edit بجانب زر Edit"
            description="عند إيقاف الاستبدال التلقائي، يضيف زر Silent Edit لفتح محرر ديسكورد وإرسال التعديل سراً."
            accentHex={accent.hex}
          />
          <ToggleSwitch
            id="toggle-preserve-reply-flags"
            checked={settings.preserveReplyAndFlags}
            onChange={(v) => onUpdate({ preserveReplyAndFlags: v })}
            label="حفظ الردود والمنشن والـ Flags"
            description="يجلب الرسالة الأصلية قبل الاستبدال للحفاظ على message_reference وallowed_mentions وflags."
            accentHex={accent.hex}
          />
          <ToggleSwitch
            id="toggle-parse-filename"
            checked={settings.parseFilenameAttachments}
            onChange={(v) => onUpdate({ parseFilenameAttachments: v })}
            label="دعم المرفقات بصيغة .filename"
            description="يحوّل صيغة .filename <path> داخل التعديل السري إلى مرفقات (حتى 10 ملفات)."
            accentHex={accent.hex}
          />
        </div>
      </section>

      {/* Section 1: Placeholder */}
      <section aria-labelledby="placeholder-section" className="space-y-4">
        <div className="border-b border-white/8 pb-2.5">
          <h2 id="placeholder-section" className="text-base font-semibold text-white">
            النص البديل (Placeholder)
          </h2>
          <p className="mt-1 text-xs text-[#8f96a8]">
            النص الذي يُستبدل به محتوى رسالتك قبل حذفها. الافتراضي هو{" "}
            <span className="font-mono text-[#c5cad6]">** **</span>.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <div>
            <label
              htmlFor="settings-placeholder-input"
              className="mb-2 block text-xs font-medium text-[#c5cad6]"
            >
              النص البديل الأساسي
            </label>
            <input
              id="settings-placeholder-input"
              type="text"
              dir="auto"
              value={placeholderDraft}
              onChange={(e) => handlePrimaryChange(e.target.value)}
              placeholder="** **"
              className={`w-full rounded-lg border bg-[#12151c] px-3.5 py-2.5 font-mono text-sm text-white placeholder-[#5c6375] transition-colors focus:outline-none ${
                primaryValidation.valid
                  ? "border-white/10 focus:border-white/25"
                  : "border-[#dc2626] focus:border-[#ef4444]"
              }`}
            />
            {!primaryValidation.valid ? (
              <p className="mt-2 text-xs text-[#f87171]" role="alert">
                {primaryValidation.error}
              </p>
            ) : (
              <p className="mt-2 text-xs text-[#8f96a8]">{appearance.summary}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="settings-secondary-input"
              className="mb-2 block text-xs font-medium text-[#c5cad6]"
            >
              النص البديل الثاني (للوضع المزدوج)
            </label>
            <input
              id="settings-secondary-input"
              type="text"
              dir="auto"
              value={secondaryDraft}
              onChange={(e) => handleSecondaryChange(e.target.value)}
              placeholder="\u200b"
              disabled={!settings.doublePass}
              className={`w-full rounded-lg border bg-[#12151c] px-3.5 py-2.5 font-mono text-sm text-white placeholder-[#5c6375] transition-colors focus:outline-none disabled:cursor-not-allowed disabled:opacity-45 ${
                secondaryValidation.valid
                  ? "border-white/10 focus:border-white/25"
                  : "border-[#dc2626] focus:border-[#ef4444]"
              }`}
            />
            {!secondaryValidation.valid && settings.doublePass ? (
              <p className="mt-2 text-xs text-[#f87171]" role="alert">
                {secondaryValidation.error}
              </p>
            ) : (
              <p className="mt-2 text-xs text-[#8f96a8]">
                {settings.doublePass
                  ? `يعرض حالياً: ${formatPlaceholderDisplay(settings.secondaryPlaceholder)}`
                  : "فعّل خيار «التعديل المزدوج» بالأسفل لاستخدام النص الثاني."}
              </p>
            )}
          </div>
        </div>

        <div>
          <span className="mb-2 block text-xs font-medium text-[#9ca3b5]">
            قوالب جاهزة
          </span>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
            {PLACEHOLDER_PRESETS.map((preset) => {
              const active = settings.placeholder === preset.value;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handlePrimaryChange(preset.value)}
                  style={
                    active
                      ? {
                          backgroundColor: accent.softBg,
                          borderColor: accent.border,
                          color: "#ffffff",
                        }
                      : undefined
                  }
                  className={`cursor-pointer rounded-lg border px-3 py-2 text-right transition-colors ${
                    active
                      ? ""
                      : "border-white/10 bg-[#12151c] text-[#c5cad6] hover:border-white/20 hover:text-white"
                  }`}
                >
                  <div className="font-mono text-xs font-medium">{preset.label}</div>
                  <div className="mt-0.5 text-[11px] text-[#8f96a8]">
                    {preset.description}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Section 2: Timing */}
      <section aria-labelledby="timing-section" className="space-y-2">
        <div className="border-b border-white/8 pb-2.5">
          <h2 id="timing-section" className="text-base font-semibold text-white">
            التوقيت والحماية من Rate Limit
          </h2>
        </div>

        <div className="grid gap-6 py-4 md:grid-cols-2">
          <div>
            <div className="mb-2.5 flex items-center justify-between text-sm">
              <label htmlFor="settings-delay" className="font-medium text-[#e6e8ef]">
                المهلة بين التعديل والحذف
              </label>
              <span className="text-xs text-[#c5cad6] tabular-nums">
                <span className="font-mono">{settings.delayMs}</span> مللي ثانية
              </span>
            </div>
            <input
              id="settings-delay"
              type="range"
              min={100}
              max={2500}
              step={50}
              value={settings.delayMs}
              style={{ "--slider-accent": accent.hex } as React.CSSProperties}
              onChange={(e) => onUpdate({ delayMs: Number(e.target.value) })}
              className="studio-slider w-full"
            />
            <p className="mt-2 text-xs text-[#8f96a8]">
              مهلة 350–650 مللي ثانية كافية لتسجيل حدث التعديل قبل الحذف بسلاسة.
            </p>
          </div>

          <div>
            <div className="mb-2.5 flex items-center justify-between text-sm">
              <label htmlFor="settings-jitter" className="font-medium text-[#e6e8ef]">
                الحد الأقصى للتفاوت العشوائي
              </label>
              <span className="text-xs text-[#c5cad6] tabular-nums">
                {settings.jitterEnabled ? (
                  <>
                    <span className="font-mono">{settings.jitterMs}</span> مللي ثانية
                  </>
                ) : (
                  "معطّل"
                )}
              </span>
            </div>
            <input
              id="settings-jitter"
              type="range"
              min={0}
              max={500}
              step={20}
              disabled={!settings.jitterEnabled}
              value={settings.jitterMs}
              style={{ "--slider-accent": accent.hex } as React.CSSProperties}
              onChange={(e) => onUpdate({ jitterMs: Number(e.target.value) })}
              className="studio-slider w-full disabled:opacity-40"
            />
            <p className="mt-2 text-xs text-[#8f96a8]">
              يمنع ثبات التوقيت بدقة ميكانيكية عند حذف عدة رسائل متتالية.
            </p>
          </div>
        </div>

        <div className="grid gap-6 pb-4 md:grid-cols-2">
          <div>
            <div className="mb-2.5 flex items-center justify-between text-sm">
              <label htmlFor="settings-bulk-limit" className="font-medium text-[#e6e8ef]">
                العدد الافتراضي للمسح الجماعي
              </label>
              <span className="text-xs text-[#c5cad6] tabular-nums">
                {settings.bulkLimit} رسائل
              </span>
            </div>
            <input
              id="settings-bulk-limit"
              type="range"
              min={1}
              max={25}
              step={1}
              value={settings.bulkLimit}
              style={{ "--slider-accent": accent.hex } as React.CSSProperties}
              onChange={(e) => onUpdate({ bulkLimit: Number(e.target.value) })}
              className="studio-slider w-full"
            />
          </div>

          <div>
            <div className="mb-2.5 flex items-center justify-between text-sm">
              <label htmlFor="settings-bulk-gap" className="font-medium text-[#e6e8ef]">
                الفاصل بين رسائل المسح الجماعي
              </label>
              <span className="text-xs text-[#c5cad6] tabular-nums">
                <span className="font-mono">{settings.bulkGapMs}</span> مللي ثانية
              </span>
            </div>
            <input
              id="settings-bulk-gap"
              type="range"
              min={500}
              max={3000}
              step={100}
              value={settings.bulkGapMs}
              style={{ "--slider-accent": accent.hex } as React.CSSProperties}
              onChange={(e) => onUpdate({ bulkGapMs: Number(e.target.value) })}
              className="studio-slider w-full"
            />
          </div>
        </div>

        <div className="divide-y divide-white/8 border-t border-white/8">
          <ToggleSwitch
            id="toggle-jitter"
            checked={settings.jitterEnabled}
            onChange={(v) => onUpdate({ jitterEnabled: v })}
            label="تفعيل التفاوت الزمني العشوائي (Jitter)"
            description="يضيف تأخيراً بسيطاً متغيراً فوق المهلة الأساسية في كل عملية حذف."
            accentHex={accent.hex}
          />
          <ToggleSwitch
            id="toggle-double-pass"
            checked={settings.doublePass}
            onChange={(v) => onUpdate({ doublePass: v })}
            label="التعديل المزدوج قبل الحذف (Double-pass Edit)"
            description="يعدل الرسالة مرتين (بالنص الأساسي ثم الثانوي) قبل حذفها تلقائياً."
            accentHex={accent.hex}
          />
        </div>
      </section>

      {/* Section 3: UI & Menu appearance */}
      <section aria-labelledby="ui-section" className="space-y-2">
        <div className="border-b border-white/8 pb-2.5">
          <h2 id="ui-section" className="text-base font-semibold text-white">
            الواجهة والقائمة السريعة
          </h2>
        </div>

        <div className="grid gap-6 py-4 md:grid-cols-2">
          <div>
            <label
              htmlFor="settings-hotkey"
              className="mb-2 block text-xs font-medium text-[#c5cad6]"
            >
              اختصار فتح القائمة داخل ديسكورد
            </label>
            <select
              id="settings-hotkey"
              value={settings.hotkey}
              onChange={(e) =>
                onUpdate({ hotkey: e.target.value as HotkeyOption })
              }
              className="w-full cursor-pointer rounded-lg border border-white/10 bg-[#12151c] px-3.5 py-2.5 font-mono text-sm text-white focus:border-white/25 focus:outline-none"
            >
              {HOTKEY_OPTIONS.map((hk) => (
                <option key={hk} value={hk} className="bg-[#12151c]">
                  {hk}
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="mb-2 block text-xs font-medium text-[#c5cad6]">
              لون تمييز القائمة المنبثقة
            </span>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(ACCENT_TOKENS) as MenuAccent[]).map((key) => {
                const token = ACCENT_TOKENS[key];
                const active = settings.menuAccent === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onUpdate({ menuAccent: key })}
                    className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                      active
                        ? "border-white/40 bg-white/8 text-white"
                        : "border-white/10 bg-[#12151c] text-[#9ca3b5] hover:border-white/20 hover:text-white"
                    }`}
                  >
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: token.hex }}
                      aria-hidden="true"
                    />
                    {token.name}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="divide-y divide-white/8 border-t border-white/8">
          <ToggleSwitch
            id="toggle-popover"
            checked={settings.showPopoverButton}
            onChange={(v) => onUpdate({ showPopoverButton: v })}
            label="إظهار زر الحذف الصامت عند تمرير الماوس"
            description="يضيف أيقونة SilentWipe داخل شريط الإجراءات فوق رسائلك مباشرة."
            accentHex={accent.hex}
          />
          <ToggleSwitch
            id="toggle-context"
            checked={settings.showContextMenu}
            onChange={(v) => onUpdate({ showContextMenu: v })}
            label="إضافة خيارات الإضافة في قائمة الزر الأيمن"
            description="يُظهر خيارات الحذف الصامت، التعديل فقط، وفتح قائمة الإعدادات."
            accentHex={accent.hex}
          />
          <ToggleSwitch
            id="toggle-skip-pinned"
            checked={settings.skipPinned}
            onChange={(v) => onUpdate({ skipPinned: v })}
            label="تخطي الرسائل المثبتة عند المسح الجماعي"
            description="يحمي رسائلك المثبتة من الحذف غير المقصود."
            accentHex={accent.hex}
          />
          <ToggleSwitch
            id="toggle-confirm-bulk"
            checked={settings.confirmBulk}
            onChange={(v) => onUpdate({ confirmBulk: v })}
            label="طلب تأكيد قبل المسح الجماعي"
            description="يعرض زر تأكيد ثانٍ داخل القائمة المنبثقة قبل البدء."
            accentHex={accent.hex}
          />
          <ToggleSwitch
            id="toggle-toast"
            checked={settings.showToast}
            onChange={(v) => onUpdate({ showToast: v })}
            label="إظهار إشعار بسيط بعد إتمام الحذف"
            description="يُعلمك بنجاح العملية دون إزعاج أو نوافذ منبثقة كبيرة."
            accentHex={accent.hex}
          />
        </div>
      </section>
    </div>
  );
}
