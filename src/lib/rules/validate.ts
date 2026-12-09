import type { LeagueRules, TiebreakStep } from "./types";

/**
 * Checks a parsed league-rules JSON beyond what the JSON Schema can express
 * (seed ranges, cross-references, step parameters). Returns every problem
 * found, so a bad file can be fixed in one pass.
 */
export function validateLeagueRules(raw: unknown, expectedLeague?: string): string[] {
  const errors: string[] = [];
  const err = (path: string, msg: string) => errors.push(`${path}: ${msg}`);
  const isObj = (v: unknown): v is Record<string, unknown> =>
    typeof v === "object" && v !== null && !Array.isArray(v);
  const isInt = (v: unknown): v is number => Number.isInteger(v);
  const isRange = (v: unknown): v is [number, number] =>
    Array.isArray(v) && v.length === 2 && isInt(v[0]) && isInt(v[1]) && v[0] <= v[1];

  if (!isObj(raw)) return ["root: must be a JSON object"];
  const r = raw as unknown as LeagueRules;

  // --- identity -----------------------------------------------------------
  for (const k of ["league", "name", "rulesVersion"] as const)
    if (typeof r[k] !== "string" || !r[k]) err(k, "must be a non-empty string");
  if (expectedLeague && r.league !== expectedLeague)
    err("league", `is "${r.league}" but the file is ${expectedLeague}.json`);
  if (!isInt(r.season)) err("season", "must be an integer");
  if (!Array.isArray(r.sources)) err("sources", "must be an array");

  // --- structure ----------------------------------------------------------
  const confs = r.structure?.conferences;
  if (!Array.isArray(confs) || !confs.length) err("structure.conferences", "must be a non-empty array");
  else {
    const ids = confs.map((c) => c.id);
    if (new Set(ids).size !== ids.length) err("structure.conferences", "duplicate conference id");
    confs.forEach((c, i) => {
      if (!Array.isArray(c.divisions)) err(`structure.conferences[${i}].divisions`, "must be an array");
      else if (new Set(c.divisions).size !== c.divisions.length)
        err(`structure.conferences[${i}].divisions`, "duplicate division");
    });
  }

  // --- standings ----------------------------------------------------------
  const s = r.standings;
  if (!isObj(s)) err("standings", "missing");
  else {
    if (s.rankBy !== "winPct") err("standings.rankBy", 'only "winPct" is supported');
    if (s.tieValue !== null && !(typeof s.tieValue === "number" && s.tieValue >= 0 && s.tieValue <= 1))
      err("standings.tieValue", "must be null or a number from 0 to 1");
    if (!Array.isArray(s.countedGameKinds) || !s.countedGameKinds.length)
      err("standings.countedGameKinds", "must list at least one game kind");
  }

  // --- postseason ---------------------------------------------------------
  const p = r.postseason;
  const n = p?.seedsPerConference;
  if (!isObj(p)) err("postseason", "missing");
  else if (!isInt(n) || n < 1) err("postseason.seedsPerConference", "must be a positive integer");
  else {
    // Tiers must cover 1..n exactly once, in order.
    let next = 1;
    p.tiers?.forEach((t, i) => {
      const path = `postseason.tiers[${i}]`;
      if (!isRange(t.seeds)) return err(path, "seeds must be [first, last]");
      if (t.seeds[0] !== next) err(path, `starts at seed ${t.seeds[0]}, expected ${next}`);
      if (!["bye", "playoffs", "playIn"].includes(t.kind)) err(path, `unknown kind "${t.kind}"`);
      next = t.seeds[1] + 1;
    });
    if (next !== n + 1) err("postseason.tiers", `must cover seeds 1–${n} with no gaps`);

    const dws = p.divisionWinnerSeeds;
    if (dws !== null) {
      if (!isRange(dws) || dws[0] < 1 || dws[1] > n) err("postseason.divisionWinnerSeeds", `must be null or a range within 1–${n}`);
      else if (Array.isArray(confs))
        confs.forEach((c) => {
          if (dws[1] - dws[0] + 1 !== c.divisions?.length)
            err("postseason.divisionWinnerSeeds", `reserves ${dws[1] - dws[0] + 1} seeds but ${c.id} has ${c.divisions?.length} divisions`);
        });
    }

    const playInTier = p.tiers?.find((t) => t.kind === "playIn");
    if (playInTier && !p.playIn) err("postseason.playIn", "required when a tier has kind playIn");
    if (!playInTier && p.playIn) err("postseason.playIn", "set but no tier has kind playIn");
    if (playInTier && p.playIn) {
      const [lo, hi] = playInTier.seeds;
      const gameIds = new Set(p.playIn.games.map((g) => g.id));
      if (gameIds.size !== p.playIn.games.length) err("postseason.playIn.games", "duplicate game id");
      const seenSeeds = new Set<number>();
      p.playIn.games.forEach((g, i) => {
        const path = `postseason.playIn.games[${i}]`;
        for (const side of ["home", "away"] as const) {
          const [kind, ref] = String(g[side]).split(":");
          if (kind === "seed") {
            const seed = Number(ref);
            if (seed < lo || seed > hi) err(`${path}.${side}`, `seed ${seed} is outside the play-in tier ${lo}–${hi}`);
            seenSeeds.add(seed);
          } else if (kind === "winner" || kind === "loser") {
            if (!gameIds.has(ref)) err(`${path}.${side}`, `unknown game "${ref}"`);
            const src = p.playIn!.games.find((x) => x.id === ref);
            if (src && src[kind] !== `game:${g.id}`)
              err(`${path}.${side}`, `game "${ref}" ${kind} should be "game:${g.id}"`);
          } else err(`${path}.${side}`, `must be seed:N, winner:ID or loser:ID`);
        }
        for (const out of ["winner", "loser"] as const) {
          const [kind, ref] = String(g[out]).split(":");
          if (kind === "game" && !gameIds.has(ref)) err(`${path}.${out}`, `unknown game "${ref}"`);
          else if (kind === "seed" && (Number(ref) < lo || Number(ref) > hi))
            err(`${path}.${out}`, `seed ${ref} is outside the play-in tier ${lo}–${hi}`);
          else if (!["game", "seed", "eliminated"].includes(kind))
            err(`${path}.${out}`, "must be seed:N, game:ID or eliminated");
        }
      });
      for (let seed = lo; seed <= hi; seed++)
        if (!seenSeeds.has(seed)) err("postseason.playIn.games", `seed ${seed} never plays`);
    }
  }

  // --- tiebreakers --------------------------------------------------------
  const t = r.tiebreakers;
  if (!isObj(t) || !isObj(t.procedures) || !Object.keys(t.procedures).length)
    return [...errors, "tiebreakers.procedures: must define at least one procedure"];

  let usesPostseasonEligible = false;
  const checkStep = (step: TiebreakStep, path: string) => {
    if (!step.label) err(path, "label is required");
    switch (step.type) {
      case "winPct":
        if (!["tiedTeams", "division", "conference", "common", "postseasonEligibleSameConference", "postseasonEligibleOtherConference"].includes(step.vs))
          err(`${path}.vs`, `unknown opponent set "${step.vs}"`);
        if (step.vs.startsWith("postseasonEligible")) usesPostseasonEligible = true;
        if (step.sweepOnly && step.vs !== "tiedTeams") err(path, "sweepOnly only applies to vs: tiedTeams");
        if (step.minGames !== undefined && !(isInt(step.minGames) && step.minGames > 0)) err(`${path}.minGames`, "must be a positive integer");
        break;
      case "pointsRank":
        if (!["conference", "league"].includes(step.among)) err(`${path}.among`, `unknown value "${step.among}"`);
        break;
      case "netPoints":
      case "netTouchdowns":
        if (!["all", "division", "conference", "common"].includes(step.games)) err(`${path}.games`, `unknown value "${step.games}"`);
        break;
      case "divisionWinner":
      case "strengthOfVictory":
      case "strengthOfSchedule":
      case "random":
        break;
      default:
        err(`${path}.type`, `unknown step type "${(step as { type: string }).type}" (the engine has no code for it)`);
    }
  };

  for (const [name, proc] of Object.entries(t.procedures)) {
    const base = `tiebreakers.procedures.${name}`;
    if (!["sameDivision", "differentDivisions", "any"].includes(proc.appliesTo))
      err(`${base}.appliesTo`, `unknown value "${proc.appliesTo}"`);
    const two = proc.twoTeam?.steps;
    if (!Array.isArray(two) || !two.length) { err(`${base}.twoTeam.steps`, "must be a non-empty array"); continue; }
    two.forEach((st, i) => checkStep(st, `${base}.twoTeam.steps[${i}]`));

    const mt = proc.multiTeam;
    if (!isObj(mt)) { err(`${base}.multiTeam`, "missing"); continue; }
    const multi = mt.steps === "sameAsTwoTeam" ? two : mt.steps;
    if (!Array.isArray(multi) || !multi.length) err(`${base}.multiTeam.steps`, 'must be a non-empty array or "sameAsTwoTeam"');
    else if (mt.steps !== "sameAsTwoTeam") multi.forEach((st, i) => checkStep(st, `${base}.multiTeam.steps[${i}]`));
    if (!["topOnly", "partitions"].includes(mt.advance)) err(`${base}.multiTeam.advance`, `unknown value "${mt.advance}"`);
    for (const k of ["whenTwoRemain", "whenThreeOrMoreRemain"] as const) {
      const rr = mt[k];
      const target = rr?.procedure === "twoTeam" ? two : rr?.procedure === "multiTeam" ? multi : null;
      if (!target) err(`${base}.multiTeam.${k}.procedure`, 'must be "twoTeam" or "multiTeam"');
      else if (!isInt(rr.restartAtStep) || rr.restartAtStep < 1 || rr.restartAtStep > (Array.isArray(target) ? target.length : 0))
        err(`${base}.multiTeam.${k}.restartAtStep`, "is out of range");
    }
    for (const steps of [two, multi])
      if (Array.isArray(steps) && steps.at(-1)?.type !== "random")
        err(base, `a step list should end with type "random" so every tie resolves`);
  }

  if (usesPostseasonEligible && !isObj(t.postseasonEligible))
    err("tiebreakers.postseasonEligible", "required when a step uses postseasonEligible* opponents");

  if (!Array.isArray(t.seedingOrder) || !t.seedingOrder.length) err("tiebreakers.seedingOrder", "must be a non-empty array");
  else
    t.seedingOrder.forEach((so, i) => {
      if (!t.procedures[so.procedure]) err(`tiebreakers.seedingOrder[${i}]`, `unknown procedure "${so.procedure}"`);
      if (so.seeds !== "all" && p?.divisionWinnerSeeds === null)
        err(`tiebreakers.seedingOrder[${i}]`, `"${so.seeds}" needs postseason.divisionWinnerSeeds`);
    });

  return errors;
}
