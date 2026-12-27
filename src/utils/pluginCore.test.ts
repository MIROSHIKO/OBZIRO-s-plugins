import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_SETTINGS,
  applySilentEdit,
  buildLoggerEvent,
  computeWipeDelay,
  describeMarkdownAppearance,
  generatePluginIndexTsx,
  generatePluginMenuTsx,
  generateRepoManifestJson,
  generateRepoReadmeMd,
  generateSettingsJson,
  getEligibleBulkIds,
  parseGithubRepoInput,
  sanitizeSettings,
  validatePlaceholder,
  type SimMessage,
} from "./pluginCore";

const sampleMessages: SimMessage[] = [
  {
    id: "m1",
    author: "طارق",
    handle: "tariq",
    avatarColor: "#334155",
    avatarInitials: "ط",
    isOwn: false,
    content: "أهلاً يا شباب، جاهزين للجيم؟",
    originalContent: "أهلاً يا شباب، جاهزين للجيم؟",
    timestamp: "10:12:04",
    edited: false,
    phase: "idle",
  },
  {
    id: "m2",
    author: "أنت",
    handle: "me",
    avatarColor: "#5865f2",
    avatarInitials: "أ",
    isOwn: true,
    content: "رسالة مثبتة مهمة",
    originalContent: "رسالة مثبتة مهمة",
    timestamp: "10:12:40",
    edited: false,
    pinned: true,
    phase: "idle",
  },
  {
    id: "m3",
    author: "أنت",
    handle: "me",
    avatarColor: "#5865f2",
    avatarInitials: "أ",
    isOwn: true,
    content: "نسيت أقفل الشير قبل شوية",
    originalContent: "نسيت أقفل الشير قبل شوية",
    timestamp: "10:13:02",
    edited: false,
    phase: "idle",
  },
  {
    id: "m4",
    author: "أنت",
    handle: "me",
    avatarColor: "#5865f2",
    avatarInitials: "أ",
    isOwn: true,
    content: "كود الغرفة الخاص هو 4829",
    originalContent: "كود الغرفة الخاص هو 4829",
    timestamp: "10:13:15",
    edited: false,
    phase: "idle",
  },
];

test("validatePlaceholder accepts default ** ** and ZWSP, rejects empty and plain spaces", () => {
  assert.equal(validatePlaceholder("** **").valid, true);
  assert.equal(validatePlaceholder("\u200b").valid, true);
  assert.equal(validatePlaceholder(".").valid, true);
  assert.equal(validatePlaceholder("").valid, false);
  assert.equal(validatePlaceholder("   ").valid, false);
  assert.equal(validatePlaceholder("x".repeat(120)).valid, false);
});

test("computeWipeDelay applies jitter only when enabled", () => {
  assert.equal(computeWipeDelay(450, false, 200, 0.9), 450);
  assert.equal(computeWipeDelay(450, true, 200, 0.5), 550);
  assert.equal(computeWipeDelay(20, false, 0, 0), 80);
});

test("describeMarkdownAppearance detects blank markdown placeholders", () => {
  assert.equal(describeMarkdownAppearance("** **").isBlank, true);
  assert.equal(describeMarkdownAppearance("\u200b").isBlank, true);
  assert.equal(describeMarkdownAppearance("...").isBlank, false);
});

test("getEligibleBulkIds returns only own unpinned idle messages newest-first", () => {
  const skipped = getEligibleBulkIds(sampleMessages, 5, true);
  assert.deepEqual(skipped, ["m4", "m3"]);

  const includePinned = getEligibleBulkIds(sampleMessages, 5, false);
  assert.deepEqual(includePinned, ["m4", "m3", "m2"]);

  const limited = getEligibleBulkIds(sampleMessages, 1, true);
  assert.deepEqual(limited, ["m4"]);
});

test("overwrite vs cache logger modes record deleted content accurately", () => {
  const edited = applySilentEdit(sampleMessages[3], "** **", "deleting", 450);
  assert.equal(edited.content, "** **");
  assert.equal(edited.originalContent, "كود الغرفة الخاص هو 4829");
  assert.equal(edited.edited, true);

  const overwriteDelete = buildLoggerEvent("DELETE", edited, "overwrite", "10:13:16");
  assert.equal(overwriteDelete.content, "** **");
  assert.equal(overwriteDelete.originalExposed, false);

  const cacheDelete = buildLoggerEvent("DELETE", edited, "cache", "10:13:16");
  assert.equal(cacheDelete.content, "كود الغرفة الخاص هو 4829");
  assert.equal(cacheDelete.originalExposed, true);

  const directDelete = buildLoggerEvent("DELETE", sampleMessages[3], "overwrite", "10:13:16");
  assert.equal(directDelete.originalExposed, true);
});

test("code generators reflect custom user settings cleanly and include safety hardening", () => {
  const custom = sanitizeSettings({
    placeholder: "·",
    delayMs: 900,
    doublePass: true,
    hotkey: "Alt+D",
    menuAccent: "emerald",
  });

  const indexTsx = generatePluginIndexTsx(custom);
  assert.ok(indexTsx.includes('default: "·"'));
  assert.ok(indexTsx.includes("default: 900"));
  assert.ok(indexTsx.includes("default: true"));
  assert.ok(indexTsx.includes('"Alt+D"'));
  assert.ok(indexTsx.includes('value: "emerald", default: true'));
  // Hardened safety invariants
  assert.ok(indexTsx.includes("retry_after"));
  assert.ok(indexTsx.includes("isEditableUserMessage"));
  assert.ok(indexTsx.includes("cancelBulkWipe()"));
  assert.ok(indexTsx.includes("MIN_SAFE_DELAY_MS = 250"));
  assert.ok(indexTsx.includes("MIN_SAFE_BULK_GAP_MS = 1000"));
  assert.equal(indexTsx.includes("fetch("), false);

  const menuTsx = generatePluginMenuTsx(custom);
  assert.ok(menuTsx.includes("#16a34a"));
  assert.ok(menuTsx.includes("cancelBulkWipe"));

  const json = JSON.parse(generateSettingsJson(custom));
  assert.equal(json.config.placeholder, "·");
  assert.equal(json.config.delayMs, 900);
  assert.equal(json.config.doublePass, true);
});

test("sanitizeSettings falls back safely for invalid placeholder", () => {
  const sanitized = sanitizeSettings({ placeholder: "   ", delayMs: -50 });
  assert.equal(sanitized.placeholder, DEFAULT_SETTINGS.placeholder);
  assert.equal(sanitized.delayMs, 80);
});

test("parseGithubRepoInput and manifest/readme generators build scalable multi-plugin URLs", () => {
  const parsedUrl = parseGithubRepoInput("https://github.com/miro/valanced-plugins.git");
  assert.equal(parsedUrl.valid, true);
  assert.equal(parsedUrl.slug, "miro/valanced-plugins");
  assert.equal(
    parsedUrl.rawManifestUrl,
    "https://raw.githubusercontent.com/miro/valanced-plugins/main/plugins.json"
  );

  const parsedShort = parseGithubRepoInput("miro/valanced-plugins");
  assert.equal(parsedShort.valid, true);
  assert.equal(parsedShort.slug, "miro/valanced-plugins");

  assert.equal(parseGithubRepoInput("not-a-valid-repo").valid, false);

  const manifest = JSON.parse(generateRepoManifestJson(DEFAULT_SETTINGS, "miro/valanced-plugins"));
  assert.equal(manifest.plugins.length, 1);
  assert.equal(manifest.plugins[0].name, "SilentWipe");
  assert.equal(
    manifest.plugins[0].entry,
    "https://raw.githubusercontent.com/miro/valanced-plugins/main/plugins/SilentWipe/index.tsx"
  );
  assert.equal(manifest.plugins[0].safety.externalNetworkCalls, false);
  assert.equal(manifest.plugins[0].safety.tokenAccess, false);
  assert.equal(manifest.plugins[0].safety.handlesRateLimit429, true);

  const readme = generateRepoReadmeMd(DEFAULT_SETTINGS, "miro/valanced-plugins");
  assert.ok(readme.includes("raw.githubusercontent.com/miro/valanced-plugins/main/plugins.json"));
  assert.ok(readme.includes("SilentWipe"));
});
