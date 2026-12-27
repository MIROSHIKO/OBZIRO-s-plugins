export type MenuAccent = "blurple" | "emerald" | "slate" | "rose";
export type LoggerMode = "overwrite" | "cache";
export type WipePhase = "idle" | "editing" | "editing_pass2" | "deleting";
export type HotkeyOption = "Shift+Backspace" | "Alt+D" | "Ctrl+Shift+X" | "Alt+W";

export interface PluginSettings {
  placeholder: string;
  secondaryPlaceholder: string;
  delayMs: number;
  jitterEnabled: boolean;
  jitterMs: number;
  doublePass: boolean;
  showPopoverButton: boolean;
  showContextMenu: boolean;
  skipPinned: boolean;
  showToast: boolean;
  confirmBulk: boolean;
  hotkey: HotkeyOption;
  bulkLimit: number;
  bulkGapMs: number;
  menuAccent: MenuAccent;
}

export interface PlaceholderPreset {
  id: string;
  label: string;
  value: string;
  description: string;
}

export interface SimMessage {
  id: string;
  author: string;
  handle: string;
  avatarColor: string;
  avatarInitials: string;
  isOwn: boolean;
  content: string;
  originalContent: string;
  timestamp: string;
  edited: boolean;
  pinned?: boolean;
  phase: WipePhase;
  phaseDurationMs?: number;
}

export type LoggerEventKind = "CREATE" | "UPDATE" | "DELETE";

export interface LoggerEvent {
  id: string;
  messageId: string;
  author: string;
  kind: LoggerEventKind;
  content: string;
  previousContent?: string;
  timestamp: string;
  note: string;
  originalExposed: boolean;
}

export const DEFAULT_SETTINGS: PluginSettings = {
  placeholder: "** **",
  secondaryPlaceholder: "\u200b",
  delayMs: 450,
  jitterEnabled: true,
  jitterMs: 180,
  doublePass: false,
  showPopoverButton: true,
  showContextMenu: true,
  skipPinned: true,
  showToast: true,
  confirmBulk: true,
  hotkey: "Shift+Backspace",
  bulkLimit: 5,
  bulkGapMs: 1100,
  menuAccent: "blurple",
};

export const PLACEHOLDER_PRESETS: PlaceholderPreset[] = [
  {
    id: "bold-space",
    label: "** **",
    value: "** **",
    description: "الافتراضي — يظهر كفراغ داخل ديسكورد",
  },
  {
    id: "zwsp",
    label: "حرف مخفي (ZWSP)",
    value: "\u200b",
    description: "حرف غير مرئي بعرض صفري (U+200B)",
  },
  {
    id: "dot",
    label: "نقطة (.)",
    value: ".",
    description: "آمن وسريع ويقبل في جميع الإعدادات",
  },
  {
    id: "middot",
    label: "فاصل (·)",
    value: "·",
    description: "نقطة وسطية خفيفة وغير لافتة",
  },
  {
    id: "italic-space",
    label: "_ _",
    value: "_ _",
    description: "فراغ بصيغة مائلة في ماركداون ديسكورد",
  },
];

export const ACCENT_TOKENS: Record<
  MenuAccent,
  { name: string; hex: string; softBg: string; border: string; ring: string; hoverHex: string }
> = {
  blurple: {
    name: "أزرق ديسكورد",
    hex: "#5865f2",
    hoverHex: "#4752c4",
    softBg: "rgba(88, 101, 242, 0.14)",
    border: "rgba(88, 101, 242, 0.38)",
    ring: "#5865f2",
  },
  emerald: {
    name: "زمردي هادئ",
    hex: "#16a34a",
    hoverHex: "#15803d",
    softBg: "rgba(22, 163, 74, 0.14)",
    border: "rgba(22, 163, 74, 0.38)",
    ring: "#16a34a",
  },
  slate: {
    name: "رمادي معدني",
    hex: "#64748b",
    hoverHex: "#475569",
    softBg: "rgba(100, 116, 139, 0.18)",
    border: "rgba(148, 163, 184, 0.35)",
    ring: "#94a3b8",
  },
  rose: {
    name: "قرمزي ناعم",
    hex: "#e11d48",
    hoverHex: "#be123c",
    softBg: "rgba(225, 29, 72, 0.14)",
    border: "rgba(225, 29, 72, 0.38)",
    ring: "#e11d48",
  },
};

export function validatePlaceholder(value: string): { valid: boolean; error?: string } {
  if (value.length === 0) {
    return {
      valid: false,
      error: "لا يمكن ترك النص البديل فارغاً لأن ديسكورد يرفض التعديل إلى نص فارغ.",
    };
  }
  if (value.length > 100) {
    return {
      valid: false,
      error: "النص البديل طويل جداً (الحد الأقصى 100 حرف).",
    };
  }
  // Plain ASCII whitespace only is rejected by Discord's PATCH message endpoint
  if (value.trim().length === 0 && !/[\u200b-\u200f\u2060\u3164\ufeff]/.test(value)) {
    return {
      valid: false,
      error: "المسافات العادية فقط تُرفض من ديسكورد — استخدم ** ** أو الحرف المخفي.",
    };
  }
  return { valid: true };
}

export function formatPlaceholderDisplay(value: string): string {
  if (value === "\u200b") return "U+200B (مخفي)";
  if (value.includes("\u200b")) return value.replaceAll("\u200b", "⟨ZWSP⟩");
  return value;
}

export function describeMarkdownAppearance(value: string): {
  isBlank: boolean;
  summary: string;
} {
  if (value === "** **" || value === "_ _" || value === "__ __" || value === "|| ||") {
    return {
      isBlank: true,
      summary: "يُعرض كمساحة فارغة تقريباً داخل واجهة ديسكورد.",
    };
  }
  if (/^[\u200b-\u200f\u2060\u3164\ufeff]+$/.test(value)) {
    return {
      isBlank: true,
      summary: "يُعرض كرسالة غير مرئية تماماً باستخدام حرف صفري.",
    };
  }
  return {
    isBlank: false,
    summary: `سيظهر النص "${formatPlaceholderDisplay(value)}" للحظة قبل الحذف.`,
  };
}

export function computeWipeDelay(
  delayMs: number,
  jitterEnabled: boolean,
  jitterMs: number,
  randomFactor: number = Math.random()
): number {
  const safeBase = Math.max(80, Math.min(5000, Math.round(delayMs)));
  if (!jitterEnabled || jitterMs <= 0) return safeBase;
  const clampedRand = Math.max(0, Math.min(1, randomFactor));
  const extra = Math.round(clampedRand * Math.min(1000, jitterMs));
  return safeBase + extra;
}

export function getEligibleBulkIds(
  messages: SimMessage[],
  limit: number,
  skipPinned: boolean
): string[] {
  const safeLimit = Math.max(1, Math.min(25, Math.floor(limit)));
  return messages
    .filter((m) => m.isOwn && m.phase === "idle" && !(skipPinned && m.pinned))
    .slice(-safeLimit)
    .reverse()
    .map((m) => m.id);
}

export function applySilentEdit(
  message: SimMessage,
  placeholder: string,
  nextPhase: WipePhase,
  durationMs?: number
): SimMessage {
  return {
    ...message,
    content: placeholder,
    edited: true,
    phase: nextPhase,
    phaseDurationMs: durationMs,
  };
}

export function buildLoggerEvent(
  kind: LoggerEventKind,
  msg: SimMessage,
  loggerMode: LoggerMode,
  timestamp: string,
  previousContent?: string
): LoggerEvent {
  const id = `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  if (kind === "CREATE") {
    return {
      id,
      messageId: msg.id,
      author: msg.author,
      kind: "CREATE",
      content: msg.content,
      timestamp,
      note: "تم تسجيل الرسالة عند إرسالها.",
      originalExposed: true,
    };
  }

  if (kind === "UPDATE") {
    const isCache = loggerMode === "cache";
    return {
      id,
      messageId: msg.id,
      author: msg.author,
      kind: "UPDATE",
      content: msg.content,
      previousContent: isCache ? previousContent : undefined,
      timestamp,
      note: isCache
        ? "البوت يحتفظ بالنسخة السابقة في الكاش وسجل التعديل الجديد."
        : "اللوجر استبدل النص المخزن بالنص البديل.",
      originalExposed: isCache,
    };
  }

  // DELETE
  const isCache = loggerMode === "cache";
  const snapshot = isCache ? msg.originalContent : msg.content;
  const exposed = isCache || msg.content === msg.originalContent;

  return {
    id,
    messageId: msg.id,
    author: msg.author,
    kind: "DELETE",
    content: snapshot,
    timestamp,
    note: isCache
      ? "البوت أعاد عرض النص الأصلي لأنه خزّنه وقت الإرسال."
      : msg.content === msg.originalContent
        ? "حذف مباشر — ظهر النص الأصلي كاملاً في اللوج!"
        : "حُذفت الرسالة ولم يسجل اللوجر سوى النص البديل.",
    originalExposed: exposed,
  };
}

export function formatClock(date: Date = new Date()): string {
  return date.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function sanitizeSettings(raw: Partial<PluginSettings>): PluginSettings {
  const merged = { ...DEFAULT_SETTINGS, ...raw };
  const validAccent: MenuAccent =
    merged.menuAccent in ACCENT_TOKENS ? merged.menuAccent : DEFAULT_SETTINGS.menuAccent;
  const validHotkeys: HotkeyOption[] = ["Shift+Backspace", "Alt+D", "Ctrl+Shift+X", "Alt+W"];
  const hotkey = validHotkeys.includes(merged.hotkey) ? merged.hotkey : DEFAULT_SETTINGS.hotkey;

  return {
    ...merged,
    placeholder:
      typeof merged.placeholder === "string" && validatePlaceholder(merged.placeholder).valid
        ? merged.placeholder
        : DEFAULT_SETTINGS.placeholder,
    secondaryPlaceholder:
      typeof merged.secondaryPlaceholder === "string" &&
      validatePlaceholder(merged.secondaryPlaceholder).valid
        ? merged.secondaryPlaceholder
        : DEFAULT_SETTINGS.secondaryPlaceholder,
    delayMs: Math.max(80, Math.min(2500, Number(merged.delayMs) || DEFAULT_SETTINGS.delayMs)),
    jitterMs: Math.max(0, Math.min(600, Number(merged.jitterMs) || 0)),
    bulkLimit: Math.max(1, Math.min(25, Number(merged.bulkLimit) || DEFAULT_SETTINGS.bulkLimit)),
    bulkGapMs: Math.max(400, Math.min(3500, Number(merged.bulkGapMs) || DEFAULT_SETTINGS.bulkGapMs)),
    menuAccent: validAccent,
    hotkey,
  };
}

export interface ParsedRepo {
  valid: boolean;
  slug?: string;
  branch?: string;
  rawManifestUrl?: string;
  repoUrl?: string;
  pluginFolderUrl?: string;
  error?: string;
}

export function parseGithubRepoInput(input: string, branch = "main"): ParsedRepo {
  const trimmed = input.trim();
  if (!trimmed) {
    return {
      valid: false,
      error: "أدخل رابط مستودع GitHub أو صيغة username/repo.",
    };
  }

  let slug = "";
  const urlMatch = trimmed.match(
    /^https?:\/\/(?:www\.)?github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?(?:\/.*)?$/
  );
  const shortMatch = trimmed.match(/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?$/);

  if (urlMatch) {
    slug = `${urlMatch[1]}/${urlMatch[2]}`;
  } else if (shortMatch) {
    slug = `${shortMatch[1]}/${shortMatch[2]}`;
  } else {
    return {
      valid: false,
      error: "صيغة الرابط غير صحيحة — مثال: https://github.com/name/my-plugins",
    };
  }

  const safeBranch = branch.trim() || "main";
  return {
    valid: true,
    slug,
    branch: safeBranch,
    repoUrl: `https://github.com/${slug}`,
    rawManifestUrl: `https://raw.githubusercontent.com/${slug}/${safeBranch}/plugins.json`,
    pluginFolderUrl: `https://github.com/${slug}/tree/${safeBranch}/plugins/SilentWipe`,
  };
}

export function generatePluginIndexTsx(settings: PluginSettings): string {
  const accent = ACCENT_TOKENS[settings.menuAccent];
  const phJson = JSON.stringify(settings.placeholder);
  const ph2Json = JSON.stringify(settings.secondaryPlaceholder);
  const hotkeyJson = JSON.stringify(settings.hotkey);
  const safeDefaultDelay = Math.max(250, settings.delayMs);
  const safeDefaultGap = Math.max(1000, settings.bulkGapMs);
  const safeDefaultBulk = Math.min(10, Math.max(1, settings.bulkLimit));

  return `/*
 * SilentWipe — Valanced / Vencord Userplugin (Hardened)
 * تعديل صامت ثم حذف تلقائي مع قائمة إعدادات وتحكم أنيقة.
 * Placement: src/userplugins/silentWipe/index.tsx
 *
 * Account Safety Notes:
 * - No external network requests, no telemetry, no token reads.
 * - Acts ONLY on the current user's own default/reply messages (type 0 or 19).
 * - Respects Discord HTTP 429 retry_after backoff and stops bulk wipes on 403/errors.
 * - Enforces safe minimum timing floors (250ms edit->delete, 1000ms bulk gap).
 * - Cancels active bulk queues cleanly when the plugin is disabled (stop()).
 */

import { findGroupChildrenByChildId, NavContextMenuPatchCallback } from "@api/ContextMenu";
import { addMessagePopoverButton, removeMessagePopoverButton } from "@api/MessagePopover";
import { definePluginSettings } from "@api/Settings";
import definePlugin, { OptionType } from "@utils/types";
import { openModal } from "@utils/modal";
import {
    Menu,
    MessageStore,
    RestAPI,
    showToast,
    Toasts,
    UserStore
} from "@webpack/common";
import { openSilentWipeMenu } from "./SilentWipeMenu";

const MIN_SAFE_DELAY_MS = 250;
const MIN_SAFE_BULK_GAP_MS = 1000;
const MAX_SAFE_BULK_COUNT = 10;

export const settings = definePluginSettings({
    placeholder: {
        type: OptionType.STRING,
        description: "النص البديل قبل الحذف التلقائي (الافتراضي: ** **)",
        default: ${phJson},
    },
    secondaryPlaceholder: {
        type: OptionType.STRING,
        description: "نص التعديل الثاني عند تفعيل الوضع المزدوج (Double-pass)",
        default: ${ph2Json},
    },
    delayMs: {
        type: OptionType.SLIDER,
        description: "المهلة الآمنة بين التعديل والحذف (بالملي ثانية — الحد الأدنى 250ms)",
        markers: [250, 450, 750, 1200, 2000],
        default: ${safeDefaultDelay},
        stickToMarkers: false,
    },
    jitterEnabled: {
        type: OptionType.BOOLEAN,
        description: "إضافة تفاوت زمني عشوائي طبيعي (Jitter)",
        default: ${settings.jitterEnabled},
    },
    jitterMs: {
        type: OptionType.SLIDER,
        description: "الحد الأقصى للتفاوت العشوائي (مللي ثانية)",
        markers: [0, 100, 180, 300, 500],
        default: ${settings.jitterMs},
        stickToMarkers: false,
    },
    doublePass: {
        type: OptionType.BOOLEAN,
        description: "تعديل مزدوج قبل الحذف (Double-pass edit)",
        default: ${settings.doublePass},
    },
    showPopoverButton: {
        type: OptionType.BOOLEAN,
        description: "إظهار زر الحذف الصامت عند تمرير الماوس على رسالتك",
        default: ${settings.showPopoverButton},
    },
    showContextMenu: {
        type: OptionType.BOOLEAN,
        description: "إضافة خيارات SilentWipe في قائمة الزر الأيمن",
        default: ${settings.showContextMenu},
    },
    skipPinned: {
        type: OptionType.BOOLEAN,
        description: "تخطي الرسائل المثبتة أثناء المسح الجماعي",
        default: ${settings.skipPinned},
    },
    showToast: {
        type: OptionType.BOOLEAN,
        description: "إظهار إشعار بسيط بعد إتمام الحذف الصامت",
        default: ${settings.showToast},
    },
    confirmBulk: {
        type: OptionType.BOOLEAN,
        description: "طلب تأكيد داخل القائمة قبل المسح الجماعي",
        default: ${settings.confirmBulk},
    },
    hotkey: {
        type: OptionType.STRING,
        description: "اختصار فتح قائمة SilentWipe السريعة",
        default: ${hotkeyJson},
    },
    bulkLimit: {
        type: OptionType.NUMBER,
        description: "عدد الرسائل الافتراضي في المسح الجماعي (بحد أقصى 10 للحماية)",
        default: ${safeDefaultBulk},
    },
    bulkGapMs: {
        type: OptionType.NUMBER,
        description: "الفاصل الزمني بين الرسائل لتجنب Rate Limit (الحد الأدنى 1000ms)",
        default: ${safeDefaultGap},
    },
    menuAccent: {
        type: OptionType.SELECT,
        description: "لون تمييز قائمة SilentWipe",
        options: [
            { label: "أزرق ديسكورد", value: "blurple", default: ${settings.menuAccent === "blurple"} },
            { label: "زمردي هادئ", value: "emerald", default: ${settings.menuAccent === "emerald"} },
            { label: "رمادي معدني", value: "slate", default: ${settings.menuAccent === "slate"} },
            { label: "قرمزي ناعم", value: "rose", default: ${settings.menuAccent === "rose"} },
        ],
    },
});

const activeIds = new Set<string>();
let bulkCancelRequested = false;
let bulkRunning = false;

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export function cancelBulkWipe(): void {
    bulkCancelRequested = true;
}

export function isBulkWiping(): boolean {
    return bulkRunning;
}

function getWaitTime(): number {
    const base = Math.max(MIN_SAFE_DELAY_MS, Number(settings.store.delayMs) || MIN_SAFE_DELAY_MS);
    if (!settings.store.jitterEnabled || settings.store.jitterMs <= 0) return base;
    return base + Math.floor(Math.random() * Math.min(1000, settings.store.jitterMs));
}

function getSafePlaceholder(raw: string): string {
    if (!raw || (raw.trim().length === 0 && !/[\\u200b-\\u200f\\u2060\\u3164\\ufeff]/.test(raw))) {
        return "** **";
    }
    return raw.slice(0, 100);
}

function isEditableUserMessage(message: any, currentUserId: string): boolean {
    if (!message || message.author?.id !== currentUserId) return false;
    // Allow only standard default (0) and reply (19) messages; ignore system/pin/call/boost notices.
    const msgType = typeof message.type === "number" ? message.type : 0;
    return msgType === 0 || msgType === 19;
}

function getRetryAfterMs(err: any): number | null {
    const status = err?.status ?? err?.httpStatus ?? err?.body?.status;
    if (status !== 429) return null;
    const retrySec = Number(err?.body?.retry_after ?? err?.retry_after ?? 0);
    if (Number.isFinite(retrySec) && retrySec > 0) {
        return Math.min(15000, Math.ceil(retrySec * 1000) + 250);
    }
    return 2500;
}

function isFatalPermissionError(err: any): boolean {
    const status = err?.status ?? err?.httpStatus;
    return status === 401 || status === 403 || status === 404;
}

export async function silentEditOnly(channelId: string, messageId: string): Promise<boolean> {
    const me = UserStore.getCurrentUser();
    const message = MessageStore.getMessage(channelId, messageId);
    if (!me || !isEditableUserMessage(message, me.id)) return false;

    const content = getSafePlaceholder(settings.store.placeholder);
    try {
        await RestAPI.patch({
            url: \`/channels/\${channelId}/messages/\${messageId}\`,
            body: { content },
        });
        return true;
    } catch (err) {
        console.error("[SilentWipe] Edit failed:", err);
        if (settings.store.showToast) {
            showToast("تعذّر تعديل الرسالة", Toasts.Type.FAILURE);
        }
        return false;
    }
}

export async function silentWipeMessage(
    channelId: string,
    messageId: string,
    allowSingleRetryOn429 = true
): Promise<{ ok: boolean; rateLimited: boolean; fatal: boolean }> {
    const me = UserStore.getCurrentUser();
    const message = MessageStore.getMessage(channelId, messageId);
    if (!me || !isEditableUserMessage(message, me.id)) {
        return { ok: false, rateLimited: false, fatal: false };
    }
    if (activeIds.has(messageId)) {
        return { ok: false, rateLimited: false, fatal: false };
    }
    activeIds.add(messageId);

    try {
        const firstPlaceholder = getSafePlaceholder(settings.store.placeholder);
        const secondPlaceholder = getSafePlaceholder(settings.store.secondaryPlaceholder);

        await RestAPI.patch({
            url: \`/channels/\${channelId}/messages/\${messageId}\`,
            body: { content: firstPlaceholder },
        });

        await sleep(getWaitTime());

        if (settings.store.doublePass) {
            await RestAPI.patch({
                url: \`/channels/\${channelId}/messages/\${messageId}\`,
                body: { content: secondPlaceholder },
            });
            await sleep(Math.max(MIN_SAFE_DELAY_MS, Math.floor(getWaitTime() * 0.7)));
        }

        await RestAPI.del({
            url: \`/channels/\${channelId}/messages/\${messageId}\`,
        });

        if (settings.store.showToast) {
            showToast("تم الحذف الصامت بنجاح", Toasts.Type.SUCCESS);
        }
        return { ok: true, rateLimited: false, fatal: false };
    } catch (err) {
        const retryMs = getRetryAfterMs(err);
        if (retryMs !== null) {
            if (allowSingleRetryOn429) {
                console.warn(\`[SilentWipe] Rate limited (429), pausing \${retryMs}ms...\`);
                await sleep(retryMs);
                activeIds.delete(messageId);
                return silentWipeMessage(channelId, messageId, false);
            }
            if (settings.store.showToast) {
                showToast("توقف مؤقت بسبب حد الطلبات (429) — جرّب بعد قليل", Toasts.Type.FAILURE);
            }
            return { ok: false, rateLimited: true, fatal: false };
        }

        const fatal = isFatalPermissionError(err);
        console.error("[SilentWipe] Wipe failed:", err);
        if (settings.store.showToast) {
            showToast(
                fatal
                    ? "لا توجد صلاحية لحذف هذه الرسالة"
                    : "فشل الحذف الصامت — تم الإيقاف لحماية حسابك",
                Toasts.Type.FAILURE
            );
        }
        return { ok: false, rateLimited: false, fatal };
    } finally {
        activeIds.delete(messageId);
    }
}

export async function bulkSilentWipe(channelId: string, count: number): Promise<number> {
    if (bulkRunning) return 0;
    const me = UserStore.getCurrentUser();
    if (!me) return 0;

    const all = MessageStore.getMessages(channelId)?._array ?? [];
    const safeCount = Math.max(1, Math.min(MAX_SAFE_BULK_COUNT, Math.floor(count)));
    const targets = all
        .filter((m: any) =>
            isEditableUserMessage(m, me.id) &&
            !(settings.store.skipPinned && m.pinned) &&
            !activeIds.has(m.id)
        )
        .slice(-safeCount)
        .reverse();

    bulkRunning = true;
    bulkCancelRequested = false;
    let wiped = 0;

    try {
        for (const msg of targets) {
            if (bulkCancelRequested) break;

            const result = await silentWipeMessage(channelId, msg.id);
            if (result.ok) wiped++;
            if (result.rateLimited || result.fatal) break;

            const safeGap = Math.max(
                MIN_SAFE_BULK_GAP_MS,
                Number(settings.store.bulkGapMs) || MIN_SAFE_BULK_GAP_MS
            );
            await sleep(safeGap);
        }
    } finally {
        bulkRunning = false;
        bulkCancelRequested = false;
    }

    if (settings.store.showToast) {
        showToast(\`تم مسح \${wiped} رسالة صامتاً\`, Toasts.Type.SUCCESS);
    }
    return wiped;
}

const WipeIcon = () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
);

const messageContextMenuPatch: NavContextMenuPatchCallback = (children, { message }) => {
    if (!settings.store.showContextMenu || !message) return;
    const me = UserStore.getCurrentUser();
    if (!me || !isEditableUserMessage(message, me.id)) return;

    const group = findGroupChildrenByChildId("delete", children);
    const items = (
        <>
            <Menu.MenuSeparator />
            <Menu.MenuItem
                id="silent-wipe-delete"
                label="حذف صامت (تعديل ← حذف)"
                color="danger"
                action={() => silentWipeMessage(message.channel_id, message.id)}
            />
            <Menu.MenuItem
                id="silent-wipe-edit-only"
                label="تعديل صامت فقط"
                action={() => silentEditOnly(message.channel_id, message.id)}
            />
            <Menu.MenuItem
                id="silent-wipe-open-menu"
                label="إعدادات SilentWipe…"
                action={() => openSilentWipeMenu(message.channel_id)}
            />
        </>
    );

    if (group) {
        group.push(items);
    } else {
        children.push(<Menu.MenuGroup>{items}</Menu.MenuGroup>);
    }
};

function matchesHotkey(e: KeyboardEvent, combo: string): boolean {
    const target = e.target as HTMLElement | null;
    if (
        target &&
        (target.tagName === "INPUT" ||
            target.tagName === "TEXTAREA" ||
            target.isContentEditable)
    ) {
        return false;
    }
    const parts = combo.toLowerCase().split("+").map(s => s.trim());
    const key = parts[parts.length - 1];
    return (
        e.shiftKey === parts.includes("shift") &&
        e.altKey === parts.includes("alt") &&
        (e.ctrlKey || e.metaKey) === (parts.includes("ctrl") || parts.includes("cmd")) &&
        e.key.toLowerCase() === key
    );
}

let keyHandler: ((e: KeyboardEvent) => void) | null = null;

export default definePlugin({
    name: "SilentWipe",
    description: "حذف صامت آمن للرسائل عبر التعديل التلقائي إلى نص بديل (${settings.placeholder}) ثم الحذف مع قائمة أنيقة. (${accent.name})",
    authors: [{ name: "Valanced User", id: 0n }],
    settings,
    contextMenus: {
        message: messageContextMenuPatch,
    },

    start() {
        addMessagePopoverButton("SilentWipe", message => {
            if (!settings.store.showPopoverButton) return null;
            const me = UserStore.getCurrentUser();
            if (!me || !isEditableUserMessage(message, me.id)) return null;

            return {
                label: "حذف صامت (SilentWipe)",
                icon: WipeIcon,
                message,
                channel: undefined as any,
                onClick: () => silentWipeMessage(message.channel_id, message.id),
            };
        });

        keyHandler = (e: KeyboardEvent) => {
            if (matchesHotkey(e, settings.store.hotkey)) {
                e.preventDefault();
                openModal(props => openSilentWipeMenu(undefined, props));
            }
        };
        window.addEventListener("keydown", keyHandler);
    },

    stop() {
        cancelBulkWipe();
        removeMessagePopoverButton("SilentWipe");
        if (keyHandler) {
            window.removeEventListener("keydown", keyHandler);
            keyHandler = null;
        }
    },
});
`;
}

export function generatePluginMenuTsx(settings: PluginSettings): string {
  const accent = ACCENT_TOKENS[settings.menuAccent];
  return `/*
 * SilentWipeMenu.tsx — الواجهة المنبثقة الأنيقة داخل Valanced / Vencord
 * Placement: src/userplugins/silentWipe/SilentWipeMenu.tsx
 */

import { ModalCloseButton, ModalContent, ModalFooter, ModalHeader, ModalProps, ModalRoot, ModalSize, openModal } from "@utils/modal";
import { Forms, React, SelectedChannelStore, TextInput, Switch, Button } from "@webpack/common";
import { bulkSilentWipe, cancelBulkWipe, isBulkWiping, settings } from "./index";

const ACCENT_HEX = "${accent.hex}";
const PRESETS = [
    { label: "** **", value: "** **" },
    { label: "مخفي (ZWSP)", value: "\\u200b" },
    { label: ".", value: "." },
    { label: "·", value: "·" },
];

export function SilentWipeModal({ modalProps, channelId }: { modalProps: ModalProps; channelId?: string }) {
    const [placeholder, setPlaceholder] = React.useState(settings.store.placeholder);
    const [delayMs, setDelayMs] = React.useState(Math.max(250, settings.store.delayMs));
    const [doublePass, setDoublePass] = React.useState(settings.store.doublePass);
    const [jitter, setJitter] = React.useState(settings.store.jitterEnabled);
    const [count, setCount] = React.useState(Math.min(10, Math.max(1, settings.store.bulkLimit)));
    const [confirming, setConfirming] = React.useState(false);
    const [running, setRunning] = React.useState(isBulkWiping());

    const activeChannel = channelId ?? SelectedChannelStore.getChannelId();

    const save = () => {
        settings.store.placeholder = placeholder || "** **";
        settings.store.delayMs = Math.max(250, delayMs);
        settings.store.doublePass = doublePass;
        settings.store.jitterEnabled = jitter;
        settings.store.bulkLimit = Math.min(10, Math.max(1, count));
    };

    const runBulk = async () => {
        if (running) {
            cancelBulkWipe();
            setRunning(false);
            return;
        }
        save();
        if (settings.store.confirmBulk && !confirming) {
            setConfirming(true);
            return;
        }
        setConfirming(false);
        setRunning(true);
        modalProps.onClose();
        if (activeChannel) {
            await bulkSilentWipe(activeChannel, count);
        }
        setRunning(false);
    };

    return (
        <ModalRoot {...modalProps} size={ModalSize.SMALL}>
            <ModalHeader separator={false}>
                <Forms.FormTitle tag="h3" style={{ margin: 0, direction: "rtl" }}>
                    SilentWipe — قائمة التحكم السريعة
                </Forms.FormTitle>
                <ModalCloseButton onClick={modalProps.onClose} />
            </ModalHeader>

            <ModalContent style={{ direction: "rtl", display: "grid", gap: "14px", paddingBottom: "16px" }}>
                <div>
                    <Forms.FormTitle tag="h5">النص البديل قبل الحذف</Forms.FormTitle>
                    <TextInput
                        value={placeholder}
                        onChange={v => {
                            setPlaceholder(v);
                            settings.store.placeholder = v;
                        }}
                        placeholder="** **"
                    />
                    <div style={{ display: "flex", gap: "6px", marginTop: "8px", flexWrap: "wrap" }}>
                        {PRESETS.map(p => (
                            <Button
                                key={p.label}
                                size={Button.Sizes.TINY}
                                look={placeholder === p.value ? Button.Looks.FILLED : Button.Looks.OUTLINED}
                                color={Button.Colors.PRIMARY}
                                style={placeholder === p.value ? { backgroundColor: ACCENT_HEX } : undefined}
                                onClick={() => setPlaceholder(p.value)}
                            >
                                {p.label}
                            </Button>
                        ))}
                    </div>
                </div>

                <div>
                    <Forms.FormTitle tag="h5">
                        مهلة الحذف الآمنة: {delayMs} مللي ثانية
                    </Forms.FormTitle>
                    <input
                        type="range"
                        min={250}
                        max={2500}
                        step={50}
                        value={delayMs}
                        onChange={e => setDelayMs(Number(e.target.value))}
                        style={{ width: "100%", accentColor: ACCENT_HEX }}
                    />
                </div>

                <Switch value={doublePass} onChange={setDoublePass} hideBorder>
                    تعديل مزدوج قبل الحذف (Double-pass)
                </Switch>

                <Switch value={jitter} onChange={setJitter} hideBorder>
                    تفاوت زمني عشوائي (Jitter)
                </Switch>

                <div>
                    <Forms.FormTitle tag="h5">
                        مسح آخر {count} رسائل لي (الحد الآمن 10)
                    </Forms.FormTitle>
                    <input
                        type="range"
                        min={1}
                        max={10}
                        step={1}
                        value={count}
                        onChange={e => {
                            setCount(Number(e.target.value));
                            setConfirming(false);
                        }}
                        style={{ width: "100%", accentColor: ACCENT_HEX }}
                    />
                </div>
            </ModalContent>

            <ModalFooter style={{ direction: "rtl", justifyContent: "space-between" }}>
                <Button
                    color={running || confirming ? Button.Colors.RED : Button.Colors.PRIMARY}
                    style={!running && !confirming ? { backgroundColor: ACCENT_HEX } : undefined}
                    onClick={runBulk}
                >
                    {running ? "إيقاف المسح الآن" : confirming ? \`تأكيد مسح \${count} رسائل\` : "بدء المسح الجماعي"}
                </Button>
                <Button look={Button.Looks.LINK} color={Button.Colors.PRIMARY} onClick={() => { save(); modalProps.onClose(); }}>
                    حفظ وإغلاق
                </Button>
            </ModalFooter>
        </ModalRoot>
    );
}

export function openSilentWipeMenu(channelId?: string, existingProps?: ModalProps) {
    if (existingProps) {
        return <SilentWipeModal modalProps={existingProps} channelId={channelId} />;
    }
    openModal(props => <SilentWipeModal modalProps={props} channelId={channelId} />);
}
`;
}

export function generateRepoManifestJson(
  settings: PluginSettings,
  repoInput: string
): string {
  const parsed = parseGithubRepoInput(repoInput);
  const slug = parsed.valid && parsed.slug ? parsed.slug : "OWNER/REPO";
  const branch = parsed.valid && parsed.branch ? parsed.branch : "main";
  const rawBase = `https://raw.githubusercontent.com/${slug}/${branch}`;

  return JSON.stringify(
    {
      schemaVersion: 1,
      name: "Valanced Custom Plugins",
      description: "مستودع إضافات ديسكورد المعدل (Valanced / Vencord / Equicord) — أضف أي إضافة جديدة داخل مجلد plugins/ وأضفها هنا لتظهر تلقائياً.",
      repository: `https://github.com/${slug}`,
      branch,
      updatedAt: "2026-12-27",
      plugins: [
        {
          id: "silent-wipe",
          name: "SilentWipe",
          version: "1.0.0",
          description:
            "حذف صامت للرسائل عبر التعديل التلقائي إلى نص بديل ثم الحذف مع حماية Rate Limit وقائمة إعدادات أنيقة.",
          authors: ["Valanced User"],
          folder: "plugins/SilentWipe",
          entry: `${rawBase}/plugins/SilentWipe/index.tsx`,
          files: [
            `${rawBase}/plugins/SilentWipe/index.tsx`,
            `${rawBase}/plugins/SilentWipe/SilentWipeMenu.tsx`,
          ],
          defaults: {
            placeholder: settings.placeholder,
            delayMs: Math.max(250, settings.delayMs),
            jitterEnabled: settings.jitterEnabled,
            doublePass: settings.doublePass,
            bulkLimit: Math.min(10, Math.max(1, settings.bulkLimit)),
            bulkGapMs: Math.max(1000, settings.bulkGapMs),
            menuAccent: settings.menuAccent,
          },
          safety: {
            externalNetworkCalls: false,
            tokenAccess: false,
            ownMessagesOnly: true,
            handlesRateLimit429: true,
          },
          tags: ["privacy", "messages", "ui-menu"],
        },
      ],
    },
    null,
    2
  );
}

export function generateRepoReadmeMd(
  settings: PluginSettings,
  repoInput: string
): string {
  const parsed = parseGithubRepoInput(repoInput);
  const slug = parsed.valid && parsed.slug ? parsed.slug : "OWNER/REPO";
  const branch = parsed.valid && parsed.branch ? parsed.branch : "main";
  const rawManifest = `https://raw.githubusercontent.com/${slug}/${branch}/plugins.json`;

  return `# Valanced Custom Plugins

مستودع مخصص لتجميع إضافات ديسكورد المعدل (**Valanced / Vencord / Equicord**) بحيث يمكنك إضافة أي إضافة جديدة مستقبلاً وتظهر تلقائياً ضمن الفهرس.

## رابط المستودع / الفهرس (Manifest)

\`\`\`text
${rawManifest}
\`\`\`

## الإضافات المتوفرة حالياً

| الإضافة | الوصف | المسار |
| --- | --- | --- |
| **SilentWipe** | تعديل صامت إلى \`${settings.placeholder}\` ثم حذف تلقائي مع قائمة تحكم أنيقة وحماية 429 | \`plugins/SilentWipe/\` |

## طريقة التثبيت في Valanced / Vencord

1. انسخ مجلد \`plugins/SilentWipe\` إلى المسار التالي داخل مشروع Valanced / Vencord:
   \`\`\`text
   src/userplugins/silentWipe/
   \`\`\`
2. نفّذ إعادة البناء:
   \`\`\`bash
   pnpm build && pnpm inject
   \`\`\`
3. افتح ديسكورد ← \`Settings → Plugins\` ← فعّل **SilentWipe**.

> ملاحظة: إذا كان إصدارك من Valanced يدعم استيراد مستودع إضافات عبر رابط، الصق رابط \`plugins.json\` أعلاه مباشرة.

## إضافة إضافات جديدة مستقبلاً

1. أنشئ مجلداً جديداً باسم الإضافة داخل \`plugins/<PluginName>/\`.
2. ضع ملف \`index.tsx\` وأي ملفات مساعدة داخله.
3. أضف عنصراً جديداً داخل مصفوفة \`plugins\` في ملف \`plugins.json\` لتظهر الإضافة تلقائياً.

## الأمان والخصوصية (Safety Audit)

- لا توجد أي اتصالات خارجية (\`fetch\` / Webhooks / Telemetry).
- لا تقرأ الإضافة التوكن أو بيانات الحساب الخاصة إطلاقاً.
- تعمل فقط على رسائلك أنت من نوع رسالة عادية (\`0\`) أو رد (\`19\`)، وتتجاهل رسائل النظام والمثبتة.
- تتعامل مع خطأ **HTTP 429** (\`retry_after\`) تلقائياً وتوقف المسح الجماعي فوراً عند وجود خطأ صلاحيات.
- تطبق حدود أمان زمنية دنيا (\`250ms\` بين التعديل والحذف، و\`1000ms\` بين الرسائل في المسح الجماعي، وحد أقصى \`10\` رسائل في المرة).

> تنويه صريح: استخدام إضافات الطرف الثالث أو تعديل/حذف رسائل بشكل متسارع يخالف نظرياً شروط استخدام ديسكورد. الإضافة مُحصّنة لتقليل المخاطر لأدنى حد ممكن، لكن لا توجد أي أداة خارجية تضمن 0% مخاطر على الحساب.
`;
}

export function generateSettingsJson(settings: PluginSettings): string {
  return JSON.stringify(
    {
      plugin: "SilentWipe",
      target: "Valanced / Vencord / Equicord",
      enabled: true,
      config: {
        placeholder: settings.placeholder,
        secondaryPlaceholder: settings.secondaryPlaceholder,
        delayMs: settings.delayMs,
        jitterEnabled: settings.jitterEnabled,
        jitterMs: settings.jitterMs,
        doublePass: settings.doublePass,
        showPopoverButton: settings.showPopoverButton,
        showContextMenu: settings.showContextMenu,
        skipPinned: settings.skipPinned,
        showToast: settings.showToast,
        confirmBulk: settings.confirmBulk,
        hotkey: settings.hotkey,
        bulkLimit: settings.bulkLimit,
        bulkGapMs: settings.bulkGapMs,
        menuAccent: settings.menuAccent,
      },
    },
    null,
    2
  );
}
