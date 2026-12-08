import { describe, expect, it } from "vitest";
import {
  buildSpeakerTimeline,
  getSpeakersAt,
  listSpeakers,
  normalizeSpeakerName,
  type SpeakerSegment,
} from "../src/lib/speakers";

const segments: SpeakerSegment[] = [
  { speaker: "Nathan", start: 10, end: 20 },
  { speaker: "Brybry", start: 5, end: 12 },
  { speaker: "Eden", start: 30, end: 31 },
];

describe("normalizeSpeakerName", () => {
  it("corrige les étiquettes connues", () => {
    expect(normalizeSpeakerName("Brybry")).toBe("Bryan");
    expect(normalizeSpeakerName(" Nathan ")).toBe("Nathan");
  });

  it("laisse les autres noms intacts", () => {
    expect(normalizeSpeakerName("Eden")).toBe("Eden");
  });
});

describe("buildSpeakerTimeline", () => {
  it("trie par début et corrige les noms", () => {
    expect(buildSpeakerTimeline(segments)).toEqual([
      { speaker: "Bryan", start: 5, end: 12 },
      { speaker: "Nathan", start: 10, end: 20 },
      { speaker: "Eden", start: 30, end: 31 },
    ]);
  });

  it("écarte les segments vides ou inversés", () => {
    const sale: SpeakerSegment[] = [
      { speaker: "Elia", start: 5, end: 5 },
      { speaker: "Elia", start: 9, end: 4 },
      { speaker: "Elia", start: Number.NaN, end: 10 },
      { speaker: "Elia", start: 1, end: 2 },
    ];
    expect(buildSpeakerTimeline(sale)).toEqual([{ speaker: "Elia", start: 1, end: 2 }]);
  });
});

describe("listSpeakers", () => {
  it("liste les personnes sans doublon, noms corrigés", () => {
    expect(listSpeakers([...segments, { speaker: "Nathan", start: 40, end: 41 }])).toEqual(["Bryan", "Nathan", "Eden"]);
  });
});

describe("getSpeakersAt", () => {
  const timeline = buildSpeakerTimeline(segments);

  it("ne renvoie personne avant la première prise de parole", () => {
    expect(getSpeakersAt(timeline, 0)).toEqual([]);
  });

  it("renvoie les personnes qui parlent en même temps", () => {
    expect(getSpeakersAt(timeline, 11)).toEqual(["Bryan", "Nathan"]);
  });

  it("exclut un segment terminé", () => {
    expect(getSpeakersAt(timeline, 15)).toEqual(["Nathan"]);
  });

  it("avance les deux bornes sans changer la durée affichée", () => {
    // Nathan parle de 10 à 20 ; avancé de 0,25 s, il s'affiche de 9,75 à 19,75.
    expect(getSpeakersAt(timeline, 9.8, 0.25)).toEqual(["Bryan", "Nathan"]);
    expect(getSpeakersAt(timeline, 9.8)).toEqual(["Bryan"]);
    expect(getSpeakersAt(timeline, 19.8, 0.25)).toEqual([]);
    expect(getSpeakersAt(timeline, 19.8)).toEqual(["Nathan"]);
  });

  it("ne renvoie personne dans un silence", () => {
    expect(getSpeakersAt(timeline, 25, 0.25)).toEqual([]);
  });
});
