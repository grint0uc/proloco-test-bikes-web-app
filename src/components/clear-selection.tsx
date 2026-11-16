"use client";
import { useEffect } from "react";
import { clearCartLines } from "@/lib/cart";

/** Empties the catalog selection once a reservation is confirmed. */
export function ClearSelection() {
  useEffect(() => { clearCartLines(); }, []);
  return null;
}
