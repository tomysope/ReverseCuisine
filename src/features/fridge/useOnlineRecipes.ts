import { useEffect, useState } from "react";
import { searchOnlineRecipes } from "@/services/mealdb";
import type { IngredientKey, Recipe } from "@/types";

type Status = "idle" | "loading" | "ready" | "error";
interface Result {
  signature: string;
  recipes: Recipe[];
  status: "ready" | "error";
}

/**
 * Recherche (debouncée) des recettes en ligne correspondant aux ingrédients possédés.
 * Pendant une nouvelle recherche, les résultats précédents restent affichés.
 */
export function useOnlineRecipes(
  owned: Set<IngredientKey>,
  enabled: boolean,
): { recipes: Recipe[]; status: Status } {
  const [result, setResult] = useState<Result | null>(null);
  const signature = [...owned].sort().join(",");

  useEffect(() => {
    if (!enabled || !signature) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const recipes = await searchOnlineRecipes(new Set(signature.split(",") as IngredientKey[]));
        if (!cancelled) setResult({ signature, recipes, status: "ready" });
      } catch {
        if (!cancelled) setResult({ signature, recipes: [], status: "error" });
      }
    }, 600);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [signature, enabled]);

  if (!enabled || !signature) return { recipes: [], status: "idle" };
  if (result?.signature !== signature) return { recipes: result?.recipes ?? [], status: "loading" };
  return result;
}
