/*
 * SilentWipeMenu.tsx — الواجهة المنبثقة الأنيقة داخل Valanced / Vencord
 * Placement: src/userplugins/silentWipe/SilentWipeMenu.tsx
 */

import { ModalCloseButton, ModalContent, ModalFooter, ModalHeader, ModalProps, ModalRoot, ModalSize, openModal } from "@utils/modal";
import { Forms, React, SelectedChannelStore, TextInput, Switch, Button } from "@webpack/common";
import { bulkSilentWipe, cancelBulkWipe, isBulkWiping, settings } from "./index";

const ACCENT_HEX = "#5865f2";
const PRESETS = [
    { label: "** **", value: "** **" },
    { label: "مخفي (ZWSP)", value: "\u200b" },
    { label: ".", value: "." },
    { label: "·", value: "·" },
];

export function SilentWipeModal({ modalProps, channelId }: { modalProps: ModalProps; channelId?: string }) {
    const [placeholder, setPlaceholder] = React.useState(settings.store.placeholder);
    const [delayMs, setDelayMs] = React.useState(Math.max(250, settings.store.delayMs));
    const [doublePass, setDoublePass] = React.useState(settings.store.doublePass);
    const [jitter, setJitter] = React.useState(settings.store.jitterEnabled);
    const [count, setCount] = React.useState(Math.min(10, Math.max(1, settings.store.bulkLimit)));
    const [confirming, setConfirming] = React.useState(false);
    const [running, setRunning] = React.useState(isBulkWiping());

    const activeChannel = channelId ?? SelectedChannelStore.getChannelId();

    const save = () => {
        settings.store.placeholder = placeholder || "** **";
        settings.store.delayMs = Math.max(250, delayMs);
        settings.store.doublePass = doublePass;
        settings.store.jitterEnabled = jitter;
        settings.store.bulkLimit = Math.min(10, Math.max(1, count));
    };

    const runBulk = async () => {
        if (running) {
            cancelBulkWipe();
            setRunning(false);
            return;
        }
        save();
        if (settings.store.confirmBulk && !confirming) {
            setConfirming(true);
            return;
        }
        setConfirming(false);
        setRunning(true);
        modalProps.onClose();
        if (activeChannel) {
            await bulkSilentWipe(activeChannel, count);
        }
        setRunning(false);
    };

    return (
        <ModalRoot {...modalProps} size={ModalSize.SMALL}>
            <ModalHeader separator={false}>
                <Forms.FormTitle tag="h3" style={{ margin: 0, direction: "rtl" }}>
                    SilentWipe — قائمة التحكم السريعة
                </Forms.FormTitle>
                <ModalCloseButton onClick={modalProps.onClose} />
            </ModalHeader>

            <ModalContent style={{ direction: "rtl", display: "grid", gap: "14px", paddingBottom: "16px" }}>
                <div>
                    <Forms.FormTitle tag="h5">النص البديل قبل الحذف</Forms.FormTitle>
                    <TextInput
                        value={placeholder}
                        onChange={v => {
                            setPlaceholder(v);
                            settings.store.placeholder = v;
                        }}
                        placeholder="** **"
                    />
                    <div style={{ display: "flex", gap: "6px", marginTop: "8px", flexWrap: "wrap" }}>
                        {PRESETS.map(p => (
                            <Button
                                key={p.label}
                                size={Button.Sizes.TINY}
                                look={placeholder === p.value ? Button.Looks.FILLED : Button.Looks.OUTLINED}
                                color={Button.Colors.PRIMARY}
                                style={placeholder === p.value ? { backgroundColor: ACCENT_HEX } : undefined}
                                onClick={() => setPlaceholder(p.value)}
                            >
                                {p.label}
                            </Button>
                        ))}
                    </div>
                </div>

                <div>
                    <Forms.FormTitle tag="h5">
                        مهلة الحذف الآمنة: {delayMs} مللي ثانية
                    </Forms.FormTitle>
                    <input
                        type="range"
                        min={250}
                        max={2500}
                        step={50}
                        value={delayMs}
                        onChange={e => setDelayMs(Number(e.target.value))}
                        style={{ width: "100%", accentColor: ACCENT_HEX }}
                    />
                </div>

                <Switch value={doublePass} onChange={setDoublePass} hideBorder>
                    تعديل مزدوج قبل الحذف (Double-pass)
                </Switch>

                <Switch value={jitter} onChange={setJitter} hideBorder>
                    تفاوت زمني عشوائي (Jitter)
                </Switch>

                <div>
                    <Forms.FormTitle tag="h5">
                        مسح آخر {count} رسائل لي (الحد الآمن 10)
                    </Forms.FormTitle>
                    <input
                        type="range"
                        min={1}
                        max={10}
                        step={1}
                        value={count}
                        onChange={e => {
                            setCount(Number(e.target.value));
                            setConfirming(false);
                        }}
                        style={{ width: "100%", accentColor: ACCENT_HEX }}
                    />
                </div>
            </ModalContent>

            <ModalFooter style={{ direction: "rtl", justifyContent: "space-between" }}>
                <Button
                    color={running || confirming ? Button.Colors.RED : Button.Colors.PRIMARY}
                    style={!running && !confirming ? { backgroundColor: ACCENT_HEX } : undefined}
                    onClick={runBulk}
                >
                    {running ? "إيقاف المسح الآن" : confirming ? `تأكيد مسح ${count} رسائل` : "بدء المسح الجماعي"}
                </Button>
                <Button look={Button.Looks.LINK} color={Button.Colors.PRIMARY} onClick={() => { save(); modalProps.onClose(); }}>
                    حفظ وإغلاق
                </Button>
            </ModalFooter>
        </ModalRoot>
    );
}

export function openSilentWipeMenu(channelId?: string, existingProps?: ModalProps) {
    if (existingProps) {
        return <SilentWipeModal modalProps={existingProps} channelId={channelId} />;
    }
    openModal(props => <SilentWipeModal modalProps={props} channelId={channelId} />);
}
