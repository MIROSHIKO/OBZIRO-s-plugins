/*
 * SilentWipe — Valenced Mobile Plugin
 * Entry point: plugins/com.miroshiko.silentwipe/js/index.ts
 *
 * Combines SilentWipe (auto-delete) with Loki-vtx's SilentEdit edit system:
 * - Intercepts MessageActionCreators.editMessage (overrideNativeEdit or "Silent Edit" button next to Edit).
 * - Fetches original message via Discord RestAPI/HTTP to preserve flags, message_reference, and allowed_mentions.
 * - Supports Loki-vtx's `.filename <path>` attachment parsing (up to 10 attachments).
 * - Performs nonce-based replacement (POST with `nonce: messageId` + `mobile_network_type: "wifi"`) then deletes original.
 * - Enforces a minimum 250ms delay floor and HTTP 429 retry_after backoff for SilentWipe.
 */

type EditMethod = "nonce" | "patch";

interface SilentWipeConfig {
    showSeparateButton: boolean;
    showSilentEditButton: boolean;
    replaceDefaultDelete: boolean;
    overrideNativeEdit: boolean;
    preserveReplyAndFlags: boolean;
    parseFilenameAttachments: boolean;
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
    showSilentEditButton: true,
    replaceDefaultDelete: false,
    overrideNativeEdit: false,
    preserveReplyAndFlags: true,
    parseFilenameAttachments: true,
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
const SILENT_EDIT_ROW_KEY = "com.miroshiko.silentwipe.silent-edit";
const SILENT_EDIT_LABEL = "Silent Edit";
const FILENAME_PATTERN = /\.filename\s+(\S+)/g;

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
let pendingSilentEditId: string | null = null;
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
        showSilentEditButton: merged.showSilentEditButton !== false,
        replaceDefaultDelete: Boolean(merged.replaceDefaultDelete),
        overrideNativeEdit: Boolean(merged.overrideNativeEdit),
        preserveReplyAndFlags: merged.preserveReplyAndFlags !== false,
        parseFilenameAttachments: merged.parseFilenameAttachments !== false,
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
    options: { body?: Record<string, unknown>; query?: Record<string, unknown> } = {}
): Promise<any> {
    if (!runtimeHTTP || typeof runtimeHTTP[method] !== "function") {
        throw new Error("Discord HTTP client is not available yet");
    }
    const resp = await runtimeHTTP[method]!({
        url,
        ...(options.body !== undefined ? { body: options.body } : {}),
        ...(options.query !== undefined ? { query: options.query } : {}),
        oldFormErrors: true,
        rejectWithError: false,
    });
    if (resp && resp.ok === false) {
        const err: any = new Error(resp?.body?.message || `Request failed (${resp?.status ?? "error"})`);
        err.status = resp.status;
        err.body = resp.body;
        throw err;
    }
    return resp;
}

// Ported from dev.loki-vtx.SilentEdit: parses `.filename <path>` tokens into attachments (max 10)
function parseAttachments(text: string): { content: string; attachments?: any[] } {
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

// Ported from dev.loki-vtx.SilentEdit: fetches full server message so flags & reply metadata are preserved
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

// Ported from dev.loki-vtx.SilentEdit: preserves flags, mobile_network_type, and reply allowed_mentions
function buildSilentEditBody(
    msg: any,
    messageId: string,
    content: string,
    cfg: SilentWipeConfig,
    attachments?: any[]
): Record<string, unknown> {
    const body: Record<string, unknown> = {
        content,
        nonce: messageId,
        tts: false,
        flags: cfg.preserveReplyAndFlags ? (msg?.flags ?? 0) : 0,
        mobile_network_type: "wifi",
    };

    if (attachments && attachments.length > 0) {
        body.attachments = attachments;
    }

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

// Ported from dev.loki-vtx.SilentEdit: interactive edit flow via POST (nonce = id) + DELETE original
async function executeSilentEdit(
    channelId: string,
    messageId: string,
    rawText: string
): Promise<any | null> {
    if (!runtimeHTTP) return null;
    const cfg = getConfig();
    const msg = await fetchOriginalMessage(channelId, messageId);
    if (!msg) return null;

    const { content, attachments } = cfg.parseFilenameAttachments
        ? parseAttachments(rawText)
        : { content: rawText, attachments: undefined };

    const body = buildSilentEditBody(msg, messageId, content, cfg, attachments);
    const response = await httpRequest("post", `/channels/${channelId}/messages`, { body });
    await httpRequest("del", `/channels/${channelId}/messages/${messageId}`);
    return response;
}

async function performSilentReplace(
    channelId: string,
    messageId: string,
    content: string,
    cfg: SilentWipeConfig,
    originalMsg?: any
): Promise<string | null> {
    if (!runtimeHTTP) return null;
    if (cfg.editMethod === "nonce") {
        const msg = originalMsg ?? (await fetchOriginalMessage(channelId, messageId));
        const body = buildSilentEditBody(msg, messageId, content, cfg);
        const res = await httpRequest("post", `/channels/${channelId}/messages`, { body });
        const newId = res?.body?.id;
        return typeof newId === "string" && newId !== messageId ? newId : null;
    }
    await httpRequest("patch", `/channels/${channelId}/messages/${messageId}`, {
        body: { content },
    });
    return null;
}

async function silentPlaceholderOnly(channelId: string, messageId: string): Promise<boolean> {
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
            cfg,
            message
        );
        if (cfg.editMethod === "nonce" && replacementId) {
            await sleep(Math.max(MIN_SAFE_DELAY_MS, 250));
            await httpRequest("del", `/channels/${channelId}/messages/${messageId}`);
        }
        notify("SILENTWIPE_EDIT_OK", "Message silently replaced.");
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
        const originalMsg = cfg.preserveReplyAndFlags
            ? await fetchOriginalMessage(channelId, messageId)
            : message;

        const rep1 = await performSilentReplace(
            channelId,
            messageId,
            cfg.placeholder,
            cfg,
            originalMsg
        );
        if (rep1) createdIds.push(rep1);
        await sleep(getWaitTime(cfg));

        if (cfg.doublePass) {
            const rep2 = await performSilentReplace(
                channelId,
                messageId,
                cfg.secondaryPlaceholder,
                cfg,
                originalMsg
            );
            if (rep2) createdIds.push(rep2);
            await sleep(Math.max(MIN_SAFE_DELAY_MS, Math.floor(getWaitTime(cfg) * 0.7)));
        }

        // Delete original server-side message (bypasses MessageActions.deleteMessage hook)
        await httpRequest("del", `/channels/${channelId}/messages/${messageId}`);

        // Clean up temporary nonce replacement message(s)
        for (const extraId of createdIds) {
            await sleep(Math.max(MIN_SAFE_DELAY_MS, 250));
            await httpRequest("del", `/channels/${channelId}/messages/${extraId}`);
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

// Ported from dev.loki-vtx.SilentEdit: locate Discord's native Edit row so "Silent Edit" sits right next to it
function isNativeEditRow(row: any): boolean {
    const label = row?.props?.label ?? row?.props?.message;
    if (typeof label !== "string") return false;
    const lower = label.toLowerCase();
    return (
        (lower.includes("edit") && !lower.includes("silent")) ||
        (label.includes("تعديل") && !label.includes("سري"))
    );
}

function findRowGroup(tree: any, isTarget: (row: any) => boolean): any[] | null {
    if (!tree || typeof tree !== "object") return null;
    if (Array.isArray(tree)) {
        if (tree.some(isTarget)) return tree;
        for (const child of tree) {
            const found = findRowGroup(child, isTarget);
            if (found) return found;
        }
        return null;
    }
    return findRowGroup(tree?.props?.children, isTarget);
}

function insertSilentEditRow(tree: any, messageId: string): void {
    const cfg = getConfig();
    if (cfg.overrideNativeEdit || !cfg.showSilentEditButton) return;

    const group = findRowGroup(tree, isNativeEditRow);
    if (!group) return;
    if (group.some((row: any) => row?.key === SILENT_EDIT_ROW_KEY || row?.props?.label === SILENT_EDIT_LABEL)) {
        return;
    }

    const index = group.findIndex(isNativeEditRow);
    const template = group[index];
    const Row = template?.type ?? valenced.discord.design.Design.ActionSheetRow;
    if (!Row) return;

    const editOnPress = template?.props?.onPress;
    const PencilIcon = valenced.utils.discord?.lookupGeneratedIconComponent?.("PencilIcon");
    const { ActionSheetRow } = valenced.discord.design.Design;
    const { jsx } = getJsxRuntime();

    const row = jsx(
        Row,
        {
            label: SILENT_EDIT_LABEL,
            icon:
                template?.props?.icon ??
                (PencilIcon ? jsx(ActionSheetRow.Icon, { IconComponent: PencilIcon }) : undefined),
            onPress: () => {
                pendingSilentEditId = String(messageId);
                editOnPress?.();
            },
        },
        SILENT_EDIT_ROW_KEY
    );

    group.splice(index + 1, 0, row);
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
                    label: "SilentEdit (Quick Replace)",
                    icon: PencilIcon
                        ? jsx(ActionSheetRow.Icon, { IconComponent: PencilIcon })
                        : undefined,
                    onPress: closeAndRun(() => {
                        void silentPlaceholderOnly(channelId, messageId);
                    }),
                }),
            ],
        },
        ACTION_GROUP_KEY
    );
}

function injectIntoTree(tree: any, message: any, channel: any): void {
    const cfg = getConfig();
    const channelId = channel?.id ?? message?.channel_id;
    const messageId = message?.id;
    const meId = getCurrentUserId();
    if (!channelId || !messageId || !meId || !isEditableUserMessage(message, meId)) return;

    // 1. Insert Loki-vtx's interactive "Silent Edit" row right after Discord's native Edit row
    insertSilentEditRow(tree, String(messageId));

    // 2. Insert SilentWipe's top action group when enabled
    if (!cfg.showSeparateButton) return;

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
    const message = props?.message;
    const channelId = props?.channel?.id ?? message?.channel_id;
    const messageId = message?.id;
    const meId = getCurrentUserId();
    if (!channelId || !messageId || !meId || !isEditableUserMessage(message, meId)) return;

    insertSilentEditRow(groups, String(messageId));

    if (!cfg.showSeparateButton) return;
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
    const showSilentEditButton = read("showSilentEditButton");
    const replaceDefaultDelete = read("replaceDefaultDelete");
    const overrideNativeEdit = read("overrideNativeEdit");
    const preserveReplyAndFlags = read("preserveReplyAndFlags");
    const parseFilenameAttachments = read("parseFilenameAttachments");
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
                title: "SilentEdit System (Loki-vtx)",
                children: [
                    jsx(TableSwitchRow, {
                        icon: TableRowAssetIcon
                            ? jsx(TableRowAssetIcon, { name: "PencilIcon" })
                            : undefined,
                        label: "Inject Original Edit",
                        subLabel:
                            "Replaces Discord's native Edit action with SilentEdit automatically. When off, adds a 'Silent Edit' button next to Edit.",
                        value: overrideNativeEdit,
                        onValueChange: (val: boolean) => setField({ overrideNativeEdit: val }),
                    }),
                    jsx(TableSwitchRow, {
                        icon: TableRowAssetIcon
                            ? jsx(TableRowAssetIcon, { name: "ChatIcon" })
                            : undefined,
                        label: "Show 'Silent Edit' button next to Edit",
                        subLabel:
                            "Opens Discord's message editor and sends the edited text silently using nonce replacement.",
                        value: showSilentEditButton,
                        onValueChange: (val: boolean) => setField({ showSilentEditButton: val }),
                    }),
                    jsx(TableSwitchRow, {
                        icon: TableRowAssetIcon
                            ? jsx(TableRowAssetIcon, { name: "LinkIcon" })
                            : undefined,
                        label: "Preserve replies, mentions & flags",
                        subLabel:
                            "Fetches the original message to keep message_reference, allowed_mentions, and flags intact.",
                        value: preserveReplyAndFlags,
                        onValueChange: (val: boolean) => setField({ preserveReplyAndFlags: val }),
                    }),
                    jsx(TableSwitchRow, {
                        icon: TableRowAssetIcon
                            ? jsx(TableRowAssetIcon, { name: "ImageIcon" })
                            : undefined,
                        label: "Parse .filename attachments",
                        subLabel:
                            "Turns `.filename <uploaded_path>` tokens in Silent Edit text into attachments (up to 10).",
                        value: parseFilenameAttachments,
                        onValueChange: (val: boolean) => setField({ parseFilenameAttachments: val }),
                    }),
                ],
            }),
            jsxs(TableRowGroup, {
                title: "SilentWipe Menu & Delete",
                children: [
                    jsx(TableSwitchRow, {
                        icon: TableRowAssetIcon
                            ? jsx(TableRowAssetIcon, { name: "TrashIcon" })
                            : undefined,
                        label: "Show SilentWipe action group",
                        subLabel:
                            "Adds SilentWipe (Edit + Delete) and Quick Placeholder Replace buttons at the top of the message menu.",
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
                title: "Wipe Behavior",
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
                        subLabel: "Shows a brief notification when a message is silently edited or wiped.",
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
        pendingSilentEditId = null;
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
            pendingSilentEditId = null;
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

        // 2. Patch MessageActionCreators (both editMessage from Loki-vtx SilentEdit & deleteMessage for SilentWipe)
        const patchMessageActions = (actions: any) => {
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

            if (typeof actions.editMessage === "function") {
                cleanup(
                    instead(actions, "editMessage", async function (this: any, args: any[], orig: any) {
                        const [channelId, messageId, reqData] = args;
                        const cfg = getConfig();
                        if (!cfg.overrideNativeEdit && pendingSilentEditId !== String(messageId)) {
                            return Reflect.apply(orig, this, args);
                        }
                        pendingSilentEditId = null;

                        if (!channelId || !messageId) {
                            return Reflect.apply(orig, this, args);
                        }
                        const meId = getCurrentUserId();
                        const localMsg = getMessage(String(channelId), String(messageId));
                        if (localMsg && meId && !isEditableUserMessage(localMsg, meId)) {
                            return Reflect.apply(orig, this, args);
                        }

                        try {
                            const text = typeof reqData?.content === "string" ? reqData.content : "";
                            const response = await executeSilentEdit(
                                String(channelId),
                                String(messageId),
                                text
                            );
                            if (!response) {
                                return Reflect.apply(orig, this, args);
                            }
                            notify("SILENTWIPE_EDIT_OK", "Message silently edited.");
                            return response;
                        } catch (err: any) {
                            notify(
                                "SILENTWIPE_EDIT_FAIL",
                                "SilentEdit Error: " + (err?.body?.message || err?.message || String(err)),
                                "failure"
                            );
                            return Reflect.apply(orig, this, args);
                        }
                    })
                );
            }
        };

        cleanup(finders.getModules(withProps("deleteMessage", "editMessage"), patchMessageActions));
        cleanup(finders.getModules(withProps("editMessage", "startEditMessage"), patchMessageActions));

        // 3. Action sheet hook A: LongPressMessageActionSheet (with required returnNamespace: true)
        cleanup(
            finders.getModules(
                withName("LongPressMessageActionSheet"),
                (mod: any) => {
                    if (!mod || typeof mod.default !== "function") return;
                    cleanup(
                        instead(mod, "default", (args: any[], Sheet: any) => {
                            pendingSilentEditId = null;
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
                        pendingSilentEditId = null;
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
        pendingSilentEditId = null;
        patchedActionOwners = new WeakSet<object>();
        activeIds.clear();
        runtimeHTTP = null;
        runtimeStorage = null;
    },
    SettingsComponent,
});
