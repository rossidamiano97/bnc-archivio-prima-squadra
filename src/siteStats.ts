// Statistiche delle stagioni gestite dal sito, calcolate in lettura da distinte ed eventi.
// Le stagioni dello storico PDF (fino al 2025/2026) restano quelle salvate su Firestore.
const LAST_HISTORY_SEASON = "2025-2026";
export const isSiteSeason = (seasonId: string) => seasonId > LAST_HISTORY_SEASON;

interface PlayerInput { id: string; role?: string; displayName?: string }
interface MatchInput { id: string; seasonId: string; competitionType: string; goalsAgainst: number }
interface AppInput { matchId: string; playerId: string; playerName: string; appearanceStatus: string; goalkeeper?: boolean; goalsConceded?: number }
interface EventInput { matchId: string; playerId?: string; playerName?: string; type: string; assistPlayerId?: string; assistPlayerName?: string }

export interface StatRow {
  id: string; seasonId: string; playerId: string; displayName: string;
  appearances: number; goals: number; assists: number; status: string;
}
export interface KeeperRow {
  id: string; seasonId: string; playerId: string; displayName: string;
  appearances: number; goalsConceded: number; goalsConcededPerAppearance: number;
  penaltySavesRegulation: number; shootoutSaves: number;
  penaltySavesTotal: number; penaltySavesPerAppearance: number; status: string;
}

// Se per lo stesso id esistono piu' schede giocatore, vale quella con ruolo da portiere.
export function playerRole(players: PlayerInput[], id: string): string {
  const roles = players.filter((p) => p.id === id).map((p) => p.role || "");
  return roles.find((r) => /port/i.test(r)) ?? roles[0] ?? "";
}

export const isKeeperApp = (app: { goalkeeper?: boolean }, role?: string) =>
  Boolean(app.goalkeeper) || /port/i.test(role || "");

const played = (app: AppInput) => app.appearanceStatus === "starter" || app.appearanceStatus === "substitute";

export function deriveSiteStats(players: PlayerInput[], matches: MatchInput[], apps: AppInput[], events: EventInput[]) {
  const byId = new Map(players.map((p) => [p.id, p]));
  const roleOf = (id: string) => playerRole(players, id);
  const stats = new Map<string, StatRow>();
  const keepers = new Map<string, KeeperRow>();

  const statRow = (seasonId: string, playerId: string, name?: string) => {
    const id = `${seasonId}-${playerId}`;
    let row = stats.get(id);
    if (!row) {
      row = { id, seasonId, playerId, displayName: byId.get(playerId)?.displayName || name || playerId,
        appearances: 0, goals: 0, assists: 0, status: "published" };
      stats.set(id, row);
    }
    return row;
  };

  for (const match of matches) {
    if (!isSiteSeason(match.seasonId) || match.competitionType === "friendly") continue;
    const lineup = apps.filter((a) => a.matchId === match.id && played(a));
    const matchEvents = events.filter((e) => e.matchId === match.id);

    for (const app of lineup) statRow(match.seasonId, app.playerId, app.playerName).appearances += 1;
    for (const e of matchEvents) {
      if (e.playerId && (e.type === "goal" || e.type === "penalty_scored")) statRow(match.seasonId, e.playerId, e.playerName).goals += 1;
      if (e.assistPlayerId) statRow(match.seasonId, e.assistPlayerId, e.assistPlayerName).assists += 1;
    }

    const inGoal = lineup.filter((a) => isKeeperApp(a, roleOf(a.playerId)));
    for (const app of inGoal) {
      const { id, displayName } = statRow(match.seasonId, app.playerId, app.playerName);
      const row = keepers.get(id) ?? {
        id, seasonId: match.seasonId, playerId: app.playerId, displayName,
        appearances: 0, goalsConceded: 0, goalsConcededPerAppearance: 0,
        penaltySavesRegulation: 0, shootoutSaves: 0,
        penaltySavesTotal: 0, penaltySavesPerAppearance: 0, status: "published",
      };
      const saves = matchEvents.filter((e) => e.playerId === app.playerId && e.type === "penalty_saved").length;
      row.appearances += 1;
      // Un solo portiere: tutti i gol sono suoi. Con più portieri vale la ripartizione inserita a mano.
      row.goalsConceded += inGoal.length === 1 ? match.goalsAgainst || 0 : app.goalsConceded || 0;
      row.penaltySavesRegulation += saves;
      row.penaltySavesTotal += saves;
      row.goalsConcededPerAppearance = row.goalsConceded / row.appearances;
      row.penaltySavesPerAppearance = row.penaltySavesTotal / row.appearances;
      keepers.set(id, row);
    }
  }

  return { stats: [...stats.values()], keepers: [...keepers.values()] };
}
