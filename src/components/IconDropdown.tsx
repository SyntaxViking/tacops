import { useEffect, useRef, useState } from "react";
import type { FilterOption } from "../guild-war/offense-teams-filters";

interface IconDropdownProps {
  // Shown on the button when nothing is selected (e.g. "Traits").
  label: string;
  options: FilterOption[];
  selected: string[];
  onChange: (selected: string[]) => void;
  multiple: boolean;
}

function OptionIcon({ option }: { option: FilterOption }) {
  if (!option.iconUrl) return <span className="inline-block h-5 w-5 shrink-0" />;
  return <img src={option.iconUrl} alt="" draggable={false} className="h-5 w-5 shrink-0 object-contain" />;
}

// A native <select> can't render images inside its <option>s, so this is a small custom dropdown
// (the same reason OnslaughtRankSelect.tsx is one): a button showing the current selection that
// opens a panel of icon + name rows. Multi-select rows toggle with checkboxes; a single select
// picks one row or "Any" to clear.
export function IconDropdown({ label, options, selected, onChange, multiple }: IconDropdownProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const selectedOptions = options.filter((o) => selected.includes(o.value));

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setOpen(false);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // Close just the dropdown, not the dialog behind it.
      e.stopPropagation();
      setOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown, true);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [open]);

  function toggle(value: string) {
    if (multiple) {
      onChange(selected.includes(value) ? selected.filter((v) => v !== value) : [...selected, value]);
    } else {
      onChange([value]);
      setOpen(false);
    }
  }

  let summary;
  if (selectedOptions.length === 0) {
    summary = <span className="text-neutral-500 dark:text-neutral-400">{label}</span>;
  } else if (selectedOptions.length === 1) {
    summary = (
      <span className="flex items-center gap-1.5">
        <OptionIcon option={selectedOptions[0]} />
        {multiple ? selectedOptions[0].label : `${label}: ${selectedOptions[0].label}+`}
      </span>
    );
  } else {
    summary = (
      <span className="flex items-center gap-1">
        {selectedOptions.slice(0, 3).map((o) => (
          <OptionIcon key={o.value} option={o} />
        ))}
        <span>
          {label} ({selectedOptions.length})
        </span>
      </span>
    );
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`flex min-h-8 items-center gap-2 rounded border px-2 py-1 text-sm outline-none transition-colors hover:bg-neutral-100 dark:hover:bg-neutral-800 ${
          selectedOptions.length > 0 ? "border-blue-500" : "border-black/20 dark:border-white/20"
        }`}
      >
        {summary}
        <span aria-hidden="true" className="text-xs text-neutral-500">
          ▾
        </span>
      </button>
      {open && (
        <div className="absolute top-full left-0 z-20 mt-1 max-h-72 w-max min-w-full max-w-xs overflow-y-auto rounded border border-black/20 bg-white py-1 text-sm shadow-lg dark:border-white/20 dark:bg-neutral-900">
          {!multiple && (
            <button
              type="button"
              onClick={() => {
                onChange([]);
                setOpen(false);
              }}
              className={`flex w-full items-center gap-2 px-2 py-1 text-left hover:bg-neutral-100 dark:hover:bg-neutral-800 ${selected.length === 0 ? "font-semibold" : ""}`}
            >
              <span className="inline-block h-5 w-5 shrink-0" />
              Any
            </button>
          )}
          {options.map((option) => {
            const isSelected = selected.includes(option.value);
            return multiple ? (
              <label key={option.value} className="flex cursor-pointer items-center gap-2 px-2 py-1 hover:bg-neutral-100 dark:hover:bg-neutral-800">
                <input type="checkbox" checked={isSelected} onChange={() => toggle(option.value)} />
                <OptionIcon option={option} />
                {option.label}
              </label>
            ) : (
              <button
                key={option.value}
                type="button"
                onClick={() => toggle(option.value)}
                className={`flex w-full items-center gap-2 px-2 py-1 text-left hover:bg-neutral-100 dark:hover:bg-neutral-800 ${isSelected ? "font-semibold" : ""}`}
              >
                <OptionIcon option={option} />
                {option.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
