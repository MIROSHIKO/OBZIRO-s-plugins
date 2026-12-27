/*
 * ArabicRTL — Valenced Mobile Plugin
 *
 * Fixes mixed Arabic/English direction in chat: Arabic-dominant messages get
 * `writingDirection: rtl` and right alignment, so punctuation, brackets and
 * emoji land on the correct side instead of jumping to the end of the line.
 *
 * Purely a text-style post-process of Discord's message content — it never
 * touches layout containers, so it cannot break the message list.
 */

declare const valenced: any;
declare const plugin: (def: any) => any;

type Direction = "auto" | "rtl" | "ltr";
type Alignment = "auto" | "right" | "left";

interface Cfg {
    enabled: boolean;
    direction: Direction;
    alignment: Alignment;
}

const DEFAULT: Cfg = {
    enabled: true,
    direction: "auto",
    alignment: "auto",
};

const ARABIC = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const LATIN = /[A-Za-z]/;

let storageRef: any = null;

function normalize(raw?: Partial<Cfg>): Cfg {
    const src = { ...DEFAULT, ...(storageRef?.cache ?? {}), ...(raw ?? {}) };
    const direction: Direction =
        src.direction === "rtl" || src.direction === "ltr" ? src.direction : "auto";
    const alignment: Alignment =
        src.alignment === "right" || src.alignment === "left" ? src.alignment : "auto";
    return { enabled: src.enabled !== false, direction, alignment };
}

function getConfig(): Cfg {
    return normalize();
}

function isArabicDominant(text: unknown): boolean {
    if (typeof text !== "string" || !text) return false;
    let arabic = 0;
    let latin = 0;
    for (const ch of text) {
        if (ARABIC.test(ch)) arabic++;
        else if (LATIN.test(ch)) latin++;
    }
    return arabic > 0 && arabic >= latin;
}

function messageText(message: any): string {
    const content = message?.content;
    if (typeof content === "string") return content;
    const text = content?.text ?? message?.embeds?.[0]?.rawTitle;
    return typeof text === "string" ? text : "";
}

function resolveStyle(
    cfg: Cfg,
    text: string
): { writingDirection: string; textAlign: string } | null {
    if (!cfg.enabled || cfg.direction === "ltr") return null;
    const rtl = cfg.direction === "rtl" ? true : isArabicDominant(text);
    if (!rtl) return null;
    const textAlign = cfg.alignment === "auto" ? "right" : cfg.alignment;
    return { writingDirection: "rtl", textAlign };
}

function applyStyle(node: any, dir: string, align: string): any {
    const React = valenced.react?.React;
    if (!node || !React?.isValidElement) return node;
    if (Array.isArray(node)) return node.map((child: any) => applyStyle(child, dir, align));
    try {
        if (!React.isValidElement(node)) return node;
        const existing = node.props?.style;
        return React.cloneElement(node, {
            style: [{ writingDirection: dir, textAlign: align }, existing],
        });
    } catch {
        return node;
    }
}

function patchMessages(cleanup: (fn?: () => void) => void): void {
    const finders = valenced.modules?.finders;
    const patcher = valenced.patcher;
    const withName = finders?.filters?.withName;
    if (!finders || !patcher?.instead || !withName) return;

    const install = (mod: any) => {
        if (!mod || !("default" in mod)) return;
        cleanup(
            patcher.instead(mod, "default", (args: any[], original: any) => {
                const result = Reflect.apply(original, mod, args);
                const message = args?.[0]?.message;
                const style = resolveStyle(getConfig(), messageText(message));
                if (!style) return result;
                return applyStyle(result, style.writingDirection, style.textAlign);
            })
        );
    };

    cleanup(
        finders.getModules(withName("createMessageContent"), install, {
            cached: true,
            returnNamespace: true,
        })
    );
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
            // fall through to normalized config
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
                            "Arabic messages read right-to-left with correct punctuation and emoji placement.",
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
            jsxs(TableRadioGroup, {
                title: "Alignment",
                value: read("alignment"),
                onChange: (next: Alignment) => setField({ alignment: next }),
                children: [
                    jsx(TableRadioRow, { label: "Auto", subLabel: "Right for Arabic", value: "auto" }, "auto"),
                    jsx(TableRadioRow, { label: "Right", value: "right" }, "right"),
                    jsx(TableRadioRow, { label: "Left", value: "left" }, "left"),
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
            patchMessages(cleanup);
        } catch {
            // never break the client if Discord internals change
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
