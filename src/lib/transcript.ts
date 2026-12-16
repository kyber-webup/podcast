/**
 * Transcription d'un épisode (hors spec, ajoutée en décembre 2026).
 *
 * Le fichier est produit hors du projet, à partir du texte corrigé à la main et
 * de la reconnaissance vocale horodatée mot à mot : tours de parole, découpés
 * en paragraphes, eux-mêmes découpés en phrases horodatées. Le lecteur
 * surligne la phrase en cours et fait défiler le texte paragraphe par
 * paragraphe, à la manière d'Apple Podcasts.
 */

export type TranscriptSentence = {
  /** Début de la phrase, en secondes depuis le début de l'épisode. */
  start: number;
  end: number;
  text: string;
};

export type TranscriptTurn = {
  speaker: string;
  paragraphs: TranscriptSentence[][];
};

export type Transcript = {
  turns: TranscriptTurn[];
};

/** Toutes les phrases, dans l'ordre de lecture. */
export function listSentences(transcript: Transcript): TranscriptSentence[] {
  return transcript.turns.flatMap((turn) => turn.paragraphs.flat());
}

/**
 * Message d'erreur si la transcription est inexploitable, sinon `null`.
 *
 * Les débuts doivent aller croissant dans l'ordre de lecture : c'est ce qui
 * permet de trouver la phrase en cours par dichotomie, et de garantir que le
 * surlignage ne revient jamais en arrière pendant la lecture.
 */
export function validateTranscript(transcript: Transcript): string | null {
  const sentences = listSentences(transcript);
  for (const [index, sentence] of sentences.entries()) {
    if (!(sentence.end >= sentence.start)) {
      return `La phrase ${index + 1} finit avant de commencer.`;
    }
    const previous = sentences[index - 1];
    if (previous && sentence.start < previous.start) {
      return `Les débuts de phrase doivent aller croissant (phrase ${index + 1}).`;
    }
  }
  return null;
}

/**
 * Indice, dans l'ordre de lecture, de la phrase en cours à l'instant `time` :
 * la dernière qui a commencé. Une phrase reste en cours pendant le silence qui
 * la suit, jusqu'au début de la suivante. -1 avant la première phrase.
 *
 * `starts` doit être trié (voir validateTranscript).
 */
export function findCurrentSentence(starts: number[], time: number): number {
  let low = 0;
  let high = starts.length - 1;
  let found = -1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (starts[middle] <= time) {
      found = middle;
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }
  return found;
}
