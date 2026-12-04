"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Table } from "@/components/ui/table";

export function SundayScheduleGrid({ children }: { children: ReactNode }) {
  const container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = container.current;
    if (!root) return;
    function synchronize() {
      const cells = root!.querySelectorAll<HTMLElement>('[role="gridcell"]');
      if (!Array.from(cells).some((cell) => cell.tabIndex === 0)) cells[0]?.setAttribute("tabindex", "0");
      root!.querySelectorAll<HTMLElement>('[role="gridcell"] a, [role="gridcell"] button').forEach((control) => { control.tabIndex = control.closest<HTMLElement>('[role="gridcell"]')?.tabIndex === 0 ? 0 : -1; });
    }
    synchronize();
    const observer = new MutationObserver(synchronize);
    observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={container}
      className="min-h-40 min-w-0 flex-1 overflow-auto rounded-md border overscroll-contain scroll-pl-28 scroll-pt-10 [&_[data-slot=table-container]]:overflow-visible [&_thead]:sticky [&_thead]:top-0 [&_thead]:z-30 [&_thead]:bg-background [&_th]:border-r [&_th]:bg-background"
      onFocusCapture={(event) => {
        if (!(event.target instanceof HTMLElement) || !event.currentTarget.contains(event.target)) return;
        const cell = event.target.closest<HTMLElement>('[role="gridcell"]');
        if (!cell) return;
        event.currentTarget.querySelectorAll<HTMLElement>('[role="gridcell"]').forEach((other) => { other.tabIndex = other === cell ? 0 : -1; other.querySelectorAll<HTMLElement>("a, button").forEach((control) => { control.tabIndex = other === cell ? 0 : -1; }); });
        cell.scrollIntoView({ block: "nearest", inline: "nearest" });
      }}
      onKeyDown={(event) => {
        if (!(event.target instanceof HTMLElement) || !event.currentTarget.contains(event.target)) return;
        const cell = event.target.closest<HTMLElement>('[role="gridcell"]');
        if (!cell || event.target !== cell || event.altKey || event.metaKey || event.ctrlKey) return;
        const row = cell.closest("tr");
        if (!row) return;
        const rows = Array.from(event.currentTarget.querySelectorAll("tr")).filter((candidate) => candidate.querySelector('[role="gridcell"]'));
        const cells = Array.from(row.querySelectorAll<HTMLElement>('[role="gridcell"]'));
        const column = cells.indexOf(cell);
        let destination: HTMLElement | undefined;
        switch (event.key) {
          case "ArrowLeft": destination = cells[column - 1]; break;
          case "ArrowRight": destination = cells[column + 1]; break;
          case "ArrowUp": destination = rows[rows.indexOf(row) - 1]?.querySelectorAll<HTMLElement>('[role="gridcell"]')[column]; break;
          case "ArrowDown": destination = rows[rows.indexOf(row) + 1]?.querySelectorAll<HTMLElement>('[role="gridcell"]')[column]; break;
          case "Home": destination = cells[0]; break;
          case "End": destination = cells.at(-1); break;
          default: return;
        }
        event.preventDefault();
        destination?.focus();
      }}
    >
      <Table role="grid" aria-label="Sunday meeting schedule" className="w-max min-w-full table-fixed">{children}</Table>
    </div>
  );
}
