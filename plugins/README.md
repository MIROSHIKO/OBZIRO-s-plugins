# Valanced Custom Plugins

مجلد إضافات ديسكورد المعدل (**Valanced / Vencord / Equicord**) جاهز للرفع إلى GitHub بحيث تظهر كل إضافة جديدة تضيفها مستقبلاً تلقائياً داخل `plugins.json`.

## الهيكل

```text
plugins.json
plugins/
  SilentWipe/
    index.tsx
    SilentWipeMenu.tsx
```

## إضافة إضافات جديدة مستقبلاً

1. أنشئ مجلداً جديداً باسم الإضافة داخل `plugins/<PluginName>/`.
2. أضف ملف `index.tsx` وأي ملفات مساعدة داخله.
3. أضف عنصراً جديداً في مصفوفة `plugins` داخل ملف `plugins.json` في جذر المستودع.

## التثبيت داخل Valanced / Vencord

- انسخ مجلد `plugins/SilentWipe` إلى `src/userplugins/silentWipe/` ثم شغّل `pnpm build && pnpm inject`.
- أو استخدم رابط `plugins.json` الخام إذا كان إصدارك يدعم تحميل فهارس الإضافات الخارجية.
