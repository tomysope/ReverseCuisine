import { describe, expect, it } from "vitest";
import { RECIPES } from "@/data/recipes";
import { parseAmount, recipeNeeds, scaleQty } from "./quantities";

describe("parseAmount", () => {
  it.each([
    ["pates", "400 g", 400],
    ["lait", "50 cl", 500],
    ["lait", "1 L", 1000],
    ["creme", "2 c. à s.", 30],
    ["tomate", "3", 360], // 3 pièces de 120 g
    ["oignon", "1/2 (rouge)", 75],
    ["oeuf", "6", 6], // vendu à la pièce
    ["bouillon", "1 L (2 cubes)", 2], // les cubes priment sur le volume
    ["haricot_rouge", "1 boîte", 400],
  ] as const)("%s « %s » -> %d", (key, qty, expected) => {
    expect(parseAmount(key, qty, 4).value).toBeCloseTo(expected);
  });

  it("calcule « pour accompagner » selon le nombre de portions", () => {
    expect(parseAmount("riz", "pour accompagner", 2)).toEqual({ value: 150, perServing: true });
  });
});

describe("recipeNeeds", () => {
  const carbonara = RECIPES.find((r) => r.id === "pates-carbonara")!;

  it("met à l'échelle selon les portions et ignore le placard", () => {
    const needs = Object.fromEntries(recipeNeeds(carbonara, 2)); // recette pour 4
    expect(needs.pates).toBe(200);
    expect(needs.oeuf).toBe(1.5);
    expect(needs).not.toHaveProperty("sel");
  });
});

describe("scaleQty", () => {
  it("adapte le premier nombre", () => {
    expect(scaleQty("400 g", 0.5)).toBe("200 g");
    expect(scaleQty("3", 0.5)).toBe("1,5");
    expect(scaleQty("pour accompagner", 2)).toBe("pour accompagner");
  });
});
