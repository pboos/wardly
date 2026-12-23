"use client";

import { createContext } from "react";
import type { HymnLocale } from "@/lib/hymns/locales";

export const TaskLanguage = createContext<HymnLocale>("en");
