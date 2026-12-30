"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Table } from "@/components/ui/table";

const cellSelector = '[role="gridcell"]';

function setSelected(cell: HTMLTableCellElement, selected: boolean) {
  cell.tabIndex = selected ? 0 : -1;
  cell.setAttribute("aria-selected", String(selected));
  for (const control of cell.querySelectorAll<HTMLElement>("a, button")) {
    control.tabIndex = cell.tabIndex;
  }
}

function nextCell(cell: HTMLTableCellElement, key: string) {
  const row = cell.parentElement;
  if (!(row instanceof HTMLTableRowElement)) return;
  const col = cell.cellIndex;
  switch (key) {
    case "Home":
      return row.cells[0];
    case "End":
      return row.cells[row.cells.length - 1];
    case "ArrowLeft":
      return row.cells[col - 1] ?? cell;
    case "ArrowRight":
      return row.cells[col + 1] ?? cell;
    case "ArrowUp":
    case "ArrowDown": {
      const nextRow =
        key === "ArrowUp" ? row.previousElementSibling : row.nextElementSibling;
      const next = nextRow instanceof HTMLTableRowElement && nextRow.cells[col];
      return next && next.matches(cellSelector) ? next : cell;
    }
  }
}

export function SundayScheduleGrid({ children }: { children: ReactNode }) {
  const t = useTranslations("sundayMeetings.schedule");
  const container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const grid = container.current;
    if (!grid) return;
    function syncTabStops() {
      const cells = grid?.querySelectorAll<HTMLTableCellElement>(cellSelector);
      if (!cells?.length) return;
      const active =
        Array.from(cells).find((cell) => cell.tabIndex === 0) ?? cells[0];
      cells.forEach((cell) => setSelected(cell, cell === active));
    }
    // A refreshed row or assignment can introduce new focusable chip controls.
    syncTabStops();
    const observer = new MutationObserver(syncTabStops);
    observer.observe(grid, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={container}
      className="min-h-32 min-w-0 flex-1 overflow-auto overscroll-contain rounded-md border scroll-pl-(--date-width) scroll-pt-10 [--date-width:6rem] sm:[--date-width:9.5rem] [&_[data-slot=table-container]]:overflow-visible [&_thead]:sticky [&_thead]:top-0 [&_thead]:z-30 [&_th]:border-r [&_th]:bg-muted [&_th]:font-bold"
      onFocusCapture={(event) => {
        if (!event.currentTarget.contains(event.target)) return;
        const cell = event.target.closest<HTMLTableCellElement>(cellSelector);
        if (!cell) return;
        const previous =
          event.currentTarget.querySelector<HTMLTableCellElement>(
            '[aria-selected="true"][role="gridcell"]',
          );
        if (previous !== cell) {
          if (previous) setSelected(previous, false);
          setSelected(cell, true);
        }
        cell.scrollIntoView({ block: "nearest", inline: "nearest" });
      }}
      onKeyDown={(event) => {
        const target = event.target;
        if (
          !(target instanceof HTMLTableCellElement) ||
          !target.matches(cellSelector) ||
          event.altKey ||
          event.metaKey ||
          event.ctrlKey
        )
          return;
        const next = nextCell(target, event.key);
        if (!next) return;
        event.preventDefault();
        next.focus({ preventScroll: true });
      }}
    >
      <Table
        role="grid"
        aria-label={t("gridLabel")}
        aria-describedby="schedule-keyboard-help"
        className="w-max min-w-full"
      >
        {children}
      </Table>
    </div>
  );
}
