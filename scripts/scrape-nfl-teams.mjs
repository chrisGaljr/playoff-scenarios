#!/usr/bin/env node
/**
 * Scrapes the 32 NFL teams (with current standings) from ESPN's unofficial API
 * and upserts them into the Mongo `teams` collection, next to the NBA teams.
 *
 *   node --env-file=.env scripts/scrape-nfl-teams.mjs [season]           # dry run
 *   node --env-file=.env scripts/scrape-nfl-teams.mjs [season] --write   # save
 *
 * teamId is the NFL.com UUID used by `nflmatches` (homeTeam.id / awayTeam.id),
 * taken from src/lib/nfl/teams.ts. Docs carry `league: "nfl"`; rerunning
 * updates the same 32 docs (keyed on league + teamId) instead of adding more.
 */
import { readFileSync } from "node:fs";
import { MongoClient } from "mongodb";

const args = process.argv.slice(2);
const write = args.includes("--write");
const season = Number(args.find((a) => /^\d{4}$/.test(a)) ?? 2026);
const ESPN = "https://site.api.espn.com/apis";
const TEAMS_TS = "src/lib/nfl/teams.ts";
const ESPN_ABBR_FIX = { WSH: "WAS" }; // ESPN abbr -> ours

async function getJson(url) {
  const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
}

// Our rows: [id, abbr, location, name, conference, division]
const ours = new Map(
  [...readFileSync(TEAMS_TS, "utf8").matchAll(
    /\["([0-9a-f-]{36})", "([A-Z]+)", "([^"]+)", "([^"]+)", "(AFC|NFC)", "(\w+)"\]/g,
  )].map(([, id, abbr, location, name, conference, division]) => [
    abbr,
    { id, abbr, location, name, conference, division },
  ]),
);
if (ours.size !== 32) throw new Error(`Expected 32 teams in ${TEAMS_TS}, found ${ours.size}`);
const oursFor = (espnAbbr) => {
  const team = ours.get(ESPN_ABBR_FIX[espnAbbr] ?? espnAbbr);
  if (!team) throw new Error(`No team in ${TEAMS_TS} for ESPN abbreviation ${espnAbbr}`);
  return team;
};

const teamsRes = await getJson(`${ESPN}/site/v2/sports/football/nfl/teams`);
const espnTeams = teamsRes.sports[0].leagues[0].teams.map((t) => t.team);

const standingsRes = await getJson(`${ESPN}/v2/sports/football/nfl/standings?season=${season}`);
const standings = new Map(); // espn abbr -> { statName: value }
for (const conf of standingsRes.children) {
  for (const entry of conf.standings.entries) {
    standings.set(
      entry.team.abbreviation,
      Object.fromEntries(entry.stats.map((s) => [s.name, s.value ?? s.displayValue])),
    );
  }
}

const now = new Date();
const docs = espnTeams.map((t) => {
  const team = oursFor(t.abbreviation);
  const stats = standings.get(t.abbreviation);
  if (!stats) throw new Error(`No ${season} standings for ${t.abbreviation}`);
  return {
    league: "nfl",
    season,
    teamId: team.id,
    teamName: team.name,
    teamCity: team.location,
    teamTricode: team.abbr,
    teamSlug: team.name.toLowerCase(),
    conference: team.conference,
    division: team.division,
    teamWins: stats.wins,
    teamLosses: stats.losses,
    teamTies: stats.ties,
    seed: stats.playoffSeed,
    color: t.color,
    logo: t.logos?.[0]?.href,
    espnId: t.id,
    data: JSON.stringify({ espn: t, standings: stats }),
    updatedAt: now,
  };
});
if (new Set(docs.map((d) => d.teamId)).size !== 32) throw new Error("Expected 32 distinct NFL teams");

for (const d of docs.toSorted((a, b) => a.conference.localeCompare(b.conference) || a.seed - b.seed)) {
  console.log(
    `${d.conference} #${String(d.seed).padStart(2)} ${d.teamTricode.padEnd(3)} ${`${d.teamCity} ${d.teamName}`.padEnd(24)} ` +
      `${d.teamWins}-${d.teamLosses}${d.teamTies ? `-${d.teamTies}` : ""}  ${d.division}`,
  );
}

if (!write) {
  console.log(`\nDry run: ${docs.length} teams. Pass --write to save them to Mongo.`);
  process.exit(0);
}

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set (use --env-file=.env)");
const client = await new MongoClient(process.env.DATABASE_URL).connect();
try {
  const teams = client.db().collection("teams");
  const res = await teams.bulkWrite(
    docs.map((d) => ({
      updateOne: {
        filter: { league: "nfl", teamId: d.teamId },
        update: { $set: d, $setOnInsert: { __v: 0 } },
        upsert: true,
      },
    })),
  );
  console.log(`\nSaved: ${res.upsertedCount} inserted, ${res.modifiedCount} updated.`);
  console.log(`teams now holds ${await teams.countDocuments({ league: "nfl" })} NFL docs.`);
} finally {
  await client.close();
}
