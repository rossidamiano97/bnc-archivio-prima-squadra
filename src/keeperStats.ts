// Statistiche portiere per le stagioni gestite dal sito, calcolate dalle distinte.
// Le stagioni dello storico PDF (fino al 2025/2026) restano quelle salvate in goalkeeperSeasonStats.
const LAST_HISTORY_SEASON = "2025-2026";

interface PlayerInput { id: string; role?: string }
interface MatchInput { id: string; seasonId: string; competitionType: string; goalsAgainst: number }
interface AppInput { matchId: string; playerId: string; playerName: string; appearanceStatus: string; goalkeeper?: boolean; goalsConceded?: number }
interface EventInput { matchId: string; playerId?: string; type: string }

export interface KeeperRow {
  id: string; seasonId: string; playerId: string; displayName: string;
  appearances: number; goalsConceded: number; goalsConcededPerAppearance: number;
  penaltySavesRegulation: number; shootoutSaves: number;
  penaltySavesTotal: number; penaltySavesPerAppearance: number; status: string;
}

export const isKeeperApp = (app: { goalkeeper?: boolean }, role?: string) =>
  Boolean(app.goalkeeper) || /port/i.test(role || "");

export function withDerivedKeepers(
  stored: KeeperRow[], players: PlayerInput[], matches: MatchInput[], apps: AppInput[], events: EventInput[],
): KeeperRow[] {
  const storedSeasons = new Set(stored.map((row) => row.seasonId));
  const roles = new Map(players.map((p) => [p.id, p.role]));
  const rows = new Map<string, KeeperRow>();

  for (const match of matches) {
    if (match.seasonId <= LAST_HISTORY_SEASON || storedSeasons.has(match.seasonId)) continue;
    if (match.competitionType === "friendly") continue;

    const keepers = apps.filter((a) =>
      a.matchId === match.id &&
      (a.appearanceStatus === "starter" || a.appearanceStatus === "substitute") &&
      isKeeperApp(a, roles.get(a.playerId)));

    for (const app of keepers) {
      const id = `${match.seasonId}-${app.playerId}`;
      const row = rows.get(id) ?? {
        id, seasonId: match.seasonId, playerId: app.playerId, displayName: app.playerName,
        appearances: 0, goalsConceded: 0, goalsConcededPerAppearance: 0,
        penaltySavesRegulation: 0, shootoutSaves: 0,
        penaltySavesTotal: 0, penaltySavesPerAppearance: 0, status: "published",
      };
      const saves = events.filter((e) =>
        e.matchId === match.id && e.playerId === app.playerId && e.type === "penalty_saved").length;

      row.appearances += 1;
      // Un solo portiere: tutti i gol sono suoi. Con più portieri vale la ripartizione inserita a mano.
      row.goalsConceded += keepers.length === 1 ? match.goalsAgainst || 0 : app.goalsConceded || 0;
      row.penaltySavesRegulation += saves;
      row.penaltySavesTotal += saves;
      row.goalsConcededPerAppearance = row.goalsConceded / row.appearances;
      row.penaltySavesPerAppearance = row.penaltySavesTotal / row.appearances;
      rows.set(id, row);
    }
  }

  return [...stored, ...rows.values()];
}
