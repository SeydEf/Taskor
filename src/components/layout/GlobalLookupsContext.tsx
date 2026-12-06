"use client";

import { createContext, useContext } from "react";
import type { GlobalLookupOptions } from "./QuickAddModal";

const GlobalLookupsContext = createContext<GlobalLookupOptions>({
  projects: [],
  employees: [],
  teams: [],
  tasks: [],
  statuses: [],
  todayJalali: "",
});

export const GlobalLookupsProvider = GlobalLookupsContext.Provider;

export function useGlobalLookups(): GlobalLookupOptions {
  return useContext(GlobalLookupsContext);
}
