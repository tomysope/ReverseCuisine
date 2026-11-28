import { describe, expect, it } from "vitest";
import { RECIPES } from "@/data/recipes";
import type { IngredientKey } from "@/types";
import {
  cookingSessions,
  DEFAULT_SETTINGS,
  eligibleRecipes,
  generatePlan,
  mealSlots,
  planCost,
  swapMeal,
  type PlannerSettings,
} from "./planner";

/** Générateur pseudo-aléatoire déterministe (mulberry32) pour des tests reproductibles. */
function seeded(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const ctx = { owned: new Set<IngredientKey>(), overrides: {} };
const settings = (patch: Partial<PlannerSettings> = {}) => ({ ...DEFAULT_SETTINGS, ...patch });

describe("créneaux et sessions", () => {
  it("prévoit midi et soir sur la durée demandée", () => {
    expect(mealSlots(settings({ days: 5, meals: "both" }))).toHaveLength(10);
  });
  it("cuisiner en double divise le nombre de sessions et double les portions", () => {
    const sessions = cookingSessions(
      settings({ days: 7, meals: "both", people: 2, batchCooking: true }),
    );
    expect(sessions).toHaveLength(7);
    expect(sessions.every((s) => s.servings === 4)).toBe(true);
  });
});

describe("eligibleRecipes", () => {
  it("ne garde que des plats (ou repas légers) rapides si demandé", () => {
    const pool = eligibleRecipes(RECIPES, settings({ quickOnly: true, includeLightMeals: false }));
    expect(pool.length).toBeGreaterThan(5);
    expect(pool.every((r) => r.category === "main" && (r.minutes ?? 0) <= 30)).toBe(true);
  });
});

describe("generatePlan", () => {
  it("remplit chaque session sans répéter deux fois de suite la même recette", () => {
    const s = settings({ meals: "both", people: 2 });
    const plan = generatePlan(RECIPES, s, ctx, seeded(1));
    expect(plan).toHaveLength(cookingSessions(s).length);
    plan.forEach((r, i) => expect(r.id).not.toBe(plan[i - 1]?.id));
  });

  it("tient un budget réaliste (30 € pour 7 dîners, 1 personne)", () => {
    const s = settings();
    const plan = generatePlan(RECIPES, s, ctx, seeded(2));
    expect(planCost(plan, cookingSessions(s), ctx)).toBeLessThanOrEqual(30);
  });

  it("renvoie le menu le moins cher quand le budget est impossible", () => {
    const s = settings({ budget: 5 });
    const plan = generatePlan(RECIPES, s, ctx, seeded(3));
    expect(plan).toHaveLength(7);
    expect(planCost(plan, cookingSessions(s), ctx)).toBeGreaterThan(5);
  });

  it("utilise le frigo pour baisser la note", () => {
    const s = settings();
    const fridge = {
      owned: new Set<IngredientKey>(["pates", "oeuf", "pomme_de_terre", "oignon"]),
      overrides: {},
    };
    const withFridge = planCost(
      generatePlan(RECIPES, s, fridge, seeded(4)),
      cookingSessions(s),
      fridge,
    );
    const without = planCost(generatePlan(RECIPES, s, ctx, seeded(4)), cookingSessions(s), ctx);
    expect(withFridge).toBeLessThan(without);
  });
});

describe("swapMeal", () => {
  it("remplace une seule recette par une autre", () => {
    const s = settings();
    const plan = generatePlan(RECIPES, s, ctx, seeded(5));
    const next = swapMeal(plan, 3, RECIPES, s, ctx, seeded(6));
    expect(next).toHaveLength(plan.length);
    expect(next[3]!.id).not.toBe(plan[3]!.id);
    expect(next.filter((r, i) => r.id !== plan[i]!.id)).toHaveLength(1);
  });
});
