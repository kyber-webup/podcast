import { describe, expect, it } from "vitest";
import { findCurrentSentence, listSentences, validateTranscript, type Transcript } from "../src/lib/transcript";

const sentence = (start: number, end: number, text = "…") => ({ start, end, text });

const transcript: Transcript = {
  turns: [
    { speaker: "Eden", paragraphs: [[sentence(7.6, 14.1), sentence(14.4, 22.6)], [sentence(22.8, 37.4)]] },
    { speaker: "Axel", paragraphs: [[sentence(83.5, 85.9)]] },
  ],
};

describe("listSentences", () => {
  it("met toutes les phrases à plat, dans l'ordre de lecture", () => {
    expect(listSentences(transcript).map((s) => s.start)).toEqual([7.6, 14.4, 22.8, 83.5]);
  });
});

describe("validateTranscript", () => {
  it("accepte une transcription bien ordonnée", () => {
    expect(validateTranscript(transcript)).toBeNull();
  });

  it("accepte deux phrases qui commencent au même instant", () => {
    const sameStart: Transcript = { turns: [{ speaker: "Axel", paragraphs: [[sentence(5, 5), sentence(5, 7)]] }] };
    expect(validateTranscript(sameStart)).toBeNull();
  });

  it("refuse un début qui recule", () => {
    const backwards: Transcript = { turns: [{ speaker: "Axel", paragraphs: [[sentence(10, 12), sentence(9, 11)]] }] };
    expect(validateTranscript(backwards)).toMatch(/phrase 2/);
  });

  it("refuse une phrase qui finit avant de commencer", () => {
    const inverted: Transcript = { turns: [{ speaker: "Axel", paragraphs: [[sentence(10, 8)]] }] };
    expect(validateTranscript(inverted)).toMatch(/phrase 1/);
  });
});

describe("findCurrentSentence", () => {
  const starts = listSentences(transcript).map((s) => s.start);

  it("ne surligne rien avant la première phrase", () => {
    expect(findCurrentSentence(starts, 0)).toBe(-1);
    expect(findCurrentSentence(starts, 7.59)).toBe(-1);
  });

  it("surligne une phrase dès son début", () => {
    expect(findCurrentSentence(starts, 7.6)).toBe(0);
    expect(findCurrentSentence(starts, 14.4)).toBe(1);
  });

  it("garde la phrase pendant le silence qui la suit", () => {
    expect(findCurrentSentence(starts, 60)).toBe(2);
  });

  it("garde la dernière phrase jusqu'à la fin de l'épisode", () => {
    expect(findCurrentSentence(starts, 5000)).toBe(3);
  });

  it("passe à la dernière de plusieurs phrases au même début", () => {
    expect(findCurrentSentence([1, 5, 5, 9], 5)).toBe(2);
  });

  it("rend -1 pour une transcription vide", () => {
    expect(findCurrentSentence([], 12)).toBe(-1);
  });
});
