import { describe, expect, it } from "vitest";
import type { Recipe } from "@/types";
import { ALL_EQUIPMENT, canCook, equipmentNeeds } from "./equipment";

const recipe = (name: string, steps: string[]): Recipe => ({
  id: name,
  name,
  category: "main",
  ingredients: [],
  steps,
});

describe("equipmentNeeds", () => {
  it("repère le four et les plaques dans les étapes", () => {
    expect(
      equipmentNeeds(recipe("x", ["Faire revenir les oignons à la poêle.", "Enfourner 20 min."])),
    ).toEqual([["stovetop"], ["oven"]]);
  });
  it("comprend les alternatives et le bain-marie au four", () => {
    expect(equipmentNeeds(recipe("x", ["Cuire 10 min à 200 °C ou à la poêle."]))).toEqual([
      ["oven", "stovetop"],
    ]);
    expect(equipmentNeeds(recipe("x", ["Cuire 40 min au bain-marie à 160 °C."]))).toEqual([
      ["oven"],
    ]);
  });
  it("fondre se fait au micro-ondes ou sur le feu", () => {
    expect(equipmentNeeds(recipe("x", ["Faire fondre le chocolat."]))).toEqual([
      ["microwave", "stovetop"],
    ]);
  });
  it("lit les étapes en anglais", () => {
    expect(equipmentNeeds(recipe("x", ["Preheat the oven.", "Microwave for 2 minutes."]))).toEqual([
      ["oven"],
      ["microwave"],
    ]);
  });
  it("se fie au nom quand il n'y a pas d'étapes", () => {
    expect(equipmentNeeds(recipe("Gratin de courgettes pas cher", []))).toEqual([["oven"]]);
    expect(equipmentNeeds(recipe("Salade de maquereaux", []))).toEqual([]);
  });
});

describe("canCook", () => {
  const gratin = recipe("x", ["Enfourner 30 min à 180 °C."]);
  const mousse = recipe("x", ["Faire fondre le chocolat."]);
  const salade = recipe("x", ["Mélanger le tout."]);

  it("masque les recettes au four sans four", () => {
    expect(canCook(gratin, ALL_EQUIPMENT)).toBe(true);
    expect(canCook(gratin, { ...ALL_EQUIPMENT, oven: false })).toBe(false);
  });
  it("accepte une alternative", () => {
    expect(canCook(mousse, { oven: false, microwave: true, stovetop: false })).toBe(true);
    expect(canCook(mousse, { oven: true, microwave: false, stovetop: false })).toBe(false);
  });
  it("une recette sans cuisson est toujours faisable", () => {
    expect(canCook(salade, { oven: false, microwave: false, stovetop: false })).toBe(true);
  });
});
