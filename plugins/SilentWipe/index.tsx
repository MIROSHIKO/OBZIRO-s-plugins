/*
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
        default: "** **",
    },
    secondaryPlaceholder: {
        type: OptionType.STRING,
        description: "نص التعديل الثاني عند تفعيل الوضع المزدوج (Double-pass)",
        default: "\u200b",
    },
    delayMs: {
        type: OptionType.SLIDER,
        description: "المهلة الآمنة بين التعديل والحذف (بالملي ثانية — الحد الأدنى 250ms)",
        markers: [250, 450, 750, 1200, 2000],
        default: 450,
        stickToMarkers: false,
    },
    jitterEnabled: {
        type: OptionType.BOOLEAN,
        description: "إضافة تفاوت زمني عشوائي طبيعي (Jitter)",
        default: true,
    },
    jitterMs: {
        type: OptionType.SLIDER,
        description: "الحد الأقصى للتفاوت العشوائي (مللي ثانية)",
        markers: [0, 100, 180, 300, 500],
        default: 180,
        stickToMarkers: false,
    },
    doublePass: {
        type: OptionType.BOOLEAN,
        description: "تعديل مزدوج قبل الحذف (Double-pass edit)",
        default: false,
    },
    showPopoverButton: {
        type: OptionType.BOOLEAN,
        description: "إظهار زر الحذف الصامت عند تمرير الماوس على رسالتك",
        default: true,
    },
    showContextMenu: {
        type: OptionType.BOOLEAN,
        description: "إضافة خيارات SilentWipe في قائمة الزر الأيمن",
        default: true,
    },
    skipPinned: {
        type: OptionType.BOOLEAN,
        description: "تخطي الرسائل المثبتة أثناء المسح الجماعي",
        default: true,
    },
    showToast: {
        type: OptionType.BOOLEAN,
        description: "إظهار إشعار بسيط بعد إتمام الحذف الصامت",
        default: true,
    },
    confirmBulk: {
        type: OptionType.BOOLEAN,
        description: "طلب تأكيد داخل القائمة قبل المسح الجماعي",
        default: true,
    },
    hotkey: {
        type: OptionType.STRING,
        description: "اختصار فتح قائمة SilentWipe السريعة",
        default: "Shift+Backspace",
    },
    bulkLimit: {
        type: OptionType.NUMBER,
        description: "عدد الرسائل الافتراضي في المسح الجماعي (بحد أقصى 10 للحماية)",
        default: 5,
    },
    bulkGapMs: {
        type: OptionType.NUMBER,
        description: "الفاصل الزمني بين الرسائل لتجنب Rate Limit (الحد الأدنى 1000ms)",
        default: 1100,
    },
    menuAccent: {
        type: OptionType.SELECT,
        description: "لون تمييز قائمة SilentWipe",
        options: [
            { label: "أزرق ديسكورد", value: "blurple", default: true },
            { label: "زمردي هادئ", value: "emerald", default: false },
            { label: "رمادي معدني", value: "slate", default: false },
            { label: "قرمزي ناعم", value: "rose", default: false },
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
    if (!raw || (raw.trim().length === 0 && !/[\u200b-\u200f\u2060\u3164\ufeff]/.test(raw))) {
        return "** **";
    }
    return raw.slice(0, 100);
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

export async function silentEditOnly(channelId: string, messageId: string): Promise<boolean> {
    const me = UserStore.getCurrentUser();
    const message = MessageStore.getMessage(channelId, messageId);
    if (!me || !isEditableUserMessage(message, me.id)) return false;

    const content = getSafePlaceholder(settings.store.placeholder);
    try {
        await RestAPI.patch({
            url: `/channels/${channelId}/messages/${messageId}`,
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
            url: `/channels/${channelId}/messages/${messageId}`,
            body: { content: firstPlaceholder },
        });

        await sleep(getWaitTime());

        if (settings.store.doublePass) {
            await RestAPI.patch({
                url: `/channels/${channelId}/messages/${messageId}`,
                body: { content: secondPlaceholder },
            });
            await sleep(Math.max(MIN_SAFE_DELAY_MS, Math.floor(getWaitTime() * 0.7)));
        }

        await RestAPI.del({
            url: `/channels/${channelId}/messages/${messageId}`,
        });

        if (settings.store.showToast) {
            showToast("تم الحذف الصامت بنجاح", Toasts.Type.SUCCESS);
        }
        return { ok: true, rateLimited: false, fatal: false };
    } catch (err) {
        const retryMs = getRetryAfterMs(err);
        if (retryMs !== null) {
            if (allowSingleRetryOn429) {
                console.warn(`[SilentWipe] Rate limited (429), pausing ${retryMs}ms...`);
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
        showToast(`تم مسح ${wiped} رسالة صامتاً`, Toasts.Type.SUCCESS);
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
    description: "حذف صامت آمن للرسائل عبر التعديل التلقائي إلى نص بديل (** **) ثم الحذف مع قائمة أنيقة.",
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
