import type { APIRoute, GetStaticPaths } from "astro";
import { getCollection } from "astro:content";
import type { Transcript } from "../../lib/transcript";

/**
 * Sert la transcription d'un épisode. Comme la diarisation, elle n'est pas
 * glissée dans la page : plusieurs dizaines de kilo-octets par épisode, utiles
 * seulement si l'on ouvre la transcription. Le lecteur la va chercher à ce
 * moment-là.
 */
export const getStaticPaths: GetStaticPaths = async () => {
  const entries = await getCollection("transcripts");
  return entries.map((entry) => ({ params: { id: entry.id }, props: { transcript: entry.data } }));
};

export const GET: APIRoute = ({ props }) => {
  const { transcript } = props as { transcript: Transcript };
  return new Response(JSON.stringify(transcript), {
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
};
