import { isKeeperApp, isSiteSeason, playerRole } from "./siteStats";

// Pagina tecnica (/diagnostica): mostra cosa legge il sito per i giocatori delle stagioni inserite da interfaccia.
// Usa solo dati gia' pubblici.
interface P { id: string; displayName: string; role?: string }
interface M { id: string; seasonId: string; competitionType: string; date?: string }
interface A { matchId: string; playerId: string; playerName: string; appearanceStatus: string; goalkeeper?: boolean }
interface K { playerId: string; seasonId: string; appearances: number }
interface Props { d: { players: P[]; matches: M[]; apps: A[]; keepers: K[] } }

export default function Diagnostica({ d }: Props) {
  const official = new Map(d.matches.filter((m) => isSiteSeason(m.seasonId)).map((m) => [m.id, m]));
  const rows = [...new Set(d.apps.filter((a) => official.has(a.matchId)).map((a) => a.playerId))].map((id) => {
    const cards = d.players.filter((p) => p.id === id);
    const mine = d.apps.filter((a) => a.playerId === id && official.has(a.matchId));
    const played = mine.filter((a) => a.appearanceStatus === "starter" || a.appearanceStatus === "substitute");
    const role = playerRole(d.players, id);
    return {
      id,
      name: cards[0]?.displayName || mine[0]?.playerName || "?",
      cards: cards.length,
      roles: cards.map((c) => c.role || "-").join(" | ") || "NESSUNA SCHEDA",
      total: mine.length,
      played: played.length,
      friendly: played.filter((a) => official.get(a.matchId)?.competitionType === "friendly").length,
      flagged: played.filter((a) => a.goalkeeper).length,
      asKeeper: played.filter((a) => isKeeperApp(a, role)).length,
      derived: d.keepers.filter((k) => k.playerId === id && isSiteSeason(k.seasonId)).reduce((s, k) => s + k.appearances, 0),
    };
  }).sort((a, b) => a.name.localeCompare(b.name, "it"));

  return (
    <>
      <h1 className="sectiontitle">Diagnostica portieri</h1>
      <p className="data-note">Stagioni dal 2026/2027. "Come portiere" è ciò che il sito conta come presenze in porta, "Calcolate" è il valore mostrato nella tabella.</p>
      <div className="tablewrap stats-table">
        <table>
          <thead><tr><th>Giocatore</th><th>Id</th><th>Schede</th><th>Ruoli</th><th>In distinta</th><th>Giocate</th><th>Amichevoli</th><th>Flag portiere</th><th>Come portiere</th><th>Calcolate</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.name}</td><td>{r.id}</td><td>{r.cards}</td><td>{r.roles}</td><td>{r.total}</td>
                <td>{r.played}</td><td>{r.friendly}</td><td>{r.flagged}</td><td>{r.asKeeper}</td><td>{r.derived}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
