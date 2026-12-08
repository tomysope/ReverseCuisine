import { describe, expect, it } from "vitest";
import { aisleOf, groupByAisle, ingredientLabel, resolveIngredient } from "./ingredients";

describe("resolveIngredient", () => {
  it("reconnaît les alias et les textes libres", () => {
    expect(resolveIngredient("gruyère")).toBe("fromage_rape");
    expect(resolveIngredient("blanc de poulet fermier")).toBe("poulet");
    expect(resolveIngredient("Pommes de terre")).toBe("pomme_de_terre");
  });
  it("préfère l'alias le plus long", () => {
    expect(resolveIngredient("crème liquide")).toBe("creme_liquide");
  });
  it("renvoie null pour un texte inconnu", () => {
    expect(resolveIngredient("licorne")).toBeNull();
  });
});

describe("rayons", () => {
  it("range chaque article dans son rayon, inconnus à la fin", () => {
    expect(aisleOf("Tomates").id).toBe("vegetables");
    expect(aisleOf("Papier toilette").id).toBe("other");
    const groups = groupByAisle(["Papier toilette", "Tomates", "Lait"], (x) => x);
    expect(groups.map((g) => g.aisle.id)).toEqual(["dairy", "vegetables", "other"]);
  });
  it("donne un libellé lisible", () => {
    expect(ingredientLabel("oeuf")).toBe("Œufs");
    expect(ingredientLabel("?chorizo")).toBe("Chorizo");
  });
});
