export type GlassPresetId =
  | "obsidian"
  | "crystal"
  | "prism"
  | "emerald"
  | "amber"
  | "onyx"
  | "midnight";
export type WallpaperMode = "procedural" | "url";

export interface LiquidGlassSettings {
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
  wallpaperMode: WallpaperMode;
  customWallpaperUrl: string;
}

export interface GlassOrbSpec {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  rgb: [number, number, number];
  strength: number;
}

export interface GlassPreset {
  id: GlassPresetId;
  name: string;
  arName: string;
  subtitle: string;
  arSubtitle: string;
  baseRgb: [number, number, number];
  orbs: GlassOrbSpec[];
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

export const LIQUIDGLASS_PLUGIN_ID = "com.miroshiko.liquidglass";
export const LIQUIDGLASS_VERSION = "1.0.3";
export const LIVE_REPO_INDEX_URL =
  "https://raw.githubusercontent.com/MIROSHIKO/OBZIRO-s-plugins/gh-pages/index.json";
export const DEFAULT_GITHUB_REPO = "https://github.com/MIROSHIKO/OBZIRO-s-plugins";

export const DEFAULT_GLASS_SETTINGS: LiquidGlassSettings = {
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

export const GLASS_PRESETS: Record<GlassPresetId, GlassPreset> = {
  obsidian: {
    id: "obsidian",
    name: "Obsidian Frost",
    arName: "أوبسيديان متجمد",
    subtitle: "Deep abyssal glass with sapphire & ice-cyan refraction",
    arSubtitle: "زجاج داكن عميق مع انكسار أزرق ثلجي وسماوي",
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
    arName: "كريستال جليدي",
    subtitle: "Clear optical frost with crisp cool-silver highlights",
    arSubtitle: "زجاج بلوري نقي بإضاءة فضية باردة وواضحة",
    baseRgb: [13, 20, 34],
    orbs: [
      { cx: 0.25, cy: 0.14, rx: 0.65, ry: 0.36, rgb: [158, 214, 255], strength: 0.68 },
      { cx: 0.78, cy: 0.54, rx: 0.54, ry: 0.4, rgb: [96, 165, 250], strength: 0.62 },
      { cx: 0.24, cy: 0.88, rx: 0.6, ry: 0.34, rgb: [199, 224, 255], strength: 0.46 },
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
    arName: "موشور قزحي",
    subtitle: "Liquid violet, cyan & subtle rose-aurora dispersion",
    arSubtitle: "تشتت ضوئي بنفسجي وسماوي بلمسة شفق وردية",
    baseRgb: [11, 8, 24],
    orbs: [
      { cx: 0.16, cy: 0.2, rx: 0.55, ry: 0.34, rgb: [56, 189, 248], strength: 0.66 },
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
    arName: "يشم بحري",
    subtitle: "Deep oceanic glass with aqua & seafoam refraction",
    arSubtitle: "زجاج محيطي هادئ بانعكاس فيروزي وزبد بحري",
    baseRgb: [5, 18, 18],
    orbs: [
      { cx: 0.22, cy: 0.18, rx: 0.58, ry: 0.34, rgb: [45, 212, 191], strength: 0.68 },
      { cx: 0.82, cy: 0.48, rx: 0.54, ry: 0.36, rgb: [56, 189, 248], strength: 0.54 },
      { cx: 0.3, cy: 0.85, rx: 0.6, ry: 0.36, rgb: [16, 185, 129], strength: 0.58 },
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
    arName: "كهرمان مدخّن",
    subtitle: "Warm smoked obsidian glass with champagne rim glow",
    arSubtitle: "زجاج مدخّن دافئ بحواف ذهبية ناعمة",
    baseRgb: [16, 11, 10],
    orbs: [
      { cx: 0.2, cy: 0.18, rx: 0.56, ry: 0.36, rgb: [245, 158, 11], strength: 0.64 },
      { cx: 0.82, cy: 0.46, rx: 0.52, ry: 0.36, rgb: [251, 113, 133], strength: 0.52 },
      { cx: 0.36, cy: 0.84, rx: 0.6, ry: 0.34, rgb: [253, 224, 138], strength: 0.44 },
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
    arName: "أونيكس نوار",
    subtitle: "Pitch-black glass with champagne-gold luxury refraction",
    arSubtitle: "زجاج أسود فاحم بانكسار ذهبي شمبانيا فخم",
    baseRgb: [6, 6, 8],
    orbs: [
      { cx: 0.2, cy: 0.16, rx: 0.55, ry: 0.34, rgb: [212, 175, 110], strength: 0.5 },
      { cx: 0.82, cy: 0.5, rx: 0.5, ry: 0.36, rgb: [120, 90, 45], strength: 0.4 },
      { cx: 0.4, cy: 0.86, rx: 0.6, ry: 0.34, rgb: [72, 72, 82], strength: 0.35 },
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
    arName: "ميدنايت رويال",
    subtitle: "Deep royal navy with silver and sapphire highlights",
    arSubtitle: "كحلي ملكي غامق بلمعات فضية وسابفير",
    baseRgb: [5, 7, 14],
    orbs: [
      { cx: 0.18, cy: 0.18, rx: 0.56, ry: 0.34, rgb: [60, 90, 200], strength: 0.55 },
      { cx: 0.84, cy: 0.46, rx: 0.52, ry: 0.36, rgb: [180, 190, 210], strength: 0.35 },
      { cx: 0.34, cy: 0.86, rx: 0.6, ry: 0.36, rgb: [40, 60, 140], strength: 0.45 },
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

export function clampNumber(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function sanitizeGlassSettings(
  raw?: Partial<LiquidGlassSettings>
): LiquidGlassSettings {
  const src = { ...DEFAULT_GLASS_SETTINGS, ...(raw ?? {}) };
  const preset: GlassPresetId =
    src.preset && src.preset in GLASS_PRESETS ? src.preset : "obsidian";
  const customUrl =
    typeof src.customWallpaperUrl === "string" ? src.customWallpaperUrl.trim() : "";

  return {
    enabled: src.enabled !== false,
    preset,
    blurRadius: Math.round(clampNumber(Number(src.blurRadius ?? 24), 0, 40)),
    glassOpacity: Number(clampNumber(Number(src.glassOpacity ?? 0.48), 0.18, 0.85).toFixed(2)),
    rimIntensity: Number(clampNumber(Number(src.rimIntensity ?? 0.24), 0.04, 0.55).toFixed(2)),
    backgroundDim: Number(clampNumber(Number(src.backgroundDim ?? 0.15), 0, 0.8).toFixed(2)),
    cornerRadius: Math.round(clampNumber(Number(src.cornerRadius ?? 22), 8, 30)),
    glassSurfaces: src.glassSurfaces !== false,
    refractiveSheen: src.refractiveSheen !== false,
    batterySaver: src.batterySaver === true,
    wallpaperMode: src.wallpaperMode === "url" && customUrl.length > 0 ? "url" : "procedural",
    customWallpaperUrl: customUrl,
  };
}

export function isValidWallpaperUri(url: string): boolean {
  return /^(?:https?:\/\/|file:\/\/|content:\/\/|data:image\/)/i.test(url.trim());
}

export function hexToRgba(hex6: string, alpha: number): string {
  const clean = hex6.replace("#", "").slice(0, 6);
  const r = Number.parseInt(clean.slice(0, 2), 16) || 0;
  const g = Number.parseInt(clean.slice(2, 4), 16) || 0;
  const b = Number.parseInt(clean.slice(4, 6), 16) || 0;
  return `rgba(${r}, ${g}, ${b}, ${clampNumber(alpha, 0, 1).toFixed(3)})`;
}

export interface ComputedGlassTokens {
  backdropColor: string;
  chatSurface: string;
  primarySurface: string;
  cardFill: string;
  floatingFill: string;
  sheetFill: string;
  inputFill: string;
  rimColor: string;
  strongRimColor: string;
  textNormal: string;
  textMuted: string;
  accentHex: string;
  borderGradient: [string, string];
  causticTop: string;
  causticBottom: string;
}

export function computeGlassPreviewTokens(
  settings: LiquidGlassSettings,
  isLight: boolean
): ComputedGlassTokens {
  const preset = GLASS_PRESETS[settings.preset];
  if (!settings.enabled) {
    return {
      backdropColor: isLight ? "#ffffff" : "#111214",
      chatSurface: isLight ? "#ffffff" : "#1a1d24",
      primarySurface: isLight ? "#f2f3f5" : "#14161c",
      cardFill: isLight ? "#f8f9fa" : "#1e212b",
      floatingFill: isLight ? "#ffffff" : "#232732",
      sheetFill: isLight ? "#ffffff" : "#1c1f29",
      inputFill: isLight ? "#ebedef" : "#262a36",
      rimColor: isLight ? "rgba(15, 23, 42, 0.08)" : "rgba(255, 255, 255, 0.06)",
      strongRimColor: isLight ? "rgba(15, 23, 42, 0.14)" : "rgba(255, 255, 255, 0.12)",
      textNormal: isLight ? "#0b1220" : "#f2f3f5",
      textMuted: isLight ? "#475569" : "#949ba4",
      accentHex: "#5865f2",
      borderGradient: ["#5865f2", "#5865f2"],
      causticTop: "transparent",
      causticBottom: "transparent",
    };
  }

  const surfaceBase = isLight ? preset.lightSurface : preset.darkSurface;
  const cardBase = isLight ? preset.lightCard : preset.darkCard;
  const floatingBase = isLight ? preset.lightFloating : preset.darkFloating;
  const rimBase = isLight ? "#ffffff" : "#e6f2ff";

  return {
    backdropColor: surfaceBase,
    chatSurface: hexToRgba(surfaceBase, Math.max(0.1, settings.glassOpacity * 0.6)),
    primarySurface: hexToRgba(cardBase, 0.12 + settings.glassOpacity * 0.55),
    cardFill: hexToRgba(cardBase, Math.min(0.66, 0.12 + settings.glassOpacity * 0.6)),
    floatingFill: hexToRgba(floatingBase, Math.min(0.72, 0.14 + settings.glassOpacity * 0.6)),
    sheetFill: hexToRgba(floatingBase, Math.min(0.82, 0.2 + settings.glassOpacity * 0.6)),
    inputFill: hexToRgba(floatingBase, Math.min(0.7, 0.16 + settings.glassOpacity * 0.6)),
    rimColor: hexToRgba(rimBase, settings.rimIntensity),
    strongRimColor: hexToRgba(rimBase, Math.min(0.65, settings.rimIntensity * 1.4)),
    textNormal: isLight ? "#0b1220" : "#f4f8ff",
    textMuted: isLight ? "#334155" : "#b8c6de",
    accentHex: preset.accentHex,
    borderGradient: preset.borderGradient,
    causticTop: preset.causticTop,
    causticBottom: preset.causticBottom,
  };
}

let cachedCrcTable: Uint32Array | null = null;
const proceduralUriCache = new Map<string, string>();

function getCrcTable(): Uint32Array {
  if (cachedCrcTable) return cachedCrcTable;
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[i] = c >>> 0;
  }
  cachedCrcTable = table;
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
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)), false);
  return out;
}

export function createProceduralBackdropDataUri(
  presetId: GlassPresetId,
  isLight: boolean
): string {
  const key = `${presetId}:${isLight ? "L" : "D"}`;
  const existing = proceduralUriCache.get(key);
  if (existing) return existing;

  const preset = GLASS_PRESETS[presetId];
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
    raw[rowOffset] = 0;

    for (let x = 0; x < w; x++) {
      const nx = x / (w - 1);
      let r = baseR + (isLight ? -12 * ny : 10 * (1 - ny));
      let g = baseG + (isLight ? -8 * ny : 12 * (1 - ny));
      let b = baseB + (isLight ? 4 * (1 - nx) : 18 * (1 - ny));

      for (const orb of preset.orbs) {
        const dx = (nx - orb.cx) / orb.rx;
        const dy = (ny - orb.cy) / orb.ry;
        const weight = Math.exp(-(dx * dx + dy * dy) * 1.9) * orb.strength * (isLight ? 0.5 : 1.05);
        r += (orb.rgb[0] - r) * weight;
        g += (orb.rgb[1] - g) * weight;
        b += (orb.rgb[2] - b) * weight;
      }

      const diag = Math.exp(-Math.pow((nx * 0.7 + ny * 0.65 - 0.62) * 4.4, 2)) * (isLight ? 0.26 : 0.22);
      r += (255 - r) * diag;
      g += (255 - g) * diag;
      b += (255 - b) * diag;

      const px = rowOffset + 1 + x * 4;
      raw[px] = Math.round(clampNumber(r, 0, 255));
      raw[px + 1] = Math.round(clampNumber(g, 0, 255));
      raw[px + 2] = Math.round(clampNumber(b, 0, 255));
      raw[px + 3] = 255;
    }
  }

  const zlibStream = new Uint8Array(2 + 5 + raw.length + 4);
  zlibStream[0] = 0x78;
  zlibStream[1] = 0x01;
  zlibStream[2] = 0x01;
  zlibStream[3] = raw.length & 0xff;
  zlibStream[4] = (raw.length >>> 8) & 0xff;
  const nlen = ~raw.length & 0xffff;
  zlibStream[5] = nlen & 0xff;
  zlibStream[6] = (nlen >>> 8) & 0xff;
  zlibStream.set(raw, 7);
  new DataView(zlibStream.buffer).setUint32(7 + raw.length, adler32(raw), false);

  const ihdrData = new Uint8Array(13);
  const ihdrView = new DataView(ihdrData.buffer);
  ihdrView.setUint32(0, w, false);
  ihdrView.setUint32(4, h, false);
  ihdrData[8] = 8;
  ihdrData[9] = 6;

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
  proceduralUriCache.set(key, uri);
  return uri;
}

export function generateLiquidGlassSettingsJson(settings: LiquidGlassSettings): string {
  return JSON.stringify(
    {
      plugin: LIQUIDGLASS_PLUGIN_ID,
      version: LIQUIDGLASS_VERSION,
      minAndroid: "Android 10 (API 29+)",
      config: settings,
    },
    null,
    2
  );
}
