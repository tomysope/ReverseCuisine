import type { BASICS, INGREDIENTS } from "@/data/ingredients";

export type BasicKey = keyof typeof BASICS;
/** Identifiant d'un ingrédient connu de l'appli (ex. "pomme_de_terre"), placard compris. */
export type IngredientKey = keyof typeof INGREDIENTS | BasicKey;

export type RecipeCategory = "starter" | "main" | "dessert";

export interface RecipeIngredient {
  /** Clé connue, ou "?nom anglais" pour un ingrédient en ligne non reconnu. */
  key: IngredientKey | `?${string}`;
  qty: string;
  optional?: boolean;
  /** Nom d'origine (recettes en ligne, en anglais). */
  raw?: string;
}

export interface Recipe {
  id: string;
  name: string;
  category: RecipeCategory;
  minutes?: number;
  servings?: number;
  /** Entrée assez complète pour faire un repas léger (soupe, salade composée). */
  lightMeal?: boolean;
  ingredients: RecipeIngredient[];
  steps: string[];
  /**
   * Origine : recettes intégrées, TheMealDB (en ligne), Marmiton (récupérées en local)
   * ou créées par l'utilisateur dans l'appli.
   */
  source?: "local" | "mealdb" | "marmiton" | "custom";
  /** Catégorie d'origine (« Plat principal », « Accompagnement », « Sauce »…). */
  sourceCategory?: string;
  image?: string;
  area?: string;
  videoUrl?: string;
  sourceUrl?: string;
}

export interface Aisle {
  id: string;
  name: string;
  keys: IngredientKey[];
}

export interface PriceInfo {
  /** "g" : grammes ou millilitres ; "piece" : à l'unité. */
  unit: "g" | "piece";
  packSize: number;
  packPrice: number;
  /** Poids d'une pièce en grammes, pour convertir « 3 tomates » en grammes. */
  pieceWeight?: number;
  packLabel: string;
  /** Épice ou condiment qui dure des semaines : compté au prorata. */
  pantry?: boolean;
}

export interface ShoppingItem {
  id: string;
  name: string;
  qty?: string;
  done: boolean;
}
