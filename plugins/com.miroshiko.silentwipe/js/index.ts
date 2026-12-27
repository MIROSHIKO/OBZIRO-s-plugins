/*
 * SilentWipe — Valenced Mobile Plugin
 * Entry point: plugins/com.miroshiko.silentwipe/js/index.ts
 *
 * Uses the silent nonce edit mechanism (GET original -> POST with `nonce: messageId`,
 * `mobile_network_type: "wifi"`, preserved flags & message_reference -> immediate DELETE original)
 * followed by a configurable delay and deletion of the replacement message.
 * Also supports classic PATCH mode and replaces Discord's native Delete action by default.
 */

type EditMethod = "nonce" | "patch";

interface SilentWipeConfig {
    showSeparateButton: boolean;
    replaceDefaultDelete: boolean;
    preserveReplyAndFlags: boolean;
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
    replaceDefaultDelete: true,
    preserveReplyAndFlags: true,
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

interface HttpRequestOptions {
    url: string;
    body?: Record<string, unknown>;
    query?: Record<string, unknown>;
    oldFormErrors?: boolean;
    rejectWithError?: boolean;
}

interface DiscordHTTP {
    get?(opts: HttpRequestOptions): Promise<{ ok?: boolean; status?: number; body?: any }>;
    post(opts: HttpRequestOptions): Promise<{ ok?: boolean; status?: number; body?: { id?: string } }>;
    patch(opts: HttpRequestOptions): Promise<{ ok?: boolean; status?: number; body?: any }>;
    del(opts: HttpRequestOptions): Promise<{ ok?: boolean; status?: number; body?: any }>;
}

interface StorageLike {
    cache?: Partial<SilentWipeConfig>;
    set?(patch: Partial<SilentWipeConfig>): void;
    use?<T = Partial<SilentWipeConfig>>(selector?: (data: Partial<SilentWipeConfig>) => unknown): T | undefined;
}

const activeIds = new Set<string>();
let patchedActionOwners = new WeakSet<object>();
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
        replaceDefaultDelete: merged.replaceDefaultDelete !== false,
        preserveReplyAndFlags: merged.preserveReplyAndFlags !== false,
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
        const id =
            valenced.discord.flux.Stores.AuthenticationStore?.getId?.() ??
            valenced.discord.flux.Stores.UserStore?.getCurrentUser?.()?.id;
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

async function httpRequest(
    method: "get" | "post" | "patch" | "del",
    url: string,
    options: { body?: Record<string, unknown>; query?: Record<string, unknown> } = {},
    allowRetry = true
): Promise<any> {
    if (!runtimeHTTP || typeof runtimeHTTP[method] !== "function") {
        throw new Error("Discord HTTP client is not available yet");
    }
    let resp: any;
    try {
        resp = await runtimeHTTP[method]!({
            url,
            ...(options.body !== undefined ? { body: options.body } : {}),
            ...(options.query !== undefined ? { query: options.query } : {}),
            oldFormErrors: true,
            rejectWithError: false,
        });
    } catch (thrown) {
        const retryMs = allowRetry ? getRetryAfterMs(thrown) : null;
        if (retryMs === null) throw thrown;
        await sleep(retryMs);
        return httpRequest(method, url, options, false);
    }
    if (resp && resp.ok === false) {
        const err: any = new Error(resp?.body?.message || `Request failed (${resp?.status ?? "error"})`);
        err.status = resp.status;
        err.body = resp.body;
        // Retry the failed request only; retrying the whole wipe would send the
        // replacement twice and leave a placeholder message behind.
        const retryMs = allowRetry ? getRetryAfterMs(err) : null;
        if (retryMs !== null) {
            await sleep(retryMs);
            return httpRequest(method, url, options, false);
        }
        throw err;
    }
    return resp;
}

// Fetches full server message so flags & reply metadata are preserved during nonce edit
async function fetchOriginalMessage(channelId: string, messageId: string): Promise<any | null> {
    if (runtimeHTTP?.get) {
        try {
            const fetched = await httpRequest("get", `/channels/${channelId}/messages`, {
                query: { limit: 1, around: messageId },
            });
            const list = fetched?.body;
            if (Array.isArray(list)) {
                const exact = list.find((m: any) => String(m?.id) === String(messageId));
                if (exact) return exact;
            }
        } catch {
            // Fall through to local MessageStore cache
        }
    }
    return getMessage(channelId, messageId);
}

// Nonce edit payload builder: preserves flags, mobile_network_type, and reply allowed_mentions
function buildSilentEditBody(
    msg: any,
    nonceId: string,
    content: string,
    cfg: SilentWipeConfig
): Record<string, unknown> {
    const body: Record<string, unknown> = {
        content,
        nonce: nonceId,
        tts: false,
        flags: cfg.preserveReplyAndFlags ? (msg?.flags ?? 0) : 0,
        mobile_network_type: "wifi",
    };

    if (cfg.preserveReplyAndFlags && msg?.message_reference) {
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

// Executes the nonce edit step: POST replacement with `nonce = targetId`, then immediately delete targetId
async function performNonceReplace(
    channelId: string,
    targetId: string,
    content: string,
    cfg: SilentWipeConfig,
    originalMsg?: any
): Promise<string | null> {
    const msg = originalMsg ?? (await fetchOriginalMessage(channelId, targetId));
    const body = buildSilentEditBody(msg, targetId, content, cfg);
    const res = await httpRequest("post", `/channels/${channelId}/messages`, { body });
    const newId = res?.body?.id ? String(res.body.id) : null;
    await httpRequest("del", `/channels/${channelId}/messages/${targetId}`);
    return newId && newId !== targetId ? newId : null;
}

async function silentWipeMessage(
    channelId: string,
    messageId: string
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
    try {
        if (cfg.editMethod === "nonce") {
            const originalMsg = cfg.preserveReplyAndFlags
                ? await fetchOriginalMessage(channelId, messageId)
                : message;

            // Step 1: Nonce edit (POST placeholder with nonce = messageId, then delete original)
            let currentReplacementId = await performNonceReplace(
                channelId,
                messageId,
                cfg.placeholder,
                cfg,
                originalMsg
            );

            // Step 2: Wait before deleting replacement (or performing double pass)
            await sleep(getWaitTime(cfg));

            if (cfg.doublePass && currentReplacementId) {
                currentReplacementId = await performNonceReplace(
                    channelId,
                    currentReplacementId,
                    cfg.secondaryPlaceholder,
                    cfg,
                    originalMsg
                );
                await sleep(Math.max(MIN_SAFE_DELAY_MS, Math.floor(getWaitTime(cfg) * 0.7)));
            }

            // Step 3: Delete the silently edited replacement message
            if (currentReplacementId) {
                await httpRequest("del", `/channels/${channelId}/messages/${currentReplacementId}`);
            }
        } else {
            // Classic PATCH mode: overwrite server-side message content, wait, then delete
            await httpRequest("patch", `/channels/${channelId}/messages/${messageId}`, {
                body: { content: cfg.placeholder },
            });
            await sleep(getWaitTime(cfg));

            if (cfg.doublePass) {
                await httpRequest("patch", `/channels/${channelId}/messages/${messageId}`, {
                    body: { content: cfg.secondaryPlaceholder },
                });
                await sleep(Math.max(MIN_SAFE_DELAY_MS, Math.floor(getWaitTime(cfg) * 0.7)));
            }

            await httpRequest("del", `/channels/${channelId}/messages/${messageId}`);
        }

        notify("SILENTWIPE_OK", "Message silently wiped.");
        return { ok: true, rateLimited: false, fatal: false };
    } catch (err) {
        const retryMs = getRetryAfterMs(err);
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
    const { jsx } = getJsxRuntime();
    const TrashIcon = valenced.utils.discord?.lookupGeneratedIconComponent?.("TrashIcon");

    const closeAndRun = (fn: () => void) => () => {
        try {
            valenced.discord.actions?.ActionSheetActionCreators?.hideActionSheet?.();
        } catch {
            // Ignore close errors
        }
        fn();
    };

    return jsx(
        ActionSheetRow.Group,
        {
            children: jsx(ActionSheetRow, {
                label: "SilentWipe (Edit + Delete)",
                variant: "danger",
                icon: TrashIcon
                    ? jsx(ActionSheetRow.Icon, { IconComponent: TrashIcon })
                    : undefined,
                onPress: closeAndRun(() => {
                    void silentWipeMessage(channelId, messageId);
                }),
            }),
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
    const preserveReplyAndFlags = read("preserveReplyAndFlags");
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
                title: "SilentWipe Menu & Delete",
                children: [
                    jsx(TableSwitchRow, {
                        icon: TableRowAssetIcon
                            ? jsx(TableRowAssetIcon, { name: "TrashIcon" })
                            : undefined,
                        label: "Show SilentWipe action button",
                        subLabel:
                            "Adds the SilentWipe (Edit + Delete) button at the top of the message menu.",
                        value: showSeparateButton,
                        onValueChange: (val: boolean) => setField({ showSeparateButton: val }),
                    }),
                    jsx(TableSwitchRow, {
                        icon: TableRowAssetIcon
                            ? jsx(TableRowAssetIcon, { name: "ShieldIcon" })
                            : undefined,
                        label: "Replace default Delete button",
                        subLabel:
                            "Automatically runs SilentWipe (edit then delete) when using Discord's Delete Message button.",
                        value: replaceDefaultDelete,
                        onValueChange: (val: boolean) => setField({ replaceDefaultDelete: val }),
                    }),
                ],
            }),
            jsxs(TableRowGroup, {
                title: "Wipe Behavior",
                children: [
                    jsx(TableSwitchRow, {
                        icon: TableRowAssetIcon
                            ? jsx(TableRowAssetIcon, { name: "PencilIcon" })
                            : undefined,
                        label: "Nonce Edit System",
                        subLabel:
                            "Edits using nonce replacement (POST with nonce + immediate delete) before final wipe. Turn off for server PATCH edit.",
                        value: editMethod === "nonce",
                        onValueChange: (val: boolean) =>
                            setField({ editMethod: val ? "nonce" : "patch" }),
                    }),
                    jsx(TableSwitchRow, {
                        icon: TableRowAssetIcon
                            ? jsx(TableRowAssetIcon, { name: "LinkIcon" })
                            : undefined,
                        label: "Preserve replies, mentions & flags",
                        subLabel:
                            "Fetches the original message so message_reference, allowed_mentions, and flags are preserved during nonce edit.",
                        value: preserveReplyAndFlags,
                        onValueChange: (val: boolean) => setField({ preserveReplyAndFlags: val }),
                    }),
                    jsx(TableSwitchRow, {
                        icon: TableRowAssetIcon
                            ? jsx(TableRowAssetIcon, { name: "RetryIcon" })
                            : undefined,
                        label: "Double-pass replace",
                        subLabel: "Applies a second placeholder pass (U+200B by default) before final delete.",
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
        cleanup(
            finders.getModules(withProps("getAPIBaseURL", "get", "post"), (http: any) => {
                if (!runtimeHTTP && http?.post && http?.del) {
                    runtimeHTTP = http;
                }
            })
        );

        // 2. Patch MessageActionCreators.deleteMessage so normal Delete triggers SilentWipe when enabled
        const patchDeleteAction = (actions: any) => {
            if (!actions || typeof actions !== "object" || patchedActionOwners.has(actions)) return;
            patchedActionOwners.add(actions);

            if (typeof actions.deleteMessage === "function") {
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
            }
        };

        cleanup(finders.getModules(withProps("deleteMessage", "editMessage"), patchDeleteAction));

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
        if (
            ActionSheetActionCreators &&
            typeof ActionSheetActionCreators.openLazy === "function" &&
            typeof before === "function" &&
            typeof after === "function"
        ) {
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
        patchedActionOwners = new WeakSet<object>();
        activeIds.clear();
        runtimeHTTP = null;
        runtimeStorage = null;
    },
    SettingsComponent,
});
