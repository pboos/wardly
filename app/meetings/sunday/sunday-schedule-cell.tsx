"use client";

import { useMemo, useRef, type ComponentProps, type MouseEvent } from "react";
import { TableCell } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import {
  ScheduleCellContext,
  type ScheduleCellEditor,
} from "./use-schedule-cell-editor";

function isCellClick(event: MouseEvent<HTMLTableCellElement>) {
  const target = event.target;
  return (
    target instanceof Element &&
    event.currentTarget.contains(target) &&
    !target.closest("a, button, input, textarea, [contenteditable=true]")
  );
}

export function ScheduleCell({
  className,
  children,
  ...props
}: ComponentProps<typeof TableCell>) {
  const element = useRef<HTMLTableCellElement>(null);
  const editor = useRef<ScheduleCellEditor | null>(null);
  const touch = useRef(false);
  const context = useMemo(
    () => ({
      register(value: ScheduleCellEditor) {
        editor.current = value;
        return () => {
          editor.current = null;
        };
      },
      restoreFocus() {
        element.current?.focus({ preventScroll: true });
      },
    }),
    [],
  );

  return (
    <TableCell
      {...props}
      ref={element}
      role="gridcell"
      tabIndex={-1}
      className={cn(
        "min-w-36 max-w-64 border-r whitespace-normal outline-none focus-within:ring-2 focus-within:ring-inset focus-within:ring-primary [&_button]:max-w-full [&_button]:whitespace-normal",
        className,
      )}
      onPointerDown={(event) => {
        touch.current = event.pointerType !== "mouse";
      }}
      onClick={(event) => {
        if (!isCellClick(event)) return;
        event.currentTarget.focus({ preventScroll: true });
        if (editor.current?.kind === "picker" || touch.current)
          editor.current?.open();
      }}
      onDoubleClick={(event) => {
        if (isCellClick(event) && editor.current?.kind === "text")
          editor.current.open();
      }}
      onKeyDown={(event) => {
        if (
          event.target !== event.currentTarget ||
          event.nativeEvent.isComposing
        )
          return;
        if (event.key === "Enter" || event.key === "F2") {
          event.preventDefault();
          if (editor.current) editor.current.open();
          else element.current?.querySelector("a")?.click();
        } else if (
          event.key.length === 1 &&
          !event.ctrlKey &&
          !event.metaKey &&
          !event.altKey &&
          editor.current
        ) {
          event.preventDefault();
          editor.current.open(event.key);
        }
      }}
    >
      <ScheduleCellContext.Provider value={context}>
        {children}
      </ScheduleCellContext.Provider>
    </TableCell>
  );
}
