import { PRICES } from "@/data/prices";
import type { IngredientKey, Recipe } from "@/types";
import { recipeNeeds } from "./quantities";

export type PriceOverrides = Partial<Record<IngredientKey, number>>;

export interface PricingContext {
  /** Ingrédients déjà au frigo : gratuits. */
  owned: Set<IngredientKey>;
  overrides: PriceOverrides;
}

export const packPrice = (key: IngredientKey, overrides: PriceOverrides) =>
  overrides[key] ?? PRICES[key]?.packPrice ?? 0;

/**
 * Coût réel d'une quantité : on paie des paquets entiers, sauf pour le placard
 * (épices, condiments) compté au prorata car un pot dure des semaines.
 */
export function ingredientCost(key: IngredientKey, amount: number, ctx: PricingContext): number {
  const info = PRICES[key];
  if (!info || amount <= 0 || ctx.owned.has(key)) return 0;
  const price = packPrice(key, ctx.overrides);
  if (info.pantry) return (amount / info.packSize) * price;
  return Math.ceil(amount / info.packSize - 1e-9) * price;
}

export function totalCost(needs: Map<IngredientKey, number>, ctx: PricingContext): number {
  let total = 0;
  for (const [key, amount] of needs) total += ingredientCost(key, amount, ctx);
  return total;
}

/** Part du prix des paquets réellement consommée par une recette (pour un prix par portion). */
export function consumedCost(recipe: Recipe, servings: number, ctx: PricingContext): number {
  let total = 0;
  for (const [key, amount] of recipeNeeds(recipe, servings)) {
    const info = PRICES[key];
    if (info && !ctx.owned.has(key))
      total += (amount / info.packSize) * packPrice(key, ctx.overrides);
  }
  return total;
}
