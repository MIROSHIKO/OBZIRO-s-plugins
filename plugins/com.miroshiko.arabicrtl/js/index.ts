/*
 * ArabicRTL — Valenced Mobile Plugin
 *
 * Discord Mobile renders the message list natively from a serializable row
 * object (`RowManager.generate`). So the fix is applied where it actually
 * reaches the renderer: Arabic-dominant text nodes in `row.message.content`
 * are wrapped with Unicode bidi isolates (RLI … PDI) so the native text engine
 * lays punctuation, brackets and emoji out right-to-left.
 */

declare const valenced: any;
declare const plugin: (def: any) => any;

type Direction = "auto" | "rtl" | "ltr";

interface Cfg {
    enabled: boolean;
    direction: Direction;
}

const DEFAULT: Cfg = {
    enabled: true,
    direction: "auto",
};

const ARABIC = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const LATIN = /[A-Za-z]/;
const RLI = "\u2067";
const PDI = "\u2069";

let storageRef: any = null;

function normalize(raw?: Partial<Cfg>): Cfg {
    const src = { ...DEFAULT, ...(storageRef?.cache ?? {}), ...(raw ?? {}) };
    const direction: Direction =
        src.direction === "rtl" || src.direction === "ltr" ? src.direction : "auto";
    return { enabled: src.enabled !== false, direction };
}

function getConfig(): Cfg {
    return normalize();
}

function isArabicDominant(text: string): boolean {
    let arabic = 0;
    let latin = 0;
    for (const ch of text) {
        if (ARABIC.test(ch)) arabic++;
        else if (LATIN.test(ch)) latin++;
    }
    return arabic > 0 && arabic >= latin;
}

function wrapText(text: string, direction: Direction): string | null {
    if (!text) return null;
    if (text.startsWith(RLI) && text.endsWith(PDI)) return null;
    const rtl = direction === "rtl" ? true : direction === "auto" ? isArabicDominant(text) : false;
    return rtl ? RLI + text + PDI : null;
}

function transformNodes(nodes: any, direction: Direction): any {
    if (!Array.isArray(nodes)) return nodes;
    return nodes.map((node: any) => transformNode(node, direction));
}

function transformNode(node: any, direction: Direction): any {
    if (!node || typeof node !== "object") return node;
    let next = node;
    if (typeof node.content === "string") {
        const wrapped = wrapText(node.content, direction);
        if (wrapped) next = { ...next, content: wrapped };
    } else if (Array.isArray(node.content)) {
        const content = transformNodes(node.content, direction);
        if (content !== node.content) next = { ...next, content };
    }
    if (Array.isArray(node.inContent)) {
        const inContent = transformNodes(node.inContent, direction);
        if (inContent !== node.inContent) next = { ...next, inContent };
    }
    return next;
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
                if (!cfg.enabled || cfg.direction === "ltr") return row;
                if (!row || row.type !== 1 || !row.message) return row;
                const content = row.message.content;
                if (!Array.isArray(content)) return row;
                const next = transformNodes(content, cfg.direction);
                if (next === content) return row;
                return { ...row, message: { ...row.message, content: next } };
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
        return jsx(Text, { children: "Arabic RTL Fix: settings UI unavailable." });
    }

    const body = jsxs(Stack, {
        spacing: 18,
        children: [
            jsxs(TableRowGroup, {
                title: "Arabic / English Direction",
                children: [
                    jsx(TableSwitchRow, {
                        label: "Enable Arabic RTL Fix",
                        subLabel:
                            "Arabic messages read right-to-left with correct punctuation and emoji order.",
                        value: read("enabled"),
                        onValueChange: (value: boolean) => setField({ enabled: value }),
                    }),
                ],
            }),
            jsxs(TableRadioGroup, {
                title: "Direction",
                value: read("direction"),
                onChange: (next: Direction) => setField({ direction: next }),
                children: [
                    jsx(
                        TableRadioRow,
                        {
                            label: "Auto (detect Arabic)",
                            subLabel: "RTL only for Arabic-dominant messages",
                            value: "auto",
                        },
                        "auto"
                    ),
                    jsx(
                        TableRadioRow,
                        {
                            label: "Always RTL",
                            subLabel: "Force right-to-left on every message",
                            value: "rtl",
                        },
                        "rtl"
                    ),
                    jsx(
                        TableRadioRow,
                        {
                            label: "Always LTR",
                            subLabel: "Discord default, no change",
                            value: "ltr",
                        },
                        "ltr"
                    ),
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
