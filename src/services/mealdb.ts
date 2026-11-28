/**
 * Recettes en ligne via TheMealDB (https://www.themealdb.com/api.php) : gratuit, sans compte,
 * clé publique de test « 1 ». Seuls des noms d'ingrédients sont envoyés.
 */
import { EN_ALIASES, EN_EXCLUDE } from "@/data/mealdb-aliases";
import { isBasic } from "@/lib/ingredients";
import { bestAliasMatch, normalize } from "@/lib/text";
import type { IngredientKey, Recipe, RecipeCategory } from "@/types";
import { cacheGet, cacheSet } from "./cache";

const API = "https://www.themealdb.com/api/json/v1/1";
const MAX_RECIPES = 40;
const NAMES_PER_INGREDIENT = 5;
const CACHE_DAYS = 7;

const EN_MAP = new Map<string, IngredientKey | null>();
for (const [key, names] of Object.entries(EN_ALIASES)) {
  for (const n of names ?? []) EN_MAP.set(normalize(n), key as IngredientKey);
}
for (const n of EN_EXCLUDE) EN_MAP.set(normalize(n), null);

export const resolveEnglish = (name: string) => bestAliasMatch(name, EN_MAP);

/** Assaisonnements non reconnus : comptés comme facultatifs. */
const SEASONING =
  /powder|season|spice|ground |paprika|chil+i|cayenne|nutmeg|oregano|thyme|rosemary|bay lea|coriander|cilantro|mint|dill|turmeric|cardamom|clove|ginger|saffron|salt|pepper|masala|flakes|extract|essence|sauce|garnish/;

async function getJSON<T>(url: string, cacheKey: string): Promise<T> {
  const hit = cacheGet<T>(cacheKey, CACHE_DAYS);
  if (hit !== undefined) return hit;
  let res: Response;
  for (let attempt = 0; ; attempt++) {
    res = await fetch(url);
    if (res.status !== 429 || attempt >= 4) break;
    await new Promise((r) => setTimeout(r, 800 * 2 ** attempt)); // limite de débit : on patiente
  }
  if (!res.ok) throw new Error(`TheMealDB HTTP ${res.status}`);
  const data = (await res.json()) as T;
  cacheSet(cacheKey, data);
  return data;
}

/** Exécute `fn` sur chaque élément avec au plus `limit` appels en parallèle. */
async function pool<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>) {
  const out: (R | null)[] = new Array(items.length).fill(null);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        try {
          out[i] = await fn(items[i]!);
        } catch {
          out[i] = null;
        }
      }
    }),
  );
  return out;
}

type MealDbMeal = Record<string, string | null>;
type MealsResponse = { meals: MealDbMeal[] | null };

let namesByKey: Promise<Map<IngredientKey, string[]>> | null = null;
function apiIngredientNames() {
  namesByKey ??= getJSON<MealsResponse>(`${API}/list.php?i=list`, "mealdb.ingredients").then(
    (data) => {
      const map = new Map<IngredientKey, string[]>();
      for (const m of data.meals ?? []) {
        const name = m.strIngredient ?? "";
        const key = resolveEnglish(name);
        if (key && !isBasic(key)) map.set(key, [...(map.get(key) ?? []), name]);
      }
      for (const [k, names] of map) {
        map.set(k, names.sort((a, b) => a.length - b.length).slice(0, NAMES_PER_INGREDIENT));
      }
      return map;
    },
  );
  return namesByKey;
}

const CATEGORY: Record<string, RecipeCategory> = {
  Starter: "starter",
  Side: "starter",
  Dessert: "dessert",
};
const https = (url: string | null | undefined) =>
  url && /^https:\/\//.test(url) ? url : undefined;

export function toRecipe(m: MealDbMeal): Recipe {
  const ingredients: Recipe["ingredients"] = [];
  for (let n = 1; n <= 20; n++) {
    const raw = (m[`strIngredient${n}`] ?? "").trim();
    if (!raw) continue;
    const key = resolveEnglish(raw);
    ingredients.push({
      key: key ?? `?${raw}`,
      qty: (m[`strMeasure${n}`] ?? "").trim(),
      optional: !key && SEASONING.test(`${normalize(raw)} `),
      raw,
    });
  }
  const steps = (m.strInstructions ?? "")
    .split(/\r?\n+/)
    .map((s) => s.trim())
    .filter((s) => s && !/^step\s*\d+$/i.test(s) && !/^\d+\.?$/.test(s));
  return {
    id: `mealdb-${m.idMeal}`,
    name: m.strMeal ?? "",
    category: CATEGORY[m.strCategory ?? ""] ?? "main",
    source: "mealdb",
    area: m.strArea ?? undefined,
    image: https(m.strMealThumb),
    videoUrl: https(m.strYoutube),
    sourceUrl: m.strSource && /^https?:\/\//.test(m.strSource) ? m.strSource : undefined,
    ingredients,
    steps,
  };
}

/** Recettes en ligne qui utilisent le plus d'ingrédients possédés. */
export async function searchOnlineRecipes(owned: Set<IngredientKey>): Promise<Recipe[]> {
  const names = await apiIngredientNames();
  const jobs = [...owned].flatMap((key) => (names.get(key) ?? []).map((name) => ({ key, name })));
  if (!jobs.length) return [];

  const hits = new Map<string, Set<IngredientKey>>();
  await pool(jobs, 3, async ({ key, name }) => {
    const data = await getJSON<MealsResponse>(
      `${API}/filter.php?i=${encodeURIComponent(name)}`,
      `mealdb.filter.${normalize(name)}`,
    );
    for (const m of data.meals ?? []) {
      const id = m.idMeal!;
      if (!hits.has(id)) hits.set(id, new Set());
      hits.get(id)!.add(key);
    }
  });

  const ids = [...hits]
    .sort((a, b) => b[1].size - a[1].size)
    .slice(0, MAX_RECIPES)
    .map(([id]) => id);
  const meals = await pool(ids, 3, (id) =>
    getJSON<MealsResponse>(`${API}/lookup.php?i=${id}`, `mealdb.meal.${id}`),
  );
  return meals.flatMap((d) => (d?.meals?.[0] ? [toRecipe(d.meals[0])] : []));
}
