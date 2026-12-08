// Équipe du podcast : l'écran affiche tout le monde, seuls les animateurs de
// l'épisode en cours sont allumés (maquette 23:2). À tenir à jour à la main —
// les fiches d'épisode ne listent que leurs propres animateurs.
export const TEAM = ["Elia", "Nathan", "Simon", "Mathis", "Leana", "Bryan"];

/**
 * L'équipe, complétée par toute personne citée dans une fiche d'épisode ou dans
 * un fichier de diarisation mais absente de la liste ci-dessus (un invité, par
 * exemple) : sans cela, elle n'aurait pas de pastille sur l'écran.
 */
export function buildRoster(names: string[]): string[] {
  const extras = names.filter((name) => !TEAM.includes(name));
  return [...TEAM, ...new Set(extras)];
}
