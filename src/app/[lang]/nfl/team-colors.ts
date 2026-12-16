/** Primary team colors by abbreviation, for the color stripes in tables. */
export const teamColors: Record<string, string> = {
  PIT: "#FFB612", NE: "#002244", LAC: "#0080C6", IND: "#002C5F",
  KC: "#E31837", CIN: "#FB4F14", HOU: "#A71930", DEN: "#FB4F14",
  NYJ: "#125740", JAX: "#006778", MIA: "#008E97", BUF: "#00338D",
  CLE: "#311D00", TEN: "#4B92DB", BAL: "#241773", LV: "#A5ACAF",
  NO: "#D3BC8D", PHI: "#004C54", SF: "#AA0000", CHI: "#0B162A",
  DET: "#0076B6", CAR: "#0085CA", LAR: "#003594", ARI: "#97233F",
  TB: "#D50A0A", WAS: "#5A1414", NYG: "#0B2265", DAL: "#041E42",
  ATL: "#A71930", MIN: "#4F2683", GB: "#203731", SEA: "#002244",
};

export const colorOf = (abbr: string) => teamColors[abbr] ?? "var(--ink3)";
