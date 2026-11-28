import { PRICES } from "@/data/prices";
import { isBasic } from "@/lib/ingredients";
import type { IngredientKey, Recipe } from "@/types";
import { ingredientCost, totalCost, type PricingContext } from "./pricing";
import { recipeNeeds } from "./quantities";
import type { MealTime, PlannerSettings } from "./settings";

export { DEFAULT_SETTINGS, type MealTime, type PlannerSettings } from "./settings";

export interface MealSlot {
  day: number;
  time: MealTime;
}

/** Une session de cuisine : une recette, préparée pour un ou deux repas. */
export interface CookingSession {
  slots: MealSlot[];
  servings: number;
}

export function mealSlots(s: PlannerSettings): MealSlot[] {
  const times: MealTime[] = s.meals === "both" ? ["lunch", "dinner"] : [s.meals];
  return Array.from({ length: s.days }, (_, day) => times.map((time) => ({ day, time }))).flat();
}

export function cookingSessions(s: PlannerSettings): CookingSession[] {
  const slots = mealSlots(s);
  const step = s.batchCooking ? 2 : 1;
  const sessions: CookingSession[] = [];
  for (let i = 0; i < slots.length; i += step) {
    const covered = slots.slice(i, i + step);
    sessions.push({ slots: covered, servings: s.people * covered.length });
  }
  return sessions;
}

/** Recettes éligibles : plats (et repas légers), dont on connaît le prix de tous les ingrédients. */
export function eligibleRecipes(recipes: readonly Recipe[], s: PlannerSettings): Recipe[] {
  return recipes.filter(
    (r) =>
      (r.category === "main" || (s.includeLightMeals && r.lightMeal)) &&
      (!s.quickOnly || (r.minutes ?? 99) <= 30) &&
      // Marmiton : seuls les plats principaux font un repas (pas les sauces ni les accompagnements)
      (r.source !== "marmiton" || r.sourceCategory === "Plat principal") &&
      // Prix connu pour chaque ingrédient à acheter (un assaisonnement inconnu facultatif ne bloque pas)
      r.ingredients.every(
        ({ key, optional }) => isBasic(key) || key in PRICES || (optional && key.startsWith("?")),
      ),
  );
}

export function planNeeds(plan: readonly Recipe[], sessions: readonly CookingSession[]) {
  const needs = new Map<IngredientKey, number>();
  plan.forEach((recipe, i) => {
    for (const [key, amount] of recipeNeeds(recipe, sessions[i]!.servings)) {
      needs.set(key, (needs.get(key) ?? 0) + amount);
    }
  });
  return needs;
}

export const planCost = (
  plan: readonly Recipe[],
  sessions: readonly CookingSession[],
  ctx: PricingContext,
) => totalCost(planNeeds(plan, sessions), ctx);

export type Rng = () => number;

/** Pénalité fictive (€) quand une recette revient dans la semaine, pour varier les repas. */
const REPEAT_PENALTY = 0.8;
const ATTEMPTS = 400;

interface Candidate {
  recipes: Recipe[];
  cost: number;
  distinct: number;
  fits: boolean;
}

/**
 * Construit un menu glouton : à chaque session, on choisit (avec un peu de hasard) parmi les
 * recettes dont le coût marginal est le plus faible. Comme on achète des paquets entiers,
 * une recette qui réutilise un paquet déjà entamé coûte peu, ce qui favorise les menus cohérents.
 */
function greedyPlan(
  pool: readonly Recipe[],
  sessions: readonly CookingSession[],
  ctx: PricingContext,
  maxUses: number,
  rng: Rng,
  budget: number,
): Candidate | null {
  const recipes: Recipe[] = [];
  const uses = new Map<string, number>();
  const needs = new Map<IngredientKey, number>();
  let cost = 0;

  for (const [i, session] of sessions.entries()) {
    const options: { recipe: Recipe; delta: number; score: number }[] = [];
    for (const recipe of pool) {
      const used = uses.get(recipe.id) ?? 0;
      if (used >= maxUses || recipes[i - 1]?.id === recipe.id) continue;
      let delta = 0;
      for (const [key, amount] of recipeNeeds(recipe, session.servings)) {
        const before = needs.get(key) ?? 0;
        delta += ingredientCost(key, before + amount, ctx) - ingredientCost(key, before, ctx);
      }
      options.push({ recipe, delta, score: delta + used * REPEAT_PENALTY + rng() * 0.6 });
    }
    if (!options.length) return null;
    options.sort((a, b) => a.score - b.score);
    const pick = options[Math.floor(rng() ** 2 * Math.min(6, options.length))]!;
    recipes.push(pick.recipe);
    uses.set(pick.recipe.id, (uses.get(pick.recipe.id) ?? 0) + 1);
    for (const [key, amount] of recipeNeeds(pick.recipe, session.servings)) {
      needs.set(key, (needs.get(key) ?? 0) + amount);
    }
    cost += pick.delta;
  }
  return { recipes, cost, distinct: uses.size, fits: cost <= budget + 1e-9 };
}

/** Le meilleur menu : d'abord tenir le budget, puis varier, puis dépenser le moins possible. */
function isBetter(c: Candidate, best: Candidate | null): boolean {
  if (!best) return true;
  if (c.fits !== best.fits) return c.fits;
  if (!c.fits) return c.cost < best.cost;
  return c.distinct > best.distinct || (c.distinct === best.distinct && c.cost < best.cost);
}

export function generatePlan(
  recipes: readonly Recipe[],
  settings: PlannerSettings,
  ctx: PricingContext,
  rng: Rng = Math.random,
): Recipe[] {
  const pool = eligibleRecipes(recipes, settings);
  const sessions = cookingSessions(settings);
  if (!pool.length) return [];
  const maxUses = Math.max(2, Math.ceil(sessions.length / pool.length));
  let best: Candidate | null = null;
  for (let t = 0; t < ATTEMPTS; t++) {
    const c = greedyPlan(pool, sessions, ctx, maxUses, rng, settings.budget);
    if (c && isBetter(c, best)) best = c;
  }
  return best?.recipes ?? [];
}

/** Remplace la recette d'une session, en restant dans le budget si possible. */
export function swapMeal(
  plan: readonly Recipe[],
  index: number,
  recipes: readonly Recipe[],
  settings: PlannerSettings,
  ctx: PricingContext,
  rng: Rng = Math.random,
): Recipe[] {
  const sessions = cookingSessions(settings);
  const neighbours = new Set([plan[index - 1]?.id, plan[index]?.id, plan[index + 1]?.id]);
  const options = eligibleRecipes(recipes, settings)
    .filter((r) => !neighbours.has(r.id))
    .map((r) => {
      const next = plan.with(index, r);
      return { next, cost: planCost(next, sessions, ctx), fresh: !plan.some((p) => p.id === r.id) };
    });
  if (!options.length) return [...plan];
  const fitting = options.filter((o) => o.cost <= settings.budget);
  const fresh = fitting.filter((o) => o.fresh);
  const shortlist = (fresh.length ? fresh : fitting.length ? fitting : options)
    .sort((a, b) => a.cost - b.cost)
    .slice(0, 8);
  return shortlist[Math.floor(rng() * shortlist.length)]!.next;
}

export interface ShoppingLine {
  key: IngredientKey;
  amount: number;
  packs: number;
  cost: number;
  status: "buy" | "pantry" | "owned";
}

export function shoppingLines(
  needs: Map<IngredientKey, number>,
  ctx: PricingContext,
): ShoppingLine[] {
  return [...needs].map(([key, amount]) => {
    const info = PRICES[key]!;
    return {
      key,
      amount,
      packs: Math.ceil(amount / info.packSize - 1e-9),
      cost: ingredientCost(key, amount, ctx),
      status: ctx.owned.has(key) ? "owned" : info.pantry ? "pantry" : "buy",
    };
  });
}
