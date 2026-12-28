/*
 * LiquidGlass — Valenced Mobile Plugin
 * Entry point: plugins/com.miroshiko.liquidglass/js/index.ts
 *
 * True Liquid Glass transformation for Discord Mobile (Android 10+ & iOS):
 * - Zero Android 12+ RenderEffect calls: uses React Native's hardware-accelerated
 *   <Image blurRadius> + Discord's native gradient-surface rendering pipeline so it
 *   works smoothly starting from Android 10 (API 29).
 * - Pure-JS procedural RGBA PNG backdrop synthesis (works 100% offline with zero
 *   external URLs) plus optional Gallery picker (RNCImageCropPicker) or custom URL.
 * - Calibrated 3-depth translucent glass semantic token engine with specular 1px
 *   white-ice hairline borders and high-contrast typography.
 * - Targeted Design container patching (Card, ActionSheet, BottomSheet, TableRowGroup,
 *   TextInput, FloatingActionButton) for continuous glass rims without layout lag.
 */

type GlassPresetId =
    | "obsidian"
    | "crystal"
    | "prism"
    | "emerald"
    | "amber"
    | "onyx"
    | "midnight";

interface LiquidGlassConfig {
    enabled: boolean;
    preset: GlassPresetId;
    blurRadius: number;
    glassOpacity: number;
    rimIntensity: number;
    backgroundDim: number;
    cornerRadius: number;
    glassSurfaces: boolean;
    refractiveSheen: boolean;
    batterySaver: boolean;
    wallpaperMode: "procedural" | "url";
    customWallpaperUrl: string;
}

interface GlassPreset {
    id: GlassPresetId;
    name: string;
    subtitle: string;
    baseRgb: [number, number, number];
    orbs: Array<{
        cx: number;
        cy: number;
        rx: number;
        ry: number;
        rgb: [number, number, number];
        strength: number;
    }>;
    darkSurface: string;
    darkCard: string;
    darkFloating: string;
    lightSurface: string;
    lightCard: string;
    lightFloating: string;
    accentHex: string;
    borderGradient: [string, string];
    causticTop: string;
    causticBottom: string;
}

const DEFAULT_CONFIG: LiquidGlassConfig = {
    enabled: true,
    preset: "obsidian",
    blurRadius: 26,
    glassOpacity: 0.4,
    rimIntensity: 0.3,
    backgroundDim: 0.15,
    cornerRadius: 24,
    glassSurfaces: true,
    refractiveSheen: true,
    batterySaver: false,
    wallpaperMode: "procedural",
    customWallpaperUrl: "",
};

const PRESETS: Record<GlassPresetId, GlassPreset> = {
    obsidian: {
        id: "obsidian",
        name: "Obsidian Frost",
        subtitle: "Deep abyssal glass with sapphire & ice-cyan refraction",
        baseRgb: [7, 11, 22],
        orbs: [
            { cx: 0.18, cy: 0.16, rx: 0.56, ry: 0.34, rgb: [42, 128, 255], strength: 0.72 },
            { cx: 0.84, cy: 0.42, rx: 0.52, ry: 0.36, rgb: [56, 218, 232], strength: 0.56 },
            { cx: 0.34, cy: 0.82, rx: 0.62, ry: 0.38, rgb: [104, 82, 232], strength: 0.52 },
        ],
        darkSurface: "#0b1120",
        darkCard: "#121b30",
        darkFloating: "#16223b",
        lightSurface: "#eef4ff",
        lightCard: "#f7faff",
        lightFloating: "#ffffff",
        accentHex: "#58b8ff",
        borderGradient: ["#8be0ff", "#5b7cfa"],
        causticTop: "rgba(130, 210, 255, 0.16)",
        causticBottom: "rgba(110, 120, 255, 0.14)",
    },
    crystal: {
        id: "crystal",
        name: "Glacier Crystal",
        subtitle: "Clear optical frost with crisp cool-silver highlights",
        baseRgb: [13, 20, 34],
        orbs: [
            { cx: 0.25, cy: 0.14, rx: 0.65, ry: 0.36, rgb: [158, 214, 255], strength: 0.68 },
            { cx: 0.78, cy: 0.54, rx: 0.54, ry: 0.40, rgb: [96, 165, 250], strength: 0.62 },
            { cx: 0.24, cy: 0.88, rx: 0.60, ry: 0.34, rgb: [199, 224, 255], strength: 0.46 },
        ],
        darkSurface: "#0f1728",
        darkCard: "#18243c",
        darkFloating: "#1e2e4c",
        lightSurface: "#f3f7ff",
        lightCard: "#ffffff",
        lightFloating: "#ffffff",
        accentHex: "#93c5fd",
        borderGradient: ["#e0f2fe", "#7dd3fc"],
        causticTop: "rgba(220, 240, 255, 0.20)",
        causticBottom: "rgba(147, 197, 253, 0.14)",
    },
    prism: {
        id: "prism",
        name: "Iridescent Prism",
        subtitle: "Liquid violet, cyan & subtle rose-aurora dispersion",
        baseRgb: [11, 8, 24],
        orbs: [
            { cx: 0.16, cy: 0.20, rx: 0.55, ry: 0.34, rgb: [56, 189, 248], strength: 0.66 },
            { cx: 0.82, cy: 0.32, rx: 0.52, ry: 0.38, rgb: [168, 85, 247], strength: 0.68 },
            { cx: 0.46, cy: 0.84, rx: 0.62, ry: 0.36, rgb: [244, 114, 182], strength: 0.52 },
        ],
        darkSurface: "#100c22",
        darkCard: "#1a1436",
        darkFloating: "#221a45",
        lightSurface: "#f5f2ff",
        lightCard: "#fcfaff",
        lightFloating: "#ffffff",
        accentHex: "#c084fc",
        borderGradient: ["#67e8f9", "#d8b4fe"],
        causticTop: "rgba(103, 232, 249, 0.15)",
        causticBottom: "rgba(216, 180, 254, 0.16)",
    },
    emerald: {
        id: "emerald",
        name: "Abyssal Jade",
        subtitle: "Deep oceanic glass with aqua & seafoam refraction",
        baseRgb: [5, 18, 18],
        orbs: [
            { cx: 0.22, cy: 0.18, rx: 0.58, ry: 0.34, rgb: [45, 212, 191], strength: 0.68 },
            { cx: 0.82, cy: 0.48, rx: 0.54, ry: 0.36, rgb: [56, 189, 248], strength: 0.54 },
            { cx: 0.30, cy: 0.85, rx: 0.60, ry: 0.36, rgb: [16, 185, 129], strength: 0.58 },
        ],
        darkSurface: "#081718",
        darkCard: "#0e2627",
        darkFloating: "#133234",
        lightSurface: "#ecfdf8",
        lightCard: "#f7fffc",
        lightFloating: "#ffffff",
        accentHex: "#2dd4bf",
        borderGradient: ["#99f6e4", "#38bdf8"],
        causticTop: "rgba(94, 234, 212, 0.16)",
        causticBottom: "rgba(56, 189, 248, 0.13)",
    },
    amber: {
        id: "amber",
        name: "Smoked Amber",
        subtitle: "Warm smoked obsidian glass with champagne rim glow",
        baseRgb: [16, 11, 10],
        orbs: [
            { cx: 0.20, cy: 0.18, rx: 0.56, ry: 0.36, rgb: [245, 158, 11], strength: 0.64 },
            { cx: 0.82, cy: 0.46, rx: 0.52, ry: 0.36, rgb: [251, 113, 133], strength: 0.52 },
            { cx: 0.36, cy: 0.84, rx: 0.60, ry: 0.34, rgb: [253, 224, 138], strength: 0.44 },
        ],
        darkSurface: "#171110",
        darkCard: "#241b19",
        darkFloating: "#2f2320",
        lightSurface: "#fff9f0",
        lightCard: "#fffdf9",
        lightFloating: "#ffffff",
        accentHex: "#fbbf24",
        borderGradient: ["#fde68a", "#fb7185"],
        causticTop: "rgba(253, 224, 138, 0.16)",
        causticBottom: "rgba(251, 113, 133, 0.13)",
    },
    onyx: {
        id: "onyx",
        name: "Onyx Noir",
        subtitle: "Pitch-black glass with champagne-gold luxury refraction",
        baseRgb: [6, 6, 8],
        orbs: [
            { cx: 0.20, cy: 0.16, rx: 0.55, ry: 0.34, rgb: [212, 175, 110], strength: 0.50 },
            { cx: 0.82, cy: 0.50, rx: 0.50, ry: 0.36, rgb: [120, 90, 45], strength: 0.40 },
            { cx: 0.40, cy: 0.86, rx: 0.60, ry: 0.34, rgb: [72, 72, 82], strength: 0.35 },
        ],
        darkSurface: "#08080a",
        darkCard: "#101013",
        darkFloating: "#16161b",
        lightSurface: "#faf8f3",
        lightCard: "#fffdf8",
        lightFloating: "#ffffff",
        accentHex: "#d4af6e",
        borderGradient: ["#f2dca6", "#b8924f"],
        causticTop: "rgba(212, 175, 110, 0.14)",
        causticBottom: "rgba(120, 90, 45, 0.12)",
    },
    midnight: {
        id: "midnight",
        name: "Midnight Royale",
        subtitle: "Deep royal navy with silver and sapphire highlights",
        baseRgb: [5, 7, 14],
        orbs: [
            { cx: 0.18, cy: 0.18, rx: 0.56, ry: 0.34, rgb: [60, 90, 200], strength: 0.55 },
            { cx: 0.84, cy: 0.46, rx: 0.52, ry: 0.36, rgb: [180, 190, 210], strength: 0.35 },
            { cx: 0.34, cy: 0.86, rx: 0.60, ry: 0.36, rgb: [40, 60, 140], strength: 0.45 },
        ],
        darkSurface: "#070a12",
        darkCard: "#0e1420",
        darkFloating: "#131b2b",
        lightSurface: "#f2f5fb",
        lightCard: "#fbfcff",
        lightFloating: "#ffffff",
        accentHex: "#7aa2ff",
        borderGradient: ["#c7d6ff", "#5b7cfa"],
        causticTop: "rgba(160, 185, 255, 0.15)",
        causticBottom: "rgba(60, 90, 200, 0.12)",
    },
};

type ThemeBase = "dark" | "darker" | "light" | "midnight";

interface StorageLike {
    cache?: Partial<LiquidGlassConfig>;
    set?(patch: Partial<LiquidGlassConfig>): void;
    get?(): Promise<Partial<LiquidGlassConfig> | undefined>;
    use?<T = Partial<LiquidGlassConfig>>(
        selector?: (data: Partial<LiquidGlassConfig>) => unknown
    ): T | undefined;
}

interface TokensModule {
    RawColor: Record<string, string>;
    SemanticColor: Record<string, unknown>;
    default: {
        colors: Record<string, object>;
        internal: {
            getSemanticColorName(color: object): string;
            resolveSemanticColor(
                theme: ThemeBase,
                color: object,
                context?: SemanticColorContext
            ): string;
        };
    };
}

interface SemanticColorContext {
    isProfileTheme?: boolean;
    gradient?: { theme?: string } | null;
}

const SurfaceColor = "BACKGROUND_BASE_LOWER";
const BaseMix = 100;
const GradientWeight = {
    dark: 0.12 + 0.2 * (BaseMix / 100),
    light: 0.3 + 0.2 * (BaseMix / 100),
};

// Discord's exact surface tokens split by glass elevation depth
const ClearedSurfaces = new Set(["PANEL_BG", "BG_BACKDROP"]);

const PrimaryGlassSurfaces = new Set([
    "BACKGROUND_BASE_LOWER",
    "BACKGROUND_BASE_LOW",
    "BACKGROUND_BASE_LOWEST",
    "BACKGROUND_PRIMARY",
    "BACKGROUND_SECONDARY",
    "BACKGROUND_SECONDARY_ALT",
    "BACKGROUND_TERTIARY",
    "BACKGROUND_SURFACE_HIGH",
    "BACKGROUND_SURFACE_HIGHER",
    "CHANNEL_BACKGROUND_DEFAULT",
    "BG_BASE_PRIMARY",
    "BG_BASE_SECONDARY",
    "BG_BASE_TERTIARY",
    "CHAT_BACKGROUND",
    "HEADER_BAR_BACKGROUND",
]);

const ElevatedGlassSurfaces = new Set([
    "CARD_PRIMARY_BG",
    "CARD_SECONDARY_BG",
    "BACKGROUND_SURFACE_HIGHEST",
    "BG_MOD_SUBTLE",
    "BG_MOD_FAINT",
    "BG_MOD_STRONG",
    "BACKGROUND_MOD_SUBTLE",
    "BACKGROUND_MOD_NORMAL",
    "BACKGROUND_FLOATING",
    "MOBILE_FLOATINGBAR_BACKGROUND",
    "MOBILE_FLOATINGBAR_BACKGROUND_HIGHER",
    "CHAT_INPUT_CONTAINER_BACKGROUND",
    "INPUT_BACKGROUND",
    "EMBED_BACKGROUND",
    "MODAL_BACKGROUND",
]);

const RimBorderTokens = new Set([
    "BORDER_FAINT",
    "BORDER_SUBTLE",
    "BORDER_NORMAL",
    "BORDER_STRONG",
    "CARD_BORDER",
]);

let runtimeStorage: StorageLike | null = null;
let runtimeConfig: LiquidGlassConfig = { ...DEFAULT_CONFIG };
let tokensModule: TokensModule | undefined;
let rawColors: Record<string, string> | undefined;
const rawOriginals: Record<string, string> = {};

const ownGradientSettings = new WeakMap<object, number>();
const ownGradients = new WeakMap<object, number>();
let cachedDisplaySettings:
    | {
          key: string;
          value: { baseTheme: ThemeBase; customTheme: Record<string, unknown> };
      }
    | undefined;

let themeVersion = 0;
const versionListeners = new Set<() => void>();
const noExperiments: string[] = [];
const versionedExperiments = new WeakMap<string[], { version: number; value: string[] }>();
const KeyPrefix = "valenced-liquidglass:";

const pngUriCache = new Map<string, string>();
let crcTable: Uint32Array | null = null;

function clamp(n: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, n));
}

function normalizeConfig(raw?: Partial<LiquidGlassConfig>): LiquidGlassConfig {
    const src = { ...DEFAULT_CONFIG, ...(raw ?? runtimeStorage?.cache ?? runtimeConfig) };
    const preset: GlassPresetId = src.preset && src.preset in PRESETS ? src.preset : "obsidian";
    return {
        enabled: src.enabled !== false,
        preset,
        blurRadius: Math.round(clamp(Number(src.blurRadius ?? DEFAULT_CONFIG.blurRadius), 0, 40)),
        glassOpacity: clamp(Number(src.glassOpacity ?? DEFAULT_CONFIG.glassOpacity), 0.18, 0.85),
        rimIntensity: clamp(Number(src.rimIntensity ?? DEFAULT_CONFIG.rimIntensity), 0.04, 0.55),
        backgroundDim: clamp(Number(src.backgroundDim ?? DEFAULT_CONFIG.backgroundDim), 0, 0.8),
        cornerRadius: Math.round(clamp(Number(src.cornerRadius ?? DEFAULT_CONFIG.cornerRadius), 8, 30)),
        glassSurfaces: src.glassSurfaces !== false,
        refractiveSheen: src.refractiveSheen !== false,
        batterySaver: src.batterySaver === true,
        wallpaperMode: src.wallpaperMode === "url" ? "url" : "procedural",
        customWallpaperUrl:
            typeof src.customWallpaperUrl === "string" ? src.customWallpaperUrl.trim() : "",
    };
}

function getConfig(): LiquidGlassConfig {
    const cfg = normalizeConfig(runtimeStorage?.cache ?? runtimeConfig);
    runtimeConfig = cfg;
    return cfg;
}

function subscribeThemeVersion(listener: () => void): () => void {
    versionListeners.add(listener);
    return () => {
        versionListeners.delete(listener);
    };
}

function getThemeVersion(): number {
    return themeVersion;
}

function refreshThemedComponents(): void {
    themeVersion++;
    cachedDisplaySettings = undefined;
    for (const listener of versionListeners) listener();
}

function experimentsWithVersion(experiments: string[], version: number): string[] {
    const cached = versionedExperiments.get(experiments);
    if (cached?.version === version) return cached.value;
    const next = [
        ...experiments.filter(name => !name.startsWith(KeyPrefix)),
        `${KeyPrefix}${version}`,
    ];
    versionedExperiments.set(experiments, { version, value: next });
    return next;
}

function hexWithAlpha(hex6: string, alpha: number): string {
    const clean = hex6.slice(0, 7);
    const a = Math.round(clamp(alpha, 0, 1) * 255)
        .toString(16)
        .padStart(2, "0");
    return `${clean}${a}`;
}

function applyRawColors(cfg: LiquidGlassConfig): void {
    if (!rawColors) return;
    if (!cfg.enabled) {
        restoreRawColors();
        return;
    }
    const preset = PRESETS[cfg.preset];
    const accent = preset.accentHex;
    const overrides: Record<string, string> = {
        BRAND_500: accent,
        BRAND_560: accent,
    };
    for (const [name, value] of Object.entries(overrides)) {
        if (!(name in rawColors)) continue;
        rawOriginals[name] ??= rawColors[name]!;
        rawColors[name] = value;
    }
}

function restoreRawColors(): void {
    if (!rawColors) return;
    for (const name of Object.keys(rawOriginals)) {
        rawColors[name] = rawOriginals[name]!;
        delete rawOriginals[name];
    }
}

// Pure-JS lossless RGBA PNG generator (works offline on Android 10+ Hermes without Buffer/btoa)
function getCrcTable(): Uint32Array {
    if (crcTable) return crcTable;
    const table = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
        let c = i;
        for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        table[i] = c >>> 0;
    }
    crcTable = table;
    return table;
}

function crc32(bytes: Uint8Array): number {
    const table = getCrcTable();
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) {
        c = table[(c ^ bytes[i]) & 0xff]! ^ (c >>> 8);
    }
    return (c ^ 0xffffffff) >>> 0;
}

function adler32(bytes: Uint8Array): number {
    let a = 1;
    let b = 0;
    for (let i = 0; i < bytes.length; i++) {
        a = (a + bytes[i]!) % 65521;
        b = (b + a) % 65521;
    }
    return ((b << 16) | a) >>> 0;
}

function uint8ToBase64(bytes: Uint8Array): string {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let out = "";
    for (let i = 0; i < bytes.length; i += 3) {
        const b0 = bytes[i]!;
        const has1 = i + 1 < bytes.length;
        const has2 = i + 2 < bytes.length;
        const b1 = has1 ? bytes[i + 1]! : 0;
        const b2 = has2 ? bytes[i + 2]! : 0;
        const trip = (b0 << 16) | (b1 << 8) | b2;
        out += chars[(trip >>> 18) & 63];
        out += chars[(trip >>> 12) & 63];
        out += has1 ? chars[(trip >>> 6) & 63] : "=";
        out += has2 ? chars[trip & 63] : "=";
    }
    return out;
}

function makePngChunk(type: string, data: Uint8Array): Uint8Array {
    const out = new Uint8Array(12 + data.length);
    const view = new DataView(out.buffer);
    view.setUint32(0, data.length, false);
    for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
    out.set(data, 8);
    const crc = crc32(out.subarray(4, 8 + data.length));
    view.setUint32(8 + data.length, crc, false);
    return out;
}

function createProceduralBackdropUri(preset: GlassPreset, isLight: boolean): string {
    const cacheKey = `${preset.id}:${isLight ? "L" : "D"}`;
    const cached = pngUriCache.get(cacheKey);
    if (cached) return cached;

    const w = 32;
    const h = 56;
    const stride = w * 4 + 1;
    const raw = new Uint8Array(stride * h);

    const baseR = isLight ? 236 : preset.baseRgb[0];
    const baseG = isLight ? 242 : preset.baseRgb[1];
    const baseB = isLight ? 252 : preset.baseRgb[2];

    for (let y = 0; y < h; y++) {
        const ny = y / (h - 1);
        const rowOffset = y * stride;
        raw[rowOffset] = 0; // PNG filter type 0 (None)

        for (let x = 0; x < w; x++) {
            const nx = x / (w - 1);
            let r = baseR + (isLight ? -12 * ny : 10 * (1 - ny));
            let g = baseG + (isLight ? -8 * ny : 12 * (1 - ny));
            let b = baseB + (isLight ? 4 * (1 - nx) : 18 * (1 - ny));

            for (const orb of preset.orbs) {
                const dx = (nx - orb.cx) / orb.rx;
                const dy = (ny - orb.cy) / orb.ry;
                const d2 = dx * dx + dy * dy;
                const weight = Math.exp(-d2 * 1.9) * orb.strength * (isLight ? 0.5 : 1.05);
                r += (orb.rgb[0] - r) * weight;
                g += (orb.rgb[1] - g) * weight;
                b += (orb.rgb[2] - b) * weight;
            }

            // Diagonal optical caustic streak
            const diag = Math.exp(-Math.pow((nx * 0.7 + ny * 0.65 - 0.62) * 4.4, 2)) * (isLight ? 0.26 : 0.22);
            r += (255 - r) * diag;
            g += (255 - g) * diag;
            b += (255 - b) * diag;

            const px = rowOffset + 1 + x * 4;
            raw[px] = Math.round(clamp(r, 0, 255));
            raw[px + 1] = Math.round(clamp(g, 0, 255));
            raw[px + 2] = Math.round(clamp(b, 0, 255));
            raw[px + 3] = 255;
        }
    }

    // Stored zlib stream wrapping raw scanlines (single deflate block, raw.length = 7224 <= 65535)
    const zlibStream = new Uint8Array(2 + 5 + raw.length + 4);
    zlibStream[0] = 0x78;
    zlibStream[1] = 0x01;
    zlibStream[2] = 0x01; // BFINAL=1, BTYPE=00 (stored)
    zlibStream[3] = raw.length & 0xff;
    zlibStream[4] = (raw.length >>> 8) & 0xff;
    const nlen = (~raw.length) & 0xffff;
    zlibStream[5] = nlen & 0xff;
    zlibStream[6] = (nlen >>> 8) & 0xff;
    zlibStream.set(raw, 7);
    new DataView(zlibStream.buffer).setUint32(7 + raw.length, adler32(raw), false);

    const ihdrData = new Uint8Array(13);
    const ihdrView = new DataView(ihdrData.buffer);
    ihdrView.setUint32(0, w, false);
    ihdrView.setUint32(4, h, false);
    ihdrData[8] = 8; // bit depth
    ihdrData[9] = 6; // RGBA
    ihdrData[10] = 0;
    ihdrData[11] = 0;
    ihdrData[12] = 0;

    const sig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
    const ihdr = makePngChunk("IHDR", ihdrData);
    const idat = makePngChunk("IDAT", zlibStream);
    const iend = makePngChunk("IEND", new Uint8Array(0));

    const png = new Uint8Array(sig.length + ihdr.length + idat.length + iend.length);
    let pos = 0;
    png.set(sig, pos);
    pos += sig.length;
    png.set(ihdr, pos);
    pos += ihdr.length;
    png.set(idat, pos);
    pos += idat.length;
    png.set(iend, pos);

    const uri = `data:image/png;base64,${uint8ToBase64(png)}`;
    pngUriCache.set(cacheKey, uri);
    return uri;
}

// Hosted aurora PNGs (built from the same preset math). RN <Image> loads http(s)
// URLs reliably, whereas base64 data URIs fail to render on some Fresco builds.
const AURORA_ASSET_BASE =
    "https://raw.githubusercontent.com/MIROSHIKO/OBZIRO-s-plugins/main/plugins/com.miroshiko.liquidglass/assets";

function hostedAuroraUri(presetId: GlassPresetId, isLight: boolean): string {
    return `${AURORA_ASSET_BASE}/aurora-${presetId}-${isLight ? "light" : "dark"}.png`;
}

function getActiveWallpaperUri(cfg: LiquidGlassConfig, isLight: boolean): string {
    if (
        cfg.wallpaperMode === "url" &&
        typeof cfg.customWallpaperUrl === "string" &&
        /^(?:https?:\/\/|file:\/\/|content:\/\/|data:image\/)/i.test(cfg.customWallpaperUrl)
    ) {
        return cfg.customWallpaperUrl;
    }
    return hostedAuroraUri(cfg.preset, isLight);
}

function themeStore(): {
    theme: ThemeBase;
    addChangeListener(l: () => void): void;
    removeChangeListener(l: () => void): void;
} | null {
    try {
        return (valenced.discord.flux?.Stores?.ThemeStore as any) ?? null;
    } catch {
        return null;
    }
}

function currentTheme(): ThemeBase {
    return themeStore()?.theme ?? "darker";
}

function subscribeThemeStore(listener: () => void): () => void {
    const store = themeStore();
    if (!store?.addChangeListener) return () => {};
    store.addChangeListener(listener);
    return () => {
        store.removeChangeListener?.(listener);
    };
}

function resolveBaseSurface(theme: ThemeBase, context?: SemanticColorContext): string | undefined {
    if (!tokensModule) return undefined;
    const { colors: tokens, internal } = tokensModule.default;
    const token = tokens[SurfaceColor];
    if (!token) return undefined;
    return internal.resolveSemanticColor(theme, token, { ...context, gradient: null });
}

function gradientColorFor(surface: string, light: boolean): string {
    const weight = light ? GradientWeight.light : GradientWeight.dark;
    const overlay = light ? 255 : 0;
    let hex = "#";
    for (let i = 1; i < 7; i += 2) {
        const value = Number.parseInt(surface.slice(i, i + 2), 16);
        const channel = Math.round((value - (1 - weight) * overlay) / weight);
        hex += Math.min(255, Math.max(0, channel)).toString(16).padStart(2, "0");
    }
    return hex;
}

function backgroundDisplaySettings() {
    const cfg = getConfig();
    if (!cfg.enabled) return undefined;
    const baseTheme = currentTheme();
    const isLight = baseTheme === "light";
    const preset = PRESETS[cfg.preset];
    const surface =
        resolveBaseSurface(baseTheme) ?? (isLight ? preset.lightSurface : preset.darkSurface);
    if (!/^#[0-9a-f]{6}/i.test(surface)) return undefined;

    const dimming = clamp(cfg.glassOpacity, 0.18, 0.85);
    const cacheKey = `${baseTheme}:${preset.id}:${dimming}:${cfg.blurRadius}:${cfg.wallpaperMode}:${cfg.customWallpaperUrl}`;
    if (cachedDisplaySettings?.key === cacheKey) return cachedDisplaySettings.value;

    const customTheme = {
        colors: [gradientColorFor(surface.slice(0, 7), isLight)],
        gradientColorStops: [],
        gradientAngle: 0,
        baseMix: BaseMix,
    };
    ownGradientSettings.set(customTheme, dimming);
    cachedDisplaySettings = {
        key: cacheKey,
        value: { baseTheme, customTheme },
    };
    return cachedDisplaySettings.value;
}

function patchThemeContext(cleanup: (fn: (() => void) | undefined) => void): void {
    const { finders } = valenced.modules;
    const { before } = valenced.patcher;
    const { withProps } = finders.filters;

    cleanup(
        finders.getModules(
            withProps("RootThemeContextProvider", "DisableCustomTheme"),
            (mod: any) => {
                cleanup(
                    before(mod, "RootThemeContextProvider", (args: any[]) => {
                        const version = valenced.react.React.useSyncExternalStore(
                            subscribeThemeVersion,
                            getThemeVersion
                        );
                        const [props] = args;
                        if (props) {
                            props.enabledExperiments = experimentsWithVersion(
                                props.enabledExperiments ?? noExperiments,
                                version
                            );
                        }
                        return args;
                    })
                );
            },
            { cached: true }
        )
    );
}

function patchColorTokens(cleanup: (fn: (() => void) | undefined) => void): void {
    const { finders } = valenced.modules;
    const { instead } = valenced.patcher;
    const { withProps } = finders.filters;

    cleanup(
        finders.getModules(
            withProps("RawColor", "SemanticColor"),
            (tokens: TokensModule) => {
                tokensModule = tokens;
                rawColors = tokens.RawColor;
                applyRawColors(getConfig());

                const { internal } = tokens.default;
                cleanup(
                    instead(internal, "resolveSemanticColor", (args: any[], original: any) => {
                        const cfg = getConfig();
                        if (!cfg.enabled) {
                            return Reflect.apply(original, internal, args);
                        }
                        const [theme, color, context] = args as [
                            ThemeBase,
                            object,
                            SemanticColorContext | undefined,
                        ];
                        if (context?.isProfileTheme) {
                            return Reflect.apply(original, internal, args);
                        }

                        const name = internal.getSemanticColorName(color);
                        const preset = PRESETS[cfg.preset];
                        const isLight = theme === "light";
                        const gradient = context?.gradient;
                        const gradientDimming = gradient ? ownGradients.get(gradient) : undefined;

                        if (ClearedSurfaces.has(name)) {
                            return "#00000000";
                        }

                        if (RimBorderTokens.has(name)) {
                            const borderBase = isLight ? "#0f172a" : "#e8f2ff";
                            const borderAlpha =
                                name === "BORDER_STRONG"
                                    ? Math.min(0.65, cfg.rimIntensity * 1.4)
                                    : cfg.rimIntensity;
                            return hexWithAlpha(borderBase, borderAlpha);
                        }

                        if (ElevatedGlassSurfaces.has(name)) {
                            const baseHex = isLight ? preset.lightFloating : preset.darkFloating;
                            const alpha = Math.min(0.6, 0.05 + cfg.glassOpacity * 0.42);
                            return hexWithAlpha(baseHex, alpha);
                        }

                        if (PrimaryGlassSurfaces.has(name) || gradientDimming !== undefined) {
                            if (
                                PrimaryGlassSurfaces.has(name) ||
                                name.startsWith("BACKGROUND_") ||
                                name.startsWith("BG_BASE_")
                            ) {
                                const baseHex =
                                    name === "BACKGROUND_BASE_LOWEST"
                                        ? isLight
                                            ? preset.lightSurface
                                            : preset.darkSurface
                                        : isLight
                                          ? preset.lightCard
                                          : preset.darkCard;
                                const alpha =
                                    name === "CHAT_BACKGROUND" || name === "BACKGROUND_BASE_LOWEST"
                                        ? Math.max(0.03, cfg.glassOpacity * 0.38)
                                        : gradientDimming ?? 0.03 + cfg.glassOpacity * 0.36;
                                return hexWithAlpha(baseHex, alpha);
                            }
                        }

                        // Ensure crisp legibility on glass surfaces
                        if (name === "TEXT_NORMAL" || name === "HEADER_PRIMARY") {
                            return isLight ? "#0b1220" : "#f4f8ff";
                        }
                        if (name === "TEXT_MUTED" || name === "HEADER_SECONDARY") {
                            return isLight ? "#334155" : "#b8c6de";
                        }

                        return Reflect.apply(original, internal, args);
                    })
                );
            },
            { cached: true }
        )
    );
}

function patchBackgrounds(
    cleanup: (fn: (() => void) | undefined) => void,
    startedLate: boolean
): void {
    const { finders } = valenced.modules;
    const { instead } = valenced.patcher;
    const { withProps } = finders.filters;
    const React = valenced.react.React;
    const { jsx, jsxs } = valenced.react.ReactJSXRuntime;
    const { View, Image, StyleSheet, useWindowDimensions } = valenced.react.ReactNative;

    const useLiveRefresh = startedLate
        ? () => {}
        : () => {
              React.useSyncExternalStore(subscribeThemeVersion, getThemeVersion);
          };

    function LiquidGlassGradientCanvas(props: any) {
        React.useSyncExternalStore(subscribeThemeVersion, getThemeVersion);
        const theme = React.useSyncExternalStore(subscribeThemeStore, currentTheme);
        const { width, height } = useWindowDimensions();

        const cfg = getConfig();
        const isLight = theme === "light";
        const preset = PRESETS[cfg.preset];
        const [imageFailed, setImageFailed] = React.useState(false);
        const uri = imageFailed
            ? createProceduralBackdropUri(preset, isLight)
            : getActiveWallpaperUri(cfg, isLight);
        const weight = 1;

        const children: any[] = [
            jsx(Image, {
                source: { uri },
                onError: () => {
                    if (!imageFailed) setImageFailed(true);
                },
                blurRadius: cfg.batterySaver ? Math.min(cfg.blurRadius, 8) : cfg.blurRadius,
                resizeMode: "cover",
                style: {
                    position: "absolute",
                    top: 0,
                    left: 0,
                    width,
                    height,
                    opacity: clamp(weight, 0.2, 1),
                },
            }),
        ];

        if (cfg.backgroundDim > 0.01) {
            children.push(
                jsx(View, {
                    pointerEvents: "none",
                    style: {
                        position: "absolute",
                        top: 0,
                        left: 0,
                        width,
                        height,
                        backgroundColor: `rgba(0, 0, 0, ${clamp(cfg.backgroundDim, 0, 0.8)})`,
                    },
                })
            );
        }

        if (cfg.refractiveSheen && !cfg.batterySaver) {
            children.push(
                jsx(View, {
                    pointerEvents: "none",
                    style: {
                        position: "absolute",
                        top: -Math.round(height * 0.14),
                        left: -Math.round(width * 0.2),
                        width: Math.round(width * 0.85),
                        height: Math.round(width * 0.85),
                        borderRadius: Math.round(width * 0.45),
                        backgroundColor: preset.causticTop,
                        opacity: weight,
                    },
                }),
                jsx(View, {
                    pointerEvents: "none",
                    style: {
                        position: "absolute",
                        bottom: -Math.round(height * 0.12),
                        right: -Math.round(width * 0.18),
                        width: Math.round(width * 0.78),
                        height: Math.round(width * 0.78),
                        borderRadius: Math.round(width * 0.4),
                        backgroundColor: preset.causticBottom,
                        opacity: weight,
                    },
                })
            );
        }

        return jsxs(View, {
            pointerEvents: "none",
            style: [
                props?.absolute ? StyleSheet.absoluteFill : props?.style,
                props?.wide && { width },
                props?.tall && { height },
                {
                    backgroundColor: isLight ? preset.lightSurface : preset.darkSurface,
                    overflow: "hidden",
                },
            ],
            children,
        });
    }

    cleanup(
        finders.getModules(
            withProps("getGradientThemeMetadata"),
            (mod: any) => {
                cleanup(
                    instead(mod, "getGradientThemeMetadata", function (this: any, args: any[], orig: any) {
                        const result = Reflect.apply(orig, this, args);
                        const settings = args?.[1]?.customThemeSettings;
                        const dimming = settings && ownGradientSettings.get(settings);
                        if (result && dimming !== undefined) {
                            ownGradients.set(result, dimming);
                        }
                        return result;
                    })
                );
            },
            { cached: true }
        ),
        finders.getModules(
            withProps("useCustomThemeDisplaySettings"),
            (mod: any) => {
                cleanup(
                    instead(mod, "useCustomThemeDisplaySettings", (args: any[], orig: any) => {
                        useLiveRefresh();
                        const existing = orig(...args);
                        if (existing) return existing;
                        return backgroundDisplaySettings();
                    })
                );
            },
            { cached: true }
        ),
        finders.getModules(
            withProps("useIsClientThemeOrCustomThemeActive", "useActiveThemeType"),
            (mod: any) => {
                cleanup(
                    instead(mod, "useIsClientThemeOrCustomThemeActive", (args: any[], orig: any) => {
                        useLiveRefresh();
                        const active = orig(...args);
                        return active || getConfig().enabled;
                    })
                );
            },
            { cached: true }
        ),
        finders.getModules(
            withProps("CustomThemedGradient", "validateColors"),
            (mod: any) => {
                cleanup(
                    instead(mod, "default", (args: any[], Original: any) => {
                        const [props] = args;
                        if (!getConfig().enabled || props?.gradientOverride != null) {
                            return jsx(Original, props);
                        }
                        return jsx(LiquidGlassGradientCanvas, props);
                    })
                );
            },
            { cached: true }
        )
    );
}

// Targeted JSX container styling: adds specular Liquid Glass rims to Design surfaces without touching generic Views
function patchLiquidGlassComponents(cleanup: (fn: (() => void) | undefined) => void): void {
    const jsxRuntime = valenced.react.ReactJSXRuntime;
    const { before } = valenced.patcher;
    if (!before || !jsxRuntime) return;

    const handleElement = (args: any[]) => {
        const cfg = getConfig();
        if (!cfg.enabled || !cfg.glassSurfaces) return args;

        const Design = valenced.discord.design?.Design;
        if (!Design) return args;

        const type = args[0];
        const props = args[1];
        if (!props || typeof props !== "object") return args;

        const isLight = currentTheme() === "light";
        const preset = PRESETS[cfg.preset];
        const rimColor = hexWithAlpha(isLight ? "#ffffff" : "#e6f2ff", cfg.rimIntensity);
        const specularColor = hexWithAlpha("#ffffff", Math.min(0.9, cfg.rimIntensity * 2.2));
        const radius = cfg.cornerRadius;

        // Grouped rows get a translucent fill only (no border/radius overrides,
        // which used to break Discord's shared row layout).
        if (
            (Design.TableRowGroup && type === Design.TableRowGroup) ||
            (Design.Card && type === Design.Card)
        ) {
            const glassFill = hexWithAlpha(
                isLight ? preset.lightCard : preset.darkCard,
                Math.min(0.55, 0.05 + cfg.glassOpacity * 0.38)
            );
            args[1] = {
                ...props,
                style: [props.style, { backgroundColor: glassFill, borderCurve: "continuous" }],
            };
        } else if (type === Design.ActionSheet || type === Design.BottomSheet) {
            const sheetFill = hexWithAlpha(
                isLight ? preset.lightFloating : preset.darkFloating,
                Math.min(0.82, 0.2 + cfg.glassOpacity * 0.6)
            );
            args[1] = {
                ...props,
                showGradient: true,
                borderGradient: preset.borderGradient,
                backdropOpacity: 0.55,
                backgroundStyles: [
                    props.backgroundStyles,
                    {
                        backgroundColor: sheetFill,
                        borderTopLeftRadius: Math.min(30, radius + 4),
                        borderTopRightRadius: Math.min(30, radius + 4),
                        borderCurve: "continuous",
                        borderTopWidth: 1,
                        borderLeftWidth: 1,
                        borderRightWidth: 1,
                        borderColor: rimColor,
                    },
                ],
            };
        } else if (type === Design.TextInput || type === Design.TextField) {
            const inputFill = hexWithAlpha(
                isLight ? preset.lightFloating : preset.darkFloating,
                Math.min(0.7, 0.16 + cfg.glassOpacity * 0.6)
            );
            args[1] = {
                ...props,
                style: [
                    props.style,
                    {
                        backgroundColor: inputFill,
                        borderRadius: Math.max(14, radius - 4),
                        borderCurve: "continuous",
                        borderWidth: 1,
                        borderColor: rimColor,
                        borderTopColor: specularColor,
                    },
                ],
            };
        } else if (type === Design.FloatingActionButton) {
            args[1] = {
                ...props,
                style: [
                    props.style,
                    {
                        borderWidth: 1,
                        borderColor: rimColor,
                        borderCurve: "continuous",
                    },
                ],
            };
        }

        return args;
    };

    cleanup(
        before(jsxRuntime, "jsx", handleElement),
        before(jsxRuntime, "jsxs", handleElement)
    );
}

function updateAndRefresh(
    storage: StorageLike,
    patch: Partial<LiquidGlassConfig>
): void {
    runtimeConfig = normalizeConfig({ ...getConfig(), ...patch });
    applyRawColors(runtimeConfig);
    storage.set?.(patch);
    refreshThemedComponents();
}

function SettingsComponent({ api: { jsonStorage: storage } }: { api: { jsonStorage: StorageLike } }) {
    const { jsx, jsxs } = valenced.react.ReactJSXRuntime;
    const Page = valenced.components.Page?.default ?? valenced.components.Page;
    const TableRowAssetIcon =
        valenced.components.TableRowAssetIcon?.default ?? valenced.components.TableRowAssetIcon;
    const {
        Button,
        Slider,
        Stack,
        TableRadioGroup,
        TableRadioRow,
        TableRowGroup,
        TableSwitchRow,
        TextInput,
    } = valenced.discord.design.Design;
    const { ScrollView, TurboModuleRegistry } = valenced.react.ReactNative;

    const read = <K extends keyof LiquidGlassConfig>(key: K): LiquidGlassConfig[K] => {
        try {
            const selected = storage.use?.(x => x && key in x);
            if (selected && key in selected) return selected[key] as LiquidGlassConfig[K];
        } catch {
            // Fallback to normalized config
        }
        return getConfig()[key];
    };

    const enabled = read("enabled");
    const preset = read("preset");
    const blurRadius = read("blurRadius");
    const glassOpacity = read("glassOpacity");
    const rimIntensity = read("rimIntensity");
    const backgroundDim = read("backgroundDim");
    const cornerRadius = read("cornerRadius");
    const glassSurfaces = read("glassSurfaces");
    const refractiveSheen = read("refractiveSheen");
    const batterySaver = read("batterySaver");
    const wallpaperMode = read("wallpaperMode");
    const customWallpaperUrl = read("customWallpaperUrl");

    const setField = (patch: Partial<LiquidGlassConfig>) => updateAndRefresh(storage, patch);

    const pickGalleryWallpaper = async () => {
        try {
            const picker = TurboModuleRegistry?.get?.("RNCImageCropPicker");
            if (!picker?.openPicker) {
                valenced.discord.actions?.ToastActionCreators?.open?.("LG_NO_PICKER", {
                    variant: "failure",
                    text: "Gallery picker unavailable. Paste an image URL below instead.",
                });
                return;
            }
            const picked = await picker.openPicker({
                mediaType: "photo",
                multiple: false,
                cropping: false,
                compressImageQuality: 1,
                forceJpg: false,
            });
            if (picked?.path) {
                const uri = picked.path.startsWith("file://") || picked.path.startsWith("content://")
                    ? picked.path
                    : `file://${picked.path}`;
                setField({ wallpaperMode: "url", customWallpaperUrl: uri });
            }
        } catch (err: any) {
            if (err?.code === "E_PICKER_CANCELLED") return;
            valenced.discord.actions?.ToastActionCreators?.open?.("LG_PICK_ERR", {
                variant: "failure",
                text: "Could not read selected image.",
            });
        }
    };

    const body = jsxs(Stack, {
        spacing: 20,
        children: [
            jsxs(TableRowGroup, {
                title: "Liquid Glass Engine (Android 10+)",
                children: [
                    jsx(TableSwitchRow, {
                        icon: TableRowAssetIcon
                            ? jsx(TableRowAssetIcon, { name: "PaintPaletteIcon" })
                            : undefined,
                        label: "Enable Liquid Glass",
                        subLabel:
                            "Activates frosted translucent surfaces, refractive backdrop blur, and specular glass rims.",
                        value: enabled,
                        onValueChange: (val: boolean) => setField({ enabled: val }),
                    }),
                    jsx(TableSwitchRow, {
                        icon: TableRowAssetIcon
                            ? jsx(TableRowAssetIcon, { name: "SparklesIcon" })
                            : undefined,
                        label: "Specular Glass Rims & Cards",
                        subLabel:
                            "Adds frosted 1px white-ice borders and rounded squircle geometry to cards, sheets, and inputs.",
                        value: glassSurfaces,
                        onValueChange: (val: boolean) => setField({ glassSurfaces: val }),
                    }),
                    jsx(TableSwitchRow, {
                        icon: TableRowAssetIcon
                            ? jsx(TableRowAssetIcon, { name: "EyeIcon" })
                            : undefined,
                        label: "Refractive Light Caustics",
                        subLabel:
                            "Overlays soft optical corner glow layers behind frosted Discord panels.",
                        value: refractiveSheen,
                        onValueChange: (val: boolean) => setField({ refractiveSheen: val }),
                    }),
                    jsx(TableSwitchRow, {
                        icon: TableRowAssetIcon
                            ? jsx(TableRowAssetIcon, { name: "BatteryIcon" })
                            : undefined,
                        label: "Battery Saver",
                        subLabel:
                            "Static low-blur backdrop and no caustic layers, so the glass costs almost nothing on battery.",
                        value: batterySaver,
                        onValueChange: (val: boolean) => setField({ batterySaver: val }),
                    }),
                ],
            }),
            jsxs(TableRadioGroup, {
                title: "Glass Preset",
                value: preset,
                onChange: (next: GlassPresetId) => setField({ preset: next }),
                children: (Object.values(PRESETS) as GlassPreset[]).map(item =>
                    jsx(
                        TableRadioRow,
                        {
                            label: item.name,
                            subLabel: item.subtitle,
                            value: item.id,
                        },
                        item.id
                    )
                ),
            }),
            jsxs(Stack, {
                spacing: 14,
                children: [
                    Slider
                        ? jsx(Slider, {
                              accessibilityLabel: "Backdrop Blur",
                              minValue: 0,
                              maxValue: 40,
                              step: 2,
                              value: blurRadius,
                              formatValue: (v: number) => `Blur: ${Math.round(v)}px`,
                              onChange: (v: number) => setField({ blurRadius: Math.round(v) }),
                          })
                        : null,
                    Slider
                        ? jsx(Slider, {
                              accessibilityLabel: "Glass Tint Opacity",
                              minValue: 20,
                              maxValue: 85,
                              step: 2,
                              value: Math.round(glassOpacity * 100),
                              formatValue: (v: number) => `Frost Tint: ${Math.round(v)}%`,
                              onChange: (v: number) => setField({ glassOpacity: v / 100 }),
                          })
                        : null,
                    Slider
                        ? jsx(Slider, {
                              accessibilityLabel: "Rim Highlight",
                              minValue: 5,
                              maxValue: 50,
                              step: 2,
                              value: Math.round(rimIntensity * 100),
                              formatValue: (v: number) => `Rim Glow: ${Math.round(v)}%`,
                              onChange: (v: number) => setField({ rimIntensity: v / 100 }),
                          })
                        : null,
                    Slider
                        ? jsx(Slider, {
                              accessibilityLabel: "Corner Roundness",
                              minValue: 10,
                              maxValue: 30,
                              step: 2,
                              value: cornerRadius,
                              formatValue: (v: number) => `Radius: ${Math.round(v)}dp`,
                              onChange: (v: number) => setField({ cornerRadius: Math.round(v) }),
                          })
                        : null,
                    Slider
                        ? jsx(Slider, {
                              accessibilityLabel: "Background Dimming",
                              minValue: 0,
                              maxValue: 80,
                              step: 5,
                              value: Math.round(backgroundDim * 100),
                              formatValue: (v: number) => `Backdrop Dim: ${Math.round(v)}%`,
                              onChange: (v: number) => setField({ backgroundDim: v / 100 }),
                          })
                        : null,
                ],
            }),
            jsxs(Stack, {
                spacing: 12,
                children: [
                    jsx(TextInput, {
                        label: "Custom Wallpaper URL (optional)",
                        placeholder: "https://... (leave empty for built-in liquid aurora)",
                        defaultValue: wallpaperMode === "url" ? customWallpaperUrl : "",
                        onChange: (val: string) => {
                            const trimmed = val.trim();
                            if (!trimmed) {
                                setField({ wallpaperMode: "procedural", customWallpaperUrl: "" });
                            } else if (/^(?:https?:\/\/|file:\/\/|content:\/\/)/i.test(trimmed)) {
                                setField({ wallpaperMode: "url", customWallpaperUrl: trimmed });
                            }
                        },
                    }),
                    jsxs(Stack, {
                        direction: "horizontal",
                        spacing: 10,
                        children: [
                            jsx(Button, {
                                grow: true,
                                variant: "secondary",
                                size: "sm",
                                text: "Pick from Gallery",
                                onPress: () => {
                                    void pickGalleryWallpaper();
                                },
                            }),
                            jsx(Button, {
                                grow: true,
                                variant: "secondary",
                                size: "sm",
                                text: "Reset Defaults",
                                onPress: () => setField({ ...DEFAULT_CONFIG }),
                            }),
                        ],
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

let preInitPatchedContext = false;

export default plugin({
    jsonStorage: {
        load: true,
        default: DEFAULT_CONFIG,
    },
    preInit({
        cleanup,
        plugin: self,
    }: {
        cleanup: (...fns: Array<(() => void) | undefined>) => void;
        plugin: { startedLate?: boolean };
    }) {
        if (self?.startedLate) return;
        preInitPatchedContext = true;
        patchThemeContext(cleanup);
    },
    start({
        cleanup,
        jsonStorage,
        plugin: self,
    }: {
        cleanup: (...fns: Array<(() => void) | undefined>) => void;
        jsonStorage: StorageLike;
        plugin: { startedLate?: boolean; requireReload?: () => void };
    }) {
        runtimeStorage = jsonStorage;
        runtimeConfig = normalizeConfig(jsonStorage.cache);

        patchColorTokens(cleanup);
        patchBackgrounds(cleanup, Boolean(self?.startedLate || !preInitPatchedContext));
        patchLiquidGlassComponents(cleanup);

        jsonStorage
            .get?.()
            .then(saved => {
                if (!saved) return;
                runtimeConfig = normalizeConfig(saved);
                applyRawColors(runtimeConfig);
                refreshThemedComponents();
            })
            .catch(() => {});

        if (self?.startedLate && !preInitPatchedContext) {
            self.requireReload?.();
        }

        refreshThemedComponents();
    },
    stop() {
        preInitPatchedContext = false;
        restoreRawColors();
        cachedDisplaySettings = undefined;
        runtimeStorage = null;
        refreshThemedComponents();
    },
    SettingsComponent,
});
