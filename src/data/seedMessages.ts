import type { LoggerEvent, SimMessage } from "../utils/pluginCore";

export function createInitialMessages(): SimMessage[] {
  return [
    {
      id: "msg-1",
      author: "عمر",
      handle: "omar.dev",
      avatarColor: "#3b4252",
      avatarInitials: "ع",
      isOwn: false,
      content: "يا جماعة حد شاف إعدادات السيرفر الجديدة اللي نزلها الأدمن؟",
      originalContent: "يا جماعة حد شاف إعدادات السيرفر الجديدة اللي نزلها الأدمن؟",
      timestamp: "21:14:08",
      edited: false,
      phase: "idle",
    },
    {
      id: "msg-2",
      author: "أنت",
      handle: "valanced.me",
      avatarColor: "#5865f2",
      avatarInitials: "أ",
      isOwn: true,
      content: "رابط الاجتماع الداخلي: meet.local/room-784 — خليه بينا بس.",
      originalContent: "رابط الاجتماع الداخلي: meet.local/room-784 — خليه بينا بس.",
      timestamp: "21:14:22",
      edited: false,
      pinned: true,
      phase: "idle",
    },
    {
      id: "msg-3",
      author: "سارة",
      handle: "sara.ui",
      avatarColor: "#2f4f4f",
      avatarInitials: "س",
      isOwn: false,
      content: "تمام وصلت، خلي بالك إن القناة فيها بوت لوج للمحذوفات.",
      originalContent: "تمام وصلت، خلي بالك إن القناة فيها بوت لوج للمحذوفات.",
      timestamp: "21:14:37",
      edited: false,
      phase: "idle",
    },
    {
      id: "msg-4",
      author: "أنت",
      handle: "valanced.me",
      avatarColor: "#5865f2",
      avatarInitials: "أ",
      isOwn: true,
      content: "اوه فعلاً نسيت، هحذف الرسالة الجاية بـ SilentWipe.",
      originalContent: "اوه فعلاً نسيت، هحذف الرسالة الجاية بـ SilentWipe.",
      timestamp: "21:14:51",
      edited: false,
      replyTo: {
        messageId: "msg-3",
        author: "سارة",
        content: "تمام وصلت، خلي بالك إن القناة فيها بوت لوج للمحذوفات.",
      },
      phase: "idle",
    },
    {
      id: "msg-5",
      author: "أنت",
      handle: "valanced.me",
      avatarColor: "#5865f2",
      avatarInitials: "أ",
      isOwn: true,
      content: "كلمة مرور السيرفر التجريبي هي Alpha-9921 — متنسوهاش!",
      originalContent: "كلمة مرور السيرفر التجريبي هي Alpha-9921 — متنسوهاش!",
      timestamp: "21:15:04",
      edited: false,
      phase: "idle",
    },
  ];
}

export function createInitialLogs(): LoggerEvent[] {
  return [
    {
      id: "log-init-1",
      messageId: "msg-5",
      author: "أنت",
      kind: "CREATE",
      content: "كلمة مرور السيرفر التجريبي هي Alpha-9921 — متنسوهاش!",
      timestamp: "21:15:04",
      note: "تم التقاط الرسالة عند الإرسال في المحاكي.",
      originalExposed: true,
    },
  ];
}
