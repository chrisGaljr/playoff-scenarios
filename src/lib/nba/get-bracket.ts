import "server-only";
import { cacheLife } from "next/cache";
import { getDb } from "@/lib/mongodb";
import { buildNbaBracket, type NbaBracket, type RawNbaDoc } from "./bracket";

/** Seasons that have an NBA playoff bracket in Mongo, newest first. */
export async function getNbaBracketSeasons(): Promise<number[]> {
  "use cache";
  cacheLife("hours");
  const db = await getDb();
  const seasons = await db.collection<RawNbaDoc>("series").distinct("season", { league: "nba" });
  return seasons.filter((s): s is number => typeof s === "number").sort((a, b) => b - a);
}

/** One season's bracket, or null if cg-api hasn't published it. */
export async function getNbaBracket(season: number): Promise<NbaBracket | null> {
  "use cache";
  const db = await getDb();
  const doc = await db
    .collection<RawNbaDoc>("series")
    .findOne({ league: "nba", season }, { projection: { _id: 0, league: 1, season: 1, "bracket.playoffBracketSeries": 1 } });

  const bracket = doc && buildNbaBracket(doc);
  // A finished bracket never changes; one in progress (or not out yet) does.
  if (bracket?.champion) cacheLife("weeks");
  else cacheLife("minutes");
  return bracket;
}
