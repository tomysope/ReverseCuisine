import { isBasic } from "@/lib/ingredients";
import type { IngredientKey, Recipe, RecipeCategory } from "@/types";

export interface RecipeMatch {
  have: IngredientKey[];
  missing: Recipe["ingredients"][number]["key"][];
  /** Nombre d'ingrédients obligatoires (hors placard). */
  required: number;
  haveRequired: number;
  /** Ingrédients « à finir vite » que la recette utilise (anti-gaspi). */
  urgentUsed: IngredientKey[];
}

export interface MatchContext {
  owned: Set<IngredientKey>;
  urgent?: Set<IngredientKey>;
  /** L'utilisateur a toujours sel, poivre, huile et eau. */
  basics: boolean;
}

export function matchRecipe(recipe: Recipe, { owned, urgent, basics }: MatchContext): RecipeMatch {
  const have = new Set<IngredientKey>();
  const missing = new Set<RecipeMatch["missing"][number]>();
  const required = new Set<string>();
  for (const { key, optional } of recipe.ingredients) {
    if (isBasic(key)) {
      if (!basics && !optional) missing.add(key);
      continue;
    }
    if (!optional) required.add(key);
    if (owned.has(key as IngredientKey)) have.add(key as IngredientKey);
    else if (!optional) missing.add(key);
  }
  const haveRequired = [...required].filter((k) => owned.has(k as IngredientKey)).length;
  return {
    have: [...have],
    missing: [...missing],
    required: required.size,
    haveRequired,
    urgentUsed: [...have].filter((k) => urgent?.has(k)),
  };
}

export interface RankOptions extends MatchContext {
  maxMissing: number;
  query?: string;
}

export type RankedRecipe = { recipe: Recipe; match: RecipeMatch };

/**
 * Recettes réalisables triées : d'abord celles où il manque le moins d'ingrédients
 * (un ingrédient « à finir vite » utilisé compense un manquant), puis les plus complètes.
 */
export function rankRecipes(recipes: readonly Recipe[], opts: RankOptions) {
  const byCategory: Record<RecipeCategory, RankedRecipe[]> = { starter: [], main: [], dessert: [] };
  for (const recipe of recipes) {
    const match = matchRecipe(recipe, opts);
    if (match.have.length === 0 || match.missing.length > opts.maxMissing) continue;
    byCategory[recipe.category].push({ recipe, match });
  }
  for (const list of Object.values(byCategory)) list.sort(compareMatches);
  return byCategory;
}

const score = (m: RecipeMatch) => m.missing.length - m.urgentUsed.length;
const ratio = (m: RecipeMatch) => m.haveRequired / (m.required || 1);

export function compareMatches(a: RankedRecipe, b: RankedRecipe) {
  return (
    score(a.match) - score(b.match) ||
    a.match.missing.length - b.match.missing.length ||
    ratio(b.match) - ratio(a.match) ||
    Number(a.recipe.source === "mealdb") - Number(b.recipe.source === "mealdb")
  );
}
