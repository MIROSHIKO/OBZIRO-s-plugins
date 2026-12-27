/*
 * SilentWipe — Valenced Mobile Plugin
 * Entry point: plugins/com.miroshiko.silentwipe/js/index.ts
 *
 * Combines SilentEdit (nonce replacement) with auto-deletion for your own messages.
 * Uses only verified Valenced Mobile globals and Discord's internal HTTP module:
 * - No external network requests, no fetch, no token reads.
 * - Acts only on your own default (0) or reply (19) messages.
 * - Enforces a minimum 250ms delay floor and HTTP 429 retry_after backoff.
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
    showToast: boolean;
}

export const DEFAULT_CONFIG: SilentWipeConfig = {
    editMethod: "nonce",
    placeholder: "** **",
    secondaryPlaceholder: "\u200b",
    delayMs: 450,
    jitterEnabled: true,
    jitterMs: 180,
    doublePass: false,
    showToast: true,
};

export const MIN_SAFE_DELAY_MS = 250;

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
let runtimeHTTP: DiscordHTTP | null = null;
let runtimeStorage: StorageLike | null = null;

const sleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

function getSafePlaceholder(raw: unknown): string {
    if (typeof raw !== "string" || raw.length === 0) return "** **";
    if (raw.trim().length === 0 && !/[\u200b-\u200f\u2060\u3164\ufeff]/.test(raw)) {
        return "** **";
    }
    return raw.slice(0, 100);
}

function getConfig(raw?: Partial<SilentWipeConfig>): SilentWipeConfig {
    const merged = { ...DEFAULT_CONFIG, ...(raw ?? runtimeStorage?.cache ?? {}) };
    return {
        editMethod: merged.editMethod === "patch" ? "patch" : "nonce",
        placeholder: getSafePlaceholder(merged.placeholder),
        secondaryPlaceholder: getSafePlaceholder(merged.secondaryPlaceholder),
        delayMs: Math.max(MIN_SAFE_DELAY_MS, Math.min(5000, Number(merged.delayMs) || DEFAULT_CONFIG.delayMs)),
        jitterEnabled: Boolean(merged.jitterEnabled),
        jitterMs: Math.max(0, Math.min(1000, Number(merged.jitterMs) || 0)),
        doublePass: Boolean(merged.doublePass),
        showToast: merged.showToast !== false,
    };
}

function getWaitTime(cfg: SilentWipeConfig): number {
    const base = Math.max(MIN_SAFE_DELAY_MS, cfg.delayMs);
    if (!cfg.jitterEnabled || cfg.jitterMs <= 0) return base;
    return base + Math.floor(Math.random() * Math.min(1000, cfg.jitterMs));
}

function getCurrentUserId(): string | null {
    try {
        return valenced.discord.flux.Stores.AuthenticationStore?.getId?.() ?? null;
    } catch {
        return null;
    }
}

function getMessage(channelId: string, messageId: string): any | null {
    try {
        return valenced.discord.flux.Stores.MessageStore?.getMessage?.(channelId, messageId) ?? null;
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

async function performSilentReplace(
    channelId: string,
    messageId: string,
    content: string,
    cfg: SilentWipeConfig
): Promise<string | null> {
    if (!runtimeHTTP) return null;
    if (cfg.editMethod === "nonce") {
        // SilentEdit: POST replacement reusing original message snowflake as `nonce`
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
            cfg.placeholder,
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
        const rep1 = await performSilentReplace(channelId, messageId, cfg.placeholder, cfg);
        if (rep1) createdIds.push(rep1);
        await sleep(getWaitTime(cfg));

        if (cfg.doublePass) {
            const rep2 = await performSilentReplace(
                channelId,
                messageId,
                cfg.secondaryPlaceholder,
                cfg
            );
            if (rep2) createdIds.push(rep2);
            await sleep(Math.max(MIN_SAFE_DELAY_MS, Math.floor(getWaitTime(cfg) * 0.7)));
        }

        // Delete original server-side message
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

function SettingsComponent({ api: { jsonStorage: storage } }: { api: { jsonStorage: StorageLike } }) {
    const jsxRuntime = valenced.react.ReactJSXRuntime;
    const jsx = jsxRuntime.jsx;
    const jsxs = jsxRuntime.jsxs;
    const Page = valenced.components.Page?.default ?? valenced.components.Page;
    const TableRowAssetIcon =
        valenced.components.TableRowAssetIcon?.default ?? valenced.components.TableRowAssetIcon;
    const Design = valenced.discord.design.Design;
    const { TableRowGroup, TableSwitchRow, TextInput, Button, Stack } = Design;
    const ScrollView = valenced.react.ReactNative?.ScrollView;

    const cfg = getConfig(storage.use?.() ?? storage.cache);
    const setField = (patch: Partial<SilentWipeConfig>) => storage.set?.(patch);

    const content = jsxs(Page, {
        children: [
            jsxs(TableRowGroup, {
                title: "Behavior",
                children: [
                    jsx(TableSwitchRow, {
                        icon: TableRowAssetIcon
                            ? jsx(TableRowAssetIcon, { name: "PencilIcon" })
                            : undefined,
                        label: "SilentEdit (Nonce mode)",
                        subLabel:
                            "Replaces messages using their ID as nonce without triggering (edited). Turn off for classic PATCH.",
                        value: cfg.editMethod === "nonce",
                        onValueChange: (val: boolean) =>
                            setField({ editMethod: val ? "nonce" : "patch" }),
                    }),
                    jsx(TableSwitchRow, {
                        icon: TableRowAssetIcon
                            ? jsx(TableRowAssetIcon, { name: "RetryIcon" })
                            : undefined,
                        label: "Double-pass replace",
                        subLabel: "Applies a second placeholder pass (U+200B by default) before deleting.",
                        value: cfg.doublePass,
                        onValueChange: (val: boolean) => setField({ doublePass: val }),
                    }),
                    jsx(TableSwitchRow, {
                        icon: TableRowAssetIcon
                            ? jsx(TableRowAssetIcon, { name: "ClockIcon" })
                            : undefined,
                        label: "Random timing jitter",
                        subLabel: "Adds slight randomized delay above the base wait time.",
                        value: cfg.jitterEnabled,
                        onValueChange: (val: boolean) => setField({ jitterEnabled: val }),
                    }),
                ],
            }),
            jsxs(Stack, {
                spacing: 12,
                children: [
                    jsx(TextInput, {
                        label: "Placeholder text",
                        placeholder: "** **",
                        defaultValue: cfg.placeholder,
                        onChange: (value: string) => {
                            if (
                                typeof value === "string" &&
                                value.length > 0 &&
                                value.length <= 100 &&
                                (value.trim().length > 0 || /[\u200b-\u200f\u2060\u3164\ufeff]/.test(value))
                            ) {
                                setField({ placeholder: value });
                            }
                        },
                    }),
                    jsx(TextInput, {
                        label: "Delay before delete (ms, min 250)",
                        placeholder: "450",
                        defaultValue: String(cfg.delayMs),
                        onChange: (value: string) => {
                            const n = Number(value);
                            if (Number.isFinite(n) && n >= MIN_SAFE_DELAY_MS && n <= 5000) {
                                setField({ delayMs: Math.round(n) });
                            }
                        },
                    }),
                    jsx(Button, {
                        variant: "secondary",
                        size: "sm",
                        text: "Reset to defaults (** **)",
                        onPress: () => setField({ ...DEFAULT_CONFIG }),
                    }),
                ],
            }),
        ],
    });

    return ScrollView ? jsx(ScrollView, { keyboardShouldPersistTaps: "handled", children: content }) : content;
}

declare const valenced: any;
declare const plugin: (def: any) => any;

export default plugin({
    jsonStorage: {
        load: true,
        default: DEFAULT_CONFIG,
    },
    start({
        cleanup,
        jsonStorage,
        plugin: pluginMeta,
    }: {
        cleanup: (fn: (() => void) | undefined) => void;
        jsonStorage: StorageLike;
        plugin: { reportError?: (msg: string) => void };
    }) {
        runtimeStorage = jsonStorage;
        const { finders } = valenced.modules;
        const { instead } = valenced.patcher;
        const { withName, withProps } = finders.filters;

        // Locate Discord's authenticated internal HTTP client
        cleanup(
            finders.getModules(withProps("HTTP"), (exports: any) => {
                if (exports?.HTTP?.post && exports?.HTTP?.del) {
                    runtimeHTTP = exports.HTTP;
                }
            })
        );

        // Add SilentWipe actions to the message long-press sheet (own messages only)
        cleanup(
            finders.getModules(withName("LongPressMessageActionSheet"), (mod: any) => {
                cleanup(
                    instead(mod, "default", (args: any[], Sheet: any) => {
                        const tree = Reflect.apply(Sheet, undefined, args);
                        try {
                            const [{ message, channel }] = args;
                            const meId = getCurrentUserId();
                            if (!message || !channel?.id || !meId || !isEditableUserMessage(message, meId)) {
                                return tree;
                            }

                            const { ActionSheet, ActionSheetRow } = valenced.discord.design.Design;
                            const { jsx, jsxs } = valenced.react.ReactJSXRuntime;
                            const sheet = findActionSheet(tree, ActionSheet);
                            if (!sheet?.props) return tree;

                            const TrashIcon =
                                valenced.utils.discord.lookupGeneratedIconComponent?.("TrashIcon");
                            const PencilIcon =
                                valenced.utils.discord.lookupGeneratedIconComponent?.("PencilIcon");

                            const closeAndRun = (fn: () => void) => () => {
                                valenced.discord.actions.ActionSheetActionCreators?.hideActionSheet?.();
                                fn();
                            };

                            const rowGroup = jsxs(ActionSheetRow.Group, {
                                children: [
                                    jsx(ActionSheetRow, {
                                        label: "SilentWipe (Edit + Delete)",
                                        variant: "danger",
                                        icon: TrashIcon
                                            ? jsx(ActionSheetRow.Icon, { IconComponent: TrashIcon })
                                            : undefined,
                                        onPress: closeAndRun(() => {
                                            void silentWipeMessage(channel.id, message.id);
                                        }),
                                    }),
                                    jsx(ActionSheetRow, {
                                        label: "SilentEdit Only",
                                        icon: PencilIcon
                                            ? jsx(ActionSheetRow.Icon, { IconComponent: PencilIcon })
                                            : undefined,
                                        onPress: closeAndRun(() => {
                                            void silentEditOnly(channel.id, message.id);
                                        }),
                                    }),
                                ],
                            }, "silentwipe-actions");

                            const children = sheet.props.children;
                            if (Array.isArray(children)) {
                                sheet.props.children = [rowGroup, ...children];
                            } else if (children) {
                                sheet.props.children = [rowGroup, children];
                            } else {
                                sheet.props.children = [rowGroup];
                            }
                        } catch (e) {
                            pluginMeta?.reportError?.(
                                `SilentWipe action sheet error: ${valenced.utils.error?.getErrorStack?.(e) ?? e}`
                            );
                        }
                        return tree;
                    })
                );
            })
        );
    },
    stop() {
        activeIds.clear();
        runtimeHTTP = null;
        runtimeStorage = null;
    },
    SettingsComponent,
});
