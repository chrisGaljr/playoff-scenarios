import type { Bracket, BracketGame, BracketTeam, ConferenceBracket } from "../nfl/bracket";
import type { NbaBracket, NbaConference, NbaSeries, NbaTeam } from "../nba/bracket";
import { nbaColorOf } from "../nba/team-colors";
import { ROUND_COUNT, type Field, type PickTeam, type Results } from "./picks";

/** Turns the real brackets into what players pick from, and into results to check the picks against. */

/** The NFL field, or null until both conferences' seven teams are set. */
export function nflField(b: Bracket): Field | null {
  const teams: Record<string, PickTeam> = {};
  const first: Field["first"] = {};
  const add = (t: BracketTeam) => {
    teams[t.id] = { id: t.id, abbr: t.abbr, name: t.fullName, seed: t.seed!, record: t.record, color: t.color, logo: t.logo };
  };

  const conference = (c: ConferenceBracket, prefix: string): string | null => {
    const bye = c.byes.find((t) => t.seed === 1);
    if (!bye) return null;
    add(bye);
    for (const [home, away] of [[4, 5], [3, 6], [2, 7]]) {
      const game = c.WC.find((g) => g.home.seed === home && g.away.seed === away);
      if (!game) return null;
      add(game.away);
      add(game.home);
      first[`${prefix}-wc-${home}v${away}`] = [game.away.id, game.home.id];
    }
    return bye.id;
  };

  const l = conference(b.AFC, "afc");
  const r = conference(b.NFC, "nfc");
  return l && r ? { sport: "nfl", season: b.season, teams, first, byes: { l, r } } : null;
}

/** The NBA field, or null until all 16 teams are known (after the play-in). */
export function nbaField(b: NbaBracket): Field | null {
  const teams: Record<string, PickTeam> = {};
  const first: Field["first"] = {};
  const add = (t: NbaTeam) => {
    teams[t.id] = {
      id: String(t.id), abbr: t.abbr, name: t.fullName, seed: t.seed!, record: t.record, color: nbaColorOf(t.abbr), logo: t.logo,
    };
  };

  for (const [prefix, conference] of [["west", b.west], ["east", b.east]] as const) {
    for (const [i, series] of conference.R1.entries()) {
      const top = series?.top.team;
      const bottom = series?.bottom.team;
      if (!top?.seed || !bottom?.seed) return null;
      add(top);
      add(bottom);
      first[`${prefix}-r1-${i}`] = [String(top.id), String(bottom.id)];
    }
  }
  return { sport: "nba", season: b.season, teams, first, byes: null };
}

function collect(rounds: { winner: string | null; teams: string[] }[][]): Results {
  const results: Results = { won: Array.from({ length: ROUND_COUNT }, () => []), out: [] };
  rounds.forEach((games, round) => {
    for (const { winner, teams } of games) {
      if (winner === null) continue;
      results.won[round].push(winner);
      results.out.push(...teams.filter((id) => id !== winner));
    }
  });
  return results;
}

export function nflResults(b: Bracket): Results {
  const read = (games: BracketGame[]) => games.map((g) => ({ winner: g.winnerId, teams: [g.away.id, g.home.id] }));
  return collect([
    read([...b.AFC.WC, ...b.NFC.WC]),
    read([...b.AFC.DIV, ...b.NFC.DIV]),
    read([...b.AFC.CONF, ...b.NFC.CONF]),
    read(b.superBowl ? [b.superBowl] : []),
  ]);
}

export function nbaResults(b: NbaBracket): Results {
  const read = (list: (NbaSeries | null)[]) =>
    list.filter((s) => s !== null).map((s) => ({
      winner: s.winnerId === null ? null : String(s.winnerId),
      teams: [s.top.team, s.bottom.team].filter((t) => t !== null).map((t) => String(t.id)),
    }));
  const both = (get: (c: NbaConference) => (NbaSeries | null)[]) => read([...get(b.west), ...get(b.east)]);
  return collect([both((c) => c.R1), both((c) => c.R2), both((c) => [c.CF]), read([b.finals])]);
}
