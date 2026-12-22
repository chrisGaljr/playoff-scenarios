import type { Locale } from "../config";
import { en, type Dictionary } from "./en";
import { hu } from "./hu";

export type { Dictionary };

/** Both languages are small, so they are imported directly (no lazy loading needed). */
export const dictionaries: Record<Locale, Dictionary> = { en, hu };
