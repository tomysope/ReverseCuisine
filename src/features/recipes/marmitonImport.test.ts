import { describe, expect, it } from "vitest";
import { eligibleRecipes, DEFAULT_SETTINGS } from "@/features/budget/planner";
import { recipeNeeds } from "@/features/budget/quantities";
import {
  headNoun,
  importMarmiton,
  parseIngredientLine,
  toRecipe,
  toRecipeIngredient,
  type MarmitonFile,
} from "./marmitonImport";

describe("parseIngredientLine", () => {
  it.each([
    ["200 g de pâtes", "200 g", "pâtes"],
    ["2 cuillères à soupe d'huile d'olive", "2 c. à s.", "huile d'olive"],
    ["1 grosse cuillère à soupe de moutarde", "1 c. à s.", "moutarde"],
    ["1 cuillère à café de cumin", "1 c. à c.", "cumin"],
    ["1 demi d'oignon", "1/2", "oignon"],
    ["3 petites boîtes de thon", "3 boîte", "thon"],
    ["jambon (4 tranches)", "4 tranches", "jambon"],
    ["crème liquide (20 cl)", "20 cl", "crème liquide"],
    ["1.2 kg de carottes", "1.2 kg", "carottes"],
    ["- 3 courgettes (bien fermes)", "3", "courgettes"],
    ["poivre", "", "poivre"],
    ["100 lait", "100 g", "lait"], // grand nombre sans unité = grammes
  ])("« %s » -> %s + %s", (line, qty, name) => {
    expect(parseIngredientLine(line)).toMatchObject({ qty, name });
  });

  it("repère le facultatif", () => {
    expect(parseIngredientLine("basilic (facultatif)").optional).toBe(true);
    expect(parseIngredientLine("curry (selon le goût)").optional).toBe(true);
  });
});

describe("toRecipeIngredient", () => {
  it("reconnaît le nom principal plutôt que ses compléments", () => {
    expect(headNoun("thon à l'huile d'olive")).toBe("thon");
    expect(toRecipeIngredient("2 boîtes de thon à l'huile d'olive").key).toBe("thon");
    expect(toRecipeIngredient("150 g de sardines à la tomate").key).toBe("?sardines");
  });
  it("reconnaît le placard (sel, poivre, huile, eau)", () => {
    expect(toRecipeIngredient("2 cuillères à soupe d'huile de tournesol").key).toBe("huile");
    expect(toRecipeIngredient("1 pincée de poivre").key).toBe("poivre");
  });
  it("écarte les faux amis", () => {
    expect(toRecipeIngredient("100 g de germes de soja").key).toBe("?germes de soja");
  });
  it("rend facultatif un assaisonnement inconnu, mais pas un ingrédient inconnu", () => {
    expect(toRecipeIngredient("1 feuille de laurier")).toMatchObject({
      key: "?laurier",
      optional: true,
    });
    expect(toRecipeIngredient("2 côtes de porc")).toMatchObject({ key: "?côtes de porc" });
    expect(toRecipeIngredient("2 côtes de porc").optional).toBeUndefined();
  });
  it("convertit un litre de bouillon en cubes", () => {
    expect(toRecipeIngredient("1 l de bouillon").qty).toBe("2 cubes");
  });
});

const file = (recipes: MarmitonFile["recipes"]): MarmitonFile => ({ term: "test", recipes });
const scraped = {
  id: "42",
  name: "Pâtes au thon express",
  url: "https://www.marmiton.org/recettes/recette_x_42.aspx",
  category: "Plat principal",
  servings: 2,
  totalMinutes: 15,
  ingredients: ["200 g de pâtes", "1 boîte de thon", "1 feuille de laurier", "sel"],
};

describe("toRecipe / importMarmiton", () => {
  it("produit une recette de l'appli, sans étapes, avec le lien source", () => {
    expect(toRecipe(scraped)).toMatchObject({
      id: "marmiton-42",
      category: "main",
      sourceCategory: "Plat principal",
      source: "marmiton",
      servings: 2,
      minutes: 15,
      steps: [],
      sourceUrl: scraped.url,
    });
  });
  it("classe desserts et entrées, le reste en plat", () => {
    expect(toRecipe({ ...scraped, category: "Dessert" }).category).toBe("dessert");
    expect(toRecipe({ ...scraped, category: "Entrée" }).category).toBe("starter");
    expect(toRecipe({ ...scraped, category: "Sauce" }).category).toBe("main");
  });
  it("dédoublonne les recettes présentes dans plusieurs fichiers", () => {
    expect(importMarmiton([file([scraped]), file([scraped])])).toHaveLength(1);
  });
  it("s'intègre au calcul des courses et au menu budget", () => {
    const recipe = toRecipe(scraped);
    expect(Object.fromEntries(recipeNeeds(recipe, 2))).toEqual({ pates: 200, thon: 1 });
    expect(eligibleRecipes([recipe], DEFAULT_SETTINGS)).toHaveLength(1);
    // une sauce ou un accompagnement ne fait pas un repas
    expect(
      eligibleRecipes([toRecipe({ ...scraped, category: "Sauce" })], DEFAULT_SETTINGS),
    ).toHaveLength(0);
  });
});
