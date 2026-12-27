/*
 * ChatBubbles — Valenced Mobile Plugin
 *
 * iMessage / Messenger style bubbles. Wraps Discord's rendered message content
 * in a rounded, coloured container and aligns it to the sender's side. It only
 * wraps the content element (never the row/avatar layout), so it degrades
 * gracefully instead of breaking the message list.
 */

declare const valenced: any;
declare const plugin: (def: any) => any;

type Align = "auto" | "left" | "right";

interface Cfg {
    enabled: boolean;
    ownColor: string;
    otherColor: string;
    radius: number;
    maxWidthPct: number;
    padX: number;
    padY: number;
    align: Align;
    onlyText: boolean;
}

const DEFAULT: Cfg = {
    enabled: true,
    ownColor: "#0a84ff",
    otherColor: "#2b2d31",
    radius: 18,
    maxWidthPct: 82,
    padX: 12,
    padY: 8,
    align: "auto",
    onlyText: true,
};

const HEX = /^#[0-9a-f]{6}$/i;
let storageRef: any = null;

function safeHex(value: unknown, fallback: string): string {
    return typeof value === "string" && HEX.test(value.trim()) ? value.trim() : fallback;
}

function normalize(raw?: Partial<Cfg>): Cfg {
    const src = { ...DEFAULT, ...(storageRef?.cache ?? {}), ...(raw ?? {}) };
    const clamp = (n: unknown, min: number, max: number, d: number) => {
        const v = Number(n);
        return Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : d;
    };
    return {
        enabled: src.enabled !== false,
        ownColor: safeHex(src.ownColor, DEFAULT.ownColor),
        otherColor: safeHex(src.otherColor, DEFAULT.otherColor),
        radius: Math.round(clamp(src.radius, 4, 26, DEFAULT.radius)),
        maxWidthPct: Math.round(clamp(src.maxWidthPct, 50, 100, DEFAULT.maxWidthPct)),
        padX: Math.round(clamp(src.padX, 4, 22, DEFAULT.padX)),
        padY: Math.round(clamp(src.padY, 2, 18, DEFAULT.padY)),
        align: src.align === "left" || src.align === "right" ? src.align : "auto",
        onlyText: src.onlyText !== false,
    };
}

function getConfig(): Cfg {
    return normalize();
}

function currentUserId(): string | undefined {
    try {
        return valenced.discord?.flux?.Stores?.UserStore?.getCurrentUser?.()?.id;
    } catch {
        return undefined;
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
                const cfg = getConfig();
                if (!cfg.enabled) return result;

                const message = args?.[0]?.message;
                if (!message) return result;
                if (typeof message.type === "number" && message.type !== 0 && message.type !== 19) {
                    return result;
                }
                if (cfg.onlyText && typeof message.content !== "string") return result;

                const React = valenced.react?.React;
                const View = valenced.react?.ReactNative?.View;
                if (!React?.createElement || !View) return result;

                const isOwn = Boolean(
                    message.authorId && message.authorId === currentUserId()
                );
                const alignRight =
                    cfg.align === "right" ? true : cfg.align === "left" ? false : isOwn;

                const style = {
                    alignSelf: alignRight ? "flex-end" : "flex-start",
                    maxWidth: `${cfg.maxWidthPct}%`,
                    backgroundColor: isOwn ? cfg.ownColor : cfg.otherColor,
                    borderRadius: cfg.radius,
                    paddingHorizontal: cfg.padX,
                    paddingVertical: cfg.padY,
                    marginVertical: 1,
                    marginLeft: alignRight ? 0 : 2,
                    marginRight: alignRight ? 2 : 0,
                    overflow: "hidden",
                };

                const children = Array.isArray(result) ? result : [result];
                try {
                    return React.createElement(View, { style }, ...children);
                } catch {
                    return result;
                }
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
    const { Slider, Stack, TableRadioGroup, TableRadioRow, TableRowGroup, TableSwitchRow, TextInput } =
        Design;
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
        return jsx(Text, { children: "Chat Bubbles: settings UI unavailable." });
    }

    const body = jsxs(Stack, {
        spacing: 18,
        children: [
            jsxs(TableRowGroup, {
                title: "Chat Bubbles",
                children: [
                    jsx(TableSwitchRow, {
                        label: "Enable Bubbles",
                        subLabel:
                            "Wrap messages in rounded iMessage-style bubbles aligned by sender.",
                        value: read("enabled"),
                        onValueChange: (value: boolean) => setField({ enabled: value }),
                    }),
                    jsx(TableSwitchRow, {
                        label: "Text Messages Only",
                        subLabel: "Skip attachments, embeds and system messages.",
                        value: read("onlyText"),
                        onValueChange: (value: boolean) => setField({ onlyText: value }),
                    }),
                ],
            }),
            jsxs(TableRadioGroup, {
                title: "Alignment",
                value: read("align"),
                onChange: (next: Align) => setField({ align: next }),
                children: [
                    jsx(TableRadioRow, { label: "Auto", subLabel: "Your messages on the right", value: "auto" }, "auto"),
                    jsx(TableRadioRow, { label: "Left", value: "left" }, "left"),
                    jsx(TableRadioRow, { label: "Right", value: "right" }, "right"),
                ],
            }),
            jsxs(Stack, {
                spacing: 12,
                children: [
                    jsx(TextInput, {
                        label: "Your Bubble Colour (hex)",
                        placeholder: "#0a84ff",
                        defaultValue: read("ownColor"),
                        onChange: (val: string) => setField({ ownColor: safeHex(val, DEFAULT.ownColor) }),
                    }),
                    jsx(TextInput, {
                        label: "Other Bubble Colour (hex)",
                        placeholder: "#2b2d31",
                        defaultValue: read("otherColor"),
                        onChange: (val: string) => setField({ otherColor: safeHex(val, DEFAULT.otherColor) }),
                    }),
                ],
            }),
            jsxs(Stack, {
                spacing: 14,
                children: [
                    Slider
                        ? jsx(Slider, {
                              accessibilityLabel: "Bubble Radius",
                              minValue: 4,
                              maxValue: 26,
                              step: 1,
                              value: read("radius"),
                              formatValue: (v: number) => `Radius: ${Math.round(v)}`,
                              onChange: (v: number) => setField({ radius: Math.round(v) }),
                          })
                        : null,
                    Slider
                        ? jsx(Slider, {
                              accessibilityLabel: "Bubble Width",
                              minValue: 50,
                              maxValue: 100,
                              step: 2,
                              value: read("maxWidthPct"),
                              formatValue: (v: number) => `Max Width: ${Math.round(v)}%`,
                              onChange: (v: number) => setField({ maxWidthPct: Math.round(v) }),
                          })
                        : null,
                    Slider
                        ? jsx(Slider, {
                              accessibilityLabel: "Bubble Padding",
                              minValue: 4,
                              maxValue: 22,
                              step: 1,
                              value: read("padX"),
                              formatValue: (v: number) => `Padding: ${Math.round(v)}`,
                              onChange: (v: number) => setField({ padX: Math.round(v), padY: Math.round(v * 0.66) }),
                          })
                        : null,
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
