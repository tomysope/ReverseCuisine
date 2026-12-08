import { Clock, Flame, Globe2, Star, Users } from "lucide-react";
import { ingredientLabel } from "@/lib/ingredients";
import type { Recipe } from "@/types";
import type { RecipeMatch } from "./matching";
import { RecipeThumb } from "./RecipeThumb";
import styles from "./RecipeCard.module.css";

interface RecipeCardProps {
  recipe: Recipe;
  match: RecipeMatch;
  title?: string;
  favorite: boolean;
  onOpen: () => void;
  onToggleFavorite: () => void;
}

export function RecipeCard({
  recipe,
  match,
  title,
  favorite,
  onOpen,
  onToggleFavorite,
}: RecipeCardProps) {
  const ready = match.missing.length === 0;
  const pct = match.required ? Math.round((match.haveRequired / match.required) * 100) : 100;
  return (
    <article className={styles.card}>
      <button
        type="button"
        className={styles.open}
        onClick={onOpen}
        aria-label={`Voir la recette : ${title ?? recipe.name}`}
      />
      <div className={styles.media}>
        <RecipeThumb recipe={recipe} />
        {ready && <span className={styles.badge}>Prêt à cuisiner</span>}
      </div>
      <button
        type="button"
        className={`${styles.fav} ${favorite ? styles.favOn : ""}`}
        onClick={onToggleFavorite}
        aria-pressed={favorite}
        aria-label={favorite ? "Retirer des favoris" : "Ajouter aux favoris"}
      >
        <Star />
      </button>
      <div className={styles.body}>
        <h3>{title ?? recipe.name}</h3>
        <p className={styles.meta}>
          {recipe.source === "mealdb" ? (
            <>
              <Globe2 /> {recipe.area ?? "Monde"}
            </>
          ) : (
            <>
              {recipe.minutes !== undefined && (
                <>
                  <Clock /> {recipe.minutes} min
                </>
              )}
              {recipe.servings !== undefined && (
                <>
                  <Users /> {recipe.servings}
                </>
              )}
              {recipe.source === "marmiton" && <span className={styles.source}>Marmiton</span>}
            </>
          )}
        </p>
        {match.urgentUsed.length > 0 && (
          <p className={styles.urgent}>
            <Flame /> Finit {match.urgentUsed.map(ingredientLabel).join(", ")}
          </p>
        )}
        {!ready && (
          <p className={styles.missing}>Manque : {match.missing.map(ingredientLabel).join(", ")}</p>
        )}
        <div className={styles.progress}>
          <span className={styles.bar}>
            <span style={{ width: `${pct}%` }} />
          </span>
          <span className="mono">
            {match.haveRequired}/{match.required}
          </span>
        </div>
      </div>
    </article>
  );
}
