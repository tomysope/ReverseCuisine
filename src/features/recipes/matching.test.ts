import { describe, expect, it } from "vitest";
import type { IngredientKey, Recipe } from "@/types";
import { matchRecipe, rankRecipes } from "./matching";

const recipe = (id: string, keys: string[], optional: string[] = []): Recipe => ({
  id,
  name: id,
  category: "main",
  ingredients: [
    ...keys.map((key) => ({ key: key as IngredientKey, qty: "" })),
    ...optional.map((key) => ({ key: key as IngredientKey, qty: "", optional: true })),
    { key: "sel", qty: "" },
  ],
  steps: [],
});
const owned = (...keys: string[]) => new Set(keys as IngredientKey[]);

describe("matchRecipe", () => {
  it("compte possédés, manquants et ignore le facultatif", () => {
    const m = matchRecipe(recipe("omelette", ["oeuf", "beurre"], ["persil"]), {
      owned: owned("oeuf"),
      basics: true,
    });
    expect(m.have).toEqual(["oeuf"]);
    expect(m.missing).toEqual(["beurre"]);
    expect(m).toMatchObject({ required: 2, haveRequired: 1 });
  });
  it("compte le placard comme manquant si l'utilisateur ne l'a pas", () => {
    const m = matchRecipe(recipe("x", ["oeuf"]), { owned: owned("oeuf"), basics: false });
    expect(m.missing).toEqual(["sel"]);
  });
});

describe("rankRecipes", () => {
  const recipes = [
    recipe("deux-manquants", ["oeuf", "lait", "farine"]),
    recipe("complete", ["oeuf"]),
    recipe("rien", ["riz"]),
  ];

  it("exclut les recettes sans ingrédient commun et trie par manquants", () => {
    const { main } = rankRecipes(recipes, { owned: owned("oeuf"), basics: true, maxMissing: 99 });
    expect(main.map((r) => r.recipe.id)).toEqual(["complete", "deux-manquants"]);
  });
  it("respecte le nombre maximum de manquants", () => {
    const { main } = rankRecipes(recipes, { owned: owned("oeuf"), basics: true, maxMissing: 1 });
    expect(main.map((r) => r.recipe.id)).toEqual(["complete"]);
  });
  it("fait remonter les recettes qui finissent un ingrédient urgent", () => {
    const list = [recipe("a", ["oeuf", "beurre"]), recipe("b", ["lait", "beurre"])];
    const { main } = rankRecipes(list, {
      owned: owned("oeuf", "lait"),
      urgent: owned("lait"),
      basics: true,
      maxMissing: 99,
    });
    expect(main[0]!.recipe.id).toBe("b");
  });
});
