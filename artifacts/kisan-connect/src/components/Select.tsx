import * as Menu from "@radix-ui/react-dropdown-menu";
import { Check, ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export interface Option<T extends string> {
  value: T;
  label: string;
}

/**
 * The app's own drop-down, used instead of the browser's list so that it looks and behaves the same
 * on every phone. Keyboard, typing to jump and screen readers come from the menu underneath.
 */
export function Select<T extends string>({
  label,
  value,
  options,
  onChange,
  disabled,
  className = "",
}: {
  label: string;
  value: T;
  options: Option<T>[];
  onChange: (value: T) => void;
  disabled?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const touch = useRef(false);
  const chosen = useRef<HTMLDivElement>(null);
  const current = options.find((o) => o.value === value)?.label ?? value;

  // A long list opens at the current choice, once the panel has found its place.
  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => chosen.current?.focus(), 60);
    return () => window.clearTimeout(timer);
  }, [open]);

  return (
    <Menu.Root open={open} onOpenChange={setOpen}>
      <Menu.Trigger
        disabled={disabled}
        aria-label={`${label}: ${current}`}
        className={`field group flex cursor-pointer items-center justify-between gap-2 text-left font-normal data-[state=open]:border-leaf-500 disabled:cursor-default disabled:opacity-60 ${className}`}
        // A mouse opens it on press. A finger must lift first, or scrolling the page would open it.
        onPointerDown={(e) => {
          touch.current = e.pointerType !== "mouse";
          if (touch.current) e.preventDefault();
        }}
        onClick={(e) => {
          if (touch.current || e.detail === 0) setOpen((was) => !was);
          touch.current = false;
        }}
      >
        <span className="min-w-0 truncate">{current}</span>
        <ChevronDown aria-hidden className="size-5 shrink-0 text-leaf-700 transition-transform group-data-[state=open]:rotate-180" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          align="start"
          sideOffset={6}
          collisionPadding={12}
          // Swiping inside the list must not turn the page behind it.
          data-no-swipe
          className="z-[60] max-h-[min(22rem,var(--radix-dropdown-menu-content-available-height))] w-[var(--radix-dropdown-menu-trigger-width)] min-w-52 overflow-y-auto overscroll-contain rounded-control border border-stone-300 bg-white p-1.5 shadow-float"
        >
          <Menu.RadioGroup value={value} onValueChange={(v) => onChange(v as T)}>
            {options.map((o) => (
              <Menu.RadioItem
                key={o.value}
                ref={o.value === value ? chosen : undefined}
                value={o.value}
                className="flex min-h-11 cursor-pointer select-none items-center justify-between gap-3 rounded-tag px-3 py-2 text-[15px] outline-none data-[highlighted]:bg-leaf-600/10 data-[state=checked]:bg-leaf-100 data-[state=checked]:font-bold data-[state=checked]:text-leaf-900"
              >
                <span className="min-w-0 break-words">{o.label}</span>
                <Menu.ItemIndicator>
                  <Check aria-hidden className="size-5 shrink-0 text-leaf-700" />
                </Menu.ItemIndicator>
              </Menu.RadioItem>
            ))}
          </Menu.RadioGroup>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
