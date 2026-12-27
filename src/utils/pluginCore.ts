export type MenuAccent = "blurple" | "emerald" | "slate" | "rose";
export type EditMethod = "nonce" | "patch";
export type LoggerMode = "overwrite" | "cache";
export type WipePhase = "idle" | "editing" | "editing_pass2" | "deleting";
export type HotkeyOption = "Shift+Backspace" | "Alt+D" | "Ctrl+Shift+X" | "Alt+W";

export interface PluginSettings {
  editMethod: EditMethod;
  overrideNativeEdit: boolean;
  showSilentEditButton: boolean;
  preserveReplyAndFlags: boolean;
  parseFilenameAttachments: boolean;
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

export interface SilentEditAttachment {
  id: string;
  filename: string;
  uploaded_filename: string;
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
  replyTo?: {
    messageId: string;
    author: string;
    content: string;
  };
  attachments?: SilentEditAttachment[];
  phase: WipePhase;
  phaseDurationMs?: number;
}

export type LoggerEventKind = "CREATE" | "UPDATE" | "NONCE_REPLACE" | "DELETE";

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
  editMethod: "nonce",
  overrideNativeEdit: false,
  showSilentEditButton: true,
  preserveReplyAndFlags: true,
  parseFilenameAttachments: true,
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

const FILENAME_PATTERN = /\.filename\s+(\S+)/g;

export function parseSilentEditAttachments(text: string): {
  content: string;
  attachments?: SilentEditAttachment[];
} {
  const matches = [...text.matchAll(FILENAME_PATTERN)].slice(0, 10);
  if (matches.length === 0) return { content: text };
  const attachments: SilentEditAttachment[] = matches.map((match, index) => {
    const uploadedFilename = match[1];
    const filename = uploadedFilename.split("/").pop() || "image.png";
    return {
      id: String(index),
      filename,
      uploaded_filename: uploadedFilename,
    };
  });
  return {
    content: text.replace(FILENAME_PATTERN, "").trim(),
    attachments,
  };
}

export function buildSilentEditPayload(opts: {
  messageId: string;
  rawText: string;
  flags?: number;
  messageReference?: { message_id: string; channel_id: string; guild_id?: string };
  repliedUserId?: string;
  mentionIds?: string[];
  preserveReplyAndFlags?: boolean;
  parseFilenameAttachments?: boolean;
}): Record<string, unknown> {
  const preserve = opts.preserveReplyAndFlags !== false;
  const parseFiles = opts.parseFilenameAttachments !== false;
  const { content, attachments } = parseFiles
    ? parseSilentEditAttachments(opts.rawText)
    : { content: opts.rawText, attachments: undefined };

  const body: Record<string, unknown> = {
    content,
    nonce: opts.messageId,
    tts: false,
    flags: preserve ? (opts.flags ?? 0) : 0,
    mobile_network_type: "wifi",
  };

  if (attachments && attachments.length > 0) {
    body.attachments = attachments;
  }

  if (preserve && opts.messageReference) {
    body.message_reference = {
      message_id: opts.messageReference.message_id,
      channel_id: opts.messageReference.channel_id,
      guild_id: opts.messageReference.guild_id,
    };
    const hasPing = opts.repliedUserId
      ? Boolean(opts.mentionIds?.some((id) => String(id) === String(opts.repliedUserId)))
      : false;
    body.allowed_mentions = {
      replied_user: hasPing,
      parse: ["users", "roles", "everyone"],
    };
  }

  return body;
}

export function applySilentEdit(
  message: SimMessage,
  nextContent: string,
  nextPhase: WipePhase,
  durationMs?: number,
  editMethod: EditMethod = "patch",
  attachments?: SilentEditAttachment[]
): SimMessage {
  return {
    ...message,
    content: nextContent,
    attachments: attachments ?? message.attachments,
    // SilentEdit (nonce replacement) swaps visually without emitting MESSAGE_UPDATE or (edited)
    edited: editMethod === "patch",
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

  if (kind === "NONCE_REPLACE") {
    const isCache = loggerMode === "cache";
    return {
      id,
      messageId: msg.id,
      author: msg.author,
      kind: "NONCE_REPLACE",
      content: msg.content,
      previousContent: isCache ? previousContent : undefined,
      timestamp,
      note: isCache
        ? "استبدال Nonce لم يُطلق حدث تعديل (edited)، لكن البوت لا يزال يحتفظ بالأصل في الكاش."
        : "استبدال SilentEdit بـ nonce = ID — لم يُطلق حدث MESSAGE_UPDATE ولم تظهر علامة (تم التعديل).",
      originalExposed: isCache,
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

  const validEditMethod: EditMethod = merged.editMethod === "patch" ? "patch" : "nonce";

  return {
    ...merged,
    editMethod: validEditMethod,
    overrideNativeEdit: Boolean(merged.overrideNativeEdit),
    showSilentEditButton: merged.showSilentEditButton !== false,
    preserveReplyAndFlags: merged.preserveReplyAndFlags !== false,
    parseFilenameAttachments: merged.parseFilenameAttachments !== false,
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
  owner?: string;
  repo?: string;
  slug?: string;
  branch?: string;
  repoUrl?: string;
  githubPagesUrl?: string;
  rawManifestUrl?: string;
  pluginFolderUrl?: string;
  error?: string;
}

export const VALENCED_PLUGIN_ID = "com.miroshiko.silentwipe";

export function parseGithubRepoInput(input: string, branch = "main"): ParsedRepo {
  const trimmed = input.trim();
  if (!trimmed) {
    return {
      valid: false,
      error: "أدخل رابط مستودع GitHub أو صيغة username/repo.",
    };
  }

  let owner = "";
  let repo = "";
  const urlMatch = trimmed.match(
    /^https?:\/\/(?:www\.)?github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?(?:\/.*)?$/
  );
  const shortMatch = trimmed.match(/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?$/);

  if (urlMatch) {
    owner = urlMatch[1];
    repo = urlMatch[2];
  } else if (shortMatch) {
    owner = shortMatch[1];
    repo = shortMatch[2];
  } else {
    return {
      valid: false,
      error: "صيغة الرابط غير صحيحة — مثال: https://github.com/MIROSHIKO/OBZIRO-s-plugins",
    };
  }

  const slug = `${owner}/${repo}`;
  const safeBranch = branch.trim() || "main";
  return {
    valid: true,
    owner,
    repo,
    slug,
    branch: safeBranch,
    repoUrl: `https://github.com/${slug}`,
    githubPagesUrl: `https://${owner.toLowerCase()}.github.io/${repo}/`,
    rawManifestUrl: `https://raw.githubusercontent.com/${slug}/${safeBranch}/plugins/${VALENCED_PLUGIN_ID}/manifest.json`,
    pluginFolderUrl: `https://github.com/${slug}/tree/${safeBranch}/plugins/${VALENCED_PLUGIN_ID}`,
  };
}

export function generatePluginIndexTsx(settings: PluginSettings): string {
  const phJson = JSON.stringify(settings.placeholder);
  const ph2Json = JSON.stringify(settings.secondaryPlaceholder);
  const safeDefaultDelay = Math.max(250, settings.delayMs);
  const safeDefaultGap = Math.max(1000, settings.bulkGapMs);
  const safeDefaultBulk = Math.min(10, Math.max(1, settings.bulkLimit));
  const accent = ACCENT_TOKENS[settings.menuAccent];

  return `/*
 * SilentWipe — Valenced Mobile Plugin (JS-only bundle)
 * Entry point: plugins/${VALENCED_PLUGIN_ID}/js/index.ts
 * Bundles via valenced-plugin-template -> dist/index.js (declared in manifest.json "dist.script")
 *
 * Integrated Edit System (ported from dev.loki-vtx.SilentEdit):
 * - Intercepts MessageActionCreators.editMessage (overrideNativeEdit or "Silent Edit" row next to Edit).
 * - Fetches original message via GET /channels/:id/messages?limit=1&around=:id to preserve flags & reply metadata.
 * - Parses \`.filename <path>\` attachment tokens (up to 10 attachments).
 * - Sends POST with \`nonce: messageId\`, \`mobile_network_type: "wifi"\`, then deletes original message.
 * - Enforces safe minimum timing floors (250ms edit->delete, 1000ms bulk gap, max 10 bulk).
 * - Handles Discord HTTP 429 retry_after backoff and stops immediately on 401/403/404.
 * - Cancels any active queue cleanly when the plugin unloads/stops.
 */

export type EditMethod = "nonce" | "patch";

export interface SilentWipeConfig {
    editMethod: EditMethod;
    overrideNativeEdit: boolean;
    showSilentEditButton: boolean;
    preserveReplyAndFlags: boolean;
    parseFilenameAttachments: boolean;
    placeholder: string;
    secondaryPlaceholder: string;
    delayMs: number;
    jitterEnabled: boolean;
    jitterMs: number;
    doublePass: boolean;
    skipPinned: boolean;
    showToast: boolean;
    confirmBulk: boolean;
    bulkLimit: number;
    bulkGapMs: number;
    menuAccent: "blurple" | "emerald" | "slate" | "rose";
}

export const DEFAULT_CONFIG: SilentWipeConfig = {
    editMethod: "${settings.editMethod}",
    overrideNativeEdit: ${settings.overrideNativeEdit},
    showSilentEditButton: ${settings.showSilentEditButton},
    preserveReplyAndFlags: ${settings.preserveReplyAndFlags},
    parseFilenameAttachments: ${settings.parseFilenameAttachments},
    placeholder: ${phJson},
    secondaryPlaceholder: ${ph2Json},
    delayMs: ${safeDefaultDelay},
    jitterEnabled: ${settings.jitterEnabled},
    jitterMs: ${settings.jitterMs},
    doublePass: ${settings.doublePass},
    skipPinned: ${settings.skipPinned},
    showToast: ${settings.showToast},
    confirmBulk: ${settings.confirmBulk},
    bulkLimit: ${safeDefaultBulk},
    bulkGapMs: ${safeDefaultGap},
    menuAccent: "${settings.menuAccent}",
};

export const MENU_ACCENT_HEX = "${accent.hex}";
export const MIN_SAFE_DELAY_MS = 250;
export const MIN_SAFE_BULK_GAP_MS = 1000;
export const MAX_SAFE_BULK_COUNT = 10;
const FILENAME_PATTERN = /\\.filename\\s+(\\S+)/g;

export const PLACEHOLDER_PRESETS = [
    { id: "bold-space", label: "** **", value: "** **" },
    { id: "zwsp", label: "مخفي (ZWSP)", value: "\\u200b" },
    { id: "dot", label: "نقطة (.)", value: "." },
    { id: "middot", label: "فاصل (·)", value: "·" },
] as const;

export interface ValencedHostBridge {
    getCurrentUserId(): string | null;
    getMessage(channelId: string, messageId: string): any | null;
    getChannelMessages(channelId: string): any[];
    fetchMessage?(channelId: string, messageId: string): Promise<any | null>;
    /**
     * SilentEdit mode (Loki-vtx): POST /channels/:channelId/messages with { content, nonce: targetMessageId, flags, mobile_network_type, message_reference?, attachments? }.
     * Reuses the original message snowflake as \`nonce\` so clients visually replace it
     * without dispatching MESSAGE_UPDATE or adding an (edited) badge.
     */
    sendMessageWithNonce(
        channelId: string,
        content: string,
        nonce: string,
        extraBody?: Record<string, unknown>
    ): Promise<{ id?: string } | any>;
    /** Classic fallback: PATCH /channels/:channelId/messages/:messageId */
    patchMessage(channelId: string, messageId: string, content: string): Promise<unknown>;
    deleteMessage(channelId: string, messageId: string): Promise<unknown>;
    notify?(message: string, kind: "success" | "error" | "info"): void;
    loadConfig?(): Partial<SilentWipeConfig>;
    saveConfig?(next: SilentWipeConfig): void;
}

const activeIds = new Set<string>();
let pendingSilentEditId: string | null = null;
let bulkCancelRequested = false;
let bulkRunning = false;
let config: SilentWipeConfig = { ...DEFAULT_CONFIG };
let host: ValencedHostBridge | null = null;

const sleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

export function getConfig(): SilentWipeConfig {
    return { ...config };
}

export function updateConfig(patch: Partial<SilentWipeConfig>): SilentWipeConfig {
    const merged = { ...config, ...patch };
    config = {
        ...merged,
        editMethod: merged.editMethod === "patch" ? "patch" : "nonce",
        overrideNativeEdit: Boolean(merged.overrideNativeEdit),
        showSilentEditButton: merged.showSilentEditButton !== false,
        preserveReplyAndFlags: merged.preserveReplyAndFlags !== false,
        parseFilenameAttachments: merged.parseFilenameAttachments !== false,
        placeholder: getSafePlaceholder(merged.placeholder),
        secondaryPlaceholder: getSafePlaceholder(merged.secondaryPlaceholder),
        delayMs: Math.max(MIN_SAFE_DELAY_MS, Number(merged.delayMs) || MIN_SAFE_DELAY_MS),
        jitterMs: Math.max(0, Math.min(1000, Number(merged.jitterMs) || 0)),
        bulkLimit: Math.max(1, Math.min(MAX_SAFE_BULK_COUNT, Math.floor(Number(merged.bulkLimit) || 5))),
        bulkGapMs: Math.max(MIN_SAFE_BULK_GAP_MS, Number(merged.bulkGapMs) || MIN_SAFE_BULK_GAP_MS),
    };
    host?.saveConfig?.(config);
    return getConfig();
}

export function setPendingSilentEditId(messageId: string | null): void {
    pendingSilentEditId = messageId;
}

export function getPendingSilentEditId(): string | null {
    return pendingSilentEditId;
}

export function parseAttachments(text: string): { content: string; attachments?: any[] } {
    const matches = [...text.matchAll(FILENAME_PATTERN)].slice(0, 10);
    if (matches.length === 0) return { content: text };
    const attachments = matches.map((match, index) => {
        const uploadedFilename = match[1];
        const filename = uploadedFilename.split("/").pop() || "image.png";
        return { id: String(index), filename, uploaded_filename: uploadedFilename };
    });
    return {
        content: text.replace(FILENAME_PATTERN, "").trim(),
        attachments,
    };
}

export function buildSilentEditBody(
    msg: any,
    messageId: string,
    content: string,
    attachments?: any[]
): Record<string, unknown> {
    const body: Record<string, unknown> = {
        content,
        nonce: messageId,
        tts: false,
        flags: config.preserveReplyAndFlags ? (msg?.flags ?? 0) : 0,
        mobile_network_type: "wifi",
    };
    if (attachments && attachments.length > 0) {
        body.attachments = attachments;
    }
    if (config.preserveReplyAndFlags && msg?.message_reference) {
        body.message_reference = {
            message_id: msg.message_reference.message_id,
            channel_id: msg.message_reference.channel_id,
            guild_id: msg.message_reference.guild_id,
        };
        const repliedUser = msg.referenced_message?.author?.id;
        const hasPing = repliedUser
            ? Boolean(msg.mentions?.some((m: any) => String(m.id) === String(repliedUser)))
            : false;
        body.allowed_mentions = {
            replied_user: hasPing,
            parse: ["users", "roles", "everyone"],
        };
    }
    return body;
}

export function cancelBulkWipe(): void {
    bulkCancelRequested = true;
}

export function isBulkWiping(): boolean {
    return bulkRunning;
}

export function getSafePlaceholder(raw: string): string {
    if (!raw || (raw.trim().length === 0 && !/[\\u200b-\\u200f\\u2060\\u3164\\ufeff]/.test(raw))) {
        return "** **";
    }
    return raw.slice(0, 100);
}

function getWaitTime(): number {
    const base = Math.max(MIN_SAFE_DELAY_MS, config.delayMs);
    if (!config.jitterEnabled || config.jitterMs <= 0) return base;
    return base + Math.floor(Math.random() * Math.min(1000, config.jitterMs));
}

function isEditableUserMessage(message: any, currentUserId: string): boolean {
    if (!message || message.author?.id !== currentUserId) return false;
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

async function performSilentReplace(
    channelId: string,
    messageId: string,
    content: string,
    originalMsg?: any
): Promise<string | null> {
    if (!host) return null;
    if (config.editMethod === "nonce") {
        const msg =
            originalMsg ??
            (await host.fetchMessage?.(channelId, messageId)) ??
            host.getMessage(channelId, messageId);
        const body = buildSilentEditBody(msg, messageId, content);
        const sent = await host.sendMessageWithNonce(channelId, content, messageId, body);
        return typeof sent?.id === "string" && sent.id !== messageId ? sent.id : null;
    }
    await host.patchMessage(channelId, messageId, content);
    return null;
}

/** Loki-vtx interactive SilentEdit handler (intercepts editMessage when overrideNativeEdit or pendingSilentEditId matches) */
export async function executeSilentEdit(
    channelId: string,
    messageId: string,
    rawText: string
): Promise<boolean> {
    if (!host) return false;
    const meId = host.getCurrentUserId();
    const msg = (await host.fetchMessage?.(channelId, messageId)) ?? host.getMessage(channelId, messageId);
    if (!msg || !meId || !isEditableUserMessage(msg, meId)) return false;

    try {
        const { content, attachments } = config.parseFilenameAttachments
            ? parseAttachments(rawText)
            : { content: rawText, attachments: undefined };
        const body = buildSilentEditBody(msg, messageId, content, attachments);
        await host.sendMessageWithNonce(channelId, content, messageId, body);
        await host.deleteMessage(channelId, messageId);
        if (config.showToast) host.notify?.("تم التعديل السري بنجاح (SilentEdit)", "success");
        return true;
    } catch {
        if (config.showToast) host.notify?.("تعذّر التعديل السري", "error");
        return false;
    }
}

export async function silentEditOnly(channelId: string, messageId: string): Promise<boolean> {
    return executeSilentEdit(channelId, messageId, getSafePlaceholder(config.placeholder));
}

export async function silentWipeMessage(
    channelId: string,
    messageId: string,
    allowSingleRetryOn429 = true
): Promise<{ ok: boolean; rateLimited: boolean; fatal: boolean }> {
    if (!host) return { ok: false, rateLimited: false, fatal: true };
    const meId = host.getCurrentUserId();
    const message = host.getMessage(channelId, messageId);
    if (!meId || !isEditableUserMessage(message, meId) || activeIds.has(messageId)) {
        return { ok: false, rateLimited: false, fatal: false };
    }

    activeIds.add(messageId);
    const createdIds: string[] = [];
    try {
        const originalMsg = config.preserveReplyAndFlags
            ? ((await host.fetchMessage?.(channelId, messageId)) ?? message)
            : message;

        const rep1 = await performSilentReplace(
            channelId,
            messageId,
            getSafePlaceholder(config.placeholder),
            originalMsg
        );
        if (rep1) createdIds.push(rep1);
        await sleep(getWaitTime());

        if (config.doublePass) {
            const rep2 = await performSilentReplace(
                channelId,
                messageId,
                getSafePlaceholder(config.secondaryPlaceholder),
                originalMsg
            );
            if (rep2) createdIds.push(rep2);
            await sleep(Math.max(MIN_SAFE_DELAY_MS, Math.floor(getWaitTime() * 0.7)));
        }

        // Delete original server-side message first
        await host.deleteMessage(channelId, messageId);

        // Then remove any temporary nonce replacement message(s) created during SilentEdit
        for (const extraId of createdIds) {
            await sleep(Math.max(MIN_SAFE_DELAY_MS, 250));
            await host.deleteMessage(channelId, extraId);
        }

        if (config.showToast) host.notify?.("تم الحذف الصامت بنجاح", "success");
        return { ok: true, rateLimited: false, fatal: false };
    } catch (err) {
        const retryMs = getRetryAfterMs(err);
        if (retryMs !== null) {
            if (allowSingleRetryOn429) {
                await sleep(retryMs);
                activeIds.delete(messageId);
                return silentWipeMessage(channelId, messageId, false);
            }
            if (config.showToast) {
                host.notify?.("توقف مؤقت بسبب حد الطلبات (429)", "error");
            }
            return { ok: false, rateLimited: true, fatal: false };
        }

        const fatal = isFatalPermissionError(err);
        if (config.showToast) {
            host.notify?.(
                fatal ? "لا توجد صلاحية لحذف هذه الرسالة" : "فشل الحذف الصامت — تم الإيقاف لحماية الحساب",
                "error"
            );
        }
        return { ok: false, rateLimited: false, fatal };
    } finally {
        activeIds.delete(messageId);
    }
}

export async function bulkSilentWipe(channelId: string, count: number): Promise<number> {
    if (!host || bulkRunning) return 0;
    const meId = host.getCurrentUserId();
    if (!meId) return 0;

    const safeCount = Math.max(1, Math.min(MAX_SAFE_BULK_COUNT, Math.floor(count)));
    const targets = host
        .getChannelMessages(channelId)
        .filter((m: any) =>
            isEditableUserMessage(m, meId) &&
            !(config.skipPinned && m.pinned) &&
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
            const res = await silentWipeMessage(channelId, msg.id);
            if (res.ok) wiped++;
            if (res.rateLimited || res.fatal) break;
            await sleep(Math.max(MIN_SAFE_BULK_GAP_MS, config.bulkGapMs));
        }
    } finally {
        bulkRunning = false;
        bulkCancelRequested = false;
    }

    if (config.showToast) {
        host.notify?.(\`تم مسح \${wiped} رسالة صامتاً\`, "success");
    }
    return wiped;
}

export function registerHostBridge(bridge: ValencedHostBridge): void {
    host = bridge;
    const saved = host.loadConfig?.();
    if (saved) updateConfig(saved);
}

export default {
    id: "${VALENCED_PLUGIN_ID}",
    name: "SilentWipe",
    onLoad(bridge?: ValencedHostBridge) {
        if (bridge) registerHostBridge(bridge);
    },
    onUnload() {
        cancelBulkWipe();
        pendingSilentEditId = null;
        activeIds.clear();
        host = null;
    },
};
`;
}

export function generateValencedManifestJson(
  settings: PluginSettings,
  repoInput: string
): string {
  const parsed = parseGithubRepoInput(repoInput);
  const author = parsed.valid && parsed.owner ? parsed.owner : "MIROSHIKO";

  return JSON.stringify(
    {
      format: 1,
      id: VALENCED_PLUGIN_ID,
      name: "SilentWipe",
      description: `SilentEdit (Loki-vtx edit system with nonce replacement, reply/flags preservation & .filename attachments) combined with auto-delete using placeholder (${settings.placeholder}).`,
      icon: "TrashIcon",
      author,
      contributors: ["Loki-vtx"],
      version: "1.0.5",
      dependencies: {
        "valenced.api": {
          version: ">=1 <2",
        },
        discord: {
          version: "*",
        },
      },
      dist: {
        script: "index.js",
      },
    },
    null,
    2
  );
}

export function generateRepoConfigJson(_repoInput: string): string {
  return JSON.stringify(
    {
      name: "OBZIRO's Plugins",
      description: "Clean, lightweight plugins for Valenced Mobile by MIROSHIKO.",
      channels: {
        [VALENCED_PLUGIN_ID]: {
          latest: "1.0.5",
        },
      },
    },
    null,
    2
  );
}

export function generateRepoManifestJson(
  settings: PluginSettings,
  repoInput: string
): string {
  return generateValencedManifestJson(settings, repoInput);
}

export function generatePluginMenuTsx(settings: PluginSettings): string {
  return generateValencedManifestJson(settings, "https://github.com/MIROSHIKO/OBZIRO-s-plugins");
}

export function generateRepoReadmeMd(
  settings: PluginSettings,
  repoInput: string
): string {
  const parsed = parseGithubRepoInput(repoInput);
  const slug = parsed.valid && parsed.slug ? parsed.slug : "MIROSHIKO/OBZIRO-s-plugins";
  const pagesUrl =
    parsed.valid && parsed.githubPagesUrl
      ? parsed.githubPagesUrl
      : "https://miroshiko.github.io/OBZIRO-s-plugins/";

  return `# OBZIRO's Plugins (Valenced Mobile)

مستودع إضافات تطبيق **Valenced للموبايل** (Android / iOS) المبني وفق هيكل **\`valenced-plugin-template\`** الرسمي.

## رابط المستودع في Valenced (بعد تفعيل GitHub Pages والبناء)

\`\`\`text
${pagesUrl}
\`\`\`

## خطوات التفعيل الصحيحة داخل Valenced Mobile

1. يجب أن يكون المستودع **Public** (عام) على GitHub.
2. أنشئ المستودع باستخدام قالب **\`Valenced/valenced-plugin-template\`** الرسمي (حتى يعمل GitHub Actions لبناء حزم ZIP وتوليد فهرس المستودع تلقائياً على \`gh-pages\`).
3. ضع مجلد الإضافة \`plugins/${VALENCED_PLUGIN_ID}/\` (ومعه \`manifest.json\` و\`js/index.ts\`) ثم اعمل Push.
4. فعّل **GitHub Pages** من إعدادات المستودع (من فرع \`gh-pages\` أو GitHub Actions كما يشرح القالب الرسمي).
5. داخل تطبيق **Valenced على الموبايل**:
   **Settings → General → Plugins → Add repository**
   والصق رابط **GitHub Pages**: \`${pagesUrl}\`

## إضافة إضافات جديدة مستقبلاً

1. أنشئ مجلداً جديداً داخل \`plugins/<reverse.domain.plugin-id>/\`.
2. أضف بداخله ملف \`manifest.json\` (\`"format": 1\`) وملف \`js/index.ts\`.
3. اعمل Push إلى \`https://github.com/${slug}\` وسيبنيها القالب تلقائياً لتظهر داخل Valenced.

## الأمان والحماية المدمجة داخل SilentWipe + SilentEdit

- يدمج نظام التعديل السري من \`dev.loki-vtx.SilentEdit\` (\`editMessage\` hook + زر \`Silent Edit\` بجانب Edit + حفظ \`message_reference\` و\`flags\` + دعم \`.filename <path>\`).
- الإعداد الافتراضي للتعديل الصامت: \`${settings.placeholder}\` مع مهلة آمنة \`${Math.max(250, settings.delayMs)}ms\`.
- لا توجد أي اتصالات خارجية (\`fetch\` / webhooks / telemetry) أو قراءة لتوكن الحساب.
- يعمل فقط على رسائلك العادية (\`0\`) والردود (\`19\`)، ويتجاهل رسائل النظام والمثبتة.
- يحترم حد الطلبات (**HTTP 429 \`retry_after\`**) ويوقف المسح الجماعي فوراً عند أخطاء \`401/403/404\`.
`;
}

export function generateSettingsJson(settings: PluginSettings): string {
  return JSON.stringify(
    {
      plugin: VALENCED_PLUGIN_ID,
      target: "Valenced Mobile (Android / iOS)",
      config: {
        editMethod: settings.editMethod,
        overrideNativeEdit: settings.overrideNativeEdit,
        showSilentEditButton: settings.showSilentEditButton,
        preserveReplyAndFlags: settings.preserveReplyAndFlags,
        parseFilenameAttachments: settings.parseFilenameAttachments,
        placeholder: settings.placeholder,
        secondaryPlaceholder: settings.secondaryPlaceholder,
        delayMs: Math.max(250, settings.delayMs),
        jitterEnabled: settings.jitterEnabled,
        jitterMs: settings.jitterMs,
        doublePass: settings.doublePass,
        skipPinned: settings.skipPinned,
        showToast: settings.showToast,
        confirmBulk: settings.confirmBulk,
        bulkLimit: Math.min(10, Math.max(1, settings.bulkLimit)),
        bulkGapMs: Math.max(1000, settings.bulkGapMs),
        menuAccent: settings.menuAccent,
      },
    },
    null,
    2
  );
}
