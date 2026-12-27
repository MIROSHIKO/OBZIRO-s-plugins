import test from "node:test";
import assert from "node:assert/strict";
import zlib from "node:zlib";
import {
  DEFAULT_GLASS_SETTINGS,
  GLASS_PRESETS,
  LIQUIDGLASS_PLUGIN_ID,
  LIVE_REPO_INDEX_URL,
  computeGlassPreviewTokens,
  createProceduralBackdropDataUri,
  generateLiquidGlassSettingsJson,
  isValidWallpaperUri,
  sanitizeGlassSettings,
} from "./liquidGlassCore";

test("sanitizeGlassSettings clamps sliders and validates presets safely", () => {
  const sanitized = sanitizeGlassSettings({
    preset: "unknown" as any,
    blurRadius: 120,
    glassOpacity: 0.05,
    rimIntensity: 0.99,
    cornerRadius: 4,
    wallpaperMode: "url",
    customWallpaperUrl: "   ",
  });

  assert.equal(sanitized.preset, "obsidian");
  assert.equal(sanitized.blurRadius, 40);
  assert.equal(sanitized.glassOpacity, 0.18);
  assert.equal(sanitized.rimIntensity, 0.55);
  assert.equal(sanitized.cornerRadius, 8);
  assert.equal(sanitized.wallpaperMode, "procedural");
});

test("computeGlassPreviewTokens produces translucent frosted fills when enabled and neutral surfaces when disabled", () => {
  const darkTokens = computeGlassPreviewTokens(DEFAULT_GLASS_SETTINGS, false);
  const lightTokens = computeGlassPreviewTokens(DEFAULT_GLASS_SETTINGS, true);
  assert.ok(darkTokens.chatSurface.startsWith("rgba("));
  assert.ok(darkTokens.rimColor.startsWith("rgba(230, 242, 255,"));
  assert.equal(darkTokens.textNormal, "#f4f8ff");
  assert.equal(lightTokens.textNormal, "#0b1220");

  const disabled = computeGlassPreviewTokens(
    { ...DEFAULT_GLASS_SETTINGS, enabled: false },
    false
  );
  assert.equal(disabled.backdropColor, "#111214");
  assert.equal(disabled.accentHex, "#5865f2");
});

test("createProceduralBackdropDataUri emits valid CRC32 & zlib-inflatable 32x56 RGBA PNGs for all presets", () => {
  for (const presetId of Object.keys(GLASS_PRESETS) as Array<keyof typeof GLASS_PRESETS>) {
    for (const isLight of [false, true]) {
      const uri = createProceduralBackdropDataUri(presetId, isLight);
      assert.ok(uri.startsWith("data:image/png;base64,"));
      const buf = Buffer.from(uri.replace("data:image/png;base64,", ""), "base64");
      assert.deepEqual([...buf.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);

      let offset = 8;
      const idats: Buffer[] = [];
      while (offset < buf.length) {
        const len = buf.readUInt32BE(offset);
        const type = buf.subarray(offset + 4, offset + 8).toString("ascii");
        const data = buf.subarray(offset + 8, offset + 8 + len);
        const crc = buf.readUInt32BE(offset + 8 + len);
        assert.equal(zlib.crc32(buf.subarray(offset + 4, offset + 8 + len)) >>> 0, crc >>> 0);
        if (type === "IDAT") idats.push(data);
        offset += 12 + len;
      }

      const raw = zlib.inflateSync(Buffer.concat(idats));
      assert.equal(raw.length, (32 * 4 + 1) * 56);
    }
  }
});

test("wallpaper validation and JSON preset export stay accurate", () => {
  assert.equal(isValidWallpaperUri("https://example.com/wall.jpg"), true);
  assert.equal(isValidWallpaperUri("content://media/external/images/1"), true);
  assert.equal(isValidWallpaperUri("javascript:alert(1)"), false);

  const exported = JSON.parse(generateLiquidGlassSettingsJson(DEFAULT_GLASS_SETTINGS));
  assert.equal(exported.plugin, LIQUIDGLASS_PLUGIN_ID);
  assert.equal(exported.minAndroid, "Android 10 (API 29+)");
  assert.ok(LIVE_REPO_INDEX_URL.endsWith("/gh-pages/index.json"));
});
