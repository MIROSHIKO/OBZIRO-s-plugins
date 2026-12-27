/*
 * SilentWipe — Valenced Mobile Plugin
 * Entry point: plugins/com.miroshiko.silentwipe/js/index.ts
 *
 * Combines SilentEdit (nonce replacement) with auto-deletion for your own messages.
 * Uses verified Valenced Mobile globals (matching @valenced/* importmap) and Discord's internal HTTP module:
 * - No external network requests, no fetch, no token reads.
 * - Acts only on your own default (0) or reply (19) messages.
 * - Enforces a minimum 250ms delay floor and HTTP 429 retry_after backoff.
 */

type EditMethod = "nonce" | "patch";

interface SilentWipeConfig {
    showSeparateButton: boolean;
    replaceDefaultDelete: boolean;
    editMethod: EditMethod;
    placeholder: string;
    secondaryPlaceholder: string;
    delayMs: number;
    jitterEnabled: boolean;
    jitterMs: number;
    doublePass: boolean;
    showToast: boolean;
}

const DEFAULT_CONFIG: SilentWipeConfig = {
    showSeparateButton: true,
    replaceDefaultDelete: false,
    editMethod: "nonce",
    placeholder: "** **",
    secondaryPlaceholder: "\u200b",
    delayMs: 450,
    jitterEnabled: true,
    jitterMs: 180,
    doublePass: false,
    showToast: true,
};

const MIN_SAFE_DELAY_MS = 250;
const ACTION_GROUP_KEY = "com.miroshiko.silentwipe";

interface DiscordHTTP {
    post(opts: { url: string; body?: Record<string, unknown> }): Promise<{ body?: { id?: string } }>;
    patch(opts: { url: string; body?: Record<string, unknown> }): Promise<unknown>;
    del(opts: { url: string }): Promise<unknown>;
}

interface StorageLike {
    cache?: Partial<SilentWipeConfig>;
    set?(patch: Partial<SilentWipeConfig>): void;
    use?<T = Partial<SilentWipeConfig>>(selector?: (data: Partial<SilentWipeConfig>) => unknown): T | undefined;
}

const activeIds = new Set<string>();
let runtimeHTTP: DiscordHTTP | null = null;
let runtimeStorage: StorageLike | null = null;
let isStopped = true;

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
        showSeparateButton: merged.showSeparateButton !== false,
        replaceDefaultDelete: Boolean(merged.replaceDefaultDelete),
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

function notify(key: string, text: string, variant: "success" | "failure" = "success"): void {
    if (!getConfig().showToast) return;
    try {
        valenced.discord.actions?.ToastActionCreators?.open?.(key, { variant, text });
    } catch {
        // Ignore toast errors on unsupported Discord builds
    }
}

function getCurrentUserId(): string | null {
    try {
        const id = valenced.discord.flux.Stores.AuthenticationStore?.getId?.();
        return id != null ? String(id) : null;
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
    if (!message || message.author?.id == null) return false;
    if (String(message.author.id) !== String(currentUserId)) return false;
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

async function silentEditOnly(channelId: string, messageId: string): Promise<boolean> {
    if (!runtimeHTTP) {
        notify("SILENTWIPE_NO_HTTP", "SilentWipe: HTTP client not ready yet.", "failure");
        return false;
    }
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
        notify("SILENTWIPE_EDIT_OK", "Message silently edited.");
        return true;
    } catch {
        notify("SILENTWIPE_EDIT_FAIL", "SilentEdit failed.", "failure");
        return false;
    }
}

async function silentWipeMessage(
    channelId: string,
    messageId: string,
    allowSingleRetryOn429 = true
): Promise<{ ok: boolean; rateLimited: boolean; fatal: boolean }> {
    if (!runtimeHTTP) {
        notify("SILENTWIPE_NO_HTTP", "SilentWipe: HTTP client not ready yet.", "failure");
        return { ok: false, rateLimited: false, fatal: true };
    }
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

        // Delete original server-side message (bypasses MessageActions.deleteMessage hook)
        await runtimeHTTP.del({ url: `/channels/${channelId}/messages/${messageId}` });

        // Clean up temporary nonce replacement message(s)
        for (const extraId of createdIds) {
            await sleep(Math.max(MIN_SAFE_DELAY_MS, 250));
            await runtimeHTTP.del({ url: `/channels/${channelId}/messages/${extraId}` });
        }

        notify("SILENTWIPE_OK", "Message silently wiped.");
        return { ok: true, rateLimited: false, fatal: false };
    } catch (err) {
        const retryMs = getRetryAfterMs(err);
        if (retryMs !== null && allowSingleRetryOn429) {
            await sleep(retryMs);
            activeIds.delete(messageId);
            return silentWipeMessage(channelId, messageId, false);
        }
        notify(
            "SILENTWIPE_FAIL",
            retryMs !== null ? "SilentWipe rate-limited. Try again shortly." : "SilentWipe failed.",
            "failure"
        );
        return {
            ok: false,
            rateLimited: retryMs !== null,
            fatal: isFatalPermissionError(err),
        };
    } finally {
        activeIds.delete(messageId);
    }
}

function getJsxRuntime() {
    return valenced.react.ReactJSXRuntime;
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

function findActionGroups(tree: any): any[] | undefined {
    const findInFiber = valenced.utils.react?.findInReactFiber;
    if (typeof findInFiber === "function") {
        const byGroup = findInFiber(
            tree,
            (node: any) =>
                node?.[0]?.type?.name === "ActionSheetRowGroup" ||
                node?.[0]?.props?.children?.[0]?.props?.label
        );
        if (Array.isArray(byGroup)) return byGroup;

        const byStack = findInFiber(
            tree,
            (node: any) => node?.type?.name === "Stack" || node?.props?.spacing
        );
        if (Array.isArray(byStack?.props?.children)) return byStack.props.children;

        const byNested = findInFiber(tree, (node: any) =>
            Boolean(
                node?.props?.children?.find?.(
                    (child: any) => child?.props?.children?.[0]?.props?.label
                )
            )
        );
        if (Array.isArray(byNested?.props?.children)) return byNested.props.children;
    }

    const ActionSheet = valenced.discord.design.Design.ActionSheet;
    const sheet = findActionSheet(tree, ActionSheet);
    if (!sheet?.props) return undefined;
    const list = [sheet.props.children].flat().filter(Boolean);
    sheet.props.children = list;
    return list;
}

function createSilentWipeGroup(channelId: string, messageId: string) {
    const { ActionSheetRow } = valenced.discord.design.Design;
    const { jsx, jsxs } = getJsxRuntime();
    const TrashIcon = valenced.utils.discord?.lookupGeneratedIconComponent?.("TrashIcon");
    const PencilIcon = valenced.utils.discord?.lookupGeneratedIconComponent?.("PencilIcon");

    const closeAndRun = (fn: () => void) => () => {
        try {
            valenced.discord.actions?.ActionSheetActionCreators?.hideActionSheet?.();
        } catch {
            // Ignore close errors
        }
        fn();
    };

    return jsxs(
        ActionSheetRow.Group,
        {
            children: [
                jsx(ActionSheetRow, {
                    label: "SilentWipe (Edit + Delete)",
                    variant: "danger",
                    icon: TrashIcon
                        ? jsx(ActionSheetRow.Icon, { IconComponent: TrashIcon })
                        : undefined,
                    onPress: closeAndRun(() => {
                        void silentWipeMessage(channelId, messageId);
                    }),
                }),
                jsx(ActionSheetRow, {
                    label: "SilentEdit Only",
                    icon: PencilIcon
                        ? jsx(ActionSheetRow.Icon, { IconComponent: PencilIcon })
                        : undefined,
                    onPress: closeAndRun(() => {
                        void silentEditOnly(channelId, messageId);
                    }),
                }),
            ],
        },
        ACTION_GROUP_KEY
    );
}

function injectIntoTree(tree: any, message: any, channel: any): void {
    const cfg = getConfig();
    if (!cfg.showSeparateButton) return;

    const channelId = channel?.id ?? message?.channel_id;
    const messageId = message?.id;
    const meId = getCurrentUserId();
    if (!channelId || !messageId || !meId || !isEditableUserMessage(message, meId)) return;

    const { ActionSheet } = valenced.discord.design.Design;
    const sheet = findActionSheet(tree, ActionSheet);
    if (sheet?.props) {
        const list = [sheet.props.children].flat().filter(Boolean);
        if (list.some((group: any) => group?.key === ACTION_GROUP_KEY)) return;
        list.unshift(createSilentWipeGroup(String(channelId), String(messageId)));
        sheet.props.children = list;
        return;
    }

    const groups = findActionGroups(tree);
    if (!Array.isArray(groups)) return;
    if (groups.some((group: any) => group?.key === ACTION_GROUP_KEY)) return;
    groups.unshift(createSilentWipeGroup(String(channelId), String(messageId)));
}

function injectIntoGroups(groups: any[], props: any): void {
    const cfg = getConfig();
    if (!cfg.showSeparateButton) return;

    const message = props?.message;
    const channelId = props?.channel?.id ?? message?.channel_id;
    const messageId = message?.id;
    const meId = getCurrentUserId();
    if (!channelId || !messageId || !meId || !isEditableUserMessage(message, meId)) return;
    if (groups.some((group: any) => group?.key === ACTION_GROUP_KEY)) return;
    groups.unshift(createSilentWipeGroup(String(channelId), String(messageId)));
}

function SettingsComponent({ api: { jsonStorage: storage } }: { api: { jsonStorage: StorageLike } }) {
    const { jsx, jsxs } = getJsxRuntime();
    const Page = valenced.components.Page?.default ?? valenced.components.Page;
    const TableRowAssetIcon =
        valenced.components.TableRowAssetIcon?.default ?? valenced.components.TableRowAssetIcon;
    const { TableRowGroup, TableSwitchRow, TextInput, Button, Stack } = valenced.discord.design.Design;
    const ScrollView = valenced.react.ReactNative?.ScrollView;

    const read = <K extends keyof SilentWipeConfig>(key: K): SilentWipeConfig[K] => {
        try {
            const selected = storage.use?.(x => x && key in x);
            if (selected && key in selected) return selected[key] as SilentWipeConfig[K];
        } catch {
            // Fall through to cache/defaults
        }
        return getConfig()[key];
    };

    const showSeparateButton = read("showSeparateButton");
    const replaceDefaultDelete = read("replaceDefaultDelete");
    const editMethod = read("editMethod");
    const doublePass = read("doublePass");
    const jitterEnabled = read("jitterEnabled");
    const showToast = read("showToast");
    const placeholder = read("placeholder");
    const delayMs = read("delayMs");

    const setField = (patch: Partial<SilentWipeConfig>) => storage.set?.(patch);

    const body = jsxs(Stack, {
        spacing: 20,
        children: [
            jsxs(TableRowGroup, {
                title: "Menu & Delete",
                children: [
                    jsx(TableSwitchRow, {
                        icon: TableRowAssetIcon
                            ? jsx(TableRowAssetIcon, { name: "TrashIcon" })
                            : undefined,
                        label: "Show separate SilentWipe button",
                        subLabel:
                            "Adds SilentWipe (Edit + Delete) and SilentEdit Only buttons at the top of the message menu.",
                        value: showSeparateButton,
                        onValueChange: (val: boolean) => setField({ showSeparateButton: val }),
                    }),
                    jsx(TableSwitchRow, {
                        icon: TableRowAssetIcon
                            ? jsx(TableRowAssetIcon, { name: "ShieldIcon" })
                            : undefined,
                        label: "Replace default Delete button",
                        subLabel:
                            "Turns Discord's normal Delete Message action into SilentWipe automatically (works with the delete confirmation).",
                        value: replaceDefaultDelete,
                        onValueChange: (val: boolean) => setField({ replaceDefaultDelete: val }),
                    }),
                ],
            }),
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
                        value: editMethod === "nonce",
                        onValueChange: (val: boolean) =>
                            setField({ editMethod: val ? "nonce" : "patch" }),
                    }),
                    jsx(TableSwitchRow, {
                        icon: TableRowAssetIcon
                            ? jsx(TableRowAssetIcon, { name: "RetryIcon" })
                            : undefined,
                        label: "Double-pass replace",
                        subLabel: "Applies a second placeholder pass (U+200B by default) before deleting.",
                        value: doublePass,
                        onValueChange: (val: boolean) => setField({ doublePass: val }),
                    }),
                    jsx(TableSwitchRow, {
                        icon: TableRowAssetIcon
                            ? jsx(TableRowAssetIcon, { name: "ClockIcon" })
                            : undefined,
                        label: "Random timing jitter",
                        subLabel: "Adds slight randomized delay above the base wait time.",
                        value: jitterEnabled,
                        onValueChange: (val: boolean) => setField({ jitterEnabled: val }),
                    }),
                    jsx(TableSwitchRow, {
                        icon: TableRowAssetIcon
                            ? jsx(TableRowAssetIcon, { name: "CircleCheckIcon" })
                            : undefined,
                        label: "Status toast",
                        subLabel: "Shows a brief notification when a message is silently wiped.",
                        value: showToast,
                        onValueChange: (val: boolean) => setField({ showToast: val }),
                    }),
                ],
            }),
            jsxs(Stack, {
                spacing: 12,
                children: [
                    jsx(TextInput, {
                        label: "Placeholder text",
                        placeholder: "** **",
                        defaultValue: placeholder,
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
                        defaultValue: String(delayMs),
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

    return jsx(Page, {
        children: ScrollView
            ? jsx(ScrollView, { keyboardShouldPersistTaps: "handled", children: body })
            : body,
    });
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
        cleanup: (...fns: Array<(() => void) | undefined>) => void;
        jsonStorage: StorageLike;
        plugin: { reportError?: (msg: string) => void };
    }) {
        isStopped = false;
        runtimeStorage = jsonStorage;
        const { finders } = valenced.modules;
        const { instead, before, after } = valenced.patcher;
        const { withName, withProps } = finders.filters;

        const report = (label: string, e: unknown) => {
            pluginMeta?.reportError?.(
                `${label}: ${valenced.utils.error?.getErrorStack?.(e) ?? e}`
            );
        };

        cleanup(() => {
            isStopped = true;
        });

        // 1. Locate Discord's authenticated internal HTTP client
        cleanup(
            finders.getModules(withProps("HTTP"), (exports: any) => {
                if (exports?.HTTP?.post && exports?.HTTP?.del) {
                    runtimeHTTP = exports.HTTP;
                }
            })
        );

        // 2. Intercept Discord's default deleteMessage when "Replace default Delete button" is enabled
        cleanup(
            finders.getModules(withProps("deleteMessage", "editMessage"), (actions: any) => {
                if (typeof actions?.deleteMessage !== "function") return;
                cleanup(
                    instead(actions, "deleteMessage", function (this: any, args: any[], orig: any) {
                        if (!getConfig().replaceDefaultDelete) {
                            return Reflect.apply(orig, this, args);
                        }
                        const [channelId, messageId] = args;
                        if (!channelId || !messageId) {
                            return Reflect.apply(orig, this, args);
                        }
                        if (activeIds.has(String(messageId))) {
                            return undefined;
                        }
                        const meId = getCurrentUserId();
                        const message = getMessage(String(channelId), String(messageId));
                        if (!runtimeHTTP || !meId || !isEditableUserMessage(message, meId)) {
                            return Reflect.apply(orig, this, args);
                        }
                        void silentWipeMessage(String(channelId), String(messageId));
                        return undefined;
                    })
                );
            })
        );

        // 3. Action sheet hook A: LongPressMessageActionSheet (with required returnNamespace: true)
        cleanup(
            finders.getModules(
                withName("LongPressMessageActionSheet"),
                (mod: any) => {
                    if (!mod || typeof mod.default !== "function") return;
                    cleanup(
                        instead(mod, "default", (args: any[], Sheet: any) => {
                            const tree = Reflect.apply(Sheet, undefined, args);
                            try {
                                const first = args?.[0] ?? {};
                                injectIntoTree(tree, first.message, first.channel);
                            } catch (e) {
                                report("SilentWipe action sheet error", e);
                            }
                            return tree;
                        })
                    );
                },
                { returnNamespace: true }
            )
        );

        // 4. Action sheet hook B: Lazy MessageLongPressActionSheet via ActionSheetActionCreators.openLazy
        const ActionSheetActionCreators = valenced.discord.actions?.ActionSheetActionCreators;
        if (ActionSheetActionCreators && typeof ActionSheetActionCreators.openLazy === "function" && typeof before === "function" && typeof after === "function") {
            cleanup(
                before(ActionSheetActionCreators, "openLazy", (args: any[]) => {
                    try {
                        const [sheetPromise, key, props] = args;
                        if (key !== "MessageLongPressActionSheet" || !sheetPromise?.then) {
                            return args;
                        }
                        sheetPromise.then((mod: any) => {
                            if (isStopped || !mod?.default) return;
                            try {
                                if (typeof mod.default === "object" && typeof mod.default.type === "function") {
                                    const unpatchMemo = after(mod.default, "type", (tree: any) => {
                                        try {
                                            const groups = findActionGroups(tree);
                                            if (groups) injectIntoGroups(groups, props);
                                            else injectIntoTree(tree, props?.message, props?.channel);
                                        } catch (e) {
                                            report("SilentWipe lazy sheet error", e);
                                        } finally {
                                            unpatchMemo();
                                        }
                                        return tree;
                                    });
                                    cleanup(unpatchMemo);
                                } else if (typeof mod.default === "function") {
                                    const unpatchLazy = after(mod, "default", (result: any) => {
                                        try {
                                            if (
                                                result?.type === valenced.discord.design.Design.ActionSheet &&
                                                result?.props
                                            ) {
                                                injectIntoTree(result, props?.message, props?.channel);
                                            } else if (typeof result?.type === "function") {
                                                const unpatchInner = after(result, "type", (tree: any) => {
                                                    try {
                                                        const groups = findActionGroups(tree);
                                                        if (groups) injectIntoGroups(groups, props);
                                                        else injectIntoTree(tree, props?.message, props?.channel);
                                                    } catch (e) {
                                                        report("SilentWipe lazy inner sheet error", e);
                                                    } finally {
                                                        unpatchInner();
                                                    }
                                                    return tree;
                                                });
                                                cleanup(unpatchInner);
                                            } else if (Array.isArray(result?.props?.children)) {
                                                injectIntoGroups(result.props.children, props);
                                            }
                                        } catch (e) {
                                            report("SilentWipe lazy sheet error", e);
                                        } finally {
                                            unpatchLazy();
                                        }
                                        return result;
                                    });
                                    cleanup(unpatchLazy);
                                }
                            } catch (e) {
                                report("SilentWipe openLazy patch error", e);
                            }
                        });
                    } catch (e) {
                        report("SilentWipe openLazy error", e);
                    }
                    return args;
                })
            );
        }
    },
    stop() {
        isStopped = true;
        activeIds.clear();
        runtimeHTTP = null;
        runtimeStorage = null;
    },
    SettingsComponent,
});
