import type { Conference, Division, Team } from "./types";

// [id, abbr, location, name, conference, division]
const rows: [string, string, string, string, Conference, Division][] = [
  // AFC
  ["10400610-c40e-a673-1743-2ce2a5d5d731", "BUF", "Buffalo", "Bills", "AFC", "East"],
  ["10402700-1662-d8ad-f45c-0b0ea460d045", "MIA", "Miami", "Dolphins", "AFC", "East"],
  ["10403200-69ab-9ea6-5af5-e240fbc08bea", "NE", "New England", "Patriots", "AFC", "East"],
  ["10403430-1bc3-42c4-c7d8-39f38aed5f12", "NYJ", "New York", "Jets", "AFC", "East"],
  ["10400325-48de-3d6a-be29-8f829437f4c8", "BAL", "Baltimore", "Ravens", "AFC", "North"],
  ["10400920-57c1-7656-e77e-1af3d900483e", "CIN", "Cincinnati", "Bengals", "AFC", "North"],
  ["10401050-5e38-b907-1be1-55b91b19c057", "CLE", "Cleveland", "Browns", "AFC", "North"],
  ["10403900-8251-6892-d81c-4348525c2d47", "PIT", "Pittsburgh", "Steelers", "AFC", "North"],
  ["10402120-b0bc-693d-098a-803014096eb0", "HOU", "Houston", "Texans", "AFC", "South"],
  ["10402200-2ea3-84c3-e627-6a6b3b39d56d", "IND", "Indianapolis", "Colts", "AFC", "South"],
  ["10402250-89fe-7b86-ef98-9062cd354256", "JAX", "Jacksonville", "Jaguars", "AFC", "South"],
  ["10402100-447f-396e-8149-0a434ffb2f23", "TEN", "Tennessee", "Titans", "AFC", "South"],
  ["10401400-b89b-96e5-55d1-caa7e18de3d8", "DEN", "Denver", "Broncos", "AFC", "West"],
  ["10402310-a47e-10ea-7442-16b633633637", "KC", "Kansas City", "Chiefs", "AFC", "West"],
  ["10402520-96bf-e9f2-4f68-8521ca896060", "LV", "Las Vegas", "Raiders", "AFC", "West"],
  ["10404400-3b35-073f-197e-194bb8240723", "LAC", "Los Angeles", "Chargers", "AFC", "West"],
  // NFC
  ["10401200-a308-98ca-ad5f-95df2fefea68", "DAL", "Dallas", "Cowboys", "NFC", "East"],
  ["10403410-997c-9c75-256b-3b012f468bd0", "NYG", "New York", "Giants", "NFC", "East"],
  ["10403700-b939-3cbd-3d16-24d4d6742fa2", "PHI", "Philadelphia", "Eagles", "NFC", "East"],
  ["10405110-ec3c-669e-2614-db3dc1736e95", "WAS", "Washington", "Commanders", "NFC", "East"],
  ["10400810-db30-43d6-221c-620006f3ca19", "CHI", "Chicago", "Bears", "NFC", "North"],
  ["10401540-f97c-2d19-6fcd-fac6490a48b7", "DET", "Detroit", "Lions", "NFC", "North"],
  ["10401800-ab22-323d-721a-cee4713c4c2d", "GB", "Green Bay", "Packers", "NFC", "North"],
  ["10403000-5851-f9d5-da45-78365a05b6b0", "MIN", "Minnesota", "Vikings", "NFC", "North"],
  ["10400200-f401-4e53-5175-0974e4f16cf7", "ATL", "Atlanta", "Falcons", "NFC", "South"],
  ["10400750-259b-33ac-eee3-a3852e83cd1f", "CAR", "Carolina", "Panthers", "NFC", "South"],
  ["10403300-f235-cf9b-6d3a-2f182be48dd1", "NO", "New Orleans", "Saints", "NFC", "South"],
  ["10404900-d59e-b449-ef75-961e09ca027e", "TB", "Tampa Bay", "Buccaneers", "NFC", "South"],
  ["10403800-517c-7b8c-65a3-c61b95d86123", "ARI", "Arizona", "Cardinals", "NFC", "West"],
  ["10402510-8931-0d5f-9815-79bb79649a65", "LAR", "Los Angeles", "Rams", "NFC", "West"],
  ["10404500-e7cb-7fce-3f10-4eeb269bd179", "SF", "San Francisco", "49ers", "NFC", "West"],
  ["10404600-adcd-28ac-5826-b4d95ec2a228", "SEA", "Seattle", "Seahawks", "NFC", "West"],
];

export const teams: Team[] = rows.map(([id, abbr, location, name, conference, division]) => ({
  id,
  abbr,
  location,
  name,
  fullName: `${location} ${name}`,
  conference,
  division,
}));

export const teamsById = new Map(teams.map((t) => [t.id, t]));
export const teamsByAbbr = new Map(teams.map((t) => [t.abbr, t]));
