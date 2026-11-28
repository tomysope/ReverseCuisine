import { describe, expect, it } from "vitest";
import type { IngredientKey } from "@/types";
import { ingredientCost } from "./pricing";

const ctx = (owned: string[] = [], overrides = {}) => ({
  owned: new Set(owned as IngredientKey[]),
  overrides,
});

describe("ingredientCost", () => {
  it("fait payer des paquets entiers", () => {
    // pâtes : paquet de 500 g à 0,95 €
    expect(ingredientCost("pates", 200, ctx())).toBeCloseTo(0.95);
    expect(ingredientCost("pates", 600, ctx())).toBeCloseTo(1.9);
  });
  it("compte le placard au prorata", () => {
    // curry : pot de 50 g à 1,60 €
    expect(ingredientCost("curry", 5, ctx())).toBeCloseTo(0.16);
  });
  it("ne compte pas ce qui est au frigo", () => {
    expect(ingredientCost("pates", 200, ctx(["pates"]))).toBe(0);
  });
  it("utilise le prix corrigé par l'utilisateur", () => {
    expect(ingredientCost("pates", 200, ctx([], { pates: 1.5 }))).toBeCloseTo(1.5);
  });
});
