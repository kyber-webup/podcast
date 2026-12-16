/**
 * Vue « transcription » (hors spec, ajoutée en décembre 2026).
 *
 * Le bouton en haut à gauche bascule entre la liste des épisodes et la
 * transcription de l'épisode en cours, s'il en a une. En vue transcription, la
 * phrase lue est surlignée et le texte défile de lui-même, paragraphe par
 * paragraphe, à la manière d'Apple Podcasts. Dès que l'utilisateur fait défiler
 * le texte lui-même, le suivi automatique s'interrompt quelques secondes pour
 * ne pas lui reprendre la main, et tout le texte passe à la couleur
 * contrastée.
 */

import { findCurrentSentence, listSentences, type Transcript } from "../lib/transcript";
import type { PlayerEpisode } from "../lib/playback";

type View = "episodes" | "transcript";

/** Durée de la réduction / de l'agrandissement de l'écran au changement de vue. */
const RESIZE_MS = 300;
/** Délai sans défilement manuel avant que le texte ne reprenne le suivi : de
 * quoi lire un paragraphe sans qu'il ne reparte sous les yeux. */
const FOLLOW_RESUME_MS = 8000;
/** Hauteur laissée au-dessus du paragraphe en cours, en part du panneau : on
 * garde un peu du texte précédent en vue, comme dans la maquette. */
const FOLLOW_OFFSET = 0.25;

export type TranscriptView = {
  setEpisode(episode: PlayerEpisode): void;
};

type RenderedTranscript = {
  src: string;
  starts: number[];
  sentences: HTMLElement[];
  /** Pour chaque phrase, l'élément à amener en haut du panneau : son tour de
   * parole s'il s'agit du premier paragraphe (le nom reste visible), sinon son
   * paragraphe. */
  anchors: HTMLElement[];
  turns: HTMLElement[];
};

function getElement<T extends Element>(id: string, type: abstract new () => T): T {
  const element = document.getElementById(id);
  if (!(element instanceof type)) {
    throw new Error(`Transcription : élément #${id} introuvable.`);
  }
  return element;
}

function cloneTemplate(template: HTMLTemplateElement): HTMLElement {
  const element = template.content.firstElementChild?.cloneNode(true);
  if (!(element instanceof HTMLElement)) {
    throw new Error(`Transcription : gabarit #${template.id} vide.`);
  }
  return element;
}

const prefersReducedMotion = (): boolean => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

export function createTranscriptView(audio: HTMLAudioElement): TranscriptView {
  const toggle = getElement("transcript-toggle", HTMLButtonElement);
  const panel = getElement("transcript-body", HTMLElement);
  const status = getElement("transcript-status", HTMLElement);
  const screen = getElement("player-screen", HTMLElement);
  const turnTemplate = getElement("transcript-turn-template", HTMLTemplateElement);
  const paragraphTemplate = getElement("transcript-paragraph-template", HTMLTemplateElement);
  const sentenceTemplate = getElement("transcript-sentence-template", HTMLTemplateElement);

  const cache = new Map<string, Promise<Transcript>>();
  let view: View = "episodes";
  let episode: PlayerEpisode | undefined;
  let rendered: RenderedTranscript | undefined;
  let currentIndex = -1;
  let lastManualScroll = Number.NEGATIVE_INFINITY;

  const fetchTranscript = (src: string): Promise<Transcript> => {
    let request = cache.get(src);
    if (!request) {
      request = fetch(src).then((response) => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        return response.json() as Promise<Transcript>;
      });
      // Un échec ne reste pas en cache : on retentera à la prochaine ouverture.
      request.catch(() => cache.delete(src));
      cache.set(src, request);
    }
    return request;
  };

  const showStatus = (message: string): void => {
    rendered = undefined;
    currentIndex = -1;
    status.textContent = message;
    panel.replaceChildren(status);
  };

  const render = (src: string, transcript: Transcript): void => {
    const sentences: HTMLElement[] = [];
    const anchors: HTMLElement[] = [];
    const turns: HTMLElement[] = [];
    const fragment = document.createDocumentFragment();

    for (const turn of transcript.turns) {
      const turnElement = cloneTemplate(turnTemplate);
      const speaker = turnElement.querySelector<HTMLElement>("[data-speaker]");
      if (speaker) {
        speaker.textContent = turn.speaker;
      }

      turn.paragraphs.forEach((paragraph, paragraphIndex) => {
        const paragraphElement = cloneTemplate(paragraphTemplate);
        paragraph.forEach((sentence, sentenceIndex) => {
          if (sentenceIndex > 0) {
            paragraphElement.append(" ");
          }
          const sentenceElement = cloneTemplate(sentenceTemplate);
          sentenceElement.textContent = sentence.text;
          paragraphElement.append(sentenceElement);

          sentences.push(sentenceElement);
          anchors.push(paragraphIndex === 0 ? turnElement : paragraphElement);
          turns.push(turnElement);
        });
        turnElement.append(paragraphElement);
      });
      fragment.append(turnElement);
    }

    panel.replaceChildren(fragment);
    rendered = { src, starts: listSentences(transcript).map((sentence) => sentence.start), sentences, anchors, turns };
    currentIndex = -1;
  };

  /** Amène `element` vers le haut du panneau, en gardant un peu de contexte au-dessus. */
  const scrollTopFor = (element: HTMLElement): number =>
    Math.max(0, element.offsetTop - panel.clientHeight * FOLLOW_OFFSET);

  const scrollToElement = (element: HTMLElement, instant: boolean): void => {
    panel.scrollTo({ top: scrollTopFor(element), behavior: instant || prefersReducedMotion() ? "auto" : "smooth" });
  };

  /** Recadre sur le paragraphe de la phrase — sauf si, dans un très long
   * paragraphe, la phrase resterait alors sous le bord du panneau. */
  const scrollToSentence = (sentence: HTMLElement, anchor: HTMLElement, instant: boolean): void => {
    const fitsBelowAnchor = sentence.offsetTop + sentence.offsetHeight <= scrollTopFor(anchor) + panel.clientHeight;
    scrollToElement(fitsBelowAnchor ? anchor : sentence, instant);
  };

  const isBelowFold = (element: HTMLElement): boolean =>
    element.offsetTop + element.offsetHeight > panel.scrollTop + panel.clientHeight;

  /**
   * Met le surlignage à jour sur la position de lecture. Le texte ne défile
   * que lorsque la lecture change de paragraphe — ou quand la phrase en cours
   * sort du panneau, dans un très long paragraphe. `force` recadre quoi qu'il
   * arrive : ouverture de la vue, déplacement dans l'épisode.
   */
  const sync = ({ force = false, instant = false } = {}): void => {
    if (view !== "transcript" || !rendered) {
      return;
    }
    const { starts, sentences, anchors, turns } = rendered;
    const index = findCurrentSentence(starts, audio.currentTime);
    const previousIndex = currentIndex;

    if (index !== previousIndex) {
      if (previousIndex >= 0) {
        sentences[previousIndex].dataset.current = "false";
        turns[previousIndex].dataset.current = "false";
      }
      if (index >= 0) {
        sentences[index].dataset.current = "true";
        turns[index].dataset.current = "true";
      }
      currentIndex = index;
    }

    const isFollowing = force || performance.now() - lastManualScroll > FOLLOW_RESUME_MS;
    if (!isFollowing) {
      return;
    }
    if (index < 0) {
      if (force) {
        panel.scrollTo({ top: 0 });
      }
      return;
    }
    const paragraphChanged = previousIndex < 0 || anchors[index] !== anchors[previousIndex];
    if (force || paragraphChanged) {
      scrollToSentence(sentences[index], anchors[index], instant);
    } else if (index !== previousIndex && isBelowFold(sentences[index])) {
      scrollToElement(sentences[index], instant);
    }
  };

  const openTranscript = async (): Promise<void> => {
    const src = episode?.transcriptSrc;
    if (!src) {
      return;
    }
    if (rendered?.src === src) {
      sync({ force: true, instant: true });
      return;
    }
    showStatus("Chargement de la transcription…");
    try {
      const transcript = await fetchTranscript(src);
      if (episode?.transcriptSrc !== src) {
        return; // épisode changé entre-temps
      }
      render(src, transcript);
      sync({ force: true, instant: true });
    } catch {
      if (episode?.transcriptSrc === src) {
        showStatus("La transcription n'a pas pu être chargée. Réessayez en rouvrant la transcription.");
      }
    }
  };

  /**
   * Change de vue. L'écran perd son vu-mètre en vue transcription : sa
   * hauteur est animée de l'ancienne valeur à la nouvelle, mesurées de part et
   * d'autre du changement (le reste de la mise en page suit d'elle-même).
   */
  const setView = (next: View): void => {
    if (next === view) {
      return;
    }
    const before = screen.getBoundingClientRect().height;
    view = next;
    document.documentElement.dataset.view = next;
    toggle.setAttribute("aria-pressed", String(next === "transcript"));
    const after = screen.getBoundingClientRect().height;

    if (before !== after && !prefersReducedMotion()) {
      screen.animate(
        [
          { height: `${before}px`, minHeight: `${before}px` },
          { height: `${after}px`, minHeight: `${after}px` },
        ],
        { duration: RESIZE_MS, easing: "ease-in-out" },
      );
    }

    if (next === "transcript") {
      void openTranscript();
    } else {
      stopReading();
    }
  };

  toggle.addEventListener("click", () => {
    setView(view === "transcript" ? "episodes" : "transcript");
  });

  // Défilement manuel : molette, doigt, barre de défilement ou clavier. Le
  // suivi s'interrompt et tout le texte passe à la couleur contrastée, pour
  // lire librement. Après quelques secondes sans défilement, le texte revient
  // sur la phrase en cours et reprend son aspect habituel.
  let resumeTimer: ReturnType<typeof setTimeout> | undefined;

  const stopReading = (): void => {
    clearTimeout(resumeTimer);
    lastManualScroll = Number.NEGATIVE_INFINITY;
    panel.dataset.reading = "false";
  };

  const markManualScroll = (): void => {
    lastManualScroll = performance.now();
    panel.dataset.reading = "true";
    clearTimeout(resumeTimer);
    resumeTimer = setTimeout(() => {
      stopReading();
      sync({ force: true });
    }, FOLLOW_RESUME_MS);
  };
  panel.addEventListener("wheel", markManualScroll, { passive: true });
  panel.addEventListener("touchmove", markManualScroll, { passive: true });
  panel.addEventListener("pointerdown", markManualScroll);
  panel.addEventListener("keydown", (event) => {
    if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes(event.key)) {
      markManualScroll();
    }
  });

  audio.addEventListener("timeupdate", () => sync());
  // Un déplacement dans l'épisode est un choix explicite : on recadre.
  audio.addEventListener("seeked", () => {
    stopReading();
    sync({ force: true });
  });

  return {
    setEpisode(next: PlayerEpisode): void {
      episode = next;
      toggle.hidden = !next.transcriptSrc;
      if (!next.transcriptSrc) {
        setView("episodes");
        return;
      }
      if (view === "transcript") {
        void openTranscript();
      }
    },
  };
}
