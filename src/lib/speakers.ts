/**
 * Qui parle à quel moment (hors spec, ajouté en décembre 2026).
 *
 * Les fichiers de diarisation produits au montage donnent, pour un épisode, la
 * liste des prises de parole. Le lecteur s'en sert pour n'allumer sur l'écran
 * que les pastilles des personnes qui parlent réellement. Les épisodes sans
 * fichier gardent le comportement d'avant : tous les animateurs allumés.
 */

/** Une prise de parole, en secondes depuis le début de l'épisode. */
export type SpeakerSegment = {
  speaker: string;
  start: number;
  end: number;
};

/**
 * Étiquettes de diarisation à corriger : l'outil de montage nomme parfois les
 * personnes autrement que les fiches d'épisode. À compléter au besoin.
 */
export const SPEAKER_ALIASES: Record<string, string> = {
  Brybry: "Bryan",
};

export function normalizeSpeakerName(name: string): string {
  const trimmed = name.trim();
  return SPEAKER_ALIASES[trimmed] ?? trimmed;
}

/**
 * Nettoie les segments bruts : noms corrigés, segments vides ou inversés
 * écartés, tri par ordre de début. Les chevauchements sont conservés — deux
 * personnes peuvent parler en même temps, et c'est même fréquent.
 */
export function buildSpeakerTimeline(segments: SpeakerSegment[]): SpeakerSegment[] {
  return segments
    .filter((segment) => Number.isFinite(segment.start) && Number.isFinite(segment.end) && segment.end > segment.start)
    .map((segment) => ({
      speaker: normalizeSpeakerName(segment.speaker),
      start: segment.start,
      end: segment.end,
    }))
    .sort((a, b) => a.start - b.start || a.end - b.end);
}

/** Toutes les personnes citées dans une liste de segments, sans doublon. */
export function listSpeakers(segments: SpeakerSegment[]): string[] {
  return [...new Set(buildSpeakerTimeline(segments).map((segment) => segment.speaker))];
}

/**
 * Qui parle à l'instant `time`.
 *
 * `holdSeconds` prolonge chaque segment après sa fin : sans ce délai de garde,
 * les micro-silences de la diarisation feraient clignoter les pastilles.
 */
export function getSpeakersAt(timeline: SpeakerSegment[], time: number, holdSeconds = 0): string[] {
  const active: string[] = [];
  for (const segment of timeline) {
    if (segment.start > time) {
      break; // trié par début : les suivants commencent encore plus tard
    }
    if (time < segment.end + holdSeconds && !active.includes(segment.speaker)) {
      active.push(segment.speaker);
    }
  }
  return active;
}
