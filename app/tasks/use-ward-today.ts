"use client";

import { useEffect, useState } from "react";
import { localToday } from "@/lib/sunday-meetings/calendar";

export function useWardToday(timeZone: string, initialToday: string): string {
  const [today, setToday] = useState(initialToday);
  useEffect(() => {
    const refresh = () => setToday(localToday(timeZone));
    refresh();
    let timer: number;
    const schedule = () => {
      timer = window.setTimeout(() => {
        refresh();
        schedule();
      }, 60_000 - (Date.now() % 60_000));
    };
    schedule();
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [timeZone]);
  return today;
}
