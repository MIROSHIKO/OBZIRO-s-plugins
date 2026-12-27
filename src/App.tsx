import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  Check,
  Code2,
  Copy,
  Eraser,
  MessageSquare,
  SlidersHorizontal,
} from "lucide-react";
import {
  ACCENT_TOKENS,
  DEFAULT_SETTINGS,
  type LoggerEvent,
  type LoggerMode,
  type PluginSettings,
  type SimMessage,
  applySilentEdit,
  buildLoggerEvent,
  computeWipeDelay,
  formatClock,
  formatPlaceholderDisplay,
  generatePluginIndexTsx,
  getEligibleBulkIds,
  parseSilentEditAttachments,
  sanitizeSettings,
} from "./utils/pluginCore";
import { createInitialLogs, createInitialMessages } from "./data/seedMessages";
import { SimulatorView } from "./components/SimulatorView";
import { SettingsView } from "./components/SettingsView";
import { CodeExportView } from "./components/CodeExportView";
import { SetupGuideView } from "./components/SetupGuideView";
import { FloatingMenuModal } from "./components/FloatingMenuModal";

type ActiveTab = "simulator" | "settings" | "code" | "guide";

const STORAGE_KEY = "silentwipe_settings_v1";
const REPO_STORAGE_KEY = "silentwipe_github_repo_v1";

function loadInitialSettings(): PluginSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return sanitizeSettings(JSON.parse(raw));
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function loadInitialRepo(): string {
  try {
    return (
      window.localStorage.getItem(REPO_STORAGE_KEY) ||
      "https://github.com/MIROSHIKO/OBZIRO-s-plugins"
    );
  } catch {
    return "https://github.com/MIROSHIKO/OBZIRO-s-plugins";
  }
}

const NAV_ITEMS: { id: ActiveTab; label: string; icon: typeof MessageSquare }[] = [
  { id: "simulator", label: "المحاكي التفاعلي", icon: MessageSquare },
  { id: "settings", label: "قائمة الإعدادات", icon: SlidersHorizontal },
  { id: "code", label: "كود الإضافة", icon: Code2 },
  { id: "guide", label: "دليل التثبيت", icon: BookOpen },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("simulator");
  const [settings, setSettings] = useState<PluginSettings>(loadInitialSettings);
  const [repoInput, setRepoInput] = useState<string>(loadInitialRepo);
  const [messages, setMessages] = useState<SimMessage[]>(createInitialMessages);
  const [logs, setLogs] = useState<LoggerEvent[]>(createInitialLogs);
  const [loggerMode, setLoggerMode] = useState<LoggerMode>("overwrite");
  const [menuOpen, setMenuOpen] = useState(false);
  const [isBulkRunning, setIsBulkRunning] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [copiedQuick, setCopiedQuick] = useState(false);

  const messagesRef = useRef<SimMessage[]>(messages);
  const settingsRef = useRef<PluginSettings>(settings);
  const loggerModeRef = useRef<LoggerMode>(loggerMode);
  const activeWipesRef = useRef<Set<string>>(new Set());
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    settingsRef.current = settings;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
  }, [settings]);

  useEffect(() => {
    try {
      window.localStorage.setItem(REPO_STORAGE_KEY, repoInput);
    } catch {
      // Ignore storage quota errors
    }
  }, [repoInput]);

  useEffect(() => {
    loggerModeRef.current = loggerMode;
  }, [loggerMode]);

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

  const updateSettings = useCallback((patch: Partial<PluginSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetSettings = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
    notify("تمت استعادة الإعدادات الافتراضية (** **)");
  }, [notify]);

  // Listen to configured hotkey to preview the floating menu
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (isTyping) return;

      const parts = settings.hotkey.toLowerCase().split("+").map((p) => p.trim());
      const key = parts[parts.length - 1];
      const matches =
        e.shiftKey === parts.includes("shift") &&
        e.altKey === parts.includes("alt") &&
        (e.ctrlKey || e.metaKey) === (parts.includes("ctrl") || parts.includes("cmd")) &&
        e.key.toLowerCase() === key;

      if (matches) {
        e.preventDefault();
        setMenuOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [settings.hotkey]);

  const sleep = (ms: number) =>
    new Promise<void>((resolve) => window.setTimeout(resolve, ms));

  const appendLog = useCallback((entry: LoggerEvent) => {
    setLogs((prev) => [entry, ...prev].slice(0, 60));
  }, []);

  const handleSendMessage = useCallback(
    (content: string) => {
      const now = formatClock();
      const newMsg: SimMessage = {
        id: `msg-${Date.now()}`,
        author: "أنت",
        handle: "valanced.me",
        avatarColor: ACCENT_TOKENS[settingsRef.current.menuAccent].hex,
        avatarInitials: "أ",
        isOwn: true,
        content,
        originalContent: content,
        timestamp: now,
        edited: false,
        phase: "idle",
      };
      setMessages((prev) => [...prev, newMsg]);
      appendLog(buildLoggerEvent("CREATE", newMsg, loggerModeRef.current, now));
    },
    [appendLog]
  );

  const handleSilentEditOnly = useCallback(
    (messageId: string) => {
      const target = messagesRef.current.find((m) => m.id === messageId);
      if (!target || target.phase !== "idle") return;
      const cfg = settingsRef.current;
      const placeholder = cfg.placeholder;
      const prevContent = target.content;
      const updated = applySilentEdit(target, placeholder, "idle", undefined, cfg.editMethod);
      setMessages((prev) => prev.map((m) => (m.id === messageId ? updated : m)));
      appendLog(
        buildLoggerEvent(
          cfg.editMethod === "nonce" ? "NONCE_REPLACE" : "UPDATE",
          updated,
          loggerModeRef.current,
          formatClock(),
          prevContent
        )
      );
      if (cfg.showToast) {
        notify(
          cfg.editMethod === "nonce"
            ? `استبدال SilentEdit (nonce) إلى ${formatPlaceholderDisplay(placeholder)} بدون علامة تعديل`
            : `تم التعديل الصامت إلى ${formatPlaceholderDisplay(placeholder)}`
        );
      }
    },
    [appendLog, notify]
  );

  const handleInteractiveSilentEdit = useCallback(
    (messageId: string, rawText: string) => {
      const target = messagesRef.current.find((m) => m.id === messageId);
      if (!target || target.phase !== "idle") return;
      const cfg = settingsRef.current;
      const prevContent = target.content;
      const parsed = cfg.parseFilenameAttachments
        ? parseSilentEditAttachments(rawText)
        : { content: rawText, attachments: undefined };
      const nextContent = parsed.content || (parsed.attachments?.length ? "" : target.content);
      const updated = applySilentEdit(
        target,
        nextContent,
        "idle",
        undefined,
        cfg.editMethod,
        parsed.attachments
      );
      setMessages((prev) => prev.map((m) => (m.id === messageId ? updated : m)));
      appendLog(
        buildLoggerEvent(
          cfg.editMethod === "nonce" ? "NONCE_REPLACE" : "UPDATE",
          updated,
          loggerModeRef.current,
          formatClock(),
          prevContent
        )
      );
      if (cfg.showToast) {
        notify(
          cfg.editMethod === "nonce"
            ? "تم التعديل السري (SilentEdit nonce) مع حفظ الرد وبدون علامة تعديل"
            : "تم تعديل الرسالة عبر PATCH"
        );
      }
    },
    [appendLog, notify]
  );

  const handleSilentWipe = useCallback(
    async (messageId: string) => {
      if (activeWipesRef.current.has(messageId)) return;
      const original = messagesRef.current.find((m) => m.id === messageId);
      if (!original) return;

      activeWipesRef.current.add(messageId);
      try {
        const cfg = settingsRef.current;
        const firstWait = computeWipeDelay(cfg.delayMs, cfg.jitterEnabled, cfg.jitterMs);
        const firstPlaceholder = cfg.placeholder;
        const prevContent = original.content;
        const eventKind = cfg.editMethod === "nonce" ? "NONCE_REPLACE" : "UPDATE";

        // Pass 1: SilentEdit (nonce replace) or classic PATCH edit
        const afterPass1 = applySilentEdit(
          original,
          firstPlaceholder,
          "editing",
          firstWait,
          cfg.editMethod
        );
        setMessages((prev) => prev.map((m) => (m.id === messageId ? afterPass1 : m)));
        appendLog(
          buildLoggerEvent(eventKind, afterPass1, loggerModeRef.current, formatClock(), prevContent)
        );
        await sleep(firstWait);

        let latest = afterPass1;

        // Optional Pass 2: Double-pass replace
        if (cfg.doublePass) {
          const secondWait = Math.max(160, Math.floor(firstWait * 0.6));
          const afterPass2 = applySilentEdit(
            latest,
            cfg.secondaryPlaceholder,
            "editing_pass2",
            secondWait,
            cfg.editMethod
          );
          setMessages((prev) => prev.map((m) => (m.id === messageId ? afterPass2 : m)));
          appendLog(
            buildLoggerEvent(
              eventKind,
              afterPass2,
              loggerModeRef.current,
              formatClock(),
              latest.content
            )
          );
          latest = afterPass2;
          await sleep(secondWait);
        }

        // Phase 3: Delete
        const deleteWait = 220;
        const deletingState: SimMessage = {
          ...latest,
          phase: "deleting",
          phaseDurationMs: deleteWait,
        };
        setMessages((prev) => prev.map((m) => (m.id === messageId ? deletingState : m)));
        await sleep(deleteWait);

        setMessages((prev) => prev.filter((m) => m.id !== messageId));
        appendLog(
          buildLoggerEvent("DELETE", deletingState, loggerModeRef.current, formatClock())
        );

        if (cfg.showToast) {
          notify("تم الحذف الصامت بنجاح");
        }
      } finally {
        activeWipesRef.current.delete(messageId);
      }
    },
    [appendLog, notify]
  );

  const handleNormalDelete = useCallback(
    (messageId: string) => {
      const target = messagesRef.current.find((m) => m.id === messageId);
      if (!target || target.phase !== "idle") return;
      setMessages((prev) => prev.filter((m) => m.id !== messageId));
      appendLog(buildLoggerEvent("DELETE", target, loggerModeRef.current, formatClock()));
      notify("تم الحذف العادي — لاحظ ظهور النص الأصلي في فاحص اللوج");
    },
    [appendLog, notify]
  );

  const handleRunBulkWipe = useCallback(
    async (count: number) => {
      if (isBulkRunning) return;
      const ids = getEligibleBulkIds(
        messagesRef.current,
        count,
        settingsRef.current.skipPinned
      );
      if (ids.length === 0) return;

      setIsBulkRunning(true);
      try {
        for (const id of ids) {
          await handleSilentWipe(id);
          await sleep(Math.min(550, Math.max(200, Math.floor(settingsRef.current.bulkGapMs * 0.35))));
        }
        notify(`تم مسح ${ids.length} رسائل صامتاً`);
      } finally {
        setIsBulkRunning(false);
      }
    },
    [handleSilentWipe, isBulkRunning, notify]
  );

  const handleResetDemo = useCallback(() => {
    activeWipesRef.current.clear();
    setMessages(createInitialMessages());
    setLogs(createInitialLogs());
    notify("تمت إعادة الرسائل التجريبية");
  }, [notify]);

  const handleQuickCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(generatePluginIndexTsx(settings));
      setCopiedQuick(true);
      notify("تم نسخ كود js/index.ts");
      setTimeout(() => setCopiedQuick(false), 1800);
    } catch {
      setActiveTab("code");
      notify("افتح تبويب كود الإضافة لنسخ الملف");
    }
  };

  const eligibleBulkCount = useMemo(
    () => getEligibleBulkIds(messages, 25, settings.skipPinned).length,
    [messages, settings.skipPinned]
  );

  const accent = ACCENT_TOKENS[settings.menuAccent];

  return (
    <div className="min-h-screen bg-[#0e1015] text-[#e6e8ef]">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-white/8 bg-[#0e1015]/95 backdrop-blur-md">
        <div className="mx-auto flex h-15 max-w-[1440px] items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
          {/* Zone 1: Single brand wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab("simulator")}
            className="flex cursor-pointer items-center gap-2.5 text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            <span
              className="flex h-7 w-7 items-center justify-center rounded-lg text-white"
              style={{ backgroundColor: accent.hex }}
              aria-hidden="true"
            >
              <Eraser className="h-4 w-4" />
            </span>
            <span>SilentWipe</span>
          </button>

          {/* Zone 2: 4 clean single-line nav links (desktop) */}
          <nav
            aria-label="التنقل الرئيسي"
            className="hidden items-center gap-6 md:flex"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative cursor-pointer py-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                    active ? "text-white" : "text-[#8f96a8] hover:text-white"
                  }`}
                >
                  {item.label}
                  {active && (
                    <span
                      className="absolute inset-x-0 -bottom-[17px] h-0.5 rounded-full"
                      style={{ backgroundColor: accent.hex }}
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleQuickCopyCode}
              style={{ backgroundColor: accent.hex }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-opacity hover:opacity-90"
            >
              {copiedQuick ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  تم النسخ
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  نسخ الكود
                </>
              )}
            </button>
          </div>
        </div>

        {/* Mobile navigation row */}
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
                  active
                    ? "bg-white/10 text-white"
                    : "text-[#8f96a8] hover:text-white"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content Area */}
      <main className="mx-auto max-w-[1440px] px-4 pt-6 sm:px-6 lg:px-8 lg:pt-8">
        {activeTab === "simulator" && (
          <SimulatorView
            messages={messages}
            logs={logs}
            loggerMode={loggerMode}
            settings={settings}
            eligibleBulkCount={eligibleBulkCount}
            isBulkRunning={isBulkRunning}
            onLoggerModeChange={setLoggerMode}
            onSendMessage={handleSendMessage}
            onSilentWipe={handleSilentWipe}
            onSilentEditOnly={handleSilentEditOnly}
            onInteractiveSilentEdit={handleInteractiveSilentEdit}
            onNormalDelete={handleNormalDelete}
            onRunBulkWipe={handleRunBulkWipe}
            onResetDemo={handleResetDemo}
            onClearLogs={() => setLogs([])}
            onOpenMenuPreview={() => setMenuOpen(true)}
            onNotify={notify}
          />
        )}

        {activeTab === "settings" && (
          <SettingsView
            settings={settings}
            onUpdate={updateSettings}
            onReset={resetSettings}
            onOpenMenuPreview={() => setMenuOpen(true)}
          />
        )}

        {activeTab === "code" && (
          <CodeExportView
            settings={settings}
            repoInput={repoInput}
            onRepoInputChange={setRepoInput}
            onNotify={notify}
          />
        )}

        {activeTab === "guide" && (
          <SetupGuideView
            settings={settings}
            onGoToCode={() => setActiveTab("code")}
          />
        )}
      </main>

      {/* Floating Beautiful SilentWipe Menu Modal */}
      <FloatingMenuModal
        open={menuOpen}
        settings={settings}
        eligibleBulkCount={eligibleBulkCount}
        onClose={() => setMenuOpen(false)}
        onUpdateSettings={updateSettings}
        onRunBulkWipe={handleRunBulkWipe}
        onOpenFullSettings={() => setActiveTab("settings")}
      />

      {/* Non-blocking Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-lg border border-white/12 bg-[#161922] px-4 py-2.5 text-xs font-medium text-white shadow-xl shadow-black/50 whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
