import { useMemo, useState } from "react";
import {
  BatteryCharging,
  ChevronLeft,
  Copy,
  CornerUpLeft,
  Hash,
  Home,
  Image as ImageIcon,
  Layers,
  MessageCircle,
  Moon,
  Palette,
  Pin,
  Plus,
  RotateCcw,
  Search,
  Send,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  User,
  Wifi,
  X,
} from "lucide-react";
import {
  DEFAULT_GLASS_SETTINGS,
  GLASS_PRESETS,
  type GlassPresetId,
  type LiquidGlassSettings,
  computeGlassPreviewTokens,
  createProceduralBackdropDataUri,
  isValidWallpaperUri,
} from "../utils/liquidGlassCore";
import { ToggleSwitch } from "./ToggleSwitch";

interface GlassSimulatorViewProps {
  settings: LiquidGlassSettings;
  onUpdate: (patch: Partial<LiquidGlassSettings>) => void;
  onReset: () => void;
  onNotify: (msg: string) => void;
}

type PhoneScreenMode = "chat" | "settings";

interface PhoneMessage {
  id: string;
  author: string;
  avatarBg: string;
  initials: string;
  time: string;
  content: string;
  replyTo?: { author: string; text: string };
  cardEmbed?: { title: string; subtitle: string };
}

const SEED_PHONE_MESSAGES: PhoneMessage[] = [
  {
    id: "pm-1",
    author: "أوبزيرو",
    avatarBg: "#3b82f6",
    initials: "أ",
    time: "10:18",
    content: "فعّلت ثيم LiquidGlass الجديد على أندرويد 10 — الشفافية وانعكاس الحواف ناعمين جداً.",
  },
  {
    id: "pm-2",
    author: "نور",
    avatarBg: "#06b6d4",
    initials: "ن",
    time: "10:21",
    replyTo: {
      author: "أوبزيرو",
      text: "فعّلت ثيم LiquidGlass الجديد على أندرويد 10...",
    },
    content: "حتى الـ BottomSheet والكروت واخدة نفس التعتيم والإضاءة من غير أي تقطيع.",
    cardEmbed: {
      title: "LiquidGlass Engine · API 29+",
      subtitle: "Image.blurRadius + 3-Depth Semantic Tokens + Continuous Rim",
    },
  },
  {
    id: "pm-3",
    author: "MIROSHIKO",
    avatarBg: "#8b5cf6",
    initials: "M",
    time: "10:24",
    content: "جرّب تغيّر الـ Preset أو حرّك شريط Blur والشفافية وشوف الفرق لحظياً في المحاكي.",
  },
];

export function GlassSimulatorView({
  settings,
  onUpdate,
  onReset,
  onNotify,
}: GlassSimulatorViewProps) {
  const [phoneIsLight, setPhoneIsLight] = useState(false);
  const [phoneScreen, setPhoneScreen] = useState<PhoneScreenMode>("chat");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [selectedMsgAuthor, setSelectedMsgAuthor] = useState<string>("MIROSHIKO");
  const [messages, setMessages] = useState<PhoneMessage[]>(SEED_PHONE_MESSAGES);
  const [composer, setComposer] = useState("");
  const [urlDraft, setUrlDraft] = useState(settings.customWallpaperUrl);
  const [imageError, setImageError] = useState(false);

  const preset = GLASS_PRESETS[settings.preset];
  const tokens = useMemo(
    () => computeGlassPreviewTokens(settings, phoneIsLight),
    [settings, phoneIsLight]
  );

  const proceduralUri = useMemo(
    () => createProceduralBackdropDataUri(settings.preset, phoneIsLight),
    [settings.preset, phoneIsLight]
  );

  const useCustomUrl =
    settings.wallpaperMode === "url" &&
    !imageError &&
    isValidWallpaperUri(settings.customWallpaperUrl);

  const activeBackdropUri = useCustomUrl ? settings.customWallpaperUrl : proceduralUri;

  const activeRadius = settings.enabled && settings.glassSurfaces ? settings.cornerRadius : 12;
  const activeBorder =
    settings.enabled && settings.glassSurfaces
      ? `1px solid ${tokens.rimColor}`
      : `1px solid ${tokens.rimColor}`;
  const glassBackdropFilter = settings.enabled
    ? `blur(${Math.max(4, Math.round(settings.blurRadius * 0.65))}px) saturate(135%)`
    : "none";

  const handleSendTest = (e: React.FormEvent) => {
    e.preventDefault();
    const text = composer.trim();
    if (!text) return;
    setMessages((prev) => [
      ...prev.slice(-4),
      {
        id: `pm-${Date.now()}`,
        author: "أنت",
        avatarBg: tokens.accentHex,
        initials: "أ",
        time: "الآن",
        content: text,
      },
    ]);
    setComposer("");
  };

  const applyWallpaperUrl = () => {
    const trimmed = urlDraft.trim();
    setImageError(false);
    if (!trimmed) {
      onUpdate({ wallpaperMode: "procedural", customWallpaperUrl: "" });
      onNotify("تمت العودة للخلفية الضوئية المدمجة");
      return;
    }
    if (!isValidWallpaperUri(trimmed)) {
      onNotify("أدخل رابط صورة يبدأ بـ https:// أو http://");
      return;
    }
    onUpdate({ wallpaperMode: "url", customWallpaperUrl: trimmed });
    onNotify("تم تطبيق رابط الخلفية المخصصة في المعاينة");
  };

  return (
    <div className="fade-in-panel space-y-6 pb-10">
      {/* Studio intro bar */}
      <div className="flex flex-col justify-between gap-4 border-b border-white/8 pb-5 lg:flex-row lg:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            استوديو LiquidGlass لديسكورد الموبايل
          </h1>
          <p className="mt-1.5 text-sm text-[#9ca8be]">
            <span>متوافق فعلياً من Android 10 (API 29+)</span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span>النمط الحالي:</span>{" "}
            <span className="font-medium text-white">{preset.arName}</span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span dir="ltr" className="font-mono text-xs text-[#b5c3da] tabular-nums">
              Blur {settings.blurRadius}px · Frost {Math.round(settings.glassOpacity * 100)}%
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setPhoneIsLight((prev) => !prev)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/12 bg-[#111726] px-3.5 py-2 text-xs font-medium text-[#e8eef8] whitespace-nowrap transition-colors hover:border-white/25 hover:bg-[#182136]"
          >
            {phoneIsLight ? (
              <>
                <Moon className="h-3.5 w-3.5" />
                الوضع الداكن (Dark)
              </>
            ) : (
              <>
                <Sun className="h-3.5 w-3.5" />
                الوضع الفاتح (Light)
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setSheetOpen((prev) => !prev)}
            style={{ backgroundColor: tokens.accentHex }}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-[#06101c] whitespace-nowrap transition-opacity hover:opacity-90"
          >
            <Layers className="h-3.5 w-3.5" />
            {sheetOpen ? "إغلاق ActionSheet" : "معاينة ActionSheet"}
          </button>

          <button
            type="button"
            onClick={() => {
              onReset();
              setUrlDraft("");
              setImageError(false);
              onNotify("تمت استعادة الإعدادات الافتراضية");
            }}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-xs font-medium text-[#9ca8be] whitespace-nowrap transition-colors hover:border-white/20 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            استعادة الافتراضي
          </button>
        </div>
      </div>

      {/* Main 2-column split: Controls + Android 10+ Phone Simulator */}
      <div className="grid items-start gap-7 lg:grid-cols-12">
        {/* Controls Column */}
        <section
          aria-label="تخصيص خصائص الزجاج السائل"
          className="space-y-6 lg:col-span-6"
        >
          {/* Presets */}
          <div className="rounded-2xl border border-white/8 bg-[#0f1523]/90 p-5">
            <div className="mb-3.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Palette className="h-4 w-4" style={{ color: tokens.accentHex }} />
                أنماط الزجاج الجاهزة (Presets)
              </div>
              <span className="font-mono text-xs text-[#8a97b0]" dir="ltr">
                {preset.name}
              </span>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              {(Object.keys(GLASS_PRESETS) as GlassPresetId[]).map((id) => {
                const item = GLASS_PRESETS[id];
                const selected = settings.preset === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onUpdate({ preset: id })}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-right transition-all ${
                      selected
                        ? "border-white/30 bg-white/[0.08]"
                        : "border-white/8 bg-[#0a0f1a]/80 hover:border-white/18 hover:bg-white/[0.04]"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="h-9 w-9 shrink-0 rounded-lg border border-white/25 shadow-inner"
                      style={{
                        background: `linear-gradient(135deg, ${item.borderGradient[0]} 0%, ${item.darkCard} 52%, ${item.borderGradient[1]} 100%)`,
                      }}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-semibold text-white">
                        {item.arName}
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] text-[#92a0b8]">
                        {item.arSubtitle}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sliders */}
          <div className="space-y-5 rounded-2xl border border-white/8 bg-[#0f1523]/90 p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <SlidersHorizontal className="h-4 w-4" style={{ color: tokens.accentHex }} />
              ضبط البصريات والزجاج
            </div>

            {/* Blur Radius */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="lg-blur" className="font-medium text-[#e8eef8]">
                  ضبابية الخلفية (Backdrop Blur)
                </label>
                <span dir="ltr" className="font-mono text-[#b5c3da] tabular-nums">
                  {settings.blurRadius}px
                </span>
              </div>
              <input
                id="lg-blur"
                type="range"
                min={0}
                max={40}
                step={2}
                value={settings.blurRadius}
                onChange={(e) => onUpdate({ blurRadius: Number(e.target.value) })}
                style={{ "--slider-accent": tokens.accentHex } as React.CSSProperties}
                className="studio-slider w-full"
              />
            </div>

            {/* Frost Tint */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="lg-opacity" className="font-medium text-[#e8eef8]">
                  كثافة التعتيم الزجاجي (Frost Tint)
                </label>
                <span dir="ltr" className="font-mono text-[#b5c3da] tabular-nums">
                  {Math.round(settings.glassOpacity * 100)}%
                </span>
              </div>
              <input
                id="lg-opacity"
                type="range"
                min={20}
                max={85}
                step={2}
                value={Math.round(settings.glassOpacity * 100)}
                onChange={(e) => onUpdate({ glassOpacity: Number(e.target.value) / 100 })}
                style={{ "--slider-accent": tokens.accentHex } as React.CSSProperties}
                className="studio-slider w-full"
              />
            </div>

            {/* Specular Rim */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="lg-rim" className="font-medium text-[#e8eef8]">
                  بريق الحواف الثلجية (Specular Rim Glow)
                </label>
                <span dir="ltr" className="font-mono text-[#b5c3da] tabular-nums">
                  {Math.round(settings.rimIntensity * 100)}%
                </span>
              </div>
              <input
                id="lg-rim"
                type="range"
                min={6}
                max={50}
                step={2}
                value={Math.round(settings.rimIntensity * 100)}
                onChange={(e) => onUpdate({ rimIntensity: Number(e.target.value) / 100 })}
                style={{ "--slider-accent": tokens.accentHex } as React.CSSProperties}
                className="studio-slider w-full"
              />
            </div>

            {/* Corner Radius */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="lg-radius" className="font-medium text-[#e8eef8]">
                  انحناء الكروت والقوائم (Corner Radius)
                </label>
                <span dir="ltr" className="font-mono text-[#b5c3da] tabular-nums">
                  {settings.cornerRadius}dp
                </span>
              </div>
              <input
                id="lg-radius"
                type="range"
                min={10}
                max={30}
                step={2}
                value={settings.cornerRadius}
                onChange={(e) => onUpdate({ cornerRadius: Number(e.target.value) })}
                style={{ "--slider-accent": tokens.accentHex } as React.CSSProperties}
                className="studio-slider w-full"
              />
            </div>
          </div>

          {/* Feature Switches */}
          <div className="divide-y divide-white/8 rounded-2xl border border-white/8 bg-[#0f1523]/90 px-5 py-1.5">
            <ToggleSwitch
              id="lg-toggle-enabled"
              checked={settings.enabled}
              onChange={(val) => onUpdate({ enabled: val })}
              accentHex={tokens.accentHex}
              label="تفعيل محرك Liquid Glass"
              description="يفعّل الخلفية المموّهة، شفافية الواجهة متعددة العمق، وإعادة التحديث اللحظية بدون إعادة تشغيل."
            />
            <ToggleSwitch
              id="lg-toggle-surfaces"
              checked={settings.glassSurfaces}
              onChange={(val) => onUpdate({ glassSurfaces: val })}
              accentHex={tokens.accentHex}
              label="تأطير البطاقات والقوائم بحواف زجاجية (1px Rim)"
              description="يضيف حدود ثلجية لامعة وانحناء متناسق على Card و BottomSheet و TextInput و ActionSheet."
            />
            <ToggleSwitch
              id="lg-toggle-sheen"
              checked={settings.refractiveSheen}
              onChange={(val) => onUpdate({ refractiveSheen: val })}
              accentHex={tokens.accentHex}
              label="توهّج انكسار الضوء (Refractive Caustics)"
              description="طبقتا إضاءة ناعمتان في الزوايا تمنح الزجاج إحساس الانكسار العميق على شاشات Android 10+."
            />
          </div>

          {/* Custom Wallpaper URL */}
          <div className="space-y-3 rounded-2xl border border-white/8 bg-[#0f1523]/90 p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <ImageIcon className="h-4 w-4" style={{ color: tokens.accentHex }} />
                خلفية مخصصة (اختياري)
              </div>
              <span className="text-[11px] text-[#8a97b0]">
                في التطبيق يمكنك الاختيار من المعرض مباشرة
              </span>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <label htmlFor="lg-wallpaper-url" className="sr-only">
                رابط خلفية مخصصة
              </label>
              <input
                id="lg-wallpaper-url"
                type="url"
                dir="ltr"
                value={urlDraft}
                onChange={(e) => setUrlDraft(e.target.value)}
                placeholder="https://... (اتركه فارغاً للشفق الزجاجي المدمج)"
                className="flex-1 rounded-lg border border-white/10 bg-[#080b12] px-3 py-2 font-mono text-xs text-white placeholder-[#5c6880] focus:border-white/25 focus:outline-none"
              />
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={applyWallpaperUrl}
                  className="cursor-pointer rounded-lg border border-white/12 bg-white/[0.06] px-3.5 py-2 text-xs font-medium text-white whitespace-nowrap transition-colors hover:bg-white/[0.12]"
                >
                  تطبيق
                </button>
                {settings.wallpaperMode === "url" && (
                  <button
                    type="button"
                    onClick={() => {
                      setUrlDraft("");
                      setImageError(false);
                      onUpdate({ wallpaperMode: "procedural", customWallpaperUrl: "" });
                    }}
                    className="cursor-pointer rounded-lg border border-white/10 px-3 py-2 text-xs text-[#9ca8be] whitespace-nowrap hover:text-white"
                  >
                    المدمجة
                  </button>
                )}
              </div>
            </div>
            {imageError && (
              <p className="text-xs text-amber-300">
                تعذر تحميل الصورة في المتصفح — تم الرجوع تلقائياً إلى الخلفية المدمجة.
              </p>
            )}
          </div>
        </section>

        {/* Live Android 10+ Phone Simulator Column */}
        <section
          aria-label="محاكي ديسكورد Android 10 بالزجاج السائل"
          className="lg:col-span-6 lg:sticky lg:top-20"
        >
          <div className="mx-auto max-w-[392px]">
            {/* Simulator mode switcher above phone */}
            <div className="mb-3 flex items-center justify-between gap-2 px-1">
              <div
                role="tablist"
                aria-label="شاشة المعاينة داخل الهاتف"
                className="inline-flex rounded-xl border border-white/10 bg-[#0f1523] p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={phoneScreen === "chat"}
                  onClick={() => setPhoneScreen("chat")}
                  className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    phoneScreen === "chat"
                      ? "bg-white/12 text-white"
                      : "text-[#8e9bb2] hover:text-white"
                  }`}
                >
                  شاشة الشات
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={phoneScreen === "settings"}
                  onClick={() => setPhoneScreen("settings")}
                  className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    phoneScreen === "settings"
                      ? "bg-white/12 text-white"
                      : "text-[#8e9bb2] hover:text-white"
                  }`}
                >
                  إعدادات Valenced
                </button>
              </div>

              <span dir="ltr" className="font-mono text-[11px] text-[#8a97b0]">
                Android 10 · 412×915
              </span>
            </div>

            {/* Android Phone Frame */}
            <div className="rounded-[40px] border-[3px] border-white/15 bg-[#05070c] p-2.5 shadow-2xl shadow-black/80">
              <div
                className="relative flex h-[676px] flex-col overflow-hidden rounded-[30px]"
                style={{ backgroundColor: tokens.backdropColor, color: tokens.textNormal }}
              >
                {/* Layer 0: Real PNG / Custom Wallpaper with Fresco-style blurRadius */}
                {settings.enabled && (
                  <img
                    src={activeBackdropUri}
                    alt="خلفية LiquidGlass الضبابية"
                    onError={() => setImageError(true)}
                    style={{
                      filter: `blur(${settings.blurRadius}px)`,
                      transform: "scale(1.16)",
                      opacity: Math.max(0.28, 1 - settings.glassOpacity * 0.48),
                    }}
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover transition-all duration-300"
                  />
                )}

                {/* Layer 1: Refractive Caustic Glow Orbs */}
                {settings.enabled && settings.refractiveSheen && (
                  <>
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-16 -left-14 h-64 w-64 rounded-full blur-xl transition-all duration-300"
                      style={{ backgroundColor: tokens.causticTop }}
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -right-14 -bottom-14 h-60 w-60 rounded-full blur-xl transition-all duration-300"
                      style={{ backgroundColor: tokens.causticBottom }}
                    />
                  </>
                )}

                {/* Android Status Bar */}
                <div
                  dir="ltr"
                  className="relative z-10 flex items-center justify-between px-5 pt-2.5 pb-1.5 text-[11px] font-medium"
                  style={{ color: tokens.textNormal }}
                >
                  <span className="font-mono tabular-nums">10:24</span>
                  <div className="h-3.5 w-3.5 rounded-full bg-black/80 ring-1 ring-white/15" />
                  <div className="flex items-center gap-1.5">
                    <Wifi className="h-3.5 w-3.5" />
                    <span className="font-mono text-[10px]">5G</span>
                    <BatteryCharging className="h-3.5 w-3.5" />
                  </div>
                </div>

                {/* Screen Content */}
                {phoneScreen === "chat" ? (
                  <div className="relative z-10 flex min-h-0 flex-1 flex-col">
                    {/* Floating Glass Channel Header */}
                    <header
                      style={{
                        backgroundColor: tokens.primarySurface,
                        backdropFilter: glassBackdropFilter,
                        borderBottom: activeBorder,
                      }}
                      className="mx-2.5 mt-1 flex items-center justify-between gap-2 px-3.5 py-2.5 transition-all"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <Hash className="h-4 w-4 shrink-0" style={{ color: tokens.accentHex }} />
                        <span className="truncate text-xs font-semibold">ثيم-الزجاج</span>
                        <span className="truncate text-[10px]" style={{ color: tokens.textMuted }}>
                          · Valenced
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedMsgAuthor("MIROSHIKO");
                            setSheetOpen(true);
                          }}
                          aria-label="بحث وإجراءات سريعة"
                          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-white/10"
                        >
                          <Search className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </header>

                    {/* Split Server Rail + Chat Feed */}
                    <div className="flex min-h-0 flex-1 gap-2 px-2.5 pt-2.5">
                      {/* Frosted Server Rail */}
                      <aside
                        aria-label="قائمة السيرفرات"
                        style={{
                          backgroundColor: tokens.primarySurface,
                          backdropFilter: glassBackdropFilter,
                          border: activeBorder,
                          borderRadius: Math.min(26, activeRadius),
                        }}
                        className="flex w-12 shrink-0 flex-col items-center gap-2.5 py-3 transition-all"
                      >
                        <div
                          className="flex h-8 w-8 items-center justify-center rounded-xl text-xs font-bold text-[#06101c]"
                          style={{ backgroundColor: tokens.accentHex }}
                        >
                          LG
                        </div>
                        <div
                          className="h-px w-6"
                          style={{ backgroundColor: tokens.rimColor }}
                        />
                        {["V", "DC", "UI"].map((tag) => (
                          <div
                            key={tag}
                            style={{
                              backgroundColor: tokens.floatingFill,
                              border: `1px solid ${tokens.rimColor}`,
                            }}
                            className="flex h-8 w-8 items-center justify-center rounded-full text-[10px] font-semibold"
                          >
                            {tag}
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() => setSheetOpen(true)}
                          aria-label="إضافة أو قائمة"
                          style={{
                            backgroundColor: tokens.floatingFill,
                            border: `1px solid ${tokens.rimColor}`,
                          }}
                          className="mt-auto flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-transform active:scale-95"
                        >
                          <Plus className="h-3.5 w-3.5" style={{ color: tokens.accentHex }} />
                        </button>
                      </aside>

                      {/* Translucent Chat Messages Column */}
                      <div
                        style={{
                          backgroundColor: tokens.chatSurface,
                          backdropFilter: glassBackdropFilter,
                          border: activeBorder,
                          borderRadius: activeRadius,
                        }}
                        className="flex min-h-0 flex-1 flex-col overflow-hidden transition-all"
                      >
                        <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
                          {messages.map((msg) => (
                            <button
                              key={msg.id}
                              type="button"
                              onClick={() => {
                                setSelectedMsgAuthor(msg.author);
                                setSheetOpen(true);
                              }}
                              className="block w-full cursor-pointer rounded-xl p-2 text-right transition-colors hover:bg-white/[0.06]"
                            >
                              {msg.replyTo && (
                                <div
                                  className="mb-1 flex items-center gap-1 text-[10px]"
                                  style={{ color: tokens.textMuted }}
                                >
                                  <CornerUpLeft className="h-2.5 w-2.5 shrink-0" />
                                  <span className="font-semibold">{msg.replyTo.author}</span>
                                  <span className="truncate">{msg.replyTo.text}</span>
                                </div>
                              )}
                              <div className="flex items-start gap-2">
                                <span
                                  className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
                                  style={{ backgroundColor: msg.avatarBg }}
                                >
                                  {msg.initials}
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="flex items-baseline gap-1.5">
                                    <span className="text-xs font-semibold">{msg.author}</span>
                                    <span
                                      dir="ltr"
                                      className="font-mono text-[10px] tabular-nums"
                                      style={{ color: tokens.textMuted }}
                                    >
                                      {msg.time}
                                    </span>
                                  </span>
                                  <span className="mt-0.5 block text-[11.5px] leading-relaxed">
                                    {msg.content}
                                  </span>
                                </span>
                              </div>

                              {msg.cardEmbed && (
                                <div
                                  style={{
                                    backgroundColor: tokens.cardFill,
                                    border: `1px solid ${tokens.rimColor}`,
                                    borderRadius: Math.max(12, activeRadius - 4),
                                  }}
                                  className="mt-2 mr-9 p-2.5 text-right transition-all"
                                >
                                  <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                                    <Sparkles
                                      className="h-3 w-3 shrink-0"
                                      style={{ color: tokens.accentHex }}
                                    />
                                    <span>{msg.cardEmbed.title}</span>
                                  </div>
                                  <div
                                    dir="ltr"
                                    className="mt-1 font-mono text-[10px]"
                                    style={{ color: tokens.textMuted }}
                                  >
                                    {msg.cardEmbed.subtitle}
                                  </div>
                                </div>
                              )}
                            </button>
                          ))}
                        </div>

                        {/* Floating Glass Composer inside chat */}
                        <form onSubmit={handleSendTest} className="p-2.5 pt-1">
                          <div
                            style={{
                              backgroundColor: tokens.inputFill,
                              border: `1px solid ${tokens.rimColor}`,
                              borderRadius: Math.max(14, activeRadius - 2),
                            }}
                            className="flex items-center gap-1.5 px-3 py-1.5"
                          >
                            <input
                              type="text"
                              value={composer}
                              onChange={(e) => setComposer(e.target.value)}
                              placeholder="جرّب إرسال رسالة في الزجاج..."
                              style={{ color: tokens.textNormal }}
                              className="w-full bg-transparent text-[11.5px] placeholder-current/45 focus:outline-none"
                            />
                            <button
                              type="submit"
                              aria-label="إرسال رسالة تجريبية"
                              style={{ backgroundColor: tokens.accentHex }}
                              className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#06101c] transition-opacity hover:opacity-90"
                            >
                              <Send className="h-3 w-3" />
                            </button>
                          </div>
                        </form>
                      </div>
                    </div>

                    {/* Floating Glass Bottom Navigation Dock */}
                    <nav
                      aria-label="شريط التنقل السفلي لديسكورد"
                      style={{
                        backgroundColor: tokens.floatingFill,
                        backdropFilter: glassBackdropFilter,
                        border: activeBorder,
                        borderRadius: Math.min(28, activeRadius + 2),
                      }}
                      className="mx-2.5 mt-2 mb-1 grid grid-cols-4 px-2 py-1.5"
                    >
                      {[
                        { icon: Home, label: "الرئيسية", active: true },
                        { icon: MessageCircle, label: "الرسائل", active: false },
                        { icon: Sparkles, label: "الأنماط", active: false },
                        { icon: User, label: "أنت", active: false },
                      ].map((tab) => {
                        const Icon = tab.icon;
                        return (
                          <button
                            key={tab.label}
                            type="button"
                            onClick={() =>
                              setPhoneScreen(tab.label === "الأنماط" ? "settings" : "chat")
                            }
                            className="flex cursor-pointer flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-medium"
                            style={{
                              color: tab.active ? tokens.accentHex : tokens.textMuted,
                            }}
                          >
                            <Icon className="h-4 w-4" />
                            <span>{tab.label}</span>
                          </button>
                        );
                      })}
                    </nav>
                  </div>
                ) : (
                  /* Simulated Valenced Plugin Settings Screen (TableRowGroup + Card) */
                  <div className="relative z-10 flex min-h-0 flex-1 flex-col px-3 pt-1">
                    <div className="flex items-center justify-between py-2.5">
                      <button
                        type="button"
                        onClick={() => setPhoneScreen("chat")}
                        className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium"
                        style={{ color: tokens.accentHex }}
                      >
                        <ChevronLeft className="h-4 w-4 rotate-180" />
                        رجوع للشات
                      </button>
                      <span className="text-xs font-semibold">LiquidGlass Settings</span>
                      <Settings className="h-4 w-4" style={{ color: tokens.textMuted }} />
                    </div>

                    <div className="flex-1 space-y-3 overflow-y-auto pb-3">
                      <div
                        style={{
                          backgroundColor: tokens.cardFill,
                          backdropFilter: glassBackdropFilter,
                          border: activeBorder,
                          borderRadius: activeRadius,
                        }}
                        className="divide-y divide-white/10 p-3.5"
                      >
                        <div className="pb-2.5">
                          <div className="text-xs font-semibold">Enable Liquid Glass</div>
                          <div className="mt-0.5 text-[10.5px]" style={{ color: tokens.textMuted }}>
                            Android 10+ · Active ({settings.enabled ? "ON" : "OFF"})
                          </div>
                        </div>
                        <div className="py-2.5">
                          <div className="text-xs font-semibold">Specular Glass Rims</div>
                          <div className="mt-0.5 text-[10.5px]" style={{ color: tokens.textMuted }}>
                            Continuous {settings.cornerRadius}dp ·{" "}
                            {Math.round(settings.rimIntensity * 100)}% highlight
                          </div>
                        </div>
                        <div className="pt-2.5">
                          <div className="text-xs font-semibold">Refractive Light Caustics</div>
                          <div className="mt-0.5 text-[10.5px]" style={{ color: tokens.textMuted }}>
                            {settings.refractiveSheen ? "Dual corner glow active" : "Disabled"}
                          </div>
                        </div>
                      </div>

                      <div
                        style={{
                          backgroundColor: tokens.cardFill,
                          backdropFilter: glassBackdropFilter,
                          border: activeBorder,
                          borderRadius: activeRadius,
                        }}
                        className="space-y-2 p-3.5"
                      >
                        <div className="text-[11px] font-semibold">Active Preset: {preset.name}</div>
                        <div
                          dir="ltr"
                          className="flex items-center justify-between font-mono text-[10.5px]"
                          style={{ color: tokens.textMuted }}
                        >
                          <span>Blur: {settings.blurRadius}px</span>
                          <span>Tint: {Math.round(settings.glassOpacity * 100)}%</span>
                          <span>Radius: {settings.cornerRadius}dp</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setSheetOpen(true)}
                        style={{
                          backgroundColor: tokens.floatingFill,
                          border: `1px solid ${tokens.strongRimColor}`,
                          borderRadius: activeRadius,
                        }}
                        className="w-full cursor-pointer py-2.5 text-center text-xs font-semibold transition-opacity hover:opacity-90"
                      >
                        فتح معاينة ActionSheet الزجاجية
                      </button>
                    </div>
                  </div>
                )}

                {/* Liquid Glass ActionSheet / BottomSheet Overlay with borderGradient */}
                {sheetOpen && (
                  <div
                    role="dialog"
                    aria-label="معاينة قائمة BottomSheet الزجاجية"
                    className="absolute inset-0 z-20 flex flex-col justify-end bg-black/42"
                    onClick={() => setSheetOpen(false)}
                  >
                    <div
                      onClick={(e) => e.stopPropagation()}
                      style={{
                        borderTopLeftRadius: Math.min(30, activeRadius + 4),
                        borderTopRightRadius: Math.min(30, activeRadius + 4),
                        background: `linear-gradient(90deg, ${tokens.borderGradient[0]}, ${tokens.borderGradient[1]})`,
                        padding: "1.5px 1.5px 0 1.5px",
                      }}
                      className="shadow-2xl"
                    >
                      <div
                        style={{
                          backgroundColor: tokens.sheetFill,
                          backdropFilter: glassBackdropFilter,
                          borderTopLeftRadius: Math.min(29, activeRadius + 3),
                          borderTopRightRadius: Math.min(29, activeRadius + 3),
                        }}
                        className="px-4 pt-2.5 pb-6"
                      >
                        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/30" />
                        <div className="mb-3 flex items-center justify-between">
                          <div>
                            <div className="text-xs font-semibold">
                              إجراءات الرسالة · {selectedMsgAuthor}
                            </div>
                            <div className="text-[10.5px]" style={{ color: tokens.textMuted }}>
                              Design.BottomSheet + borderGradient
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setSheetOpen(false)}
                            aria-label="إغلاق القائمة"
                            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-white/10"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div
                          style={{
                            backgroundColor: tokens.cardFill,
                            border: `1px solid ${tokens.rimColor}`,
                            borderRadius: Math.max(14, activeRadius - 4),
                          }}
                          className="divide-y divide-white/10"
                        >
                          {[
                            { icon: CornerUpLeft, label: "الرد على الرسالة", danger: false },
                            { icon: Copy, label: "نسخ النص", danger: false },
                            { icon: Pin, label: "تثبيت الرسالة", danger: false },
                            { icon: Trash2, label: "حذف الرسالة", danger: true },
                          ].map((row) => {
                            const Icon = row.icon;
                            return (
                              <button
                                key={row.label}
                                type="button"
                                onClick={() => setSheetOpen(false)}
                                className="flex w-full cursor-pointer items-center justify-between px-3.5 py-2.5 text-xs font-medium transition-colors hover:bg-white/[0.06]"
                                style={{
                                  color: row.danger ? "#f87171" : tokens.textNormal,
                                }}
                              >
                                <span>{row.label}</span>
                                <Icon className="h-3.5 w-3.5" />
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Android Gesture Handle */}
                <div className="relative z-10 flex justify-center py-2">
                  <div className="h-1 w-24 rounded-full bg-white/35" />
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
