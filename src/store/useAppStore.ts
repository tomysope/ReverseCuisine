import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { DEFAULT_SETTINGS, type PlannerSettings } from "@/features/budget/settings";
import type { PriceOverrides } from "@/features/budget/pricing";
import { ALL_EQUIPMENT, type OwnedEquipment } from "@/features/recipes/equipment";
import { resolveIngredient } from "@/lib/ingredients";
import { normalize, uid } from "@/lib/text";
import type { IngredientKey, Recipe, ShoppingItem } from "@/types";

export interface AppState {
  // Frigo
  fridge: string[];
  urgent: string[];
  hasBasics: boolean;
  onlineRecipes: boolean;
  /** Appareils de cuisson possédés : les recettes qui en demandent un autre sont masquées. */
  equipment: OwnedEquipment;
  favorites: Record<string, Recipe>;
  /** Recettes créées par l'utilisateur. */
  customRecipes: Recipe[];
  /** Recettes intégrées ou Marmiton que l'utilisateur a supprimées (masquées). */
  hiddenRecipes: string[];
  // Liste de courses
  shopping: ShoppingItem[];
  // Menu petit budget
  planner: PlannerSettings;
  planIds: string[];
  priceOverrides: PriceOverrides;

  addToFridge: (names: string[]) => string[];
  removeFromFridge: (pred: (item: string) => boolean) => void;
  toggleUrgent: (item: string) => void;
  restoreFridge: (fridge: string[], urgent: string[]) => void;
  setPreference: (patch: Partial<Pick<AppState, "hasBasics" | "onlineRecipes">>) => void;
  toggleFavorite: (recipe: Recipe) => boolean;
  setEquipment: (patch: Partial<OwnedEquipment>) => void;
  /** Ajoute une recette perso, ou la remplace si elle existe déjà (même id). */
  saveRecipe: (recipe: Recipe) => void;
  /** Supprime une recette perso, ou masque une recette intégrée. */
  deleteRecipe: (recipe: Recipe) => void;
  /** Annule `deleteRecipe`. */
  restoreRecipe: (recipe: Recipe) => void;

  addToShopping: (items: { name: string; qty?: string }[]) => number;
  toggleShopping: (id: string) => void;
  removeShopping: (id: string) => void;
  setShopping: (items: ShoppingItem[]) => void;
  moveDoneToFridge: () => number;

  setPlanner: (patch: Partial<PlannerSettings>) => void;
  setPlan: (ids: string[]) => void;
  setPriceOverride: (key: IngredientKey, price: number | null) => void;
}

const sameItem = (a: string, b: string) => {
  if (normalize(a) === normalize(b)) return true;
  const k = resolveIngredient(a);
  return k !== null && k === resolveIngredient(b);
};

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      fridge: [],
      urgent: [],
      hasBasics: true,
      onlineRecipes: true,
      equipment: ALL_EQUIPMENT,
      favorites: {},
      customRecipes: [],
      hiddenRecipes: [],
      shopping: [],
      planner: DEFAULT_SETTINGS,
      planIds: [],
      priceOverrides: {},

      addToFridge: (names) => {
        const fridge = [...get().fridge];
        const added: string[] = [];
        for (const name of names.map((n) => n.trim()).filter(Boolean)) {
          if (!fridge.some((f) => sameItem(f, name))) {
            fridge.push(name);
            added.push(name);
          }
        }
        set({ fridge });
        return added;
      },
      removeFromFridge: (pred) =>
        set((s) => {
          const fridge = s.fridge.filter((f) => !pred(f));
          return { fridge, urgent: s.urgent.filter((u) => fridge.includes(u)) };
        }),
      toggleUrgent: (item) =>
        set((s) => ({
          urgent: s.urgent.includes(item)
            ? s.urgent.filter((u) => u !== item)
            : [...s.urgent, item],
        })),
      restoreFridge: (fridge, urgent) => set({ fridge, urgent }),
      setPreference: (patch) => set(patch),
      setEquipment: (patch) => set((s) => ({ equipment: { ...s.equipment, ...patch } })),
      saveRecipe: (recipe) =>
        set((s) => {
          const i = s.customRecipes.findIndex((r) => r.id === recipe.id);
          const customRecipes = [...s.customRecipes];
          if (i >= 0) customRecipes[i] = recipe;
          else customRecipes.push(recipe);
          return { customRecipes };
        }),
      deleteRecipe: (recipe) =>
        set((s) =>
          recipe.source === "custom"
            ? { customRecipes: s.customRecipes.filter((r) => r.id !== recipe.id) }
            : { hiddenRecipes: [...new Set([...s.hiddenRecipes, recipe.id])] },
        ),
      restoreRecipe: (recipe) =>
        recipe.source === "custom"
          ? get().saveRecipe(recipe)
          : set((s) => ({ hiddenRecipes: s.hiddenRecipes.filter((id) => id !== recipe.id) })),
      toggleFavorite: (recipe) => {
        const favorites = { ...get().favorites };
        const added = !favorites[recipe.id];
        if (added) favorites[recipe.id] = recipe;
        else delete favorites[recipe.id];
        set({ favorites });
        return added;
      },

      addToShopping: (items) => {
        const shopping = get().shopping.map((i) => ({ ...i }));
        let added = 0;
        for (const { name, qty } of items) {
          const existing = shopping.find((s) => normalize(s.name) === normalize(name));
          if (existing) {
            if (qty) existing.qty = qty;
            continue;
          }
          shopping.push({ id: uid(), name, qty, done: false });
          added++;
        }
        set({ shopping });
        return added;
      },
      toggleShopping: (id) =>
        set((s) => ({
          shopping: s.shopping.map((i) => (i.id === id ? { ...i, done: !i.done } : i)),
        })),
      removeShopping: (id) => set((s) => ({ shopping: s.shopping.filter((i) => i.id !== id) })),
      setShopping: (shopping) => set({ shopping }),
      moveDoneToFridge: () => {
        const bought = get().shopping.filter((i) => i.done);
        get().addToFridge(bought.map((i) => i.name));
        set((s) => ({ shopping: s.shopping.filter((i) => !i.done) }));
        return bought.length;
      },

      setPlanner: (patch) => set((s) => ({ planner: { ...s.planner, ...patch } })),
      setPlan: (planIds) => set({ planIds }),
      setPriceOverride: (key, price) =>
        set((s) => {
          const priceOverrides = { ...s.priceOverrides };
          if (price === null) delete priceOverrides[key];
          else priceOverrides[key] = price;
          return { priceOverrides };
        }),
    }),
    {
      name: "reverse-cuisine",
      version: 1,
      storage: createJSONStorage(() => localStorage),
    },
  ),
);

// Garde les onglets synchronisés (ex. liste modifiée depuis un autre onglet).
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key === "reverse-cuisine") void useAppStore.persist.rehydrate();
  });
}

/** Ingrédients reconnus du frigo. */
export const selectOwnedKeys = (fridge: string[]) => {
  const set = new Set<IngredientKey>();
  for (const f of fridge) {
    const k = resolveIngredient(f);
    if (k) set.add(k);
  }
  return set;
};
