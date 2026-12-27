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

test("overwrite vs cache logger modes and SilentEdit nonce replacement work accurately", () => {
  const nonceReplaced = applySilentEdit(
    sampleMessages[3],
    "** **",
    "deleting",
    450,
    "nonce"
  );
  assert.equal(nonceReplaced.content, "** **");
  assert.equal(nonceReplaced.edited, false);

  const nonceEvent = buildLoggerEvent(
    "NONCE_REPLACE",
    nonceReplaced,
    "overwrite",
    "10:13:16",
    sampleMessages[3].content
  );
  assert.equal(nonceEvent.kind, "NONCE_REPLACE");
  assert.equal(nonceEvent.originalExposed, false);

  const edited = applySilentEdit(sampleMessages[3], "** **", "deleting", 450, "patch");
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

test("code generators emit hardened Valenced Mobile plugin code and manifest", () => {
  const custom = sanitizeSettings({
    placeholder: "·",
    delayMs: 900,
    doublePass: true,
    hotkey: "Alt+D",
    menuAccent: "emerald",
  });

  const indexTs = generatePluginIndexTsx(custom);
  assert.ok(indexTs.includes('editMethod: "nonce"'));
  assert.ok(indexTs.includes("sendMessageWithNonce"));
  assert.ok(indexTs.includes('placeholder: "·"'));
  assert.ok(indexTs.includes("delayMs: 900"));
  assert.ok(indexTs.includes("doublePass: true"));
  assert.ok(indexTs.includes("#16a34a"));
  // Hardened safety invariants & no desktop Vencord imports
  assert.ok(indexTs.includes("retry_after"));
  assert.ok(indexTs.includes("isEditableUserMessage"));
  assert.ok(indexTs.includes("cancelBulkWipe()"));
  assert.ok(indexTs.includes("MIN_SAFE_DELAY_MS = 250"));
  assert.ok(indexTs.includes("MIN_SAFE_BULK_GAP_MS = 1000"));
  assert.equal(indexTs.includes("fetch("), false);
  assert.equal(indexTs.includes("@api/ContextMenu"), false);

  const json = JSON.parse(generateSettingsJson(custom));
  assert.equal(json.config.editMethod, "nonce");
  assert.equal(json.config.placeholder, "·");
  assert.equal(json.config.delayMs, 900);
  assert.equal(json.config.doublePass, true);
});

test("sanitizeSettings falls back safely for invalid placeholder", () => {
  const sanitized = sanitizeSettings({ placeholder: "   ", delayMs: -50 });
  assert.equal(sanitized.placeholder, DEFAULT_SETTINGS.placeholder);
  assert.equal(sanitized.delayMs, 80);
});

test("parseGithubRepoInput and Valenced Mobile manifest/readme generators build valid URLs", () => {
  const parsedUrl = parseGithubRepoInput("https://github.com/MIROSHIKO/OBZIRO-s-plugins.git");
  assert.equal(parsedUrl.valid, true);
  assert.equal(parsedUrl.slug, "MIROSHIKO/OBZIRO-s-plugins");
  assert.equal(parsedUrl.githubPagesUrl, "https://miroshiko.github.io/OBZIRO-s-plugins/");
  assert.equal(
    parsedUrl.rawManifestUrl,
    "https://raw.githubusercontent.com/MIROSHIKO/OBZIRO-s-plugins/main/plugins/com.miroshiko.silentwipe/manifest.json"
  );

  const parsedShort = parseGithubRepoInput("MIROSHIKO/OBZIRO-s-plugins");
  assert.equal(parsedShort.valid, true);
  assert.equal(parsedShort.slug, "MIROSHIKO/OBZIRO-s-plugins");

  assert.equal(parseGithubRepoInput("not-a-valid-repo").valid, false);

  const manifest = JSON.parse(
    generateRepoManifestJson(DEFAULT_SETTINGS, "MIROSHIKO/OBZIRO-s-plugins")
  );
  assert.equal(manifest.format, 1);
  assert.equal(manifest.id, "com.miroshiko.silentwipe");
  assert.equal(manifest.author, "MIROSHIKO");
  assert.equal(manifest.dependencies["valenced.api"].version, ">=1 <2");
  assert.equal(manifest.dependencies.discord.version, "*");
  assert.equal(manifest.dist.script, "index.js");

  const readme = generateRepoReadmeMd(DEFAULT_SETTINGS, "MIROSHIKO/OBZIRO-s-plugins");
  assert.ok(readme.includes("https://miroshiko.github.io/OBZIRO-s-plugins/"));
  assert.ok(readme.includes("valenced-plugin-template"));
});
