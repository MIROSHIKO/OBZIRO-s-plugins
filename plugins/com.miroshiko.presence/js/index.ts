/*
 * PresenceEverywhere — Valenced Mobile Plugin
 *
 * Discord's shared React avatar component is the module exposing
 * `default`, `AvatarSizes` and `getStatusSize`. Patching it puts the live
 * status dot (and optional platform badge) on every avatar the app renders
 * from JS — profile header, member list, and message rows that use it.
 * Status/platform come from PresenceStore (getStatus / getClientStatus).
 */

declare const valenced: any;
declare const plugin: (def: any) => any;

interface Cfg {
    enabled: boolean;
    showDot: boolean;
    showPlatform: boolean;
    dotSize: number;
    borderColor: string;
}

const DEFAULT: Cfg = {
    enabled: true,
    showDot: true,
    showPlatform: true,
    dotSize: 0,
    borderColor: "#111214",
};

const STATUS_COLORS: Record<string, string> = {
    online: "#23a55a",
    idle: "#f0b232",
    dnd: "#f23f43",
    offline: "#80848e",
    invisible: "#80848e",
    streaming: "#593695",
};

const PLATFORM_GLYPH: Record<string, string> = {
    mobile: "\u{1F4F1}",
    desktop: "\u{1F5A5}",
    web: "\u{1F310}",
    embedded: "\u{1F3AE}",
    vr: "\u{1F97D}",
};

const HEX = /^#[0-9a-f]{6}$/i;
let storageRef: any = null;
let patchedCount = 0;

function safeHex(value: unknown, fallback: string): string {
    return typeof value === "string" && HEX.test(value.trim()) ? value.trim() : fallback;
}

function normalize(raw?: Partial<Cfg>): Cfg {
    const src = { ...DEFAULT, ...(storageRef?.cache ?? {}), ...(raw ?? {}) };
    const size = Number(src.dotSize);
    return {
        enabled: src.enabled !== false,
        showDot: src.showDot !== false,
        showPlatform: src.showPlatform !== false,
        dotSize: Number.isFinite(size) ? Math.max(0, Math.min(20, Math.round(size))) : 0,
        borderColor: safeHex(src.borderColor, DEFAULT.borderColor),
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

function getStatus(userId?: string): string {
    if (!userId) return "offline";
    try {
        const status = presenceStore()?.getStatus?.(userId);
        if (typeof status === "string" && status) return status;
    } catch {
        // ignore
    }
    return "offline";
}

function getPlatform(userId?: string): string | undefined {
    if (!userId) return undefined;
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

function userIdOf(props: any): string | undefined {
    return props?.user?.id ?? props?.userId ?? props?.user?.userId ?? props?.author?.id;
}

function decorate(original: any, target: any, args: any[]): any {
    const base = Reflect.apply(original, target, args);
    const cfg = getConfig();
    if (!cfg.enabled) return base;

    const props = args?.[0] ?? {};
    const userId = userIdOf(props);
    if (!userId) return base;

    const React = valenced.react?.React;
    const { View, Text } = valenced.react?.ReactNative ?? {};
    if (!React?.createElement || !View) return base;

    const size = Number(props?.size ?? props?.avatarSize ?? props?.width ?? 32) || 32;
    const dot = cfg.dotSize > 0 ? cfg.dotSize : Math.max(8, Math.round(size * 0.3));
    const status = getStatus(userId);
    const platform = cfg.showPlatform ? getPlatform(userId) : undefined;

    const children: any[] = [base];

    if (cfg.showDot) {
        children.push(
            React.createElement(View, {
                pointerEvents: "none",
                style: {
                    position: "absolute",
                    right: -1,
                    bottom: -1,
                    width: dot,
                    height: dot,
                    borderRadius: dot / 2,
                    backgroundColor: STATUS_COLORS[status] ?? STATUS_COLORS.offline,
                    borderWidth: 2,
                    borderColor: cfg.borderColor,
                },
            })
        );
    }

    if (platform && Text && PLATFORM_GLYPH[platform]) {
        children.push(
            React.createElement(
                Text,
                {
                    pointerEvents: "none",
                    style: {
                        position: "absolute",
                        left: -2,
                        bottom: -2,
                        fontSize: Math.max(8, Math.round(dot * 0.85)),
                    },
                },
                PLATFORM_GLYPH[platform]
            )
        );
    }

    if (children.length === 1) return base;

    try {
        return React.createElement(View, { style: { position: "relative" } }, ...children);
    } catch {
        return base;
    }
}

function patchMethod(target: any, key: string, cleanup: (fn?: () => void) => void): boolean {
    const patcher = valenced.patcher;
    if (!patcher?.instead || !target || typeof target[key] !== "function") return false;
    try {
        cleanup(patcher.instead(target, key, (args: any[], original: any) => decorate(original, target, args)));
        return true;
    } catch {
        return false;
    }
}

function patchModule(mod: any, cleanup: (fn?: () => void) => void): void {
    if (!mod) return;
    const def = mod.default ?? mod;
    if (def && typeof def.render === "function") {
        if (patchMethod(def, "render", cleanup)) patchedCount++;
    } else if (typeof def === "function") {
        if (patchMethod(mod, "default", cleanup)) patchedCount++;
    } else if (def && typeof def.type === "function") {
        if (patchMethod(def, "type", cleanup)) patchedCount++;
    }
}

function patchAvatars(cleanup: (fn?: () => void) => void): void {
    const finders = valenced.modules?.finders;
    const { withProps, withName } = finders?.filters ?? {};

    if (finders?.getModules && withProps) {
        // modules/avatars/Avatar.tsx — the shared React avatar
        cleanup(
            finders.getModules(
                withProps("AvatarSizes", "getStatusSize"),
                (mod: any) => patchModule(mod, cleanup),
                { cached: true, returnNamespace: true }
            )
        );
    }

    const Design = valenced.discord?.design?.Design;
    if (Design && typeof Design.Avatar === "function") {
        patchMethod(Design, "Avatar", cleanup);
    }

    if (finders?.getModules && withName) {
        for (const name of ["HeaderAvatar", "Avatar", "UserAvatar"]) {
            try {
                cleanup(
                    finders.getModules(withName(name), (mod: any) => patchModule(mod, cleanup), {
                        cached: true,
                        returnNamespace: true,
                    })
                );
            } catch {
                // ignore
            }
        }
    }
}

function SettingsComponent({ api: { jsonStorage: storage } }: any) {
    const { jsx, jsxs } = valenced.react.ReactJSXRuntime;
    const Page = valenced.components.Page?.default ?? valenced.components.Page;
    const Design = valenced.discord.design?.Design ?? {};
    const { Slider, Stack, TableRowGroup, TableSwitchRow, TextInput } = Design;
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
                title: "Presence Everywhere",
                children: [
                    jsx(TableSwitchRow, {
                        label: "Enable Presence Everywhere",
                        subLabel: "Live status dot on every avatar the app renders.",
                        value: read("enabled"),
                        onValueChange: (value: boolean) => setField({ enabled: value }),
                    }),
                    jsx(TableSwitchRow, {
                        label: "Show Status Dot",
                        subLabel: "Green online, amber idle, red DND, grey offline.",
                        value: read("showDot"),
                        onValueChange: (value: boolean) => setField({ showDot: value }),
                    }),
                    jsx(TableSwitchRow, {
                        label: "Show Platform Badge",
                        subLabel: "Mobile, desktop, web, console or VR.",
                        value: read("showPlatform"),
                        onValueChange: (value: boolean) => setField({ showPlatform: value }),
                    }),
                ],
            }),
            jsxs(Stack, {
                spacing: 14,
                children: [
                    Slider
                        ? jsx(Slider, {
                              accessibilityLabel: "Status Dot Size",
                              minValue: 0,
                              maxValue: 20,
                              step: 1,
                              value: read("dotSize"),
                              formatValue: (v: number) =>
                                  Number(v) > 0 ? `Dot: ${Math.round(v)}dp` : "Dot: Auto",
                              onChange: (v: number) => setField({ dotSize: Math.round(v) }),
                          })
                        : null,
                    jsx(TextInput, {
                        label: "Dot Border Colour (hex)",
                        placeholder: "#111214",
                        defaultValue: read("borderColor"),
                        onChange: (val: string) =>
                            setField({ borderColor: safeHex(val, DEFAULT.borderColor) }),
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

export default plugin({
    jsonStorage: { load: true, default: DEFAULT },
    start({ cleanup, jsonStorage }: any) {
        storageRef = jsonStorage;
        try {
            patchAvatars(cleanup);
        } catch {
            // never break the client
        }
        try {
            setTimeout(() => {
                valenced.discord?.actions?.ToastActionCreators?.open?.("PRESENCE_DIAG", {
                    variant: patchedCount > 0 ? "default" : "failure",
                    text: `Presence Everywhere: patched ${patchedCount} avatar module(s)`,
                });
            }, 1500);
        } catch {
            // ignore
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
