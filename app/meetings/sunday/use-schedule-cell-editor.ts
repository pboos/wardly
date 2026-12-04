"use client";

import { createContext, useContext, useEffect } from "react";

export type ScheduleCellEditor = {
  open: (seed?: string) => void;
  kind: "picker" | "text";
};

export const ScheduleCellContext = createContext<{
  register: (editor: ScheduleCellEditor) => () => void;
  restoreFocus: () => void;
} | null>(null);

export function useScheduleCellEditor(
  open: (seed?: string) => void,
  kind: "picker" | "text" = "picker",
): (() => void) | undefined {
  const cell = useContext(ScheduleCellContext);
  useEffect(() => cell?.register({ open, kind }), [cell, open, kind]);
  return cell?.restoreFocus;
}
