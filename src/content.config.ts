import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { parseTimecode } from "./lib/time";
import { validateChapters } from "./lib/chapters";
import { validateTranscript } from "./lib/transcript";

const timecodeSchema = z.union([z.number(), z.string()]).transform((value, ctx) => {
  try {
    return parseTimecode(value);
  } catch (error) {
    ctx.addIssue({
      code: "custom",
      message: error instanceof Error ? error.message : "Invalid timecode",
    });
    return z.NEVER;
  }
});

const episodes = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/episodes" }),
  schema: z
    .object({
      title: z.string().min(1),
      date: z.coerce.date(),
      duration: timecodeSchema.refine((value) => value > 0, "duration must be > 0"),
      file: z.string().regex(/^[a-z0-9][a-z0-9-]*\.mp3$/, "file must match ^[a-z0-9][a-z0-9-]*\\.mp3$"),
      description: z.string().optional(),
      hosts: z.array(z.string()).default([]),
      chapters: z
        .array(
          z.object({
            start: timecodeSchema,
            title: z.string().min(1),
          }),
        )
        .default([]),
    })
    .superRefine((data, ctx) => {
      const error = validateChapters(data.chapters, data.duration);
      if (error) {
        ctx.addIssue({ code: "custom", message: error, path: ["chapters"] });
      }
    }),
});

/**
 * Diarisation : qui parle quand (hors spec, ajouté en décembre 2026). Un fichier JSON par épisode, nommé
 * comme sa fiche (`002-ia-quotidien-dev.json`), produit au montage. Facultatif :
 * un épisode sans fichier allume simplement tous ses animateurs.
 */
const speakers = defineCollection({
  loader: glob({ pattern: "**/*.json", base: "./src/content/speakers" }),
  schema: z.object({
    // `duration` et `talk_time` viennent du fichier d'origine : conservés pour
    // ne pas avoir à le retoucher, inutilisés par le lecteur pour l'instant.
    duration: z.number().optional(),
    speakers: z.array(z.string()).default([]),
    talk_time: z.record(z.string(), z.number()).optional(),
    segments: z
      .array(
        z.object({
          speaker: z.string().min(1),
          start: z.number().nonnegative(),
          end: z.number().nonnegative(),
        }),
      )
      .min(1),
  }),
});

/**
 * Transcription (hors spec, ajoutée en décembre 2026). Un fichier JSON par
 * épisode, nommé comme sa fiche, produit hors du projet à partir du texte
 * corrigé et des horodatages mot à mot (voir README). Facultatif : sans
 * fichier, le bouton de transcription n'apparaît pas.
 */
const transcriptSentenceSchema = z.object({
  start: z.number().nonnegative(),
  end: z.number().nonnegative(),
  text: z.string().min(1),
});

const transcripts = defineCollection({
  loader: glob({ pattern: "**/*.json", base: "./src/content/transcripts" }),
  schema: z
    .object({
      turns: z
        .array(
          z.object({
            speaker: z.string().min(1),
            paragraphs: z.array(z.array(transcriptSentenceSchema).min(1)).min(1),
          }),
        )
        .min(1),
    })
    .superRefine((data, ctx) => {
      const error = validateTranscript(data);
      if (error) {
        ctx.addIssue({ code: "custom", message: error, path: ["turns"] });
      }
    }),
});

export const collections = { episodes, speakers, transcripts };
