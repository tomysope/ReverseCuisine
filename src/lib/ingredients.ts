import { AISLES, BASICS, INGREDIENTS } from "@/data/ingredients";
import type { Aisle, IngredientKey, RecipeIngredient } from "@/types";
import { bestAliasMatch, normalize } from "./text";

const ALIASES = new Map<string, IngredientKey>();
for (const [key, { label, aliases }] of Object.entries(INGREDIENTS)) {
  for (const a of [label, key.replace(/_/g, " "), ...aliases]) {
    ALIASES.set(normalize(a), key as IngredientKey);
  }
}

/** Ingrédient reconnu dans un texte libre. « blanc de poulet fermier » -> "poulet". */
export const resolveIngredient = (text: string) => bestAliasMatch(text, ALIASES);

export const isBasic = (key: string): key is keyof typeof BASICS => key in BASICS;

export function ingredientLabel(key: RecipeIngredient["key"]): string {
  if (key.startsWith("?")) return key.charAt(1).toUpperCase() + key.slice(2);
  if (isBasic(key)) return BASICS[key];
  return INGREDIENTS[key as keyof typeof INGREDIENTS]?.label ?? key;
}

/** Ensemble des ingrédients reconnus dans une liste de textes libres. */
export function keysOf(items: readonly string[]): Set<IngredientKey> {
  const set = new Set<IngredientKey>();
  for (const item of items) {
    const k = resolveIngredient(item);
    if (k) set.add(k);
  }
  return set;
}

const OTHER: Aisle & { index: number } = {
  id: "other",
  name: "Autres",
  keys: [],
  index: AISLES.length,
};

/** Rayon d'un article de courses (pour trier la liste comme dans le magasin). */
export function aisleOf(name: string): Aisle & { index: number } {
  const k = resolveIngredient(name);
  const index = k ? AISLES.findIndex((a) => a.keys.includes(k)) : -1;
  return index < 0 ? OTHER : { ...AISLES[index]!, index };
}

/** Regroupe des éléments par rayon, rayons dans l'ordre du magasin. */
export function groupByAisle<T>(items: readonly T[], nameOf: (item: T) => string) {
  const groups = new Map<string, { aisle: Aisle & { index: number }; items: T[] }>();
  for (const item of items) {
    const aisle = aisleOf(nameOf(item));
    if (!groups.has(aisle.id)) groups.set(aisle.id, { aisle, items: [] });
    groups.get(aisle.id)!.items.push(item);
  }
  return [...groups.values()].sort((a, b) => a.aisle.index - b.aisle.index);
}

/** Libellés proposés en autocomplétion. */
export const INGREDIENT_SUGGESTIONS = Object.values(INGREDIENTS)
  .map((i) => i.label)
  .sort((a, b) => a.localeCompare(b, "fr"));
