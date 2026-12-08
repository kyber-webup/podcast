import type { APIRoute, GetStaticPaths } from "astro";
import { getCollection } from "astro:content";
import { buildSpeakerTimeline } from "../../lib/speakers";

/**
 * Sert la liste des prises de parole d'un épisode, nettoyée et triée.
 *
 * Elle n'est pas glissée dans `#episodes-data` : ces fichiers pèsent quelques
 * kilo-octets chacun et n'ont d'intérêt que pour l'épisode écouté. Le lecteur
 * va donc chercher celui dont il a besoin au moment où il charge l'épisode.
 */
export const getStaticPaths: GetStaticPaths = async () => {
  const entries = await getCollection("speakers");
  return entries.map((entry) => ({ params: { id: entry.id }, props: { segments: entry.data.segments } }));
};

export const GET: APIRoute = ({ props }) => {
  const timeline = buildSpeakerTimeline((props as { segments: Parameters<typeof buildSpeakerTimeline>[0] }).segments);
  return new Response(JSON.stringify(timeline), {
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
};
