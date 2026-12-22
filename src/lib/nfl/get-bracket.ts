import "server-only";
import { cacheLife } from "next/cache";
import { getDb } from "@/lib/mongodb";
import { buildBracket, type Bracket, type RawSeriesDoc } from "./bracket";

/** Seasons that have an NFL playoff bracket in Mongo, newest first. */
export async function getBracketSeasons(): Promise<number[]> {
  "use cache";
  cacheLife("hours");
  const db = await getDb();
  const seasons = await db.collection<RawSeriesDoc>("series").distinct("season", { league: "nfl" });
  return seasons.filter((s): s is number => typeof s === "number").sort((a, b) => b - a);
}

/** One season's bracket, or null if cg-api hasn't published it. */
export async function getBracket(season: number): Promise<Bracket | null> {
  "use cache";
  const db = await getDb();
  const doc = await db
    .collection<RawSeriesDoc>("series")
    .findOne({ league: "nfl", season }, { projection: { _id: 0, league: 1, season: 1, weeks: 1 } });

  if (!doc) {
    cacheLife("minutes"); // it may appear any time once the regular season ends
    return null;
  }
  const bracket = buildBracket(doc);
  // A finished bracket never changes; one in progress has live scores.
  if (bracket.complete) cacheLife("weeks");
  else cacheLife("minutes");
  return bracket;
}
