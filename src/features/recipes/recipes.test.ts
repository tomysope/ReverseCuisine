import { beforeEach, describe, expect, it } from "vitest";
import { CATALOG } from "@/data/catalog";
import { useAppStore } from "@/store/useAppStore";
import { buildRecipe, exportRecipes, importRecipes } from "./recipeFile";

const form = {
  name: "  Gratin de chou-fleur ",
  category: "main" as const,
  minutes: "40",
  servings: "",
  ingredients: "1 chou-fleur\n100 g de gruyère râpé\n\nsel",
  steps: "Cuire le chou-fleur.\n\nGratiner 20 min à 200 °C.",
};

describe("buildRecipe", () => {
  it("construit une recette perso depuis le formulaire", () => {
    const r = buildRecipe(form, "custom-1");
    expect(r).toMatchObject({
      id: "custom-1",
      name: "Gratin de chou-fleur",
      source: "custom",
      minutes: 40,
      steps: ["Cuire le chou-fleur.", "Gratiner 20 min à 200 °C."],
    });
    expect(r.servings).toBeUndefined();
    expect(r.ingredients).toHaveLength(3);
    expect(r.ingredients[1]).toMatchObject({ qty: "100 g", raw: "100 g de gruyère râpé" });
    expect(r.ingredients[2]!.key).toBe("sel");
  });
});

describe("export / import", () => {
  it("relit un export et force la source perso", () => {
    const r = buildRecipe(form, "custom-1");
    const back = importRecipes(exportRecipes([r]));
    expect(back).toEqual([r]);
  });
  it("ignore les recettes invalides et renomme les ids étrangers", () => {
    const text = JSON.stringify({
      recipes: [
        { name: "", category: "main", ingredients: [], steps: [] },
        { id: "oeufs-mimosa", name: "Ok", category: "dessert", ingredients: [], steps: [] },
      ],
    });
    const [r, ...rest] = importRecipes(text);
    expect(rest).toEqual([]);
    expect(r!.id).toMatch(/^custom-/);
    expect(r!.source).toBe("custom");
  });
  it("refuse un fichier qui n'est pas un export", () => {
    expect(() => importRecipes("{}")).toThrow();
    expect(() => importRecipes("pas du json")).toThrow();
  });
});

describe("store : ajout et suppression", () => {
  beforeEach(() => useAppStore.setState({ customRecipes: [], hiddenRecipes: [] }));
  const { saveRecipe, deleteRecipe, restoreRecipe } = useAppStore.getState();

  it("ajoute, modifie puis supprime une recette perso", () => {
    const r = buildRecipe(form, "custom-1");
    saveRecipe(r);
    saveRecipe({ ...r, name: "Autre nom" });
    expect(useAppStore.getState().customRecipes.map((x) => x.name)).toEqual(["Autre nom"]);
    deleteRecipe(r);
    expect(useAppStore.getState().customRecipes).toEqual([]);
    restoreRecipe(r);
    expect(useAppStore.getState().customRecipes).toHaveLength(1);
  });
  it("masque puis restaure une recette intégrée", () => {
    const builtin = CATALOG[0]!;
    deleteRecipe(builtin);
    expect(useAppStore.getState().hiddenRecipes).toEqual([builtin.id]);
    restoreRecipe(builtin);
    expect(useAppStore.getState().hiddenRecipes).toEqual([]);
  });
});
