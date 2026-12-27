"use client";
import { useSyncExternalStore } from "react";

// Pages are prerendered, so the HTML carries the year of the build (set in next.config.ts).
// The visitor's own clock takes over after hydration, without a mismatch.
const BUILD_YEAR = Number(process.env.NEXT_PUBLIC_BUILD_YEAR);

const subscribe = () => () => {};
const getYear = () => new Date().getFullYear();
const getBuildYear = () => BUILD_YEAR;

export default function CurrentYear() {
  return <>{useSyncExternalStore(subscribe, getYear, getBuildYear)}</>;
}
