/** Primary team colors by tricode, for the color stripes. */
const teamColors: Record<string, string> = {
  ATL: "#E03A3E", BOS: "#007A33", BKN: "#777D84", CHA: "#1D1160", CHI: "#CE1141",
  CLE: "#860038", DAL: "#00538C", DEN: "#0E2240", DET: "#C8102E", GSW: "#1D428A",
  HOU: "#CE1141", IND: "#FDBB30", LAC: "#C8102E", LAL: "#552583", MEM: "#5D76A9",
  MIA: "#98002E", MIL: "#00471B", MIN: "#0C2340", NOP: "#0C2340", NYK: "#F58426",
  OKC: "#007AC1", ORL: "#0077C0", PHI: "#006BB6", PHX: "#E56020", POR: "#E03A3E",
  SAC: "#5A2D81", SAS: "#A0A7AC", TOR: "#CE1141", UTA: "#002B5C", WAS: "#002B5C",
};

export const nbaColorOf = (tricode: string) => teamColors[tricode] ?? "var(--ink3)";
