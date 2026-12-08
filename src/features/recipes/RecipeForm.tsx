import { Save } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button, Dialog, Segmented } from "@/components/ui";
import { ingredientLabel } from "@/lib/ingredients";
import type { Recipe, RecipeCategory } from "@/types";
import { toRecipeIngredient } from "./marmitonImport";
import { buildRecipe, lines } from "./recipeFile";
import styles from "./RecipeForm.module.css";

const CATEGORIES: { value: RecipeCategory; label: string }[] = [
  { value: "starter", label: "Entrée" },
  { value: "main", label: "Plat" },
  { value: "dessert", label: "Dessert" },
];

/** Ligne d'ingrédient éditable : la saisie d'origine si on l'a, sinon « quantité nom ». */
const ingredientLine = ({ key, qty, raw }: Recipe["ingredients"][number]) =>
  raw ?? [qty, ingredientLabel(key).toLowerCase()].filter(Boolean).join(" ");

interface RecipeFormProps {
  open: boolean;
  /** Recette perso à modifier ; absente pour en créer une. */
  recipe?: Recipe | null;
  onClose: () => void;
  onSave: (recipe: Recipe) => void;
}

export function RecipeForm({ open, recipe, onClose, onSave }: RecipeFormProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={recipe ? "Modifier la recette" : "Nouvelle recette"}
      size="lg"
    >
      {open && <RecipeFormBody key={recipe?.id ?? "new"} recipe={recipe} onSave={onSave} />}
    </Dialog>
  );
}

function RecipeFormBody({
  recipe,
  onSave,
}: {
  recipe?: Recipe | null;
  onSave: (recipe: Recipe) => void;
}) {
  const [form, setForm] = useState(() => ({
    name: recipe?.name ?? "",
    category: recipe?.category ?? ("main" as RecipeCategory),
    minutes: recipe?.minutes ? String(recipe.minutes) : "",
    servings: recipe?.servings ? String(recipe.servings) : "2",
    ingredients: recipe?.ingredients.map(ingredientLine).join("\n") ?? "",
    steps: recipe?.steps.join("\n") ?? "",
  }));
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));

  const parsed = lines(form.ingredients).map(toRecipeIngredient);
  const unknown = parsed.filter((i) => i.key.startsWith("?") && !i.optional);
  const valid = form.name.trim() && parsed.length > 0;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (valid) onSave(buildRecipe(form, recipe?.id));
  };

  return (
    <form className={styles.form} onSubmit={submit}>
      <label className={styles.field}>
        <span className="eyebrow">Nom</span>
        <input
          required
          value={form.name}
          onChange={(e) => set({ name: e.target.value })}
          placeholder="Gratin de chou-fleur"
        />
      </label>

      <div className={styles.row}>
        <div className={styles.field}>
          <span className="eyebrow">Catégorie</span>
          <Segmented
            label="Catégorie"
            value={form.category}
            onChange={(category) => set({ category })}
            options={CATEGORIES}
          />
        </div>
        <label className={styles.field}>
          <span className="eyebrow">Temps (min)</span>
          <input
            inputMode="numeric"
            value={form.minutes}
            onChange={(e) => set({ minutes: e.target.value.replace(/\D/g, "") })}
            placeholder="30"
          />
        </label>
        <label className={styles.field}>
          <span className="eyebrow">Personnes</span>
          <input
            inputMode="numeric"
            value={form.servings}
            onChange={(e) => set({ servings: e.target.value.replace(/\D/g, "") })}
          />
        </label>
      </div>

      <label className={styles.field}>
        <span className="eyebrow">Ingrédients (un par ligne)</span>
        <textarea
          required
          rows={6}
          value={form.ingredients}
          onChange={(e) => set({ ingredients: e.target.value })}
          placeholder={"1 chou-fleur\n50 cl de lait\n100 g de gruyère râpé\nsel, poivre"}
        />
      </label>
      {parsed.length > 0 && (
        <ul className={styles.preview} aria-label="Ingrédients reconnus">
          {parsed.map((i, n) => (
            <li key={n} className={i.key.startsWith("?") ? styles.unknown : undefined}>
              {ingredientLabel(i.key)}
              {i.qty && <small>{i.qty}</small>}
            </li>
          ))}
        </ul>
      )}
      {unknown.length > 0 && (
        <p className={styles.hint}>
          Les ingrédients en orange ne sont pas reconnus : la recette s'affichera, mais ils
          compteront toujours comme manquants et elle ne sera pas proposée dans le menu budget.
        </p>
      )}

      <label className={styles.field}>
        <span className="eyebrow">Étapes (une par ligne)</span>
        <textarea
          rows={6}
          value={form.steps}
          onChange={(e) => set({ steps: e.target.value })}
          placeholder={"Cuire le chou-fleur 10 min à l'eau bouillante.\nGratiner 20 min à 200 °C."}
        />
      </label>

      <Button type="submit" variant="primary" icon={<Save />} disabled={!valid}>
        Enregistrer
      </Button>
    </form>
  );
}
