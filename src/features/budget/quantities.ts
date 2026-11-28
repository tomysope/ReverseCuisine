import { PRICES } from "@/data/prices";
import { isBasic } from "@/lib/ingredients";
import { formatAmount } from "@/lib/text";
import type { IngredientKey, Recipe } from "@/types";

const NUM = String.raw`(\d+\/\d+|\d+(?:[.,]\d+)?)`;
const UNIT_TO_G = { kg: 1000, g: 1, cl: 10, ml: 1, l: 1000 } as const;

export function parseNumber(s: string): number {
  if (s.includes("/")) {
    const [a, b] = s.split("/");
    return Number(a) / Number(b);
  }
  return parseFloat(s.replace(",", "."));
}

export interface Amount {
  /** Quantité dans l'unité de prix de l'ingrédient (g ou pièces). */
  value: number;
  /** La quantité dépend déjà du nombre de portions (« riz pour accompagner »). */
  perServing: boolean;
}

/**
 * Convertit une quantité de recette en texte libre (« 200 g », « 3 », « 1 c. à s. »,
 * « pour accompagner »…) en quantité achetable, dans l'unité de prix de l'ingrédient.
 */
export function parseAmount(key: IngredientKey, qty: string, servings: number): Amount {
  const price = PRICES[key];
  if (!price) return { value: 0, perServing: false };
  const t = qty.toLowerCase();
  let grams: number | null = null;
  let pieces: number | null = null;
  let perServing = false;
  let m: RegExpMatchArray | null;

  if ((m = t.match(new RegExp(`${NUM}\\s*cubes?\\b`)))) pieces = parseNumber(m[1]!);
  else if ((m = t.match(new RegExp(`${NUM}\\s*(kg|g|cl|ml|l)\\b`))))
    grams = parseNumber(m[1]!) * UNIT_TO_G[m[2] as keyof typeof UNIT_TO_G];
  else if ((m = t.match(new RegExp(`(?:${NUM}\\s*)?c\\.\\s*à\\s*(s|c)\\b`))))
    grams = (m[1] ? parseNumber(m[1]) : 1) * (m[2] === "s" ? 15 : 5);
  else if (/pincée/.test(t)) grams = 0.5;
  else if (/noix/.test(t)) grams = 10;
  else if (/poignée/.test(t)) grams = 30;
  else if (/filet/.test(t)) grams = 10;
  else if (/bouquet/.test(t)) pieces = 1;
  else if (/brin|feuille/.test(t)) pieces = 0.3;
  else if (/accompagner/.test(t)) [grams, perServing] = [75 * servings, true];
  else if (/tremper|tartiner/.test(t)) [pieces, perServing] = [servings, true];
  else if (/saupoudrer/.test(t)) grams = 5;
  else if (/zeste/.test(t)) pieces = 1;
  else if ((m = t.match(new RegExp(`^${NUM}\\s*pots?\\b`))) && key !== "yaourt")
    grams = parseNumber(m[1]!) * 100;
  else if ((m = t.match(new RegExp(`^${NUM}`)))) pieces = parseNumber(m[1]!);

  const weight = price.pieceWeight || 100;
  if (grams === null && pieces === null) return { value: 0, perServing };
  const value = price.unit === "g" ? (grams ?? pieces! * weight) : (pieces ?? grams! / weight);
  return { value, perServing };
}

export type Need = [IngredientKey, number];
const cache = new Map<string, Need[]>();

/** Ingrédients à acheter pour cuisiner une recette pour `servings` portions. */
export function recipeNeeds(recipe: Recipe, servings: number): Need[] {
  const cacheKey = `${recipe.id}|${servings}`;
  const hit = cache.get(cacheKey);
  if (hit) return hit;
  const base = recipe.servings ?? servings;
  const needs: Need[] = [];
  for (const { key, qty, optional } of recipe.ingredients) {
    if (key.startsWith("?") || isBasic(key)) continue;
    if (optional && !/accompagner/.test(qty)) continue; // le facultatif n'est pas acheté
    const { value, perServing } = parseAmount(key as IngredientKey, qty, servings);
    if (value > 0)
      needs.push([key as IngredientKey, perServing ? value : (value * servings) / base]);
  }
  cache.set(cacheKey, needs);
  return needs;
}

/** Adapte le premier nombre d'une quantité : (« 400 g », ×0,5) -> « 200 g ». */
export function scaleQty(qty: string, factor: number): string {
  if (!qty || factor === 1 || /accompagner|tremper|tartiner/.test(qty)) return qty;
  return qty.replace(new RegExp(NUM), (n) => formatAmount(parseNumber(n) * factor));
}
