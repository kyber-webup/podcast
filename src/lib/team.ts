// Équipe du podcast. À tenir à jour à la main : les fiches d'épisode ne listent
// que leurs propres animateurs. Cette liste ne sert plus qu'à fixer l'ordre
// d'affichage des pastilles et à distinguer l'équipe des invités — l'écran
// n'affiche que les personnes présentes dans l'épisode en cours.
export const TEAM = ["Elia", "Nathan", "Simon", "Mathis", "Leana", "Bryan"];

/**
 * Surnoms affichés sur les pastilles de l'écran, par nom réel.
 *
 * La clé est le nom employé partout ailleurs — fiches d'épisode, fichiers de
 * diarisation, `TEAM` — et reste la seule référence pour les comparaisons ; le
 * surnom n'est qu'une étiquette. À garder court : la grille de l'écran compte
 * jusqu'à six colonnes, un nom long y passerait à la ligne.
 *
 * À ne pas confondre avec `SPEAKER_ALIASES` (src/lib/speakers.ts), qui corrige
 * en entrée les étiquettes mal orthographiées par l'outil de montage.
 */
export const NICKNAMES: Record<string, string> = {
  Baptiste: "Biptaste",
  Bryan: "Brybry",
};

/** Le nom tel qu'il s'affiche sur l'écran. */
export function toDisplayName(name: string, nicknames: Record<string, string> = NICKNAMES): string {
  return nicknames[name] ?? name;
}

/**
 * Les personnes présentes dans un épisode : ses animateurs, complétés de celles
 * qui n'apparaissent que dans sa diarisation — un invité, par exemple. L'ordre
 * suit `TEAM`, les personnes qui n'en font pas partie venant ensuite dans leur
 * ordre d'apparition.
 */
export function buildEpisodeRoster(hosts: string[], speakers: string[] = []): string[] {
  const present = [...new Set([...hosts, ...speakers])];
  return [...TEAM.filter((name) => present.includes(name)), ...present.filter((name) => !TEAM.includes(name))];
}

/**
 * Tous les noms susceptibles d'apparaître sur l'écran, tous épisodes confondus.
 * Le gabarit les écrit une fois pour toutes dans le HTML ; le contrôleur
 * n'affiche ensuite que les pastilles de l'épisode en cours (`data-present`).
 */
export function buildRoster(names: string[]): string[] {
  const extras = names.filter((name) => !TEAM.includes(name));
  return [...TEAM, ...new Set(extras)];
}
