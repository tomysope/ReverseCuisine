import { useMemo } from "react";
import { CATALOG } from "@/data/catalog";
import { useAppStore } from "@/store/useAppStore";
import type { Recipe } from "@/types";

/**
 * Recettes disponibles hors ligne, telles que l'utilisateur les a réglées :
 * intégrées + Marmiton (moins celles qu'il a supprimées) + ses recettes perso.
 */
export function useCatalog(): Recipe[] {
  const custom = useAppStore((s) => s.customRecipes);
  const hidden = useAppStore((s) => s.hiddenRecipes);
  return useMemo(() => {
    const masked = new Set(hidden);
    return [...CATALOG.filter((r) => !masked.has(r.id)), ...custom];
  }, [custom, hidden]);
}
