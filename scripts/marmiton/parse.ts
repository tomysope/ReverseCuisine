/**
 * Extraction des données d'une page Marmiton. Fonctions pures, sans réseau, testées à part.
 *
 * On lit le bloc JSON-LD (schema.org/Recipe) que Marmiton publie pour les moteurs de recherche :
 * c'est plus stable que de parser le HTML, dont les classes CSS changent souvent.
 */

export interface ScrapedRecipe {
  id: string;
  name: string;
  url: string;
  category?: string;
  servings?: number;
  prepMinutes?: number;
  cookMinutes?: number;
  totalMinutes?: number;
  ingredients: string[];
  keywords: string[];
}

const BASE = "https://www.marmiton.org";

/** Minuscules, sans accents : « Étudiants » -> « etudiants ». */
export const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/** Durée ISO 8601 (« PT1H15M ») en minutes. */
export function isoDurationToMinutes(value: unknown): number | undefined {
  if (typeof value !== "string") return undefined;
  const m = value.match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/);
  if (!m || !m.slice(1).some(Boolean)) return undefined;
  const [, d = "0", h = "0", min = "0"] = m;
  return Number(d) * 1440 + Number(h) * 60 + Number(min);
}

/** « 4 personnes » -> 4. */
export function parseServings(value: unknown): number | undefined {
  const text = Array.isArray(value) ? value.join(" ") : String(value ?? "");
  const m = text.match(/\d+/);
  return m ? Number(m[0]) : undefined;
}

/** Retire le suffixe SEO ajouté par Marmiton : « Cassoulet : la meilleure recette » -> « Cassoulet ». */
export const cleanName = (name: string) =>
  name.replace(/\s*:\s*la meilleure recette.*$/i, "").trim();

/** Identifiant numérique Marmiton à la fin de l'URL (« …_344347.aspx »). */
export const recipeIdFromUrl = (url: string) => url.match(/_(\d+)\.aspx/)?.[1] ?? url;

type JsonLd = Record<string, unknown>;

function jsonLdNodes(html: string): JsonLd[] {
  const nodes: JsonLd[] = [];
  for (const [, raw] of html.matchAll(
    /<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g,
  )) {
    try {
      const data = JSON.parse(raw!) as JsonLd | JsonLd[];
      for (const item of Array.isArray(data) ? data : [data]) {
        nodes.push(item, ...((item["@graph"] as JsonLd[] | undefined) ?? []));
      }
    } catch {
      // bloc JSON-LD invalide : on l'ignore
    }
  }
  return nodes;
}

const isRecipe = (n: JsonLd) =>
  n["@type"] === "Recipe" || (Array.isArray(n["@type"]) && n["@type"].includes("Recipe"));

/** Recette décrite dans une page, ou null si la page n'en contient pas. */
export function extractRecipe(html: string, url: string): ScrapedRecipe | null {
  const node = jsonLdNodes(html).find(isRecipe);
  if (!node || typeof node.name !== "string") return null;
  const ingredients = Array.isArray(node.recipeIngredient)
    ? node.recipeIngredient.map((i) => String(i).replace(/\s+/g, " ").trim()).filter(Boolean)
    : [];
  const keywords =
    typeof node.keywords === "string"
      ? node.keywords
          .split(",")
          .map((k) => k.trim())
          .filter(Boolean)
      : [];
  return {
    id: recipeIdFromUrl(url),
    name: cleanName(node.name),
    url,
    category: typeof node.recipeCategory === "string" ? node.recipeCategory : undefined,
    servings: parseServings(node.recipeYield),
    prepMinutes: isoDurationToMinutes(node.prepTime),
    cookMinutes: isoDurationToMinutes(node.cookTime),
    totalMinutes: isoDurationToMinutes(node.totalTime),
    ingredients,
    keywords,
  };
}

/** Liens de recettes d'une page de résultats de recherche (absolus, sans doublon). */
export function extractRecipeLinks(html: string): string[] {
  const links = new Set<string>();
  for (const [, href] of html.matchAll(
    /href="((?:https:\/\/www\.marmiton\.org)?\/recettes\/recette_[^"#?]+\.aspx)"/g,
  )) {
    links.add(href!.startsWith("/") ? BASE + href : href!);
  }
  return [...links];
}

/** URLs listées dans un sitemap XML. */
export const extractSitemapUrls = (xml: string) =>
  [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1]!);

export type MatchReason = "nom" | "tag";

/**
 * Pourquoi une recette correspond au terme cherché : présent dans son nom, et/ou dans ses tags
 * (mots-clés JSON-LD autres que le nom lui-même). Tableau vide = ne correspond pas.
 */
export function matchReasons(recipe: ScrapedRecipe, term: string): MatchReason[] {
  const t = fold(term);
  const name = fold(recipe.name);
  const reasons: MatchReason[] = [];
  if (name.includes(t)) reasons.push("nom");
  const tagHit = recipe.keywords.some((k) => {
    const fk = fold(k);
    return fk.includes(t) && !name.includes(fk) && !fk.includes(name);
  });
  if (tagHit) reasons.push("tag");
  return reasons;
}
