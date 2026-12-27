/*
 * SilentWipe — Valenced Mobile Plugin (JS-only, zero external npm deps)
 * Entry point: plugins/com.miroshiko.silentwipe/js/index.ts
 *
 * Uses verified Valenced Mobile runtime globals:
 * - valenced.modules.finders (getModules) & filters (withName, withProps)
 * - valenced.discord.flux.Stores (AuthenticationStore, MessageStore)
 * - valenced.discord.design.Design (ActionSheet, ActionSheetRow, Button, Stack, TextInput)
 * - valenced.discord.actions.ActionSheetActionCreators.hideActionSheet
 * - valenced.patcher.instead
 * - valenced.utils.discord.lookupGeneratedIconComponent
 * - valenced.components.Page
 * - valenced.react.React / valenced.react.ReactNative
 *
 * Account Safety Notes:
 * - Uses Discord's own internal HTTP module (no fetch, no webhooks, no token reads).
 * - Acts ONLY on the current user's own default (0) or reply (19) messages.
 * - Enforces safe minimum timing floors (250ms edit->delete, 1000ms bulk gap, max 10 bulk).
 * - Handles HTTP 429 retry_after backoff and stops immediately on 401/403/404.
 * - Cleans up all patches and cancels active queues cleanly in stop().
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

interface DiscordHTTP {
    post(opts: { url: string; body?: Record<string, unknown> }): Promise<{ body?: { id?: string } }>;
    patch(opts: { url: string; body?: Record<string, unknown> }): Promise<unknown>;
    del(opts: { url: string }): Promise<unknown>;
}

interface StorageLike {
    cache?: Partial<SilentWipeConfig>;
    set?(patch: Partial<SilentWipeConfig>): void;
    use?(): Partial<SilentWipeConfig> | undefined;
}

const activeIds = new Set<string>();
let bulkCancelRequested = false;
let bulkRunning = false;
let runtimeHTTP: DiscordHTTP | null = null;
let runtimeStorage: StorageLike | null = null;

const sleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

function getValenced(): any {
    return (globalThis as any).valenced;
}

function getConfig(): SilentWipeConfig {
    const raw = runtimeStorage?.cache ?? {};
    const merged = { ...DEFAULT_CONFIG, ...raw };
    return {
        ...merged,
        editMethod: merged.editMethod === "patch" ? "patch" : "nonce",
        placeholder: getSafePlaceholder(merged.placeholder),
        secondaryPlaceholder: getSafePlaceholder(merged.secondaryPlaceholder),
        delayMs: Math.max(MIN_SAFE_DELAY_MS, Number(merged.delayMs) || MIN_SAFE_DELAY_MS),
        jitterMs: Math.max(0, Math.min(1000, Number(merged.jitterMs) || 0)),
        bulkLimit: Math.max(1, Math.min(MAX_SAFE_BULK_COUNT, Math.floor(Number(merged.bulkLimit) || 5))),
        bulkGapMs: Math.max(MIN_SAFE_BULK_GAP_MS, Number(merged.bulkGapMs) || MIN_SAFE_BULK_GAP_MS),
    };
}

export function getSafePlaceholder(raw: string): string {
    if (!raw || (raw.trim().length === 0 && !/[\u200b-\u200f\u2060\u3164\ufeff]/.test(raw))) {
        return "** **";
    }
    return raw.slice(0, 100);
}

function getWaitTime(cfg: SilentWipeConfig): number {
    const base = Math.max(MIN_SAFE_DELAY_MS, cfg.delayMs);
    if (!cfg.jitterEnabled || cfg.jitterMs <= 0) return base;
    return base + Math.floor(Math.random() * Math.min(1000, cfg.jitterMs));
}

function getCurrentUserId(): string | null {
    try {
        const stores = getValenced()?.discord?.flux?.Stores;
        return stores?.AuthenticationStore?.getId?.() ?? null;
    } catch {
        return null;
    }
}

function getMessage(channelId: string, messageId: string): any | null {
    try {
        const stores = getValenced()?.discord?.flux?.Stores;
        return stores?.MessageStore?.getMessage?.(channelId, messageId) ?? null;
    } catch {
        return null;
    }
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

export function cancelBulkWipe(): void {
    bulkCancelRequested = true;
}

async function performSilentReplace(
    channelId: string,
    messageId: string,
    content: string,
    cfg: SilentWipeConfig
): Promise<string | null> {
    if (!runtimeHTTP) return null;
    if (cfg.editMethod === "nonce") {
        // SilentEdit trick: POST replacement reusing original message snowflake as `nonce`
        const res = await runtimeHTTP.post({
            url: `/channels/${channelId}/messages`,
            body: { content, nonce: messageId, tts: false },
        });
        const newId = res?.body?.id;
        return typeof newId === "string" && newId !== messageId ? newId : null;
    }
    await runtimeHTTP.patch({
        url: `/channels/${channelId}/messages/${messageId}`,
        body: { content },
    });
    return null;
}

export async function silentEditOnly(channelId: string, messageId: string): Promise<boolean> {
    if (!runtimeHTTP) return false;
    const meId = getCurrentUserId();
    const message = getMessage(channelId, messageId);
    if (!meId || !isEditableUserMessage(message, meId)) return false;

    const cfg = getConfig();
    try {
        const replacementId = await performSilentReplace(
            channelId,
            messageId,
            getSafePlaceholder(cfg.placeholder),
            cfg
        );
        if (cfg.editMethod === "nonce" && replacementId) {
            await sleep(Math.max(MIN_SAFE_DELAY_MS, 250));
            await runtimeHTTP.del({ url: `/channels/${channelId}/messages/${messageId}` });
        }
        return true;
    } catch {
        return false;
    }
}

export async function silentWipeMessage(
    channelId: string,
    messageId: string,
    allowSingleRetryOn429 = true
): Promise<{ ok: boolean; rateLimited: boolean; fatal: boolean }> {
    if (!runtimeHTTP) return { ok: false, rateLimited: false, fatal: true };
    const meId = getCurrentUserId();
    const message = getMessage(channelId, messageId);
    if (!meId || !isEditableUserMessage(message, meId) || activeIds.has(messageId)) {
        return { ok: false, rateLimited: false, fatal: false };
    }

    const cfg = getConfig();
    activeIds.add(messageId);
    const createdIds: string[] = [];
    try {
        const rep1 = await performSilentReplace(
            channelId,
            messageId,
            getSafePlaceholder(cfg.placeholder),
            cfg
        );
        if (rep1) createdIds.push(rep1);
        await sleep(getWaitTime(cfg));

        if (cfg.doublePass) {
            const rep2 = await performSilentReplace(
                channelId,
                messageId,
                getSafePlaceholder(cfg.secondaryPlaceholder),
                cfg
            );
            if (rep2) createdIds.push(rep2);
            await sleep(Math.max(MIN_SAFE_DELAY_MS, Math.floor(getWaitTime(cfg) * 0.7)));
        }

        // Delete original server-side message first
        await runtimeHTTP.del({ url: `/channels/${channelId}/messages/${messageId}` });

        // Clean up temporary nonce replacement message(s)
        for (const extraId of createdIds) {
            await sleep(Math.max(MIN_SAFE_DELAY_MS, 250));
            await runtimeHTTP.del({ url: `/channels/${channelId}/messages/${extraId}` });
        }

        return { ok: true, rateLimited: false, fatal: false };
    } catch (err) {
        const retryMs = getRetryAfterMs(err);
        if (retryMs !== null && allowSingleRetryOn429) {
            await sleep(retryMs);
            activeIds.delete(messageId);
            return silentWipeMessage(channelId, messageId, false);
        }
        return {
            ok: false,
            rateLimited: retryMs !== null,
            fatal: isFatalPermissionError(err),
        };
    } finally {
        activeIds.delete(messageId);
    }
}

function findActionSheet(element: any, ActionSheetComp: any): any {
    if (!element || typeof element !== "object") return undefined;
    if (Array.isArray(element)) {
        for (const child of element) {
            const found = findActionSheet(child, ActionSheetComp);
            if (found) return found;
        }
        return undefined;
    }
    if (element.type === ActionSheetComp) return element;
    return findActionSheet(element.props?.children, ActionSheetComp);
}

function SettingsComponent(props: { api: { jsonStorage: StorageLike } }) {
    const v = getValenced();
    const React = v?.react?.React;
    const RN = v?.react?.ReactNative;
    const Page = v?.components?.Page?.default ?? v?.components?.Page;
    const Design = v?.discord?.design?.Design;
    if (!React || !RN || !Page || !Design) return null;

    const storage = props.api.jsonStorage;
    const current = { ...DEFAULT_CONFIG, ...(storage.use?.() ?? storage.cache ?? {}) };
    const { Button, Stack, TextInput } = Design;
    const h = React.createElement;

    const setField = (patch: Partial<SilentWipeConfig>) => storage.set?.(patch);

    return h(
        RN.ScrollView,
        { keyboardShouldPersistTaps: "handled" },
        h(
            Page,
            null,
            h(
                Stack,
                { spacing: 12 },
                h(TextInput, {
                    label: "النص البديل (Placeholder)",
                    placeholder: "** **",
                    defaultValue: current.placeholder,
                    onChange: (value: string) => {
                        if (value.length > 0 && value.length <= 100) {
                            setField({ placeholder: value });
                        }
                    },
                }),
                h(Button, {
                    variant: current.editMethod === "nonce" ? "primary" : "secondary",
                    text:
                        current.editMethod === "nonce"
                            ? "الوضع الحالي: SilentEdit (Nonce) ← حذف"
                            : "الوضع الحالي: تعديل PATCH ← حذف",
                    onPress: () =>
                        setField({
                            editMethod: current.editMethod === "nonce" ? "patch" : "nonce",
                        }),
                }),
                h(Button, {
                    variant: current.doublePass ? "primary" : "secondary",
                    text: current.doublePass
                        ? "التعديل المزدوج: مفعّل"
                        : "التعديل المزدوج: معطّل",
                    onPress: () => setField({ doublePass: !current.doublePass }),
                }),
                h(TextInput, {
                    label: "المهلة بين الاستبدال والحذف (مللي ثانية — الحد الأدنى 250)",
                    placeholder: "450",
                    defaultValue: String(current.delayMs),
                    onChange: (value: string) => {
                        const n = Number(value);
                        if (Number.isFinite(n) && n >= MIN_SAFE_DELAY_MS && n <= 5000) {
                            setField({ delayMs: Math.round(n) });
                        }
                    },
                }),
                h(Button, {
                    variant: "secondary",
                    text: "استعادة الإعدادات الافتراضية (** **)",
                    onPress: () => setField({ ...DEFAULT_CONFIG }),
                })
            )
        )
    );
}

const registerPlugin = (globalThis as any).plugin;

const definition = {
    jsonStorage: {
        load: true,
        default: DEFAULT_CONFIG,
    },
    start({ cleanup, jsonStorage }: { cleanup: (fn: (() => void) | undefined) => void; jsonStorage: StorageLike }) {
        runtimeStorage = jsonStorage;
        const v = getValenced();
        const finders = v?.modules?.finders;
        const filters = finders?.filters ?? v?.modules?.finders?.filters;
        const patcher = v?.patcher;
        if (!finders?.getModules || !filters?.withProps || !filters?.withName || !patcher?.instead) {
            return;
        }

        // Locate Discord's authenticated internal HTTP client
        cleanup(
            finders.getModules(filters.withProps("HTTP"), (exports: any) => {
                if (exports?.HTTP?.post && exports?.HTTP?.del) {
                    runtimeHTTP = exports.HTTP;
                }
            })
        );

        // Inject SilentWipe actions into mobile LongPressMessageActionSheet
        cleanup(
            finders.getModules(
                filters.withName("LongPressMessageActionSheet"),
                (mod: any) => {
                    const unpatch = patcher.instead(mod, "default", (args: any[], orig: any) => {
                        const tree = Reflect.apply(orig, undefined, args);
                        try {
                            const [{ message, channel }] = args;
                            const meId = getCurrentUserId();
                            if (!message || !channel?.id || !meId || !isEditableUserMessage(message, meId)) {
                                return tree;
                            }

                            const Design = v?.discord?.design?.Design;
                            const React = v?.react?.React;
                            const ActionSheet = Design?.ActionSheet;
                            const ActionSheetRow = Design?.ActionSheetRow;
                            const hideSheet = () =>
                                v?.discord?.actions?.ActionSheetActionCreators?.hideActionSheet?.();
                            if (!ActionSheet || !ActionSheetRow || !React) return tree;

                            const sheet = findActionSheet(tree, ActionSheet);
                            if (!sheet?.props) return tree;

                            const TrashIcon =
                                v?.utils?.discord?.lookupGeneratedIconComponent?.("TrashIcon");
                            const EditIcon =
                                v?.utils?.discord?.lookupGeneratedIconComponent?.("PencilIcon");

                            const h = React.createElement;
                            const rowGroup = h(
                                ActionSheetRow.Group,
                                { key: "silentwipe-group" },
                                h(ActionSheetRow, {
                                    label: "حذف صامت (SilentWipe)",
                                    variant: "danger",
                                    icon: TrashIcon
                                        ? h(ActionSheetRow.Icon, { IconComponent: TrashIcon })
                                        : undefined,
                                    onPress: () => {
                                        hideSheet();
                                        void silentWipeMessage(channel.id, message.id);
                                    },
                                }),
                                h(ActionSheetRow, {
                                    label: "استبدال SilentEdit فقط",
                                    icon: EditIcon
                                        ? h(ActionSheetRow.Icon, { IconComponent: EditIcon })
                                        : undefined,
                                    onPress: () => {
                                        hideSheet();
                                        void silentEditOnly(channel.id, message.id);
                                    },
                                })
                            );

                            const children = sheet.props.children;
                            if (Array.isArray(children)) {
                                sheet.props.children = [rowGroup, ...children];
                            } else if (children) {
                                sheet.props.children = [rowGroup, children];
                            } else {
                                sheet.props.children = [rowGroup];
                            }
                        } catch {
                            // Never break Discord's native action sheet on error
                        }
                        return tree;
                    });
                    cleanup(unpatch);
                }
            )
        );
    },
    stop() {
        cancelBulkWipe();
        activeIds.clear();
        runtimeHTTP = null;
        runtimeStorage = null;
    },
    SettingsComponent,
};

export default typeof registerPlugin === "function" ? registerPlugin(definition) : definition;
