import { useCallback, useEffect, useRef, useState } from "react";
import { BookOpen, Check, Code2, Copy, Layers, Sparkles } from "lucide-react";
import {
  DEFAULT_GLASS_SETTINGS,
  GLASS_PRESETS,
  LIVE_REPO_INDEX_URL,
  type LiquidGlassSettings,
  sanitizeGlassSettings,
} from "./utils/liquidGlassCore";
import { GlassSimulatorView } from "./components/GlassSimulatorView";
import { GlassCodeExportView } from "./components/GlassCodeExportView";
import { GlassGuideView } from "./components/GlassGuideView";

type ActiveTab = "simulator" | "code" | "guide";

const STORAGE_KEY = "liquidglass_studio_v1";

function loadInitialGlassSettings(): LiquidGlassSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_GLASS_SETTINGS;
    return sanitizeGlassSettings(JSON.parse(raw));
  } catch {
    return DEFAULT_GLASS_SETTINGS;
  }
}

const NAV_ITEMS: Array<{ id: ActiveTab; label: string; icon: typeof Layers }> = [
  { id: "simulator", label: "المحاكي الزجاجي", icon: Layers },
  { id: "code", label: "الكود والمستودع", icon: Code2 },
  { id: "guide", label: "دليل التثبيت", icon: BookOpen },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("simulator");
  const [settings, setSettings] = useState<LiquidGlassSettings>(loadInitialGlassSettings);
  const [toast, setToast] = useState<string | null>(null);
  const [copiedRepo, setCopiedRepo] = useState(false);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage errors
    }
  }, [settings]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const notify = useCallback((text: string) => {
    setToast(text);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const updateSettings = useCallback((patch: Partial<LiquidGlassSettings>) => {
    setSettings((prev) => sanitizeGlassSettings({ ...prev, ...patch }));
  }, []);

  const resetSettings = useCallback(() => {
    setSettings(DEFAULT_GLASS_SETTINGS);
  }, []);

  const handleCopyRepoUrl = async () => {
    try {
      await navigator.clipboard.writeText(LIVE_REPO_INDEX_URL);
      setCopiedRepo(true);
      notify("تم نسخ رابط مستودع Valenced (index.json)");
      setTimeout(() => setCopiedRepo(false), 1800);
    } catch {
      setActiveTab("code");
      notify("افتح تبويب الكود والمستودع لنسخ الرابط");
    }
  };

  const activePreset = GLASS_PRESETS[settings.preset];

  return (
    <div className="relative min-h-screen bg-[#080b12] text-[#e8eef8]">
      {/* Ambient preset backlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[360px] opacity-30 blur-3xl transition-all duration-500"
        style={{
          background: `radial-gradient(60% 70% at 50% 0%, ${activePreset.accentHex}35 0%, transparent 100%)`,
        }}
      />

      {/* Strict 3-zone Top Bar */}
      <header className="sticky top-0 z-30 border-b border-white/8 bg-[#080b12]/90 backdrop-blur-md">
        <div className="mx-auto flex h-15 max-w-[1440px] items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
          {/* Zone 1: Brand wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab("simulator")}
            className="flex cursor-pointer items-center gap-2.5 text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            <span
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[#06101c]"
              style={{
                background: `linear-gradient(135deg, ${activePreset.borderGradient[0]}, ${activePreset.borderGradient[1]})`,
              }}
              aria-hidden="true"
            >
              <Sparkles className="h-4 w-4" />
            </span>
            <span>LiquidGlass</span>
          </button>

          {/* Zone 2: Desktop Navigation */}
          <nav aria-label="التنقل الرئيسي" className="hidden items-center gap-6 md:flex">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative cursor-pointer py-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                    active ? "text-white" : "text-[#8e9bb2] hover:text-white"
                  }`}
                >
                  {item.label}
                  {active && (
                    <span
                      className="absolute inset-x-0 -bottom-[17px] h-0.5 rounded-full"
                      style={{ backgroundColor: activePreset.accentHex }}
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleCopyRepoUrl}
              style={{ backgroundColor: activePreset.accentHex }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-[#06101c] whitespace-nowrap shrink-0 transition-opacity hover:opacity-90"
            >
              {copiedRepo ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  تم النسخ
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  نسخ رابط المستودع
                </>
              )}
            </button>
          </div>
        </div>

        {/* Mobile Nav Row */}
        <nav
          aria-label="التنقل على الهاتف"
          className="flex items-center gap-1 overflow-x-auto border-t border-white/6 px-3 py-2 md:hidden"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active ? "bg-white/12 text-white" : "text-[#8e9bb2] hover:text-white"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content */}
      <main className="relative z-10 mx-auto max-w-[1440px] px-4 pt-6 sm:px-6 lg:px-8 lg:pt-8">
        {activeTab === "simulator" && (
          <GlassSimulatorView
            settings={settings}
            onUpdate={updateSettings}
            onReset={resetSettings}
            onNotify={notify}
          />
        )}

        {activeTab === "code" && (
          <GlassCodeExportView settings={settings} onNotify={notify} />
        )}

        {activeTab === "guide" && (
          <GlassGuideView
            settings={settings}
            onGoToCode={() => setActiveTab("code")}
          />
        )}
      </main>

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-xl border border-white/15 bg-[#0f1523]/95 px-4 py-2.5 text-xs font-medium text-white shadow-2xl shadow-black/60 backdrop-blur-md whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
