import type { Bet } from "@/lib/supabase/database.types";

/** What an open bet returns if it wins, stake included. Mirrors american_profit() in the core schema. */
export function potentialReturn(odds: number, stake: number): number {
  const profit = odds < 0 ? (stake * 100) / -odds : (stake * odds) / 100;
  return stake + Math.floor(profit);
}

/** American odds and spread lines always show their sign: +150, -110, +3.5. */
export function signed(n: number): string {
  return n > 0 ? `+${n}` : String(n);
}

/** Open bets by the next game to start; settled ones by the latest result. */
export function splitBets<T extends Pick<Bet, "status" | "game_starts_at" | "settled_at">>(bets: T[]): { open: T[]; settled: T[] } {
  const time = (iso: string | null) => (iso ? Date.parse(iso) : 0);
  return {
    open: bets.filter((b) => b.status === "open").sort((a, b) => time(a.game_starts_at) - time(b.game_starts_at)),
    settled: bets.filter((b) => b.status !== "open").sort((a, b) => time(b.settled_at) - time(a.settled_at)),
  };
}
