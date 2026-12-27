import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  CornerUpLeft,
  Eraser,
  Hash,
  Paperclip,
  Pencil,
  Pin,
  RotateCcw,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import {
  ACCENT_TOKENS,
  type LoggerEvent,
  type LoggerMode,
  type PluginSettings,
  type SimMessage,
  formatPlaceholderDisplay,
} from "../utils/pluginCore";

interface ContextMenuState {
  messageId: string;
  x: number;
  y: number;
}

interface SimulatorViewProps {
  messages: SimMessage[];
  logs: LoggerEvent[];
  loggerMode: LoggerMode;
  settings: PluginSettings;
  eligibleBulkCount: number;
  isBulkRunning: boolean;
  onLoggerModeChange: (mode: LoggerMode) => void;
  onSendMessage: (content: string) => void;
  onSilentWipe: (messageId: string) => void;
  onSilentEditOnly: (messageId: string) => void;
  onInteractiveSilentEdit: (messageId: string, nextText: string) => void;
  onNormalDelete: (messageId: string) => void;
  onRunBulkWipe: (count: number) => void;
  onResetDemo: () => void;
  onClearLogs: () => void;
  onOpenMenuPreview: () => void;
  onNotify: (msg: string) => void;
}

export function SimulatorView({
  messages,
  logs,
  loggerMode,
  settings,
  eligibleBulkCount,
  isBulkRunning,
  onLoggerModeChange,
  onSendMessage,
  onSilentWipe,
  onSilentEditOnly,
  onInteractiveSilentEdit,
  onNormalDelete,
  onRunBulkWipe,
  onResetDemo,
  onClearLogs,
  onOpenMenuPreview,
  onNotify,
}: SimulatorViewProps) {
  const [composer, setComposer] = useState("");
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const accent = ACCENT_TOKENS[settings.menuAccent];

  const startInlineSilentEdit = (msg: SimMessage) => {
    setEditingId(msg.id);
    setEditDraft(msg.content);
  };

  const commitInlineSilentEdit = (messageId: string) => {
    const trimmed = editDraft.trim();
    if (!trimmed) return;
    onInteractiveSilentEdit(messageId, trimmed);
    setEditingId(null);
    setEditDraft("");
  };

  useEffect(() => {
    const close = () => setContextMenu(null);
    window.addEventListener("click", close);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("resize", close);
    };
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = composer.trim();
    if (!trimmed) return;
    onSendMessage(trimmed);
    setComposer("");
  };

  const handleContextMenu = (e: React.MouseEvent, message: SimMessage) => {
    if (!settings.showContextMenu || !message.isOwn || message.phase !== "idle") return;
    e.preventDefault();
    const menuWidth = 236;
    const menuHeight = 228;
    const x = Math.min(Math.max(12, e.clientX), window.innerWidth - menuWidth - 12);
    const y = Math.min(Math.max(12, e.clientY), window.innerHeight - menuHeight - 12);
    setContextMenu({ messageId: message.id, x, y });
  };

  const targetContextMessage = contextMenu
    ? messages.find((m) => m.id === contextMenu.messageId)
    : undefined;

  return (
    <div className="fade-in-panel space-y-6 pb-8">
      {/* Compact workspace intro & quick controls */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            تجربة الحذف الصامت مباشرة
          </h1>
          <p className="mt-1.5 text-sm text-[#9ca3b5]">
            <span>
              {settings.editMethod === "nonce"
                ? "الوضع: SilentEdit (nonce) ← حذف تلقائي"
                : "الوضع: تعديل PATCH ← حذف تلقائي"}
            </span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span>النص البديل:</span>{" "}
            <span className="font-mono text-[#e6e8ef]">
              {formatPlaceholderDisplay(settings.placeholder)}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={eligibleBulkCount === 0 || isBulkRunning}
            onClick={() => onRunBulkWipe(Math.min(3, eligibleBulkCount))}
            style={
              eligibleBulkCount > 0 && !isBulkRunning
                ? { backgroundColor: accent.hex }
                : undefined
            }
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-[#6f778a]"
          >
            <Eraser className="h-3.5 w-3.5" />
            {isBulkRunning
              ? "جارٍ المسح..."
              : `مسح آخر ${Math.min(3, Math.max(eligibleBulkCount, 0))} رسائل`}
          </button>

          <button
            type="button"
            onClick={onOpenMenuPreview}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 bg-[#161922] px-3.5 py-2 text-xs font-medium text-[#e6e8ef] whitespace-nowrap transition-colors hover:border-white/20 hover:bg-[#1c202b]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            معاينة القائمة
          </button>

          <button
            type="button"
            onClick={onResetDemo}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-xs font-medium text-[#9ca3b5] whitespace-nowrap transition-colors hover:border-white/20 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            إعادة الرسائل
          </button>
        </div>
      </div>

      {/* Main 2-column split */}
      <div className="grid items-stretch gap-5 lg:grid-cols-12">
        {/* Discord Chat Simulator */}
        <section
          aria-label="محاكي قناة ديسكورد"
          className="flex min-h-[540px] flex-col overflow-hidden rounded-xl border border-white/8 bg-[#1a1d26] lg:col-span-7"
        >
          {/* Channel bar */}
          <div className="flex items-center justify-between gap-3 border-b border-white/8 bg-[#151821] px-4 py-3">
            <div className="flex min-w-0 items-center gap-2">
              <Hash className="h-4.5 w-4.5 shrink-0 text-[#7d8597]" aria-hidden="true" />
              <span className="truncate text-sm font-semibold text-white">عام</span>
              <span className="text-xs text-[#6f778a]" aria-hidden="true">·</span>
              <span className="truncate text-xs text-[#8f96a8]">سيرفر Valanced التجريبي</span>
            </div>
            <span className="shrink-0 text-xs text-[#8f96a8] tabular-nums">
              {messages.length} رسالة
            </span>
          </div>

          {/* Messages list */}
          <div className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
            {messages.length === 0 ? (
              <div className="flex h-full min-h-[300px] flex-col items-center justify-center px-6 text-center">
                <p className="text-sm font-medium text-[#c5cad6]">
                  تم مسح كل الرسائل من القناة
                </p>
                <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-[#8f96a8]">
                  أرسل رسالة جديدة بالأسفل أو أعد الرسائل التجريبية لمواصلة اختبار SilentWipe.
                </p>
                <button
                  type="button"
                  onClick={onResetDemo}
                  className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-white/[0.08]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  استعادة الرسائل التجريبية
                </button>
              </div>
            ) : (
              messages.map((msg) => {
                const isBusy = msg.phase !== "idle";
                return (
                  <article
                    key={msg.id}
                    onContextMenu={(e) => handleContextMenu(e, msg)}
                    data-testid={`message-${msg.id}`}
                    data-phase={msg.phase}
                    className={`group relative rounded-lg px-3 py-2.5 transition-all duration-200 ${
                      msg.phase === "deleting"
                        ? "scale-[0.98] opacity-35"
                        : "hover:bg-white/[0.035]"
                    }`}
                  >
                    {/* Desktop hover action bar (moved below text on mobile so it never overlaps) */}
                    <div className="flex items-start gap-3">
                      <div
                        className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white select-none"
                        style={{ backgroundColor: msg.avatarColor }}
                        aria-hidden="true"
                      >
                        {msg.avatarInitials}
                      </div>

                      <div className="min-w-0 flex-1 pl-0 sm:pl-36">
                        {msg.replyTo && (
                          <div className="mb-1 flex items-center gap-1.5 text-[11px] text-[#8f96a8]">
                            <CornerUpLeft className="h-3 w-3 shrink-0 text-[#6f778a]" aria-hidden="true" />
                            <span className="font-medium text-[#c5cad6]">{msg.replyTo.author}</span>
                            <span className="truncate opacity-80">{msg.replyTo.content}</span>
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-semibold text-white">{msg.author}</span>
                          <span className="font-mono text-[11px] text-[#7d8597] tabular-nums">
                            {msg.timestamp}
                          </span>
                          {msg.pinned && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-amber-300/90">
                              <Pin className="h-3 w-3" />
                              مثبتة
                            </span>
                          )}
                          {msg.edited && (
                            <span className="text-[11px] text-[#7d8597]">(تم التعديل)</span>
                          )}
                        </div>

                        {editingId === msg.id ? (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              commitInlineSilentEdit(msg.id);
                            }}
                            className="mt-2 space-y-2 rounded-lg border border-white/12 bg-[#12151c] p-2.5"
                          >
                            <label htmlFor={`silent-edit-input-${msg.id}`} className="sr-only">
                              نص التعديل السري
                            </label>
                            <input
                              id={`silent-edit-input-${msg.id}`}
                              type="text"
                              autoFocus
                              value={editDraft}
                              onChange={(e) => setEditDraft(e.target.value)}
                              placeholder="اكتب النص الجديد (يدعم .filename path/file.png)..."
                              className="w-full rounded-md border border-white/10 bg-[#0e1015] px-3 py-1.5 text-sm text-white placeholder-[#5c6375] focus:border-white/25 focus:outline-none"
                            />
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#8f96a8]">
                              <span>
                                وضع SilentEdit:{" "}
                                <span className="font-mono text-[#c5cad6]">
                                  {settings.editMethod === "nonce" ? "nonce = ID (بدون علامة تعديل)" : "PATCH"}
                                </span>
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingId(null);
                                    setEditDraft("");
                                  }}
                                  className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-white/10 px-2.5 py-1 text-[11px] text-[#c5cad6] hover:bg-white/5 hover:text-white"
                                >
                                  <X className="h-3 w-3" />
                                  إلغاء
                                </button>
                                <button
                                  type="submit"
                                  disabled={!editDraft.trim()}
                                  style={editDraft.trim() ? { backgroundColor: accent.hex } : undefined}
                                  className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-[#6f778a]"
                                >
                                  <Check className="h-3 w-3" />
                                  حفظ التعديل السري
                                </button>
                              </div>
                            </div>
                          </form>
                        ) : (
                          <>
                            {msg.content && (
                              <p
                                className={`mt-1 break-words text-sm leading-relaxed ${
                                  msg.edited ? "font-mono text-[#c5cad6]" : "text-[#d9dde8]"
                                }`}
                              >
                                {msg.content === "\u200b" ? (
                                  <span className="italic text-[#7d8597]">
                                    [رسالة غير مرئية — U+200B]
                                  </span>
                                ) : (
                                  msg.content
                                )}
                              </p>
                            )}
                            {msg.attachments && msg.attachments.length > 0 && (
                              <div className="mt-1.5 flex flex-wrap gap-1.5">
                                {msg.attachments.map((att) => (
                                  <span
                                    key={att.id}
                                    dir="ltr"
                                    className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-[#12151c] px-2 py-0.5 font-mono text-[11px] text-[#a5b4fc]"
                                  >
                                    <Paperclip className="h-3 w-3" />
                                    {att.filename}
                                  </span>
                                ))}
                              </div>
                            )}
                          </>
                        )}

                        {msg.isOwn && !isBusy && editingId !== msg.id && settings.showPopoverButton && (
                          <div className="mt-2.5 inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#12151c] p-0.5 shadow-lg transition-opacity duration-150 sm:absolute sm:top-2 sm:left-3 sm:z-10 sm:mt-0 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                            <button
                              type="button"
                              onClick={() => startInlineSilentEdit(msg)}
                              aria-label={`تعديل سري لرسالة: ${msg.content.slice(0, 24)}`}
                              className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md px-2 text-[11px] font-medium text-[#d7dce8] whitespace-nowrap transition-colors hover:bg-white/10 hover:text-white"
                            >
                              <Pencil className="h-3 w-3" />
                              تعديل سري
                            </button>
                            <button
                              type="button"
                              onClick={() => onSilentWipe(msg.id)}
                              aria-label={`حذف صامت لرسالة: ${msg.content.slice(0, 24)}`}
                              style={{ color: "#ffffff", backgroundColor: accent.hex }}
                              className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md px-2 text-[11px] font-medium whitespace-nowrap transition-opacity hover:opacity-90"
                            >
                              <Eraser className="h-3 w-3" />
                              حذف صامت
                            </button>
                            <button
                              type="button"
                              title="حذف عادي للمقارنة في فاحص اللوج"
                              aria-label={`حذف عادي للمقارنة: ${msg.content.slice(0, 24)}`}
                              onClick={() => onNormalDelete(msg.id)}
                              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-[#9ca3b5] transition-colors hover:bg-[#dc2626]/20 hover:text-[#f87171]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}

                        {/* Live edit -> delete phase bar */}
                        {isBusy && (
                          <div className="mt-2 space-y-1.5">
                            <div className="flex items-center justify-between text-[11px] text-[#aeb4c4]">
                              <span>
                                {msg.phase === "editing" &&
                                  (settings.editMethod === "nonce"
                                    ? "الخطوة 1: استبدال SilentEdit بـ nonce..."
                                    : "الخطوة 1: جارٍ التعديل الصامت...")}
                                {msg.phase === "editing_pass2" && "الخطوة 2: الاستبدال المزدوج..."}
                                {msg.phase === "deleting" && "الخطوة الأخيرة: حذف الأصل والبديل تلقائياً..."}
                              </span>
                              <span className="font-mono tabular-nums">
                                {msg.phaseDurationMs}ms
                              </span>
                            </div>
                            <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
                              <div
                                className="wipe-progress-bar h-full w-full rounded-full"
                                style={
                                  {
                                    backgroundColor:
                                      msg.phase === "deleting" ? "#ef4444" : accent.hex,
                                    "--wipe-duration": `${msg.phaseDurationMs ?? 450}ms`,
                                  } as React.CSSProperties
                                }
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Message composer */}
          <form
            onSubmit={handleSubmit}
            className="border-t border-white/8 bg-[#151821] p-3"
          >
            <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#0e1015] px-3 py-1.5 focus-within:border-white/25">
              <label htmlFor="sim-composer" className="sr-only">
                اكتب رسالة تجريبية
              </label>
              <input
                id="sim-composer"
                type="text"
                value={composer}
                onChange={(e) => setComposer(e.target.value)}
                placeholder="اكتب رسالة تجريبية ثم اضغط Enter وجرّب حذفها..."
                className="w-full bg-transparent py-1.5 text-sm text-white placeholder-[#6f778a] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!composer.trim()}
                style={composer.trim() ? { backgroundColor: accent.hex } : undefined}
                aria-label="إرسال الرسالة التجريبية"
                className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-[#6f778a]"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </div>
          </form>
        </section>

        {/* Side-by-side Logger & Bot Inspector */}
        <section
          aria-label="فاحص اللوج والبوتات"
          className="flex min-h-[540px] flex-col overflow-hidden rounded-xl border border-white/8 bg-[#12151c] lg:col-span-5"
        >
          <div className="space-y-3 border-b border-white/8 px-4 py-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-white">
                فاحص اللوج والبوتات
              </h2>
              {logs.length > 0 && (
                <button
                  type="button"
                  onClick={onClearLogs}
                  className="cursor-pointer text-xs text-[#8f96a8] transition-colors hover:text-white"
                >
                  مسح السجل
                </button>
              )}
            </div>

            {/* Interactive mode switch */}
            <div
              className="grid grid-cols-2 gap-1 rounded-lg border border-white/8 bg-[#0e1015] p-1"
              role="tablist"
              aria-label="نوع اللوجر المحاكى"
            >
              <button
                type="button"
                role="tab"
                aria-selected={loggerMode === "overwrite"}
                onClick={() => onLoggerModeChange("overwrite")}
                className={`cursor-pointer rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  loggerMode === "overwrite"
                    ? "bg-[#222736] text-white"
                    : "text-[#8f96a8] hover:text-white"
                }`}
              >
                لوجر يستبدل المحتوى
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={loggerMode === "cache"}
                onClick={() => onLoggerModeChange("cache")}
                className={`cursor-pointer rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  loggerMode === "cache"
                    ? "bg-[#222736] text-white"
                    : "text-[#8f96a8] hover:text-white"
                }`}
              >
                بوت يحفظ الأصل بالكاش
              </button>
            </div>

            <p className="text-xs leading-relaxed text-[#8f96a8]">
              {loggerMode === "overwrite"
                ? "يحاكي إضافات اللوج التي تُحدّث النص المخزن عند التعديل — عند الحذف لا ترى سوى النص البديل."
                : "يحاكي بوتات السيرفرات التي تخزّن النص لحظة الإرسال — يوضح بصدق ما يمكن للبوت رؤيته."}
            </p>
          </div>

          <div className="flex-1 divide-y divide-white/8 overflow-y-auto px-4">
            {logs.length === 0 ? (
              <div className="flex h-full min-h-[260px] flex-col items-center justify-center text-center">
                <p className="text-sm text-[#c5cad6]">لا توجد أحداث مسجلة بعد</p>
                <p className="mt-1 text-xs text-[#8f96a8]">
                  أرسل أو احذف رسالة لمشاهدة ما يلتقطه اللوجر هنا.
                </p>
              </div>
            ) : (
              logs.map((event) => {
                const isDelete = event.kind === "DELETE";
                const isUpdate = event.kind === "UPDATE";
                const isNonce = event.kind === "NONCE_REPLACE";

                return (
                  <div key={event.id} className="py-3.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-[11px] font-semibold ${
                            isDelete
                              ? event.originalExposed
                                ? "text-[#f87171]"
                                : "text-[#4ade80]"
                              : isNonce
                                ? "text-[#818cf8]"
                                : isUpdate
                                  ? "text-[#fbbf24]"
                                  : "text-[#8f96a8]"
                          }`}
                        >
                          {event.kind === "CREATE" && "إرسال"}
                          {event.kind === "NONCE_REPLACE" && "استبدال Nonce"}
                          {event.kind === "UPDATE" && "تعديل"}
                          {event.kind === "DELETE" && "حذف"}
                        </span>
                        <span className="text-[#6f778a]" aria-hidden="true">·</span>
                        <span className="font-medium text-[#d1d5e0]">{event.author}</span>
                      </div>
                      <span className="font-mono text-[11px] text-[#7d8597] tabular-nums">
                        {event.timestamp}
                      </span>
                    </div>

                    <div
                      className={`mt-2 rounded-lg bg-[#0e1015] px-3 py-2 text-[12px] text-[#e6e8ef] ${
                        isUpdate || isNonce || (isDelete && !event.originalExposed)
                          ? "font-mono"
                          : "font-sans leading-relaxed"
                      }`}
                    >
                      {event.content === "\u200b" ? "U+200B (مخفي)" : event.content}
                    </div>

                    {event.previousContent && (
                      <div className="mt-1.5 text-[11px] text-[#f59e0b]/90">
                        النص قبل التعديل (في الكاش): {event.previousContent}
                      </div>
                    )}

                    <div className="mt-2 flex items-start gap-1.5 text-[11px] leading-relaxed text-[#9ca3b5]">
                      {isDelete && !event.originalExposed ? (
                        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#4ade80]" />
                      ) : isDelete && event.originalExposed ? (
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#f87171]" />
                      ) : (
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6f778a]" />
                      )}
                      <span>{event.note}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* Right-click Discord-style Context Menu */}
      {contextMenu && targetContextMessage && (
        <div
          role="menu"
          aria-label="خيارات الرسالة"
          onClick={(e) => e.stopPropagation()}
          style={{ top: contextMenu.y, left: contextMenu.x }}
          className="fixed z-50 w-[236px] rounded-xl border border-white/12 bg-[#11131a] p-1.5 shadow-2xl shadow-black/75"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onSilentWipe(targetContextMessage.id);
              setContextMenu(null);
            }}
            className="flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-xs font-medium text-[#f87171] transition-colors hover:bg-[#dc2626] hover:text-white"
          >
            <span>حذف صامت (تعديل ← حذف)</span>
            <Eraser className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              startInlineSilentEdit(targetContextMessage);
              setContextMenu(null);
            }}
            className="flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-xs text-[#d7dce8] transition-colors hover:bg-white/10 hover:text-white"
          >
            <span>تعديل سري (Silent Edit)</span>
            <Pencil className="h-3.5 w-3.5 text-[#8f96a8]" />
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onSilentEditOnly(targetContextMessage.id);
              setContextMenu(null);
            }}
            className="flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-xs text-[#d7dce8] transition-colors hover:bg-white/10 hover:text-white"
          >
            <span>استبدال سريع بالنص البديل</span>
            <span className="font-mono text-[10px] text-[#8f96a8]">
              {formatPlaceholderDisplay(settings.placeholder)}
            </span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              navigator.clipboard?.writeText(targetContextMessage.content).catch(() => {});
              onNotify("تم نسخ نص الرسالة");
              setContextMenu(null);
            }}
            className="flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-xs text-[#d7dce8] transition-colors hover:bg-white/10 hover:text-white"
          >
            <span>نسخ النص</span>
            <Copy className="h-3.5 w-3.5 text-[#8f96a8]" />
          </button>

          <div className="my-1 border-t border-white/8" />

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onOpenMenuPreview();
              setContextMenu(null);
            }}
            className="flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-xs text-[#d7dce8] transition-colors hover:bg-white/10 hover:text-white"
          >
            <span>فتح قائمة SilentWipe…</span>
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#8f96a8]" />
          </button>
        </div>
      )}
    </div>
  );
}
