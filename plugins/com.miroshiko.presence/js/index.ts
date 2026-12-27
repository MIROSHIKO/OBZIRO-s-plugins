/*
 * PresenceEverywhere — Valenced Mobile Plugin
 *
 * Discord Mobile draws the message list natively from a serializable row
 * (`RowManager.generate`), so React overlays on chat avatars are impossible.
 * Instead we prepend/append a tiny text badge to each message's content node:
 *   green+mobile = online on mobile, amber = idle, red = DND, white = offline.
 * Status and platform come straight from PresenceStore (getStatus /
 * getClientStatus), so they are the real current session.
 */

declare const valenced: any;
declare const plugin: (def: any) => any;

type Position = "before" | "after";

interface Cfg {
    enabled: boolean;
    showStatus: boolean;
    showPlatform: boolean;
    onlyOnline: boolean;
    position: Position;
}

const DEFAULT: Cfg = {
    enabled: true,
    showStatus: true,
    showPlatform: true,
    onlyOnline: false,
    position: "before",
};

const STATUS_EMOJI: Record<string, string> = {
    online: "\u{1F7E2}",
    idle: "\u{1F7E1}",
    dnd: "\u{1F534}",
    offline: "\u26AA",
    invisible: "\u26AA",
    streaming: "\u{1F7E3}",
};

const PLATFORM_GLYPH: Record<string, string> = {
    mobile: "\u{1F4F1}",
    desktop: "\u{1F5A5}",
    web: "\u{1F310}",
    embedded: "\u{1F3AE}",
    vr: "\u{1F97D}",
};

let storageRef: any = null;

function normalize(raw?: Partial<Cfg>): Cfg {
    const src = { ...DEFAULT, ...(storageRef?.cache ?? {}), ...(raw ?? {}) };
    return {
        enabled: src.enabled !== false,
        showStatus: src.showStatus !== false,
        showPlatform: src.showPlatform !== false,
        onlyOnline: src.onlyOnline === true,
        position: src.position === "after" ? "after" : "before",
    };
}

function getConfig(): Cfg {
    return normalize();
}

function presenceStore(): any {
    try {
        return valenced.discord?.flux?.Stores?.PresenceStore;
    } catch {
        return undefined;
    }
}

function getStatus(userId: string): string {
    try {
        const status = presenceStore()?.getStatus?.(userId);
        if (typeof status === "string" && status) return status;
    } catch {
        // ignore
    }
    return "offline";
}

function getPlatform(userId: string): string | undefined {
    try {
        const clientStatus = presenceStore()?.getClientStatus?.(userId);
        if (clientStatus && typeof clientStatus === "object") {
            for (const key of ["mobile", "desktop", "web", "embedded", "vr"]) {
                if (clientStatus[key]) return key;
            }
        }
    } catch {
        // ignore
    }
    return undefined;
}

function indicatorFor(userId: string, cfg: Cfg): string | null {
    const status = getStatus(userId);
    if (cfg.onlyOnline && (status === "offline" || status === "invisible")) return null;
    let out = "";
    if (cfg.showStatus) out += STATUS_EMOJI[status] ?? STATUS_EMOJI.offline;
    if (cfg.showPlatform) {
        const platform = getPlatform(userId);
        if (platform && PLATFORM_GLYPH[platform]) out += PLATFORM_GLYPH[platform];
    }
    return out ? `${out} ` : null;
}

function applyIndicator(row: any, cfg: Cfg): any {
    const message = row?.message;
    if (!message || typeof message !== "object") return row;
    const authorId = message.authorId;
    if (!authorId) return row;

    const indicator = indicatorFor(authorId, cfg);
    if (!indicator) return row;

    const content = message.content;
    const nodes = Array.isArray(content) ? content.slice() : [];

    if (cfg.position === "after") {
        for (let i = nodes.length - 1; i >= 0; i--) {
            const node = nodes[i];
            if (node && node.type === "text" && typeof node.content === "string") {
                nodes[i] = { ...node, content: `${node.content} ${indicator.trim()}` };
                return { ...row, message: { ...message, content: nodes } };
            }
        }
        nodes.push({ type: "text", content: indicator, messageId: message.id });
        return { ...row, message: { ...message, content: nodes } };
    }

    for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i];
        if (node && node.type === "text" && typeof node.content === "string") {
            nodes[i] = { ...node, content: indicator + node.content };
            return { ...row, message: { ...message, content: nodes } };
        }
    }
    nodes.unshift({ type: "text", content: indicator, messageId: message.id });
    return { ...row, message: { ...message, content: nodes } };
}

function patchRows(cleanup: (fn?: () => void) => void): void {
    const finders = valenced.modules?.finders;
    const patcher = valenced.patcher;
    const withName = finders?.filters?.withName;
    if (!finders?.getModules || !patcher?.after || !withName) return;

    const install = (mod: any) => {
        const prototype = mod?.prototype;
        if (!prototype || typeof prototype.generate !== "function") return;
        cleanup(
            patcher.after(prototype, "generate", (row: any) => {
                const cfg = getConfig();
                if (!cfg.enabled) return row;
                if (!row || row.type !== 1) return row;
                return applyIndicator(row, cfg);
            })
        );
    };

    cleanup(finders.getModules(withName("RowManager"), install, { cached: true }));
}

function SettingsComponent({ api: { jsonStorage: storage } }: any) {
    const { jsx, jsxs } = valenced.react.ReactJSXRuntime;
    const Page = valenced.components.Page?.default ?? valenced.components.Page;
    const Design = valenced.discord.design?.Design ?? {};
    const { Stack, TableRadioGroup, TableRadioRow, TableRowGroup, TableSwitchRow } = Design;
    const { ScrollView, Text } = valenced.react.ReactNative;

    const read = (key: keyof Cfg): any => {
        try {
            const selected = storage.use?.((x: any) => x && key in x);
            if (selected && key in selected) return selected[key];
        } catch {
            // fall through
        }
        return getConfig()[key];
    };

    const setField = (patch: Partial<Cfg>) => {
        if (storageRef) storageRef.cache = { ...getConfig(), ...patch };
        storage.set?.(patch);
    };

    if (!Stack || !TableRowGroup) {
        return jsx(Text, { children: "Presence Everywhere: settings UI unavailable." });
    }

    const body = jsxs(Stack, {
        spacing: 18,
        children: [
            jsxs(TableRowGroup, {
                title: "Presence in Chat",
                children: [
                    jsx(TableSwitchRow, {
                        label: "Enable Presence Everywhere",
                        subLabel: "Adds a status + platform badge to every message.",
                        value: read("enabled"),
                        onValueChange: (value: boolean) => setField({ enabled: value }),
                    }),
                    jsx(TableSwitchRow, {
                        label: "Show Status",
                        subLabel: "green online, amber idle, red DND, white offline, purple streaming",
                        value: read("showStatus"),
                        onValueChange: (value: boolean) => setField({ showStatus: value }),
                    }),
                    jsx(TableSwitchRow, {
                        label: "Show Platform",
                        subLabel: "mobile, desktop, web, console or VR",
                        value: read("showPlatform"),
                        onValueChange: (value: boolean) => setField({ showPlatform: value }),
                    }),
                    jsx(TableSwitchRow, {
                        label: "Online Users Only",
                        subLabel: "Skip the badge for offline / invisible users.",
                        value: read("onlyOnline"),
                        onValueChange: (value: boolean) => setField({ onlyOnline: value }),
                    }),
                ],
            }),
            jsxs(TableRadioGroup, {
                title: "Badge Position",
                value: read("position"),
                onChange: (next: Position) => setField({ position: next }),
                children: [
                    jsx(TableRadioRow, { label: "Before message", subLabel: "badge then text", value: "before" }, "before"),
                    jsx(TableRadioRow, { label: "After message", subLabel: "text then badge", value: "after" }, "after"),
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

export default plugin({
    jsonStorage: { load: true, default: DEFAULT },
    start({ cleanup, jsonStorage }: any) {
        storageRef = jsonStorage;
        try {
            patchRows(cleanup);
        } catch {
            // never break the client
        }
        jsonStorage
            .get?.()
            .then((saved: any) => {
                if (saved) jsonStorage.cache = { ...DEFAULT, ...saved };
            })
            .catch(() => {});
    },
    stop() {
        storageRef = null;
    },
    SettingsComponent,
});
