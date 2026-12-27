/*
 * SilentWipe — Valenced Mobile Plugin (JS-only bundle)
 * Entry point: plugins/com.miroshiko.silentwipe/js/index.ts
 * Bundles via valenced-plugin-template -> dist/index.js (declared in manifest.json "dist.script")
 *
 * Account Safety Notes:
 * - No external network calls (no fetch/webhooks/telemetry), no token reads.
 * - Acts ONLY on the current user's own default (0) or reply (19) messages.
 * - Enforces safe minimum timing floors (250ms edit->delete, 1000ms bulk gap, max 10 bulk).
 * - Handles Discord HTTP 429 retry_after backoff and stops immediately on 401/403/404.
 * - Cancels any active queue cleanly when the plugin unloads/stops.
 */

export type EditMethod = "nonce" | "patch";

export interface SilentWipeConfig {
    editMethod: EditMethod;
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
    editMethod: "nonce",
    placeholder: "** **",
    secondaryPlaceholder: "\u200b",
    delayMs: 450,
    jitterEnabled: true,
    jitterMs: 180,
    doublePass: false,
    skipPinned: true,
    showToast: true,
    confirmBulk: true,
    bulkLimit: 5,
    bulkGapMs: 1100,
    menuAccent: "blurple",
};

export const MENU_ACCENT_HEX = "#5865f2";
export const MIN_SAFE_DELAY_MS = 250;
export const MIN_SAFE_BULK_GAP_MS = 1000;
export const MAX_SAFE_BULK_COUNT = 10;

export const PLACEHOLDER_PRESETS = [
    { id: "bold-space", label: "** **", value: "** **" },
    { id: "zwsp", label: "مخفي (ZWSP)", value: "\u200b" },
    { id: "dot", label: "نقطة (.)", value: "." },
    { id: "middot", label: "فاصل (·)", value: "·" },
] as const;

export interface ValencedHostBridge {
    getCurrentUserId(): string | null;
    getMessage(channelId: string, messageId: string): any | null;
    getChannelMessages(channelId: string): any[];
    /**
     * SilentEdit mode: POST /channels/:channelId/messages with { content, nonce: targetMessageId }.
     * Reuses the original message snowflake as `nonce` so clients visually replace it
     * without dispatching MESSAGE_UPDATE or adding an (edited) badge.
     */
    sendMessageWithNonce(
        channelId: string,
        content: string,
        nonce: string
    ): Promise<{ id?: string } | any>;
    /** Classic fallback: PATCH /channels/:channelId/messages/:messageId */
    patchMessage(channelId: string, messageId: string, content: string): Promise<unknown>;
    deleteMessage(channelId: string, messageId: string): Promise<unknown>;
    notify?(message: string, kind: "success" | "error" | "info"): void;
    loadConfig?(): Partial<SilentWipeConfig>;
    saveConfig?(next: SilentWipeConfig): void;
}

const activeIds = new Set<string>();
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

export function cancelBulkWipe(): void {
    bulkCancelRequested = true;
}

export function isBulkWiping(): boolean {
    return bulkRunning;
}

export function getSafePlaceholder(raw: string): string {
    if (!raw || (raw.trim().length === 0 && !/[\u200b-\u200f\u2060\u3164\ufeff]/.test(raw))) {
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
    content: string
): Promise<string | null> {
    if (!host) return null;
    if (config.editMethod === "nonce") {
        const sent = await host.sendMessageWithNonce(channelId, content, messageId);
        return typeof sent?.id === "string" && sent.id !== messageId ? sent.id : null;
    }
    await host.patchMessage(channelId, messageId, content);
    return null;
}

export async function silentEditOnly(channelId: string, messageId: string): Promise<boolean> {
    if (!host) return false;
    const meId = host.getCurrentUserId();
    const message = host.getMessage(channelId, messageId);
    if (!meId || !isEditableUserMessage(message, meId)) return false;

    try {
        const replacementId = await performSilentReplace(
            channelId,
            messageId,
            getSafePlaceholder(config.placeholder)
        );
        // Clean up the original server-side message so reloading does not restore it
        if (config.editMethod === "nonce" && replacementId) {
            await sleep(Math.max(MIN_SAFE_DELAY_MS, 250));
            await host.deleteMessage(channelId, messageId);
        }
        if (config.showToast) host.notify?.("تم التعديل الصامت بنجاح", "success");
        return true;
    } catch {
        if (config.showToast) host.notify?.("تعذّر تعديل الرسالة", "error");
        return false;
    }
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
        const rep1 = await performSilentReplace(
            channelId,
            messageId,
            getSafePlaceholder(config.placeholder)
        );
        if (rep1) createdIds.push(rep1);
        await sleep(getWaitTime());

        if (config.doublePass) {
            const rep2 = await performSilentReplace(
                channelId,
                messageId,
                getSafePlaceholder(config.secondaryPlaceholder)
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
        host.notify?.(`تم مسح ${wiped} رسالة صامتاً`, "success");
    }
    return wiped;
}

export function registerHostBridge(bridge: ValencedHostBridge): void {
    host = bridge;
    const saved = host.loadConfig?.();
    if (saved) updateConfig(saved);
}

export default {
    id: "com.miroshiko.silentwipe",
    name: "SilentWipe",
    onLoad(bridge?: ValencedHostBridge) {
        if (bridge) registerHostBridge(bridge);
    },
    onUnload() {
        cancelBulkWipe();
        activeIds.clear();
        host = null;
    },
};
