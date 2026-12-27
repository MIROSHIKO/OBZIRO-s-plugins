# OBZIRO's Plugins — Valenced Mobile

مستودع إضافات **Valenced للموبايل** (Android / iOS) على الرابط:
`https://github.com/MIROSHIKO/OBZIRO-s-plugins`

## رابط الإضافة في تطبيق Valenced Mobile (بعد تفعيل GitHub Pages وبناء `valenced-plugin-template`)

```text
https://miroshiko.github.io/OBZIRO-s-plugins/
```

## الهيكل الصحيح لـ Valenced Mobile

```text
repo.config.json
plugins/
  com.miroshiko.liquidglass/     # Liquid Glass theme engine
    manifest.json
    js/
      index.ts
  com.miroshiko.arabicrtl/       # Arabic/English RTL fix
    manifest.json
    js/
      index.ts
  com.miroshiko.chatbubbles/     # iMessage/Messenger bubbles
    manifest.json
    js/
      index.ts
  com.miroshiko.presence/        # status dot + platform badge everywhere
    manifest.json
    js/
      index.ts
```

## خطوات التشغيل داخل Valenced للموبايل

1. تأكد أن المستودع **Public** (عام) على GitHub.
2. استخدم قالب **`https://github.com/Valenced/valenced-plugin-template`** لتشغيل GitHub Actions الذي يجمع كل إضافة في `plugins/` إلى ملف `index.js` + حزمة ZIP وينشر فهرس المستودع على فرع **`gh-pages`**.
3. ضع مجلد `plugins/com.miroshiko.liquidglass/` داخل المستودع واعمل Push.
4. فعّل **GitHub Pages** من إعدادات المستودع على GitHub.
5. افتح تطبيق **Valenced** على الموبايل → **Settings → General → Plugins → Add repository** والصق رابط GitHub Pages:
   `https://miroshiko.github.io/OBZIRO-s-plugins/`
