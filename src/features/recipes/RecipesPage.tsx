import { BookOpen, Download, Pencil, Plus, RotateCcw, SearchX, Trash2, Upload } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { Button, EmptyState, IconButton, Segmented } from "@/components/ui";
import { CATALOG } from "@/data/catalog";
import { normalize, plural } from "@/lib/text";
import { useAppStore } from "@/store/useAppStore";
import { toast } from "@/store/useToast";
import type { Recipe, RecipeCategory } from "@/types";
import { RecipeDialog } from "./RecipeDialog";
import { RecipeForm } from "./RecipeForm";
import { exportRecipes, importRecipes } from "./recipeFile";
import { useCatalog } from "./useCatalog";
import styles from "./RecipesPage.module.css";

type Category = "all" | RecipeCategory;
type Source = "all" | "local" | "marmiton" | "custom" | "deleted";

const CATEGORY_LABELS: Record<RecipeCategory, string> = {
  starter: "Entrée",
  main: "Plat",
  dessert: "Dessert",
};
const SOURCE_LABELS: Record<string, string> = {
  local: "Intégrée",
  marmiton: "Marmiton",
  custom: "Perso",
};
const sourceOf = (r: Recipe) => r.source ?? "local";

export function RecipesPage() {
  const catalog = useCatalog();
  const custom = useAppStore((s) => s.customRecipes);
  const hidden = useAppStore((s) => s.hiddenRecipes);
  const { saveRecipe, deleteRecipe, restoreRecipe } = useAppStore.getState();

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Category>("all");
  const [source, setSource] = useState<Source>("all");
  const [opened, setOpened] = useState<Recipe | null>(null);
  const [editing, setEditing] = useState<Recipe | null | "new">(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const deleted = useMemo(() => {
    const ids = new Set(hidden);
    return CATALOG.filter((r) => ids.has(r.id));
  }, [hidden]);

  const items = useMemo(() => {
    const pool =
      source === "deleted"
        ? deleted
        : catalog.filter((r) => source === "all" || sourceOf(r) === source);
    const q = normalize(query);
    return pool
      .filter((r) => category === "all" || r.category === category)
      .filter((r) => !q || normalize(r.name).includes(q))
      .sort((a, b) => a.name.localeCompare(b.name, "fr"));
  }, [catalog, deleted, source, category, query]);

  const remove = (recipe: Recipe) => {
    deleteRecipe(recipe);
    toast(`« ${recipe.name} » supprimée`, () => restoreRecipe(recipe));
  };

  const save = (recipe: Recipe) => {
    const isNew = !custom.some((r) => r.id === recipe.id);
    saveRecipe(recipe);
    setEditing(null);
    toast(isNew ? "Recette ajoutée" : "Recette modifiée");
  };

  const download = () => {
    const url = URL.createObjectURL(
      new Blob([exportRecipes(custom)], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "mes-recettes.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const upload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const recipes = importRecipes(await file.text());
      recipes.forEach(saveRecipe);
      toast(
        recipes.length
          ? `${plural(recipes.length, "recette importée", "recettes importées")}`
          : "Aucune recette valide dans ce fichier",
      );
    } catch {
      toast("Ce fichier n'est pas un export de recettes ReverseCuisine");
    }
  };

  return (
    <div className={`container ${styles.page}`}>
      <header className={styles.head}>
        <div>
          <h1>Recettes</h1>
          <p className={styles.summary}>
            {plural(catalog.length, "recette", "recettes")}
            {custom.length > 0 && ` dont ${plural(custom.length, "perso", "perso")}`}
            {deleted.length > 0 && ` · ${plural(deleted.length, "supprimée", "supprimées")}`}
          </p>
        </div>
        <div className={styles.actions}>
          <Button variant="primary" icon={<Plus />} onClick={() => setEditing("new")}>
            Nouvelle recette
          </Button>
          <Button icon={<Upload />} onClick={() => fileInput.current?.click()}>
            Importer
          </Button>
          {custom.length > 0 && (
            <Button icon={<Download />} onClick={download}>
              Exporter
            </Button>
          )}
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              void upload(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </div>
      </header>

      <p className={styles.note}>
        Tes recettes et suppressions sont enregistrées dans ce navigateur. Exporte tes recettes pour
        les garder ou les retrouver sur un autre appareil.
      </p>

      <div className={styles.toolbar}>
        <input
          type="search"
          className={styles.search}
          placeholder="Rechercher une recette"
          aria-label="Rechercher une recette"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <Segmented
          label="Catégorie"
          value={category}
          onChange={setCategory}
          options={[
            { value: "all", label: "Toutes" },
            { value: "starter", label: "Entrées" },
            { value: "main", label: "Plats" },
            { value: "dessert", label: "Desserts" },
          ]}
        />
        <select
          className={styles.select}
          value={source}
          onChange={(e) => setSource(e.target.value as Source)}
          aria-label="Source des recettes"
        >
          <option value="all">Toutes sources</option>
          <option value="local">Recettes intégrées</option>
          {CATALOG.some((r) => r.source === "marmiton") && (
            <option value="marmiton">Marmiton</option>
          )}
          <option value="custom">Mes recettes</option>
          <option value="deleted">Supprimées ({deleted.length})</option>
        </select>
      </div>

      {!items.length ? (
        source === "custom" && !query ? (
          <EmptyState
            icon={<BookOpen />}
            title="Pas encore de recette perso"
            action={
              <Button variant="primary" icon={<Plus />} onClick={() => setEditing("new")}>
                Créer une recette
              </Button>
            }
          >
            Ajoute tes recettes : elles seront proposées avec ton frigo et dans le menu budget.
          </EmptyState>
        ) : (
          <EmptyState icon={<SearchX />} title="Aucune recette">
            {source === "deleted"
              ? "Tu n'as supprimé aucune recette."
              : "Essaie une autre recherche ou une autre catégorie."}
          </EmptyState>
        )
      ) : (
        <ul className={styles.list}>
          {items.map((r) => (
            <li key={r.id} className={styles.item}>
              <button type="button" className={styles.name} onClick={() => setOpened(r)}>
                {r.name}
              </button>
              <span className={`${styles.tag} ${styles[r.category]}`}>
                {CATEGORY_LABELS[r.category]}
              </span>
              <span className={styles.meta}>
                {SOURCE_LABELS[sourceOf(r)]}
                {r.minutes ? ` · ${r.minutes} min` : ""}
              </span>
              <span className={styles.buttons}>
                {source === "deleted" ? (
                  <IconButton
                    label={`Restaurer ${r.name}`}
                    onClick={() => {
                      restoreRecipe(r);
                      toast(`« ${r.name} » restaurée`);
                    }}
                  >
                    <RotateCcw />
                  </IconButton>
                ) : (
                  <>
                    {r.source === "custom" && (
                      <IconButton label={`Modifier ${r.name}`} onClick={() => setEditing(r)}>
                        <Pencil />
                      </IconButton>
                    )}
                    <IconButton label={`Supprimer ${r.name}`} onClick={() => remove(r)}>
                      <Trash2 />
                    </IconButton>
                  </>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}

      <RecipeDialog recipe={opened} onClose={() => setOpened(null)} />
      <RecipeForm
        open={editing !== null}
        recipe={editing === "new" ? null : editing}
        onClose={() => setEditing(null)}
        onSave={save}
      />
    </div>
  );
}
