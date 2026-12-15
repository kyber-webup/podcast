import { describe, expect, it } from "vitest";
import { NICKNAMES, TEAM, buildEpisodeRoster, buildRoster, toDisplayName } from "../src/lib/team";

describe("buildEpisodeRoster", () => {
  it("ne retient que les personnes présentes dans l'épisode", () => {
    expect(buildEpisodeRoster(["Simon", "Elia"])).toEqual(["Elia", "Simon"]);
  });

  it("suit l'ordre de l'équipe, quel que soit celui de la fiche", () => {
    expect(buildEpisodeRoster(["Bryan", "Nathan", "Elia"])).toEqual(["Elia", "Nathan", "Bryan"]);
  });

  it("ajoute les personnes connues seulement de la diarisation", () => {
    expect(buildEpisodeRoster(["Elia"], ["Elia", "Eden"])).toEqual(["Elia", "Eden"]);
  });

  it("place les invités après l'équipe, dans leur ordre d'apparition", () => {
    expect(buildEpisodeRoster(["Axel", "Simon", "Baptiste"])).toEqual(["Simon", "Axel", "Baptiste"]);
  });

  it("ne crée pas de doublon", () => {
    expect(buildEpisodeRoster(["Eden", "Eden"], ["Eden"])).toEqual(["Eden"]);
  });

  it("accepte un épisode sans diarisation", () => {
    expect(buildEpisodeRoster(["Simon"])).toEqual(["Simon"]);
  });

  it("rend une liste vide pour un épisode sans intervenant", () => {
    expect(buildEpisodeRoster([], [])).toEqual([]);
  });
});

describe("buildRoster", () => {
  it("garde toute l'équipe et ajoute les invités une seule fois", () => {
    expect(buildRoster(["Eden", "Eden", "Simon", "Axel"])).toEqual([...TEAM, "Eden", "Axel"]);
  });
});

describe("toDisplayName", () => {
  const nicknames = { Baptiste: "Biptaste" };

  it("rend le surnom quand il y en a un", () => {
    expect(toDisplayName("Baptiste", nicknames)).toBe("Biptaste");
  });

  it("rend le nom tel quel sans surnom déclaré", () => {
    expect(toDisplayName("Simon", nicknames)).toBe("Simon");
  });

  it("n'affecte pas le roster : le surnom n'est qu'une étiquette", () => {
    // La clé reste le nom réel, celui des fiches et de la diarisation.
    expect(buildEpisodeRoster(["Baptiste"])).toEqual(["Baptiste"]);
  });

  it("utilise la table du projet par défaut", () => {
    const [name, nickname] = Object.entries(NICKNAMES)[0] ?? ["Simon", "Simon"];
    expect(toDisplayName(name)).toBe(nickname);
  });
});
