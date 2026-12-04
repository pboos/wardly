"use client";

import { useMemo, useRef, type ComponentProps } from "react";
import { TableCell } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { ScheduleCellContext, type ScheduleCellEditor } from "./use-schedule-cell-editor";

export function ScheduleCell({ className, children, ...props }: ComponentProps<typeof TableCell>) {
  const element = useRef<HTMLTableCellElement>(null);
  const editor = useRef<ScheduleCellEditor | null>(null);
  const touch = useRef(false);
  const context = useMemo(() => ({
    register(value: ScheduleCellEditor) {
      editor.current = value;
      return () => { if (editor.current === value) editor.current = null; };
    },
    restoreFocus() { element.current?.focus(); },
  }), []);

  return (
    <TableCell
      {...props}
      ref={element}
      role="gridcell"
      tabIndex={-1}
      className={cn("min-w-36 max-w-64 border-r whitespace-normal outline-none focus:ring-2 focus:ring-inset focus:ring-primary [&_button]:max-w-full [&_button]:whitespace-normal", className)}
      onPointerDown={(event) => { touch.current = event.pointerType === "touch"; }}
      onClickCapture={(event) => {
        if (!(event.target instanceof Element) || !event.currentTarget.contains(event.target)) return;
        if (event.target.closest('input, textarea, [contenteditable="true"]')) return;
        const removal = event.target.closest('button[aria-label^="Remove"]');
        if (removal) return;
        element.current?.focus();
        if (editor.current?.kind === "text") {
          event.preventDefault();
          event.stopPropagation();
          if (touch.current) editor.current.open();
        } else if (!event.target.closest("button, a, [role=button]")) {
          editor.current?.open();
        }
      }}
      onDoubleClick={() => { if (editor.current?.kind === "text") editor.current.open(); }}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key === "Enter" || event.key === "F2") {
          event.preventDefault();
          if (editor.current) editor.current.open();
          else element.current?.querySelector<HTMLElement>('a, button:not(:disabled)')?.click();
        } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey && !event.nativeEvent.isComposing && editor.current) {
          event.preventDefault();
          editor.current.open(event.key);
        }
      }}
    >
      <ScheduleCellContext.Provider value={context}>{children}</ScheduleCellContext.Provider>
    </TableCell>
  );
}
