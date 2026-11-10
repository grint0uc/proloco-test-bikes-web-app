"use client";
import { useEffect } from "react";

/** Empties the catalog selection once a reservation is confirmed. */
export function ClearSelection() {
  useEffect(() => { try { localStorage.removeItem("plc-izbor"); } catch { /* storage unavailable */ } }, []);
  return null;
}
