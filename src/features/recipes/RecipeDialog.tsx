import {
  Check,
  ExternalLink,
  Languages,
  Plus,
  ShoppingBasket,
  Star,
  CirclePlay,
} from "lucide-react";
import { useState } from "react";
import { Button, Dialog } from "@/components/ui";
import { scaleQty } from "@/features/budget/quantities";
import { ingredientLabel, isBasic } from "@/lib/ingredients";
import { normalize, plural } from "@/lib/text";
import {
  cachedTranslation,
  QuotaError,
  translateRecipe,
  type Translation,
} from "@/services/translate";
import { selectOwnedKeys, useAppStore } from "@/store/useAppStore";
import { toast } from "@/store/useToast";
import type { IngredientKey, Recipe } from "@/types";
import { matchRecipe } from "./matching";
import { RecipeThumb } from "./RecipeThumb";
import styles from "./RecipeDialog.module.css";

interface RecipeDialogProps {
  recipe: Recipe | null;
  onClose: () => void;
  /** Portions à préparer : les quantités sont adaptées. */
  servings?: number;
  /** Ligne d'information supplémentaire (ex. coût estimé). */
  extra?: string;
}

export function RecipeDialog({ recipe, onClose, servings, extra }: RecipeDialogProps) {
  return (
    <Dialog
      open={!!recipe}
      onClose={onClose}
      title={recipe?.name ?? ""}
      size="lg"
      media={recipe?.image && <RecipeThumb recipe={recipe} size="hero" />}
    >
      {recipe && <RecipeDetail key={recipe.id} recipe={recipe} servings={servings} extra={extra} />}
    </Dialog>
  );
}

function RecipeDetail({
  recipe,
  servings,
  extra,
}: {
  recipe: Recipe;
  servings?: number;
  extra?: string;
}) {
  const fridge = useAppStore((s) => s.fridge);
  const hasBasics = useAppStore((s) => s.hasBasics);
  const shopping = useAppStore((s) => s.shopping);
  const favorite = useAppStore((s) => !!s.favorites[recipe.id]);
  const { toggleFavorite, addToShopping } = useAppStore.getState();
  const [done, setDone] = useState<Set<number>>(new Set());
  const [translation, setTranslation] = useState<Translation | undefined>(() =>
    cachedTranslation(recipe),
  );
  const [translating, setTranslating] = useState(false);

  const owned = selectOwnedKeys(fridge);
  const match = matchRecipe(recipe, { owned, basics: hasBasics });
  const onList = (label: string) => shopping.some((i) => normalize(i.name) === normalize(label));
  const toBuy = match.missing.map(ingredientLabel).filter((l) => !onList(l));
  const factor = servings && recipe.servings ? servings / recipe.servings : 1;
  const steps = translation?.steps ?? recipe.steps;

  const addMissing = (labels: string[]) => {
    const n = addToShopping(labels.map((name) => ({ name })));
    if (n) toast(`${plural(n, "article ajouté", "articles ajoutés")} à la liste`);
  };

  const translate = async () => {
    setTranslating(true);
    try {
      setTranslation(await translateRecipe(recipe));
    } catch (e) {
      toast(
        e instanceof QuotaError
          ? "Quota de traduction gratuit atteint, réessaie demain"
          : "Traduction impossible",
      );
    } finally {
      setTranslating(false);
    }
  };

  return (
    <div className={styles.root}>
      {translation && <p className={styles.translated}>{translation.name}</p>}
      <div className={styles.tags}>
        {recipe.minutes && <span>{recipe.minutes} min</span>}
        <span>
          {servings
            ? plural(servings, "portion", "portions")
            : recipe.servings
              ? plural(recipe.servings, "personne", "personnes")
              : recipe.area}
        </span>
        {extra && <span>{extra}</span>}
        <span className={match.missing.length ? undefined : styles.ok}>
          {match.missing.length
            ? `${match.haveRequired}/${match.required} ingrédients au frigo`
            : "Tu as tout"}
        </span>
      </div>

      <div className={styles.actions}>
        {toBuy.length > 0 && (
          <Button variant="primary" icon={<ShoppingBasket />} onClick={() => addMissing(toBuy)}>
            Ajouter {toBuy.length > 1 ? `les ${toBuy.length} manquants` : "le manquant"} aux courses
          </Button>
        )}
        <Button
          icon={<Star className={favorite ? styles.starOn : undefined} />}
          onClick={() =>
            toast(toggleFavorite(recipe) ? "Ajouté aux favoris" : "Retiré des favoris")
          }
        >
          {favorite ? "En favori" : "Favori"}
        </Button>
        {recipe.source === "mealdb" && !translation && (
          <Button icon={<Languages />} onClick={translate} disabled={translating}>
            {translating ? "Traduction…" : "Traduire"}
          </Button>
        )}
        {recipe.videoUrl && (
          <a
            className={styles.link}
            href={recipe.videoUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            <CirclePlay /> Vidéo
          </a>
        )}
        {recipe.sourceUrl && (
          <a
            className={styles.link}
            href={recipe.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            <ExternalLink /> Source
          </a>
        )}
      </div>

      {factor !== 1 && (
        <p className={styles.note}>
          Quantités adaptées pour {servings} (recette de base pour {recipe.servings}).
        </p>
      )}

      <div className={styles.columns}>
        <section>
          <h3 className="eyebrow">Ingrédients</h3>
          <ul className={styles.ingredients}>
            {recipe.ingredients.map(({ key, qty, optional, raw }, i) => {
              const basic = isBasic(key);
              const have = owned.has(key as IngredientKey) || (basic && hasBasics);
              const label = ingredientLabel(key);
              return (
                <li
                  key={i}
                  className={have ? styles.have : optional ? styles.optional : styles.need}
                >
                  <span className={styles.check}>{have ? <Check /> : null}</span>
                  <span className={styles.name}>
                    {label}
                    {recipe.source === "marmiton" || recipe.source === "custom" ? (
                      // Ligne d'origine : plus parlante que la quantité normalisée (« 1 boîte de pulpe »)
                      raw &&
                      normalize(raw) !== normalize(label) && (
                        <small className={styles.qty}>{raw}</small>
                      )
                    ) : (
                      <>
                        {raw && !key.startsWith("?") && <small> ({raw})</small>}
                        {qty && <small className={styles.qty}>{scaleQty(qty, factor)}</small>}
                      </>
                    )}
                  </span>
                  {have ? null : optional ? (
                    <span className={styles.state}>facultatif</span>
                  ) : onList(label) ? (
                    <span className={styles.state}>sur la liste</span>
                  ) : (
                    <button
                      type="button"
                      className={styles.add}
                      onClick={() => addMissing([label])}
                      aria-label={`Ajouter ${label} aux courses`}
                    >
                      <Plus />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
        <section>
          <h3 className="eyebrow">Préparation</h3>
          {steps.length === 0 && recipe.sourceUrl && (
            <p className={styles.external}>
              La préparation de cette recette est sur Marmiton.{" "}
              <a href={recipe.sourceUrl} target="_blank" rel="noopener noreferrer">
                Voir les étapes <ExternalLink />
              </a>
            </p>
          )}
          <ol className={styles.steps}>
            {steps.map((step, i) => (
              <li key={i}>
                <button
                  type="button"
                  aria-pressed={done.has(i)}
                  onClick={() =>
                    setDone((d) => {
                      const next = new Set(d);
                      if (next.has(i)) next.delete(i);
                      else next.add(i);
                      return next;
                    })
                  }
                >
                  <span className={`${styles.num} mono`}>{done.has(i) ? <Check /> : i + 1}</span>
                  <span>{step}</span>
                </button>
              </li>
            ))}
          </ol>
          {steps.length > 0 && (
            <p className={styles.hint}>Touche une étape pour la cocher pendant que tu cuisines.</p>
          )}
        </section>
      </div>
    </div>
  );
}
