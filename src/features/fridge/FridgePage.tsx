import { CakeSlice, CookingPot, Refrigerator, Salad, SearchX, Star } from "lucide-react";
import { useMemo, useState } from "react";
import { Button, EmptyState, Segmented } from "@/components/ui";
import {
  compareMatches,
  matchRecipe,
  rankRecipes,
  type RankedRecipe,
} from "@/features/recipes/matching";
import { canCook } from "@/features/recipes/equipment";
import { RecipeCard } from "@/features/recipes/RecipeCard";
import { RecipeDialog } from "@/features/recipes/RecipeDialog";
import { useCatalog } from "@/features/recipes/useCatalog";
import { normalize, plural } from "@/lib/text";
import { cachedTranslation } from "@/services/translate";
import { selectOwnedKeys, useAppStore } from "@/store/useAppStore";
import { toast } from "@/store/useToast";
import type { Recipe } from "@/types";
import { FridgePanel } from "./FridgePanel";
import { useOnlineRecipes } from "./useOnlineRecipes";
import styles from "./FridgePage.module.css";

type Tab = "starter" | "main" | "dessert" | "favorites";
type Source = "all" | "local" | "marmiton" | "custom" | "mealdb";

const sourceOf = (r: Recipe) => r.source ?? "local";

const MISSING_OPTIONS = [
  { value: 0, label: "0", title: "Seulement ce que je peux faire tout de suite" },
  { value: 1, label: "1", title: "Il manque au plus 1 ingrédient" },
  { value: 2, label: "2", title: "Il manque au plus 2 ingrédients" },
  { value: 3, label: "3", title: "Il manque au plus 3 ingrédients" },
  { value: 99, label: "Tous", title: "Peu importe" },
];

export function FridgePage() {
  const { fridge, urgent, hasBasics, onlineRecipes, favorites, equipment } = useAppStore();
  const [tab, setTab] = useState<Tab>("main");
  const [maxMissing, setMaxMissing] = useState(2);
  const [query, setQuery] = useState("");
  const [source, setSource] = useState<Source>("all");
  const [opened, setOpened] = useState<Recipe | null>(null);

  const owned = useMemo(() => selectOwnedKeys(fridge), [fridge]);
  const urgentKeys = useMemo(() => selectOwnedKeys(urgent), [urgent]);
  const online = useOnlineRecipes(owned, onlineRecipes);
  const catalog = useCatalog();
  const hasMarmiton = catalog.some((r) => r.source === "marmiton");
  const hasCustom = catalog.some((r) => r.source === "custom");

  const titleOf = (r: Recipe) =>
    r.source === "mealdb" ? (cachedTranslation(r)?.name ?? r.name) : r.name;

  const lists = useMemo(() => {
    const pool = [
      ...catalog.filter((r) => source === "all" || sourceOf(r) === source),
      ...(onlineRecipes && (source === "all" || source === "mealdb") ? online.recipes : []),
    ].filter((r) => canCook(r, equipment));
    const ctx = { owned, urgent: urgentKeys, basics: hasBasics, maxMissing };
    const ranked = rankRecipes(pool, ctx);
    const q = normalize(query);
    const filter = (l: RankedRecipe[]) =>
      q ? l.filter((x) => normalize(titleOf(x.recipe)).includes(q)) : l;
    const favs = Object.values(favorites)
      .map((recipe) => ({ recipe, match: matchRecipe(recipe, ctx) }))
      .sort(compareMatches);
    return {
      starter: filter(ranked.starter),
      main: filter(ranked.main),
      dessert: filter(ranked.dessert),
      favorites: filter(favs),
    };
  }, [
    owned,
    urgentKeys,
    hasBasics,
    maxMissing,
    query,
    source,
    onlineRecipes,
    online.recipes,
    favorites,
    equipment,
    catalog,
  ]);

  const total = lists.starter.length + lists.main.length + lists.dessert.length;
  const items = lists[tab];

  const tabs = [
    { value: "starter" as const, icon: Salad, label: "Entrées" },
    { value: "main" as const, icon: CookingPot, label: "Plats" },
    { value: "dessert" as const, icon: CakeSlice, label: "Desserts" },
    { value: "favorites" as const, icon: Star, label: "Favoris" },
  ];

  return (
    <div className={`container ${styles.layout}`}>
      <aside className={styles.side}>
        <FridgePanel />
      </aside>

      <section className={styles.results} id="recettes" aria-labelledby="results-title">
        <header className={styles.head}>
          <div>
            <h1 id="results-title">{tab === "favorites" ? "Mes favoris" : "Que cuisiner ?"}</h1>
            <p className={styles.summary}>
              {tab === "favorites"
                ? plural(lists.favorites.length, "recette sauvegardée", "recettes sauvegardées")
                : fridge.length
                  ? `${plural(total, "recette", "recettes")} avec ${plural(owned.size, "ingrédient", "ingrédients")} de ton frigo`
                  : "Ajoute des ingrédients pour voir les recettes possibles."}
            </p>
          </div>
        </header>

        <div className={styles.toolbar}>
          <Segmented
            label="Catégorie"
            value={tab}
            onChange={setTab}
            options={tabs.map(({ value, icon: Icon, label }) => ({
              value,
              label: (
                <>
                  <Icon aria-hidden="true" />
                  <span className={styles.tabLabel}>{label}</span>
                  <span className={`${styles.tabCount} mono`}>{lists[value].length}</span>
                </>
              ),
            }))}
          />
          <div className={styles.filters}>
            <input
              type="search"
              className={styles.search}
              placeholder="Rechercher une recette"
              aria-label="Rechercher une recette"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <label className={styles.filter}>
              <span>Manquants max.</span>
              <Segmented
                label="Ingrédients manquants acceptés"
                value={maxMissing}
                onChange={setMaxMissing}
                options={MISSING_OPTIONS}
              />
            </label>
            {(onlineRecipes || hasMarmiton || hasCustom) && (
              <select
                className={styles.select}
                value={source}
                onChange={(e) => setSource(e.target.value as Source)}
                aria-label="Source des recettes"
              >
                <option value="all">Toutes sources</option>
                <option value="local">Recettes françaises</option>
                {hasMarmiton && <option value="marmiton">Marmiton</option>}
                {hasCustom && <option value="custom">Mes recettes</option>}
                {onlineRecipes && <option value="mealdb">Recettes du monde</option>}
              </select>
            )}
          </div>
        </div>

        <p className={styles.status} aria-live="polite">
          {online.status === "loading" && <span className={styles.spinner} />}
          {online.status === "loading" && "Recherche de recettes du monde…"}
          {online.status === "ready" &&
            online.recipes.length > 0 &&
            `${plural(online.recipes.length, "recette du monde trouvée", "recettes du monde trouvées")} (en anglais, traduisibles)`}
          {online.status === "error" &&
            "Recettes du monde indisponibles (connexion ?). Les recettes françaises restent disponibles."}
        </p>

        {tab !== "favorites" && !fridge.length ? (
          <EmptyState icon={<Refrigerator />} title="Commence par ton frigo">
            Ajoute quelques ingrédients : les recettes apparaissent ici, des plus réalisables aux
            moins réalisables.
          </EmptyState>
        ) : tab === "favorites" && !items.length ? (
          <EmptyState icon={<Star />} title="Aucun favori pour l'instant">
            Touche l'étoile d'une recette pour la garder ici, même quand tu n'as plus les
            ingrédients.
          </EmptyState>
        ) : !items.length ? (
          <EmptyState
            icon={<SearchX />}
            title="Rien dans cette catégorie"
            action={
              maxMissing < 3 && (
                <Button onClick={() => setMaxMissing(maxMissing + 1)}>
                  Accepter {plural(maxMissing + 1, "ingrédient manquant", "ingrédients manquants")}
                </Button>
              )
            }
          >
            Essaie une autre catégorie, ajoute des ingrédients ou accepte qu'il en manque un peu
            plus.
          </EmptyState>
        ) : (
          <div className={styles.grid}>
            {items.map(({ recipe, match }) => (
              <RecipeCard
                key={recipe.id}
                recipe={recipe}
                match={match}
                title={titleOf(recipe)}
                favorite={!!favorites[recipe.id]}
                onOpen={() => setOpened(recipe)}
                onToggleFavorite={() =>
                  toast(
                    useAppStore.getState().toggleFavorite(recipe)
                      ? "Ajouté aux favoris"
                      : "Retiré des favoris",
                  )
                }
              />
            ))}
          </div>
        )}
      </section>

      {fridge.length > 0 && (
        <a
          href="#recettes"
          className={styles.jump}
          onClick={(e) => {
            e.preventDefault();
            document.getElementById("recettes")?.scrollIntoView({ behavior: "smooth" });
          }}
        >
          Voir les {total} recettes
        </a>
      )}

      <RecipeDialog recipe={opened} onClose={() => setOpened(null)} />
    </div>
  );
}
