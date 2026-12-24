"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { CATEGORIES, type Category } from "@/convex/lib/catalog";

export type BoardFilters = { search: string; category?: Category; availableOnly: boolean };

function fromParams(params: URLSearchParams): BoardFilters {
  return {
    search: params.get("q") ?? "",
    category: CATEGORIES.find((category) => category === params.get("category")),
    availableOnly: params.has("available"),
  };
}

function toUrl({ search, category, availableOnly }: BoardFilters) {
  const params = new URLSearchParams();
  if (search) params.set("q", search);
  if (category) params.set("category", category);
  if (availableOnly) params.set("available", "");
  return params.size > 0 ? `?${params}` : window.location.pathname;
}

/**
 * Filters start from the address bar and are copied back to it, so Back and shared
 * links restore them. State leads: the router updates too late for a text input.
 */
export function useBoardFilters() {
  const params = useSearchParams();
  const [filters, set] = useState(() => fromParams(new URLSearchParams(params)));

  function setFilters(change: Partial<BoardFilters>) {
    const next = { ...filters, ...change };
    set(next);
    window.history.replaceState(null, "", toUrl(next));
  }

  return { filters, setFilters };
}
