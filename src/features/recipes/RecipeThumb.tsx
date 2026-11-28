import { CakeSlice, CookingPot, Salad } from "lucide-react";
import type { Recipe } from "@/types";
import styles from "./RecipeThumb.module.css";

const ICONS = { starter: Salad, main: CookingPot, dessert: CakeSlice };

/** Visuel d'une recette : photo si disponible, sinon pictogramme sur fond teinté par catégorie. */
export function RecipeThumb({
  recipe,
  size = "card",
}: {
  recipe: Recipe;
  size?: "card" | "hero" | "sm";
}) {
  const Icon = ICONS[recipe.category];
  return (
    <div className={`${styles.thumb} ${styles[size]} ${styles[recipe.category]}`}>
      {recipe.image ? (
        <img src={size === "hero" ? recipe.image : `${recipe.image}/small`} alt="" loading="lazy" />
      ) : (
        <Icon aria-hidden="true" strokeWidth={1.5} />
      )}
    </div>
  );
}
