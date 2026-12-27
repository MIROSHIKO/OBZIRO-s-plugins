import { useEffect, useState } from "react";
import { Eraser, SlidersHorizontal, Trash2, X } from "lucide-react";
import {
  ACCENT_TOKENS,
  PLACEHOLDER_PRESETS,
  type MenuAccent,
  type PluginSettings,
  describeMarkdownAppearance,
  formatPlaceholderDisplay,
  validatePlaceholder,
} from "../utils/pluginCore";
import { ToggleSwitch } from "./ToggleSwitch";

interface FloatingMenuModalProps {
  open: boolean;
  settings: PluginSettings;
  eligibleBulkCount: number;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<PluginSettings>) => void;
  onRunBulkWipe: (count: number) => void;
  onOpenFullSettings: () => void;
}

export function FloatingMenuModal({
  open,
  settings,
  eligibleBulkCount,
  onClose,
  onUpdateSettings,
  onRunBulkWipe,
  onOpenFullSettings,
}: FloatingMenuModalProps) {
  const [draftPlaceholder, setDraftPlaceholder] = useState(settings.placeholder);
  const [bulkCount, setBulkCount] = useState(settings.bulkLimit);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (open) {
      setDraftPlaceholder(settings.placeholder);
      setBulkCount(Math.min(settings.bulkLimit, Math.max(1, eligibleBulkCount || settings.bulkLimit)));
      setConfirming(false);
    }
  }, [open, settings.placeholder, settings.bulkLimit, eligibleBulkCount]);

  useEffect(() => {
    if (!open) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [open, onClose]);

  if (!open) return null;

  const accent = ACCENT_TOKENS[settings.menuAccent];
  const validation = validatePlaceholder(draftPlaceholder);
  const appearance = describeMarkdownAppearance(draftPlaceholder);
  const maxRun = Math.max(1, Math.min(25, bulkCount));

  const handlePlaceholderChange = (next: string) => {
    setDraftPlaceholder(next);
    if (validatePlaceholder(next).valid) {
      onUpdateSettings({ placeholder: next });
    }
  };

  const handleBulkAction = () => {
    if (eligibleBulkCount === 0) return;
    if (settings.confirmBulk && !confirming) {
      setConfirming(true);
      return;
    }
    const targetCount = Math.min(maxRun, eligibleBulkCount);
    onClose();
    onRunBulkWipe(targetCount);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sw-menu-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="fade-in-panel w-full max-w-[440px] overflow-hidden rounded-xl border border-white/12 bg-[#161922] shadow-2xl shadow-black/60">
        {/* Compact menu header */}
        <div className="flex items-center justify-between gap-4 border-b border-white/8 px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white"
              style={{ backgroundColor: accent.hex }}
              aria-hidden="true"
            >
              <Eraser className="h-4.5 w-4.5" />
            </span>
            <div className="min-w-0">
              <h2
                id="sw-menu-title"
                className="truncate text-base font-semibold text-white"
              >
                قائمة SilentWipe السريعة
              </h2>
              <p className="truncate text-xs text-[#8f96a8]">
                <span>
                  {settings.editMethod === "nonce"
                    ? "SilentEdit (Nonce) ← حذف"
                    : "تعديل PATCH ← حذف"}
                </span>
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{settings.hotkey}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق القائمة"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#9ca3b5] transition-colors hover:bg-white/8 hover:text-white"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* Body */}
        <div className="divide-y divide-white/8 px-5">
          {/* Method toggle */}
          <div className="py-3.5">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="font-medium text-[#c5cad6]">طريقة الاستبدال</span>
              <span className="font-mono text-[11px] text-[#8f96a8]">
                {settings.editMethod === "nonce" ? "nonce = message.id" : "PATCH"}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1 rounded-lg border border-white/8 bg-[#0e1015] p-1">
              <button
                type="button"
                onClick={() => onUpdateSettings({ editMethod: "nonce" })}
                className={`cursor-pointer rounded-md px-2 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  settings.editMethod === "nonce"
                    ? "bg-[#222736] text-white"
                    : "text-[#8f96a8] hover:text-white"
                }`}
              >
                SilentEdit (Nonce)
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ editMethod: "patch" })}
                className={`cursor-pointer rounded-md px-2 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  settings.editMethod === "patch"
                    ? "bg-[#222736] text-white"
                    : "text-[#8f96a8] hover:text-white"
                }`}
              >
                تعديل PATCH
              </button>
            </div>
          </div>

          {/* Placeholder editor */}
          <div className="py-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <label
                htmlFor="modal-placeholder-input"
                className="text-xs font-medium text-[#c5cad6]"
              >
                النص البديل قبل الحذف
              </label>
              <span className="font-mono text-[11px] text-[#8f96a8] tabular-nums">
                {formatPlaceholderDisplay(settings.placeholder)}
              </span>
            </div>
            <input
              id="modal-placeholder-input"
              type="text"
              dir="auto"
              value={draftPlaceholder}
              onChange={(e) => handlePlaceholderChange(e.target.value)}
              placeholder="** **"
              className="w-full rounded-lg border border-white/10 bg-[#0e1015] px-3 py-2 font-mono text-sm text-white placeholder-[#5c6375] transition-colors focus:border-white/25 focus:outline-none"
            />
            {!validation.valid ? (
              <p className="mt-1.5 text-xs text-[#f87171]" role="alert">
                {validation.error}
              </p>
            ) : (
              <p className="mt-1.5 text-xs text-[#8f96a8]">{appearance.summary}</p>
            )}

            <div className="mt-3 flex flex-wrap gap-1.5">
              {PLACEHOLDER_PRESETS.slice(0, 4).map((preset) => {
                const active = settings.placeholder === preset.value;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handlePlaceholderChange(preset.value)}
                    style={
                      active
                        ? {
                            backgroundColor: accent.softBg,
                            borderColor: accent.border,
                            color: "#ffffff",
                          }
                        : undefined
                    }
                    className={`cursor-pointer rounded-md border px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                      active
                        ? ""
                        : "border-white/10 bg-white/[0.03] text-[#aeb4c4] hover:border-white/20 hover:text-white"
                    }`}
                  >
                    {preset.id === "bold-space" ? (
                      <span className="font-mono">{preset.label}</span>
                    ) : (
                      preset.label
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Timing & switches */}
          <div className="py-4">
            <div className="mb-2 flex items-center justify-between text-xs">
              <label htmlFor="modal-delay-slider" className="font-medium text-[#c5cad6]">
                المهلة بين التعديل والحذف
              </label>
              <span className="text-[#e6e8ef] tabular-nums">
                <span className="font-mono">{settings.delayMs}</span> مللي
              </span>
            </div>
            <input
              id="modal-delay-slider"
              type="range"
              min={100}
              max={2000}
              step={50}
              value={settings.delayMs}
              style={{ "--slider-accent": accent.hex } as React.CSSProperties}
              onChange={(e) => onUpdateSettings({ delayMs: Number(e.target.value) })}
              className="studio-slider w-full"
            />

            <div className="mt-2 divide-y divide-white/6">
              <ToggleSwitch
                id="modal-override-native"
                checked={settings.overrideNativeEdit}
                onChange={(v) => onUpdateSettings({ overrideNativeEdit: v })}
                label="استبدال التعديل الأصلي بـ SilentEdit"
                description="يجعل Edit الافتراضي يحفظ الردود ويستبدل بـ nonce دون (edited)."
                accentHex={accent.hex}
              />
              <ToggleSwitch
                id="modal-double-pass"
                checked={settings.doublePass}
                onChange={(v) => onUpdateSettings({ doublePass: v })}
                label="تعديل مزدوج قبل الحذف"
                description="ينفذ تعديلين متتابعين قبل إرسال أمر الحذف."
                accentHex={accent.hex}
              />
              <ToggleSwitch
                id="modal-jitter"
                checked={settings.jitterEnabled}
                onChange={(v) => onUpdateSettings({ jitterEnabled: v })}
                label="تفاوت زمني عشوائي"
                description={`يضيف حتى ${settings.jitterMs} مللي ثانية بشكل متغير.`}
                accentHex={accent.hex}
              />
            </div>
          </div>

          {/* Theme accent picker */}
          <div className="flex items-center justify-between gap-3 py-3.5">
            <span className="text-xs font-medium text-[#c5cad6]">لون القائمة</span>
            <div className="flex items-center gap-2">
              {(Object.keys(ACCENT_TOKENS) as MenuAccent[]).map((key) => {
                const token = ACCENT_TOKENS[key];
                const selected = settings.menuAccent === key;
                return (
                  <button
                    key={key}
                    type="button"
                    aria-label={`اختيار لون ${token.name}`}
                    onClick={() => onUpdateSettings({ menuAccent: key })}
                    className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border transition-transform ${
                      selected
                        ? "scale-105 border-white"
                        : "border-white/15 opacity-75 hover:opacity-100"
                    }`}
                    style={{ backgroundColor: token.hex }}
                  >
                    {selected && <span className="h-2 w-2 rounded-full bg-white" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bulk wipe section */}
          <div className="py-4">
            <div className="mb-2 flex items-center justify-between text-xs">
              <label htmlFor="modal-bulk-slider" className="font-medium text-[#c5cad6]">
                مسح جماعي لآخر رسائلي في المحاكي
              </label>
              <span className="text-[#8f96a8] tabular-nums">
                متاح: {eligibleBulkCount} · المحدد: {Math.min(maxRun, Math.max(eligibleBulkCount, 0))}
              </span>
            </div>
            <input
              id="modal-bulk-slider"
              type="range"
              min={1}
              max={10}
              step={1}
              value={Math.min(10, bulkCount)}
              style={{ "--slider-accent": accent.hex } as React.CSSProperties}
              onChange={(e) => {
                setBulkCount(Number(e.target.value));
                setConfirming(false);
              }}
              className="studio-slider w-full"
            />
          </div>
        </div>

        {/* Footer actions */}
        <div className="flex items-center justify-between gap-3 border-t border-white/8 bg-[#12151c] px-5 py-3.5">
          <button
            type="button"
            disabled={eligibleBulkCount === 0}
            onClick={handleBulkAction}
            style={
              eligibleBulkCount > 0 && !confirming
                ? { backgroundColor: accent.hex }
                : undefined
            }
            className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold text-white whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-[#6f778a] ${
              confirming && eligibleBulkCount > 0
                ? "bg-[#dc2626] hover:bg-[#b91c1c]"
                : "hover:opacity-90"
            }`}
          >
            <Trash2 className="h-3.5 w-3.5" />
            {eligibleBulkCount === 0
              ? "لا توجد رسائل متاحة"
              : confirming
                ? `تأكيد مسح ${Math.min(maxRun, eligibleBulkCount)} رسائل`
                : "بدء المسح الصامت"}
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenFullSettings();
            }}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-xs font-medium text-[#c5cad6] whitespace-nowrap transition-colors hover:border-white/20 hover:bg-white/5 hover:text-white"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            كل الإعدادات
          </button>
        </div>
      </div>
    </div>
  );
}
