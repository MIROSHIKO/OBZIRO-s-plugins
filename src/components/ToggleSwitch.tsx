interface ToggleSwitchProps {
  id: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
  accentHex?: string;
}

export function ToggleSwitch({
  id,
  checked,
  onChange,
  label,
  description,
  accentHex = "#5865f2",
}: ToggleSwitchProps) {
  return (
    <div className="flex items-start justify-between gap-4 py-3.5">
      <div className="min-w-0 flex-1">
        <label
          htmlFor={id}
          className="block cursor-pointer text-sm font-medium text-[#e6e8ef]"
        >
          {label}
        </label>
        {description && (
          <p className="mt-1 text-xs leading-relaxed text-[#8f96a8]">
            {description}
          </p>
        )}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        style={{ backgroundColor: checked ? accentHex : "rgba(255,255,255,0.14)" }}
        className="relative mt-0.5 inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5865f2]"
      >
        <span
          className={`pointer-events-none absolute top-[3px] right-[3px] h-[18px] w-[18px] rounded-full bg-white shadow transition-transform duration-150 ${
            checked ? "-translate-x-[20px]" : "translate-x-0"
          }`}
        />
      </button>
    </div>
  );
}
