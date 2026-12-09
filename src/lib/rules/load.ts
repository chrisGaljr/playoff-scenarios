import "server-only";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import type { LeagueRules } from "./types";
import { validateLeagueRules } from "./validate";

/**
 * League rules are read from disk at request time, not bundled, so a file
 * can be swapped on the server without a rebuild or restart.
 *
 * Directory: $LEAGUE_RULES_DIR, else <project>/config/leagues.
 * Each file is re-read only when its modified time changes.
 */
export const rulesDir = () =>
  process.env.LEAGUE_RULES_DIR ?? path.join(process.cwd(), "config", "leagues");

export class LeagueRulesError extends Error {
  constructor(public league: string, public file: string, public problems: string[]) {
    super(`Invalid rules for "${league}" (${file}):\n  - ${problems.join("\n  - ")}`);
    this.name = "LeagueRulesError";
  }
}

const cache = new Map<string, { mtimeMs: number; rules: LeagueRules }>();
const LEAGUE_ID = /^[a-z0-9-]+$/;

export async function loadLeagueRules(league: string): Promise<LeagueRules> {
  if (!LEAGUE_ID.test(league)) throw new Error(`Invalid league id "${league}"`);
  const file = path.join(rulesDir(), `${league}.json`);

  let mtimeMs: number;
  try {
    mtimeMs = (await stat(/*turbopackIgnore: true*/ file)).mtimeMs;
  } catch {
    throw new Error(`No rules file for league "${league}" at ${file}`);
  }
  const hit = cache.get(file);
  if (hit && hit.mtimeMs === mtimeMs) return hit.rules;

  let raw: unknown;
  try {
    raw = JSON.parse(await readFile(/*turbopackIgnore: true*/ file, "utf8"));
  } catch (e) {
    throw new LeagueRulesError(league, file, [`not valid JSON: ${(e as Error).message}`]);
  }
  const problems = validateLeagueRules(raw, league);
  if (problems.length) throw new LeagueRulesError(league, file, problems);

  const rules = raw as LeagueRules;
  cache.set(file, { mtimeMs, rules });
  return rules;
}

/** League ids that have a rules file, e.g. ["nba", "nfl"]. */
export async function listLeagues(): Promise<string[]> {
  const files = await readdir(/*turbopackIgnore: true*/ rulesDir());
  return files
    .filter((f) => f.endsWith(".json") && !f.endsWith(".schema.json"))
    .map((f) => f.slice(0, -".json".length))
    .filter((id) => LEAGUE_ID.test(id))
    .sort();
}
