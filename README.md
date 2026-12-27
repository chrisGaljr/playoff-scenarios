# playoff-scenarios

A Next.js app that shows NFL playoff chances and answers "is it possible?" questions, such as *the Packers make the playoffs and the Lions miss*. When the answer is yes, it shows one scenario that gets there.

## Features

- **Standings calculator** (`/nfl`): records, division tables and seeds 1–16 per conference, computed with the official NFL tiebreakers. Pick winners (or ties) for remaining games and the tables update.
- **Playoff %**: each team's current playoff chance. Teams are only shown as *Eliminated* or *Clinched* when that's been proven.
- **Is it possible?**: combine any number of "team makes / misses the playoffs" conditions. The answer is one of:
  - **Possible**: one example scenario, which you can apply to the tables. It's checked with the standings engine, so it's guaranteed.
  - **Not possible**: proven, with the reason (e.g. the team is eliminated, or someone has to win that division).
  - **No scenario found**: the search ran out of tries. It's very likely impossible, but not proven: there are 2^79 ways to finish the season after week 13.
- **Rooting guide** (optional): the remaining games that matter most for one team.
- **Playoff bracket** (`/nfl/bracket`): each season's playoff bracket with seeds, byes, scores and the champion, read from the Mongo `series` collection (written by cg-api from NFL.com).
- **NBA playoff bracket** (`/nba/bracket`): every best-of-seven series from the first round to the Finals, from the same `series` collection.
- **Bracket picks** (`/profile/brackets/nfl`, `/profile/brackets/nba`): fill out the whole bracket before the lock time an admin sets, with a winning margin for every NFL game or a length for every NBA series. Unfinished brackets can be saved but don't count. After the lock, picks are marked right or wrong and complete brackets are public at `/players/[id]/brackets/[sport]`. No scoring yet. `supabase/test-seasons.sql` sets up test seasons on the finished 2025 playoffs.
- **Admin** (`/profile/admin`): create seasons and edit each one's name, dates, bankroll, stake limits and bracket lock. Only for users in the Supabase `admins` table; everyone else gets the 404 page. To add one, run this in the Supabase SQL editor: `insert into public.admins (user_id) select id from auth.users where email = '…';`

## League rules as JSON

Playoff format and tiebreakers live in `config/leagues/<league>.json` (`nfl.json`, `nba.json`), not in code:

- The server reads them at request time, so a file can be swapped without a rebuild or restart.
- Set `LEAGUE_RULES_DIR` to read them from another folder.
- Each file is validated on load. `config/leagues/league-rules.schema.json` gives editor autocomplete.
- Reordering, removing or changing tiebreak steps only needs a JSON edit. A new kind of step needs code in `src/lib/standings/engine.ts`.

## Setup

```bash
npm install
cp .env.example .env   # then set DATABASE_URL (MongoDB)
```

**Data:** the NFL page and tests use a saved snapshot of the season in `fixtures/nfl/`. That data isn't included in this repository, so the app won't build and the tests won't run until a snapshot is in place (`src/lib/nfl/fixture.ts` imports it).

## Run

```bash
npm run dev    # http://localhost:3000/nfl
npm test       # Vitest
npm run build
```

## Layout

| Path | What |
|---|---|
| `config/leagues/` | League rules JSON + schema |
| `src/lib/rules/` | Rules types, loader and validator |
| `src/lib/standings/` | League-agnostic engine: standings, tiebreakers, "is it possible?" search, rooting guide |
| `src/lib/nfl/` | NFL teams, types, data adapter, playoff bracket (`bracket.ts`, `get-bracket.ts`), tests |
| `src/lib/nba/` | NBA playoff bracket (`bracket.ts`, `get-bracket.ts`), team colors, tests |
| `src/lib/picks/` | Bracket picks: slots, reseeding, team swaps, results (`picks.ts`, `field.ts`), loading (`get-picks.ts`), tests |
| `src/app/[lang]/nfl/`, `src/app/[lang]/nba/` | The NFL and NBA pages |

Built with Next.js 16 (App Router, Cache Components), React 19, Tailwind CSS 4 and Vitest.
