import { uid } from "@/lib/text";
import type { Recipe, RecipeCategory } from "@/types";
import { toRecipeIngredient } from "./marmitonImport";

/** Fichier d'export des recettes perso (sauvegarde ou partage entre appareils). */
export interface RecipeFile {
  app: "reverse-cuisine";
  version: 1;
  recipes: Recipe[];
}

export const exportRecipes = (recipes: Recipe[]): string =>
  JSON.stringify({ app: "reverse-cuisine", version: 1, recipes } satisfies RecipeFile, null, 2);

const CATEGORIES: RecipeCategory[] = ["starter", "main", "dessert"];
const isString = (v: unknown): v is string => typeof v === "string";

/**
 * Lit un fichier exporté et renvoie les recettes valides, marquées comme perso.
 * Lève une erreur si le fichier n'est pas un export ReverseCuisine.
 */
export function importRecipes(text: string): Recipe[] {
  const data: unknown = JSON.parse(text);
  const list = (data as Partial<RecipeFile> | null)?.recipes;
  if (!Array.isArray(list)) throw new Error("Fichier de recettes invalide");
  const recipes: Recipe[] = [];
  for (const r of list as Partial<Recipe>[]) {
    if (
      !r ||
      !isString(r.name) ||
      !r.name.trim() ||
      !CATEGORIES.includes(r.category as RecipeCategory) ||
      !Array.isArray(r.ingredients) ||
      !r.ingredients.every((i) => i && isString(i.key) && isString(i.qty)) ||
      !Array.isArray(r.steps) ||
      !r.steps.every(isString)
    )
      continue;
    recipes.push({
      ...(r as Recipe),
      id: isString(r.id) && r.id.startsWith("custom-") ? r.id : `custom-${uid()}`,
      source: "custom",
    });
  }
  return recipes;
}

/** Lignes non vides d'un texte saisi. */
export const lines = (text: string) =>
  text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

/** Construit une recette perso à partir du formulaire. */
export function buildRecipe(
  form: {
    name: string;
    category: RecipeCategory;
    minutes: string;
    servings: string;
    ingredients: string;
    steps: string;
  },
  id = `custom-${uid()}`,
): Recipe {
  const minutes = parseInt(form.minutes, 10);
  const servings = parseInt(form.servings, 10);
  return {
    id,
    name: form.name.trim(),
    category: form.category,
    source: "custom",
    ...(minutes > 0 && { minutes }),
    ...(servings > 0 && { servings }),
    ingredients: lines(form.ingredients).map(toRecipeIngredient),
    steps: lines(form.steps),
  };
}
